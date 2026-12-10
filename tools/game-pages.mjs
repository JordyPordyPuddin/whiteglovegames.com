// Generates the three game details pages (/kingmaker/, /hedgerow/, /auroraveil/ index.html) and the /legacy/ redirect.
// AuroraVeil (formerly Legacy, renamed Dec 8-9 2026): its /table/ link is /table/?game=auroraveil (DEC-121; old ?game=legacy links still work and are rewritten to auroraveil) and its art and audio stay under /legacy/.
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
  auroraveil: {
    title: "AuroraVeil",
    gameId: "auroraveil",
    hero: "legacy",
    // AuroraVeil 1.0 (Jordan, Dec 9 2026, 9:13 PM): the brass plaque after the h1 and the launch touches (assets/wgb/launch.*)
    badge: "1.0",
    shots: ["legacy-table", "showcase/legacy-2", "showcase/legacy-3"],
    news: [
      ["Dec 9, 2026", [
        "AuroraVeil 1.0.",
        "Each player's set has 18 personal tiles: 16 that mix City and Forest sides, and two four-way dead ends, one all Forest and one all City.",
        "A City walled shut with no gate scores no crowns. It still pays the closer's coins.",
        "New art for the Mana Pool, Great Willow and White Stag's Meadow Seats, and for both dead-end tiles.",
      ]],
      ["Dec 9, 2026", [
        "Legacy is now AuroraVeil.",
        "Game Setup no longer asks for a round limit.",
        "The top ribbon shows the lowest tile bag at the table when someone has fewer tiles left than you; the count turns red from 3 down to 1.",
        "Everyone at the table sees a drawn tile from the moment it is drawn.",
      ]],
      ["Dec 3, 2026", [
        "Personal tiles sit on the table as 16 full-height 3D stacks.",
        "Money and Mana pay out as coins, and points as crowns: first for touching sides and Seat path bonuses, then a crown when a City is walled shut. Active Seats add their crowns at the end of the game.",
        "A City Seat only scores a tile when the path enters that tile's City portion; the path may still run through the Forest. Forest Seat paths continue across Forest-to-Forest meetings and stop where two City sides meet.",
        "Everyone sits at their player's colour.",
      ]],
      ["Dec 2, 2026", [
        "Cardless rules: every player lays tiles from a personal bag of 16 unique tiles, each side City or Forest.",
        "The game ends only when a player's personal tile bag is empty; the round is finished so everyone gets the same number of turns. A round limit is the safety stop.",
        "Painted tiles, Seats of Power, owner flags and the Guild Hall weather vane, with the Seat animations (smoke, wind and the vane's spin).",
        "Play opens the shared table in solo mode, straight into AuroraVeil's Game Setup: 2 to 4 seats, CPU fill, and a round limit. The Online switch on the table makes a room code for friends.",
      ]],
      ["Dec 1, 2026", [
        "AuroraVeil (then called Legacy) opens to everyone.",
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
  <link rel="stylesheet" href="/assets/wgb/game.css">${g.badge ? `\n  <link rel="stylesheet" href="/assets/wgb/launch.css">` : ""}
  <meta property="og:title" content="${g.title} · White Glove Games">
  <meta property="og:image" content="https://whiteglovegames.com/assets/img/hero_${g.hero ?? id}.jpg">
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
      <picture><source type="image/webp" srcset="/assets/img/hero_${g.hero ?? id}.webp"><img src="/assets/img/hero_${g.hero ?? id}.jpg" alt="${g.badge ? `${g.title} ${g.badge}` : ""}" width="1920" height="1080" fetchpriority="high"></picture>
      <div class="gp-hero-in">
        <h1>${g.title}${g.badge ? ` <span class="wg-plaque">${g.badge}</span>` : ""}</h1>
        <a class="gp-play" href="/table/?game=${g.gameId ?? id}">Play</a>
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
      <a class="gp-play" href="/table/?game=${g.gameId ?? id}">Play</a>
      <a href="/${id}/rules/">${g.title} Rules</a>
      <a href="/">Back to White Glove Games</a>
    </nav>
  </main>
  <footer>
    <div class="wrap">
      <p>© 2026 White Glove Games.</p>
      <p><a href="/about/">About</a> · <a href="/contact/">Contact</a> · <a href="/privacy/">Privacy Policy</a> · <a href="/kingmaker/rules/">KingMaker Rules</a> · <a href="/hedgerow/rules/">HedgeRow Rules</a> · <a href="/auroraveil/rules/">AuroraVeil Rules</a></p>
    </div>
  </footer>${g.badge ? `\n  <script type="module">\n    import { initLaunchPage } from "/assets/wgb/launch.js";\n    initLaunchPage();\n  </script>` : ""}
</body>
</html>
`;
};
for (const [id, g] of Object.entries(GAMES)) {
  fs.mkdirSync(path.join(root, id), { recursive: true });
  fs.writeFileSync(path.join(root, id, "index.html"), page(id, g));
}
// the old address: /legacy/ (its art-v2 and audio stay there) sends visitors to /auroraveil/
fs.writeFileSync(
  path.join(root, "legacy", "index.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>AuroraVeil · White Glove Games</title>
    <meta http-equiv="refresh" content="0; url=/auroraveil/" />
    <link rel="canonical" href="https://whiteglovegames.com/auroraveil/" />
    <meta name="robots" content="noindex" />
    <script>location.replace("/auroraveil/" + location.search + location.hash);</script>
  </head>
  <body>
    <p>Legacy is now AuroraVeil: <a href="/auroraveil/">/auroraveil/</a>.</p>
  </body>
</html>
`,
);
console.log("wrote", Object.keys(GAMES).join(", "));
