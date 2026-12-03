// Generates the three game details pages (/kingmaker/, /hedgerow/, /legacy/ index.html).
//   node tools/game-pages.mjs
// Each page: graphics, a Play button (/table/?game=<id>, solo), News & Release Notes, a link to its rules and back to /.
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const GAMES = {
  kingmaker: {
    title: "KingMaker",
    shots: ["kingmaker-table", "showcase/kingmaker-2", "showcase/kingmaker-3"],
    news: [
      ["Dec 2, 2026", [
        "Play opens the shared table in solo mode, straight into KingMaker's Game Setup. The Online switch on the table makes a room code for friends.",
        "Game Setup: 2 to 12 seats, CPU fill for empty seats, and character assignment.",
        "Table camera controls: look around, lean in, stand and sit.",
        "Online tables: each player sees only their own cards, and opponents' gloves move live at their seats.",
      ]],
      ["Nov 26, 2026", [
        "Select and pull: the glove takes the card you choose out of the fan.",
        "Multi-point virtue changes show as successive single-point pops.",
      ]],
    ],
  },
  hedgerow: {
    title: "HedgeRow",
    shots: ["hedgerow-overview", "hedgerow-corner", "hedgerow-seat"],
    news: [
      ["Dec 2, 2026", [
        "Play opens the shared table in solo mode, straight into HedgeRow's Game Setup. The Online switch on the table makes a room code for friends.",
        "Game Setup: 2 to 4 seats, Gnumb fill for empty seats, seeds to win, and a gnome customizer for each player.",
        "Refreshed card faces, and walls that take their shape from their neighbours, with end caps for each of the four wall types.",
        "Online tables: every device sits at its own seat, and opponents' gloves move live.",
      ]],
      ["Nov 30, 2026", [
        "HedgeRow v0.1: a 104-card deck, eight action cards, 2d6 moves, and Gnumbs as computer players.",
      ]],
    ],
  },
  legacy: {
    title: "Legacy",
    shots: ["legacy-table", "showcase/legacy-2", "showcase/legacy-3"],
    news: [
      ["Dec 2, 2026", [
        "Cardless rules: every player lays tiles from a personal bag of 16 unique tiles, each side City or Forest.",
        "The game ends only when a player's personal tile bag is empty; the round is finished so everyone gets the same number of turns. A round limit is the safety stop.",
        "Painted tiles, Seats of Power, owner flags and the Guild Hall weather vane, with the Seat animations (smoke, wind and the vane's spin).",
        "Play opens the shared table in solo mode, straight into Legacy's Game Setup: 2 to 4 seats, CPU fill, and a round limit. The Online switch on the table makes a room code for friends.",
      ]],
      ["Dec 1, 2026", [
        "Legacy opens to everyone.",
      ]],
    ],
  },
};

const page = (id, g) => {
  const shots = g.shots
    .map((s, i) => {
      const base = s.startsWith("showcase/") ? `/assets/img/${s}` : `/assets/img/${s}`;
      const jpg = fs.existsSync(path.join(root, `assets/img/${s}.webp`)) ? null : `${base}.jpg`;
      const src = jpg ?? `${base}.webp`;
      return `<li><img src="${src}" alt="" width="1600" height="900" loading="${i ? "lazy" : "eager"}"></li>`;
    })
    .join("\n          ");
  const news = g.news
    .map(([d, items]) => `<article class="gp-note"><h3><time datetime="${new Date(d).toISOString().slice(0, 10)}">${d}</time></h3><ul>${items.map((t) => `<li>${t}</li>`).join("")}</ul></article>`)
    .join("\n        ");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${g.title} · White Glove Games</title>
  <meta name="description" content="${g.title}, a table game from White Glove Games.">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/site.css">
  <link rel="stylesheet" href="/assets/wgb/game.css">
  <meta property="og:title" content="${g.title} · White Glove Games">
  <meta property="og:image" content="https://whiteglovegames.com/assets/img/hero_${id}.jpg">
  <script>
    (function () {
      var q = new URLSearchParams(location.search);
      if (q.get("room") || q.get("join") || q.get("host") === "1") {
        location.replace("/table/" + location.search + location.hash);
      }
    })();
  </script>
</head>
<body class="gp">
  <header class="gp-top">
    <a class="gp-back" href="/">&larr; White Glove Games</a>
    <a class="gp-rules" href="/${id}/rules/">Rules</a>
  </header>
  <main id="main">
    <section class="gp-hero" data-game="${id}">
      <picture><source type="image/webp" srcset="/assets/img/hero_${id}.webp"><img src="/assets/img/hero_${id}.jpg" alt="" width="1920" height="1080" fetchpriority="high"></picture>
      <div class="gp-hero-in">
        <h1>${g.title}</h1>
        <a class="gp-play" href="/table/?game=${id}">Play</a>
      </div>
    </section>
    <section class="gp-shots" aria-label="${g.title} screens">
      <ul>
          ${shots}
      </ul>
    </section>
    <section class="gp-news" aria-labelledby="news">
      <h2 id="news">News &amp; Release Notes</h2>
        ${news}
    </section>
    <nav class="gp-links" aria-label="${g.title}">
      <a class="gp-play" href="/table/?game=${id}">Play</a>
      <a href="/${id}/rules/">${g.title} Rules</a>
      <a href="/">Back to White Glove Games</a>
    </nav>
  </main>
  <footer>
    <div class="wrap">
      <p>© 2026 White Glove Games.</p>
      <p><a href="/about/">About</a> · <a href="/contact/">Contact</a> · <a href="/privacy/">Privacy Policy</a> · <a href="/kingmaker/rules/">KingMaker Rules</a> · <a href="/hedgerow/rules/">HedgeRow Rules</a> · <a href="/legacy/rules/">Legacy Rules</a></p>
    </div>
  </footer>
</body>
</html>
`;
};
for (const [id, g] of Object.entries(GAMES)) fs.writeFileSync(path.join(root, id, "index.html"), page(id, g));
console.log("wrote", Object.keys(GAMES).join(", "));
