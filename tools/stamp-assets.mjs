#!/usr/bin/env node
/**
 * stamp-assets.mjs — give the CSS and the script a fresh URL on every deploy.
 *
 * GitHub Pages serves assets with a ten-minute cache. A browser holding the
 * old app.js next to the new index.html renders a page whose markup no longer
 * matches its code — that is exactly the blank-tree bug the family hit: the
 * new HTML had #chart-boxes, the old script still drew into #tree-body and
 * silently returned.
 *
 * Run this before committing a release. It rewrites
 *   · <link href="assets/css/styles.css?v=…">
 *   · <script src="assets/js/app.js?v=…">
 *   · <meta name="app-version" content="…">  (what the HTML expects)
 *   · APP_VERSION inside assets/js/app.js     (what the script is)
 * so a mismatch is visible and can be reported instead of silently breaking.
 *
 *   node tools/stamp-assets.mjs            # stamp now
 *   node tools/stamp-assets.mjs 20260101-0900
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const stamp =
  process.argv[2] ||
  new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 13);

const indexPath = path.join(root, "index.html");
const appPath = path.join(root, "assets/js/app.js");

let html = fs.readFileSync(indexPath, "utf8");

html = html.replace(
  /<link rel="stylesheet" href="assets\/css\/styles\.css(?:\?v=[^"]*)?" \/>/,
  `<link rel="stylesheet" href="assets/css/styles.css?v=${stamp}" />`,
);
html = html.replace(
  /<script type="module" src="assets\/js\/app\.js(?:\?v=[^"]*)?"><\/script>/,
  `<script type="module" src="assets/js/app.js?v=${stamp}"></script>`,
);

if (!/name="app-version"/.test(html)) {
  html = html.replace(
    /<meta charset="utf-8" \/>/,
    `<meta charset="utf-8" />\n    <meta name="app-version" content="${stamp}" />`,
  );
} else {
  html = html.replace(
    /<meta name="app-version" content="[^"]*" \/>/,
    `<meta name="app-version" content="${stamp}" />`,
  );
}

/* re-running inside the same minute is legitimate: the stamp is minute-granular,
   so compare the shape of the result, not the bytes */
if (!html.includes(`styles.css?v=${stamp}"`) || !html.includes(`app.js?v=${stamp}"`)) {
  throw new Error("index.html was not stamped — the anchors moved");
}
fs.writeFileSync(indexPath, html);

let app = fs.readFileSync(appPath, "utf8");
const versionRe = /const APP_VERSION = "[^"]*";/;
if (!versionRe.test(app)) {
  app = app.replace(
    /const MODE_STORE = "kapchesaniak\.mode\.v2";\n/,
    `const MODE_STORE = "kapchesaniak.mode.v2";\n\n/* the build this script belongs to; compared against the meta tag in the page\n   so a half-cached deploy can say so instead of drawing nothing */\nconst APP_VERSION = "${stamp}";\n`,
  );
} else {
  app = app.replace(versionRe, `const APP_VERSION = "${stamp}";`);
}
fs.writeFileSync(appPath, app);

const link = html.match(/styles\.css\?v=([^"]+)"/)?.[1];
const script = html.match(/app\.js\?v=([^"]+)"/)?.[1];
const meta = html.match(/name="app-version" content="([^"]*)"/)?.[1];
const banner = app.match(/const APP_VERSION = "([^"]*)";/)?.[1];
console.log(`stamped ${stamp}`);
console.log(`  css    ?v=${link}`);
console.log(`  script ?v=${script}`);
console.log(`  html   app-version=${meta}`);
console.log(`  app.js APP_VERSION=${banner}`);
if (link !== stamp || script !== stamp || meta !== stamp || banner !== stamp) {
  throw new Error("stamp did not reach every place");
}
