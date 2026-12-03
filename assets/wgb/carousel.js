// Game carousel: previous / next buttons, dots, arrow keys (when the carousel has focus), swipe / drag. One slide is
// centred; its neighbours peek in. No autoplay. Slides keep their own links (title -> details, Play Now -> /table/).
export function initCarousel(root) {
  const viewport = root.querySelector(".wgc-viewport");
  const track = root.querySelector(".wgc-track");
  const slides = [...track.children];
  const dots = [...root.querySelectorAll(".wgc-dot")];
  const n = slides.length;
  let i = 0;
  let dragX = 0;
  let dragging = false;
  let startX = 0;
  let moved = false;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  function layout(animate = true) {
    const vw = viewport.clientWidth;
    const s = slides[i];
    const x = vw / 2 - (s.offsetLeft + s.offsetWidth / 2) + dragX;
    track.style.transition = animate && !reduce.matches && !dragging ? "transform .55s cubic-bezier(.22,.8,.22,1)" : "none";
    track.style.transform = `translate3d(${x}px,0,0)`;
    slides.forEach((el, k) => {
      const on = k === i;
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-hidden", on ? "false" : "true");
      el.querySelectorAll("a").forEach((a) => (a.tabIndex = on ? 0 : -1));
    });
    dots.forEach((d, k) => {
      d.setAttribute("aria-selected", k === i ? "true" : "false");
      d.tabIndex = k === i ? 0 : -1;
    });
    root.dataset.index = String(i);
  }
  function go(k, animate = true) {
    i = ((k % n) + n) % n;
    dragX = 0;
    layout(animate);
  }
  root.querySelector(".wgc-prev").addEventListener("click", () => go(i - 1));
  root.querySelector(".wgc-next").addEventListener("click", () => go(i + 1));
  dots.forEach((d, k) => d.addEventListener("click", () => go(k)));
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") (go(i - 1), e.preventDefault());
    else if (e.key === "ArrowRight") (go(i + 1), e.preventDefault());
    else if (e.key === "Home") (go(0), e.preventDefault());
    else if (e.key === "End") (go(n - 1), e.preventDefault());
  });
  // swipe / drag
  viewport.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("a,button")) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    dragX = e.clientX - startX;
    if (Math.abs(dragX) > 6) moved = true;
    layout(false);
  });
  const end = (e) => {
    if (!dragging) return;
    dragging = false;
    const dx = dragX;
    dragX = 0;
    if (moved && Math.abs(dx) > Math.min(90, viewport.clientWidth * 0.12)) go(i + (dx < 0 ? 1 : -1));
    else layout(true);
    if (e.pointerId !== undefined && viewport.hasPointerCapture?.(e.pointerId)) viewport.releasePointerCapture(e.pointerId);
  };
  viewport.addEventListener("pointerup", end);
  viewport.addEventListener("pointercancel", end);
  new ResizeObserver(() => layout(false)).observe(viewport);
  layout(false);
  root.__wgc = { go, get index() { return i; } };
  return root.__wgc;
}
