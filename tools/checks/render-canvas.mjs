/*
  Renders the canvas view as a PNG straight from the live DOM, so the picture in
  docs/ is what the page actually draws rather than a mock-up.

    cd /tmp/t && npm i esbuild jsdom sharp
    cd <repo> && npx esbuild assets/js/app.js --bundle --format=iife \
        --target=es2020 --outfile=/tmp/t/b.js
    node tools/checks/render-canvas.mjs [outfile] [width] [height]

  jsdom cannot run type="module", so the bundle is built as an IIFE and served
  in place of the module tag. Cards are drawn into an SVG by hand — jsdom has no
  layout engine and no rasteriser.
*/
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const HARNESS = process.env.HARNESS || "/tmp/t/";
const req = createRequire(HARNESS);
const { JSDOM, VirtualConsole } = req("jsdom");
const sharp = req("sharp");

const ROOT = path.resolve(import.meta.dirname, "../..");
const out = process.argv[2] || path.join(ROOT, "docs/tree-canvas.png");
const W = Number(process.argv[3] || 1180);
const H = Number(process.argv[4] || 660);
const PORT = 8109;

const page = fs
  .readFileSync(path.join(ROOT, "index.html"), "utf8")
  .replace(/<script type="module" src="assets\/js\/app\.js[^"]*"><\/script>/, '<script src="/b.js"></script>');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data/family.json"), "utf8"));

const srv = http.createServer((rq, rs) => {
  const p = decodeURIComponent(rq.url.split("?")[0]);
  if (p === "/") return rs.end(page);
  if (p === "/b.js") return rs.end(fs.readFileSync("/tmp/t/b.js"));
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    rs.statusCode = 404;
    return rs.end("404");
  }
  rs.end(fs.readFileSync(f));
});
await new Promise((r) => srv.listen(PORT, "127.0.0.1", r));

const dom = await JSDOM.fromURL(`http://127.0.0.1:${PORT}/`, {
  runScripts: "dangerously",
  resources: "usable",
  pretendToBeVisual: true,
  virtualConsole: new VirtualConsole(),
  beforeParse(w) {
    w.fetch = async () => ({ ok: true, status: 200, headers: { get: () => "file" }, json: async () => data });
    w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    w.Element.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: W, bottom: H, width: W, height: H });
  },
});
await new Promise((r) => setTimeout(r, 2400));
const d = dom.window.document;

const mm = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px,\s*-?[\d.]+px?\)\s*scale\(([\d.]+)\)/.exec(
  d.querySelector("#stage").style.transform,
) || [];
const tx = Number(mm[1] || 0), ty = Number(mm[2] || 0), k = Number(mm[3] || 1);
const far = k < 0.62;

const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s || "");
const wrap = (text, max, rows) => {
  const lines = [];
  let line = "";
  for (const word of String(text || "").split(/\s+/)) {
    if (line && (line + " " + word).length > max) { lines.push(line); line = word; }
    else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  if (lines.length > rows) {
    lines.length = rows;
    lines[rows - 1] = clip(lines[rows - 1] + " " + (lines[rows] || ""), max);
  }
  return lines;
};
const px = (style, key, fallback = 0) => Number(new RegExp(`${key}:\\s*(-?[\\d.]+)px`).exec(style)?.[1] ?? fallback);

const PAPER = "#f4f1e6", INK = "#14241d", INK3 = "#63756b", LINE = "#cfc4ab", GREEN = "#12362a";

let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
svg += `<rect width="${W}" height="${H}" fill="${PAPER}"/>`;
for (let x = 0; x < W; x += 22) for (let y = 0; y < H; y += 22) svg += `<circle cx="${x}" cy="${y}" r="0.9" fill="rgba(20,36,29,0.06)"/>`;
svg += `<g transform="translate(${tx},${ty}) scale(${k})">`;

for (const b of d.querySelectorAll(".gen-band-canvas")) {
  const st = b.getAttribute("style");
  const odd = b.classList.contains("is-odd");
  svg += `<rect x="0" y="${px(st, "top")}" width="94000" height="${px(st, "height")}" fill="${odd ? "rgba(140,90,30,0.032)" : "rgba(18,54,42,0.035)"}"/>`;
}
for (const p of d.querySelectorAll(".links path")) {
  const union = p.classList.contains("union");
  svg += `<path d="${p.getAttribute("d")}" fill="none" stroke="${union ? "#7f9a8b" : "#9db4a6"}" stroke-width="${union ? 2.1 : 1.5}" stroke-linecap="round"/>`;
}
for (const c of d.querySelectorAll(".links .joint")) {
  svg += `<circle cx="${c.getAttribute("cx")}" cy="${c.getAttribute("cy")}" r="2.3" fill="#9db4a6"/>`;
}
for (const c of d.querySelectorAll(".links .knot")) {
  svg += `<circle cx="${c.getAttribute("cx")}" cy="${c.getAttribute("cy")}" r="3.2" fill="#c08a2e" stroke="#fffdf8" stroke-width="1.4"/>`;
}
for (const g of d.querySelectorAll(".gen-label")) {
  const top = px(g.getAttribute("style"), "top");
  svg += `<rect x="10" y="${top - 20}" width="78" height="40" rx="11" fill="#fffdf8" stroke="${LINE}"/>`;
  svg += `<rect x="10" y="${top - 20}" width="3" height="40" rx="1.5" fill="#b8794f"/>`;
  svg += `<text x="24" y="${top - 2}" font-family="Georgia, serif" font-weight="700" font-size="14" fill="#8c5a1e">${esc(g.querySelector("b")?.textContent || "")}</text>`;
  svg += `<text x="24" y="${top + 12}" font-family="sans-serif" font-size="9" fill="${INK3}">${esc(g.querySelector("span")?.textContent || "")}</text>`;
}
for (const c of d.querySelectorAll(".card")) {
  const st = c.getAttribute("style");
  const x = px(st, "left"), y = px(st, "top"), w = px(st, "width", 208), h = px(st, "height", 116);
  const name = c.querySelector(".c-name")?.textContent || "";
  const sub = c.querySelector(".c-sub")?.textContent || "";
  const years = c.querySelector(".years")?.textContent || "";
  const chip = c.querySelector(".kin-chip")?.textContent || "";
  const home = c.classList.contains("is-home");
  const sel = c.classList.contains("is-selected");
  const ini = (name.match(/\b[A-Z]/g) || []).join("").slice(0, 2) || "?";
  svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${far ? 11 : 13}" fill="${home ? "#fdf6e2" : "#fffdf8"}" stroke="${sel ? GREEN : home ? "rgba(192,138,46,0.62)" : LINE}" stroke-width="${sel ? 2.4 : 1}"/>`;
  const accent = /--accent:\s*([^;"]+)/.exec(st)?.[1]?.trim() || "#6f8f7c";
  svg += `<rect x="${x}" y="${y}" width="${far ? 4 : 5}" height="${h}" fill="${accent}"/>`;
  if (far) {
    const lines = wrap(name, 19, 3);
    lines.forEach((ln, i) => {
      const lead = 84 / (lines.length + 1); /* name block centred in the card */
      svg += `<text x="${x + 16}" y="${y + 18 + lead + i * 20}" font-family="Georgia, serif" font-size="17" font-weight="600" fill="${INK}">${esc(ln)}</text>`;
    });
  } else {
    svg += `<circle cx="${x + 36}" cy="${y + 32}" r="20" fill="#eceadf" stroke="#d8cdb6"/>`;
    svg += `<text x="${x + 36}" y="${y + 37}" text-anchor="middle" font-family="Georgia, serif" font-size="15" fill="#7a6b52">${esc(ini)}</text>`;
    svg += `<text x="${x + 66}" y="${y + 26}" font-family="Georgia, serif" font-size="15" font-weight="600" fill="${INK}">${esc(clip(name, 21))}</text>`;
    if (sub) svg += `<text x="${x + 66}" y="${y + 43}" font-family="sans-serif" font-size="11" fill="${INK3}">${esc(clip(sub, 23))}</text>`;
  }
  svg += `<line x1="${x}" y1="${y + h - 26}" x2="${x + w}" y2="${y + h - 26}" stroke="rgba(201,211,198,0.5)"/>`;
  svg += `<text x="${x + 14}" y="${y + h - 9}" font-family="sans-serif" font-size="${far ? 12 : 11}" fill="#3f564b">${esc(years)}</text>`;
  if (chip) svg += `<text x="${x + w - 12}" y="${y + h - 9}" text-anchor="end" font-family="sans-serif" font-size="10" fill="#6b4d13">${esc(chip)}</text>`;
}
svg += "</g></svg>";

await sharp(Buffer.from(svg)).png().toFile(out);
console.log(`wrote ${path.relative(ROOT, out)} — ${d.querySelectorAll(".card").length} cards at ${Math.round(k * 100)}%${far ? " (far view)" : ""}`);
srv.close();
process.exit(0);
