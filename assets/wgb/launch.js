// AuroraVeil 1.0 launch touches (Jordan, Dec 9 2026, 9:13 PM; Jared Dunn's launch look). Each plays once per visitor
// (localStorage), stays inside its card (no layout shift), and under reduced motion is a still frame or a short fade.
// Never blocks a link: the Play sparkle runs alongside the navigation.
// DEC-145: store homepage gleam flags in sessionStorage (ephemeral per tab) and clear any legacy localStorage copy.
const seen = (k) => {
  try {
    localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
  try {
    if (sessionStorage.getItem(k) === "1") return true;
    sessionStorage.setItem(k, "1");
  } catch {
    /* storage blocked: play it, it is tiny */
  }
  return false;
};
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const force = new URLSearchParams(location.search).has("launch-touches"); // QA: replay every touch
function spark(host, x = "50%", y = "50%") {
  const s = document.createElement("span");
  s.className = "wg-spark";
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = '<i class="ray h"></i><i class="ray v"></i><i class="ray d1"></i><i class="ray d2"></i><i class="core"></i>';
  s.style.left = x;
  s.style.top = y;
  host.append(s);
  requestAnimationFrame(() => s.classList.add("is-on"));
  setTimeout(() => s.remove(), force ? 8000 : 600); // QA (?launch-touches) keeps the frame for a screenshot
  return s;
}
function shimmer(plaque) {
  plaque.classList.add(reduce() ? "is-fade" : "is-shimmer");
}
/** The carousel: the polish-gleam across the AuroraVeil slide, the fingertip twinkle on its plaque, one shimmer. */
export function initLaunchCarousel(root) {
  const slide = root?.querySelector('.wgc-slide[data-game="legacy"]');
  const plaque = slide?.querySelector(".wg-plaque");
  if (!slide || !plaque) return;
  initPlaySparkle(slide.querySelector(".wgc-btn.play"));
  if (!force && seen("wg.auroraveil10.gleam")) return;
  const run = () => {
    if (reduce()) return shimmer(plaque);
    slide.classList.add("is-gleam");
    // the fingertip twinkle lands on the plaque's upper right (drawn in the slide: the plaque clips its own sheen)
    setTimeout(() => spark(slide, `${plaque.offsetLeft + plaque.offsetWidth * 0.86}px`, `${plaque.offsetTop + plaque.offsetHeight * 0.22}px`), 1250);
    setTimeout(() => shimmer(plaque), 1550);
    setTimeout(() => slide.classList.remove("is-gleam"), 1700);
  };
  // wait until the slide is on screen (the carousel sits below the banner)
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting && e.intersectionRatio > 0.5)) {
      io.disconnect();
      setTimeout(run, 400);
    }
  }, { threshold: [0, 0.5, 0.75] });
  io.observe(slide);
}
/** The game page: one shimmer on the plaque after the h1. */
export function initLaunchPage(doc = document) {
  const plaque = doc.querySelector(".gp-hero .wg-plaque");
  doc.querySelectorAll('.gp-play[href*="game=auroraveil"], .gp-play[href*="game=legacy"]').forEach(initPlaySparkle);
  if (!plaque || (!force && seen("wg.auroraveil10.page"))) return;
  setTimeout(() => shimmer(plaque), 700);
}
/** A brief twinkle on the first Play press (under 0.5 s; the link is never held back). */
export function initPlaySparkle(a) {
  if (!a) return;
  a.addEventListener("click", () => {
    if (reduce() || (!force && seen("wg.auroraveil10.play"))) return;
    spark(a);
  }, { once: true });
}
