#!/usr/bin/env node
// Site guardrail check: ensures no dev-tool stubs or forbidden strings ship in whiteglovegames.com.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const TABLE_DEV_STRINGS = [
  [/devdash/i, "dev-dashboard stub / ?devdash"],
  [/glove-poser/i, "glove keyframe poser"],
  [/keyframe poser/i, "glove keyframe poser"],
  [/createStubDashboard/, "dev-dashboard stub"],
  [/__wgDev\b/, "window.__wgDev dev hook"],
  [/createGlovePoserModule/, "glove keyframe poser"],
  [/GlovePoser/, "glove keyframe poser"],
];
const TABLE_CHUNK_NAMES = [/^stub-[\w-]+\.js$/, /^module-[\w-]+\.js$/];

const SITE_COPY_CHECKS = [
  [/__wgSiteEditorBridge\b/, "WG Studio visual editor bridge leaked to disk"],
  [/\bCarcassonne\b/i, "forbidden reference (Carcassonne)"],
];

const errors = [];

function walk(dir, exts, onFile) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, exts, onFile);
    else if (exts.some((ext) => e.name.endsWith(ext))) onFile(full, path.relative(ROOT, full));
  }
}

// Check /table/ JS bundles
const tableDir = path.join(ROOT, "table");
walk(tableDir, [".js"], (full, rel) => {
  const base = path.basename(full);
  for (const rx of TABLE_CHUNK_NAMES) {
    if (rx.test(base)) errors.push(`${rel}: forbidden dev chunk name`);
  }
  const text = fs.readFileSync(full, "utf8");
  for (const [rx, label] of TABLE_DEV_STRINGS) {
    if (rx.test(text)) errors.push(`${rel}: found ${label}`);
  }
});

// Check editable HTML / blog files for leaked editor bridge or forbidden strings
for (const dir of [path.join(ROOT, "blog"), path.join(ROOT, "blog-src")]) {
  walk(dir, [".html", ".md", ".xml"], (full, rel) => {
    const text = fs.readFileSync(full, "utf8");
    for (const [rx, label] of SITE_COPY_CHECKS) {
      if (rx.test(text)) errors.push(`${rel}: found ${label}`);
    }
  });
}

if (errors.length) {
  console.error("FAIL check-no-dev-tools:");
  for (const e of errors) console.error("  -", e);
  process.exit(1);
}
console.log("OK check-no-dev-tools: 0 issues.");
