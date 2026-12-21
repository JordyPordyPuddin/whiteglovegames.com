#!/usr/bin/env node
// Compiles Markdown posts in blog-src/posts/*.md into static HTML + RSS under blog/.
// Zero external dependencies; pure Node ESM.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadSiteConfig() {
  const cfgPath = path.join(ROOT, "wg-site.json");
  if (fs.existsSync(cfgPath)) {
    return JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  }
  return {};
}

const siteCfg = loadSiteConfig();
const blogCfg = {
  postsDir: "blog-src/posts",
  outputDir: "blog",
  baseUrl: "https://whiteglovegames.com/blog/",
  title: "White Glove Games Blog",
  description: "Studio notes, dev logs, and essays from White Glove Games.",
  ...(siteCfg.blog || {}),
};

const POSTS_DIR = path.join(ROOT, blogCfg.postsDir);
const OUT_DIR = path.join(ROOT, blogCfg.outputDir);

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escXml(s) {
  return escHtml(s).replace(/'/g, "&apos;");
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "post";
}

function parseFrontmatter(raw) {
  const norm = raw.replace(/\r\n/g, "\n");
  if (!norm.startsWith("---\n")) {
    return { meta: {}, body: norm.trim() };
  }
  const endIdx = norm.indexOf("\n---", 4);
  if (endIdx === -1) {
    return { meta: {}, body: norm.trim() };
  }
  const fmBlock = norm.slice(4, endIdx);
  const body = norm.slice(endIdx + 4).replace(/^\n+/, "");
  const meta = {};
  let currentListKey = null;

  for (const line of fmBlock.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const listMatch = line.match(/^\s+-\s+(.*)$/);
    if (listMatch && currentListKey) {
      meta[currentListKey].push(stripQuotes(listMatch[1].trim()));
      continue;
    }
    currentListKey = null;
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1].trim();
    const val = kv[2].trim();
    if (val === "") {
      meta[key] = [];
      currentListKey = key;
    } else if (val.startsWith("[") && val.endsWith("]")) {
      const inner = val.slice(1, -1).trim();
      meta[key] = inner
        ? inner.split(",").map((item) => stripQuotes(item.trim())).filter(Boolean)
        : [];
    } else {
      meta[key] = stripQuotes(val);
    }
  }
  return { meta, body };
}

function stripQuotes(s) {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function renderInline(text) {
  // Protect inline code spans first
  const codeSpans = [];
  let s = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeSpans.push(`<code>${escHtml(code)}</code>`) - 1;
    return `\u0000CODE${idx}\u0000`;
  });

  s = escHtml(s);

  // Images: ![alt](src)
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, src) => {
    return `<img src="${src}" alt="${alt}" loading="lazy">`;
  });

  // Links: [label](url)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    return `<a href="${href}">${label}</a>`;
  });

  // Bold + Italic
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>");
  s = s.replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, "$1<em>$2</em>");

  // Restore code spans
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSpans[Number(idx)]);
  return s;
}

export function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fence = line.match(/^\s*```([A-Za-z0-9_-]*)\s*$/);
    if (fence) {
      const lang = fence[1] ? ` class="language-${escHtml(fence[1])}"` : "";
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].match(/^\s*```\s*$/)) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      out.push(`<pre><code${lang}>${escHtml(buf.join("\n"))}</code></pre>`);
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      out.push("<hr>");
      i++;
      continue;
    }

    // Heading
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      out.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const qLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      out.push(`<blockquote>${renderMarkdown(qLines.join("\n"))}</blockquote>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*[-*+]\s+/, "").trim())}</li>`);
        i++;
      }
      out.push(`<ul>\n${items.join("\n")}\n</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].replace(/^\s*\d+\.\s+/, "").trim())}</li>`);
        i++;
      }
      out.push(`<ol>\n${items.join("\n")}\n</ol>`);
      continue;
    }

    // Paragraph (collect until blank line or block starter)
    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i])
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${renderInline(pLines.join(" "))}</p>`);
  }

  return out.join("\n");
}

function pageShell({ title, description, relRoot, blogAssetRoot, bodyHtml, noindex = false }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}">
  ${noindex ? '<meta name="robots" content="noindex,nofollow">\n  ' : ""}<link rel="icon" href="${relRoot}favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${relRoot}assets/site.css">
  <link rel="stylesheet" href="${blogAssetRoot}blog.css">
  <link rel="alternate" type="application/rss+xml" title="${escHtml(blogCfg.title)}" href="${relRoot}blog/rss.xml">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(description)}">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="site">
    <div class="wrap">
      <a class="brand" href="${relRoot}"><img src="${relRoot}assets/img/glove.svg" alt="" width="36" height="36">White Glove Games</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
      <nav id="nav" aria-label="Main">
        <ul>
        <li><a href="${relRoot}">Home</a></li>
        <li><a href="${relRoot}kingmaker/">KingMaker</a></li>
        <li><a href="${relRoot}hedgerow/">HedgeRow</a></li>
        <li><a href="${relRoot}auroraveil/">AuroraVeil</a></li>
        <li><a href="${relRoot}blog/" aria-current="page">Blog</a></li>
        <li><a href="${relRoot}about/">About</a></li>
        <li><a href="${relRoot}contact/">Contact</a></li>
        </ul>
      </nav>
    </div>
  </header>
  <main id="main" class="blog-main">
    <div class="blog-wrap">
${bodyHtml}
    </div>
  </main>
  <footer>
    <div class="wrap">
      <p>© 2026 White Glove Games.</p>
      <p><a href="${relRoot}about/">About</a> · <a href="${relRoot}contact/">Contact</a> · <a href="${relRoot}privacy/">Privacy Policy</a> · <a href="${relRoot}kingmaker/rules/">KingMaker Rules</a> · <a href="${relRoot}hedgerow/rules/">HedgeRow Rules</a> · <a href="${relRoot}auroraveil/rules/">AuroraVeil Rules</a></p>
    </div>
  </footer>
  <script src="${relRoot}assets/site.js" defer></script>
</body>
</html>
`;
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function rfc822Date(dateStr) {
  const d = dateStr ? new Date(dateStr + "T12:00:00Z") : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

function cleanGeneratedOutput() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    return;
  }
  for (const entry of fs.readdirSync(OUT_DIR, { withFileTypes: true })) {
    if (entry.name === "assets") continue;
    fs.rmSync(path.join(OUT_DIR, entry.name), { recursive: true, force: true });
  }
}

function readPosts() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith(".md")).sort();
  const posts = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
    const { meta, body } = parseFrontmatter(raw);
    const title = meta.title || file.replace(/\.md$/, "");
    const slug = slugify(meta.slug || title);
    const date = meta.date || "";
    const summary = meta.summary || "";
    const tags = Array.isArray(meta.tags)
      ? meta.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof meta.tags === "string" && meta.tags.trim()
        ? meta.tags.split(",").map((t) => t.trim()).filter(Boolean)
        : [];
    const status = String(meta.status || "draft").toLowerCase() === "published" ? "published" : "draft";
    const cover = meta.cover || "";
    posts.push({
      file,
      title,
      slug,
      date,
      summary,
      tags,
      cover,
      status,
      body,
      html: renderMarkdown(body),
    });
  }
  posts.sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.slug.localeCompare(b.slug));
  return posts;
}

function renderPostCard(post, blogRelPrefix) {
  const tagsHtml = post.tags.length
    ? `<div class="tag-row">${post.tags.map((t) => `<a class="tag-pill" href="${blogRelPrefix}tags/${slugify(t)}/">#${escHtml(t)}</a>`).join("")}</div>`
    : "";
  return `      <li class="post-card">
        ${post.date ? `<div class="post-date">${escHtml(formatDate(post.date))}</div>` : ""}
        <h2><a href="${blogRelPrefix}${escHtml(post.slug)}/">${escHtml(post.title)}</a></h2>
        ${post.summary ? `<p class="post-summary">${escHtml(post.summary)}</p>` : ""}
        ${tagsHtml}
      </li>`;
}

function renderPostPage(post, { isDraft }) {
  const relRoot = isDraft ? "../../../" : "../../";
  const blogAssetRoot = isDraft ? "../../assets/" : "../assets/";
  const blogHome = isDraft ? "../../" : "../";
  const tagsHtml = post.tags.length
    ? `<div class="tag-row">${post.tags.map((t) => `<a class="tag-pill" href="${blogHome}tags/${slugify(t)}/">#${escHtml(t)}</a>`).join("")}</div>`
    : "";
  const draftBanner = isDraft
    ? `<div class="draft-banner"><strong>Draft preview:</strong> This post is marked <code>draft</code> and is not listed on the public blog index or RSS feed.</div>`
    : "";
  const coverHtml = post.cover
    ? `<figure class="post-cover"><img src="${escHtml(post.cover)}" alt="${escHtml(post.title)}"></figure>`
    : "";
  const bodyHtml = `      <a class="post-back" href="${blogHome}">← All posts</a>
      ${draftBanner}
      <article>
        <header class="post-header">
          ${post.date ? `<div class="post-date">${escHtml(formatDate(post.date))}</div>` : ""}
          <h1>${escHtml(post.title)}</h1>
          ${post.summary ? `<p class="post-summary">${escHtml(post.summary)}</p>` : ""}
          ${tagsHtml}
        </header>
        ${coverHtml}
        <div class="post-body">
${post.html}
        </div>
      </article>`;

  return pageShell({
    title: `${post.title} | ${blogCfg.title}`,
    description: post.summary || blogCfg.description,
    relRoot,
    blogAssetRoot,
    bodyHtml,
    noindex: isDraft,
  });
}

function buildRss(published) {
  const baseUrl = blogCfg.baseUrl.endsWith("/") ? blogCfg.baseUrl : blogCfg.baseUrl + "/";
  const items = published.map((p) => {
    const link = `${baseUrl}${p.slug}/`;
    return `    <item>
      <title>${escXml(p.title)}</title>
      <link>${escXml(link)}</link>
      <guid isPermaLink="true">${escXml(link)}</guid>
      <pubDate>${escXml(rfc822Date(p.date))}</pubDate>
      <description>${escXml(p.summary || p.title)}</description>
    </item>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escXml(blogCfg.title)}</title>
    <link>${escXml(baseUrl)}</link>
    <description>${escXml(blogCfg.description)}</description>
    <language>en-us</language>
${items}
  </channel>
</rss>
`;
}

function build() {
  cleanGeneratedOutput();
  const posts = readPosts();
  const published = posts.filter((p) => p.status === "published");
  const drafts = posts.filter((p) => p.status !== "published");

  // 1. Write published post pages
  for (const post of published) {
    const dir = path.join(OUT_DIR, post.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), renderPostPage(post, { isDraft: false }), "utf8");
  }

  // 2. Write draft preview pages (noindex, excluded from public index & RSS)
  for (const post of drafts) {
    const dir = path.join(OUT_DIR, "drafts", post.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), renderPostPage(post, { isDraft: true }), "utf8");
  }

  // 3. Collect tags from published posts and build tag archive pages
  const tagMap = new Map();
  for (const post of published) {
    for (const tag of post.tags) {
      const slug = slugify(tag);
      if (!tagMap.has(slug)) tagMap.set(slug, { name: tag, slug, posts: [] });
      tagMap.get(slug).posts.push(post);
    }
  }

  for (const { name, slug, posts: tagPosts } of tagMap.values()) {
    const dir = path.join(OUT_DIR, "tags", slug);
    fs.mkdirSync(dir, { recursive: true });
    const bodyHtml = `      <a class="post-back" href="../../">← All posts</a>
      <section class="blog-hero">
        <p class="blog-kicker">Tag</p>
        <h1 class="blog-title">#${escHtml(name)}</h1>
        <p class="blog-subtitle">${tagPosts.length} post${tagPosts.length === 1 ? "" : "s"} tagged #${escHtml(name)}.</p>
      </section>
      <ul class="post-list">
${tagPosts.map((p) => renderPostCard(p, "../../")).join("\n")}
      </ul>`;
    fs.writeFileSync(
      path.join(dir, "index.html"),
      pageShell({
        title: `#${name} | ${blogCfg.title}`,
        description: `Posts tagged #${name} on ${blogCfg.title}.`,
        relRoot: "../../../",
        blogAssetRoot: "../../assets/",
        bodyHtml,
      }),
      "utf8"
    );
  }

  // 4. Write blog/index.html
  const allTagsBar = tagMap.size
    ? `<div class="tag-row">${[...tagMap.values()].map((t) => `<a class="tag-pill" href="./tags/${t.slug}/">#${escHtml(t.name)}</a>`).join("")}</div>`
    : "";

  const listHtml = published.length
    ? `      <ul class="post-list">
${published.map((p) => renderPostCard(p, "./")).join("\n")}
      </ul>`
    : `      <section class="blog-empty">
        <h2>Fresh ink coming soon</h2>
        <p class="post-summary">No published posts yet. Write and publish posts from WG Studio's Site Editor, then push when ready.</p>
      </section>`;

  const indexBody = `      <section class="blog-hero">
        <p class="blog-kicker">White Glove Games</p>
        <h1 class="blog-title">${escHtml(blogCfg.title)}</h1>
        <p class="blog-subtitle">${escHtml(blogCfg.description)}</p>
        <div class="blog-meta-bar">
          <span>${published.length} published post${published.length === 1 ? "" : "s"}</span>
          <a class="blog-rss-link" href="./rss.xml">RSS Feed</a>
        </div>
        ${allTagsBar}
      </section>
${listHtml}`;

  fs.writeFileSync(
    path.join(OUT_DIR, "index.html"),
    pageShell({
      title: `${blogCfg.title} | White Glove Games`,
      description: blogCfg.description,
      relRoot: "../",
      blogAssetRoot: "./assets/",
      bodyHtml: indexBody,
    }),
    "utf8"
  );

  // 5. Write blog/rss.xml
  fs.writeFileSync(path.join(OUT_DIR, "rss.xml"), buildRss(published), "utf8");

  console.log(`Built blog: ${published.length} published, ${drafts.length} draft(s), ${tagMap.size} tag(s).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build();
}
