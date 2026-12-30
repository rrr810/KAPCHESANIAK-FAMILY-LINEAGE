/*
  Headless checks for the canvas view. jsdom cannot run type="module", so this
  serves an IIFE bundle in place of the module tag and stubs fetch/ResizeObserver.

    cd /tmp/t && npm i esbuild jsdom
    cd <repo> && npx esbuild assets/js/app.js --bundle --format=iife \
        --target=es2020 --outfile=/tmp/t/b.js
    node tools/checks/check-canvas.mjs
*/
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const HARNESS = process.env.HARNESS || "/tmp/t/";
const { JSDOM, VirtualConsole } = createRequire(HARNESS)("jsdom");

const ROOT = path.resolve(import.meta.dirname, "../..");
const PORT = 8110;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const page = fs
  .readFileSync(path.join(ROOT, "index.html"), "utf8")
  .replace(/<script type="module" src="assets\/js\/app\.js[^"]*"><\/script>/, '<script src="/b.js"></script>');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data/family.json"), "utf8"));

const srv = http.createServer((rq, rs) => {
  const p = decodeURIComponent(rq.url.split("?")[0]);
  if (p === "/") { rs.setHeader("content-type", "text/html"); return rs.end(page); }
  if (p === "/b.js") { rs.setHeader("content-type", "text/javascript"); return rs.end(fs.readFileSync("/tmp/t/b.js")); }
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.statusCode = 404; return rs.end("404"); }
  rs.setHeader("content-type", MIME[path.extname(f)] || "application/octet-stream");
  rs.end(fs.readFileSync(f));
});
await new Promise((r) => srv.listen(PORT, "127.0.0.1", r));

let pass = 0, fail = 0;
const check = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`  ok   ${name}${extra ? " - " + extra : ""}`); }
  else { fail++; console.log(`  FAIL ${name}${extra ? " - " + extra : ""}`); }
};

async function boot(hash = "", W = 1180, H = 640) {
  const errs = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errs.push(String(e.message || e)));
  const dom = await JSDOM.fromURL(`http://127.0.0.1:${PORT}/` + hash, {
    runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.fetch = async (u) => {
        if (String(u).includes("api/")) throw new TypeError("no api");
        return { ok: true, status: 200, headers: { get: () => "file" }, json: async () => data };
      };
      w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      w.Element.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: W, bottom: H, width: W, height: H });
    },
  });
  await new Promise((r) => setTimeout(r, 2400));
  return { d: dom.window.document, w: dom.window, errs };
}

console.log("canvas — the tree the family asked for");
const { d, w, errs } = await boot();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
const pointer = (type, el) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: 100, clientY: 100, button: 0 }));
const css = fs.readFileSync(path.join(ROOT, "assets/css/styles.css"), "utf8");

/* default view */
check("the canvas is the default view", !d.querySelector("#app").classList.contains("is-tree") && !d.querySelector("#app").classList.contains("is-houses"));
check("the switch reads Tree · Chart · Houses",
  [...d.querySelectorAll(".modes .mode")].map((b) => b.textContent.trim()).join(" · ") === "Tree · Chart · Houses");
check("Tree is the one that is on", d.querySelector("#mode-map").classList.contains("is-on"));

/* the dressing */
const bands = d.querySelectorAll(".gen-band-canvas");
check("a soft band behind every generation", bands.length === 5, `${bands.length} bands`);
check("bands alternate", d.querySelectorAll(".gen-band-canvas.is-even").length > 0 && d.querySelectorAll(".gen-band-canvas.is-odd").length > 0);
check("generation plates on the canvas", d.querySelectorAll(".gen-label").length === 5);
check("a knuckle where a line turns", d.querySelectorAll(".links .joint").length > 20, `${d.querySelectorAll(".links .joint").length} joints`);
check("a brass knot at every marriage", d.querySelectorAll(".links .knot").length > 0, `${d.querySelectorAll(".links .knot").length} knots`);
check("cards carry a warm face and a lit edge", /\.card \{[^}]*inset 0 1px 0 rgba\(255, 255, 255, 0\.9\)/.test(css));
check("the spine is thicker", /\.card::before \{[^}]*width: 5px/.test(css));
check("connectors are green-tinted ink", /\.links path \{[^}]*color-mix\(in srgb, var\(--green-3\)/.test(css));
check("the paper has depth behind the dots", /\.viewport \{[^}]*radial-gradient\(1100px 620px/.test(css));

/* level of detail */
check("zoomed out, the cards simplify", d.querySelector("#stage").classList.contains("is-far"));
check("…and the face and the place are dropped", /\.stage\.is-far \.avatar \{\s*display: none/.test(css) && /\.stage\.is-far \.c-sub \{\s*display: none/.test(css));
check("…but the name is bigger, not smaller", /\.stage\.is-far \.c-name \{[^}]*font-size: 17px/.test(css));
check("…and it sits in the middle of the card", /\.stage\.is-far \.c-lines \{[^}]*justify-content: center/.test(css));

/* opening view */
const cards = d.querySelectorAll(".card").length;
check("cards are drawn", cards > 50, `${cards} cards`);
const tf = d.querySelector("#stage").style.transform;
const m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px,\s*-?[\d.]+px?\)\s*scale\(([\d.]+)\)/.exec(tf) || [];
const tx = Number(m[1] || 0), ty = Number(m[2] || 0), k = Number(m[3] || 1);
check("the zoom is readable, not a 2% fit", k >= 0.4 && k <= 1, `${Math.round(k * 100)}%`);
const home = d.querySelector(".card.is-home");
const hs = home?.getAttribute("style") || "";
const hx = Number(/left:\s*(-?[\d.]+)px/.exec(hs)?.[1] || 0);
const hy = Number(/top:\s*(-?[\d.]+)px/.exec(hs)?.[1] || 0);
const sx = hx * k + tx, sy = hy * k + ty;
check("it opens on your own house", sx > -40 && sx < 1180 && sy > -40 && sy < 700, `home card at ${Math.round(sx)},${Math.round(sy)}`);
check("no panel is covering the tree on arrival", d.querySelector("#drawer").hidden);

/* scrolling in brings the detail back */
const vp = d.querySelector("#viewport");
for (let i = 0; i < 6; i++) vp.dispatchEvent(new w.WheelEvent("wheel", { deltaY: -400, clientX: 600, clientY: 320, bubbles: true, cancelable: true }));
await wait(200);
const zoomNow = Number((d.querySelector("#zoom-readout").textContent || "0").replace("%", ""));
check("scrolling in zooms", zoomNow > Math.round(k * 100), `${Math.round(k * 100)}% → ${zoomNow}%`);
check("…and the faces come back", !d.querySelector("#stage").classList.contains("is-far"));

/* interaction */
pointer("pointerdown", d.querySelector('.card[data-id="felix-kipkorir-mutai"]'));
pointer("pointerup", d.querySelector('.card[data-id="felix-kipkorir-mutai"]'));
await wait(250);
check("clicking a card opens the panel", !d.querySelector("#drawer").hidden, d.querySelector(".drawer-title h2")?.textContent.trim());
d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
await wait(200);
check("Esc closes it", d.querySelector("#drawer").hidden);

/* the other two views */
click(d.querySelector("#mode-tree"));
await wait(300);
check("Chart still draws boxes", d.querySelectorAll("#chart-boxes .cbox").length > 100, `${d.querySelectorAll("#chart-boxes .cbox").length} boxes`);
click(d.querySelector("#mode-houses"));
await wait(300);
check("Houses still draws households", d.querySelectorAll("#houses .house").length > 30, `${d.querySelectorAll("#houses .house").length} households`);
{
  /* a mother is not a childless household: the loose box must never list a wife */
  const looseBoxes = [...d.querySelectorAll("#houses .house")].filter((h) => /No children recorded/.test(h.textContent));
  const names = looseBoxes.flatMap((h) => [...h.querySelectorAll(".kid")].map((b) => b.textContent.trim()));
  check("no wife is filed as 'no children recorded'", !names.some((n) => /rosbella|ludia|jane singoei|esther rugut/i.test(n)), names.join(", "));
  const kipHouse = d.querySelector('#houses .house[data-head="kiprugut-boror-arap-tuga"]');
  check("Kiprugut's house carries twenty-two children", kipHouse?.querySelector(".house-count")?.textContent.trim() === "22",
    kipHouse?.querySelector(".house-count")?.textContent.trim() || "house not found");
  const peterHouse = d.querySelector('#houses .house[data-head="peter-rugut-kimutai"]');
  check("…and Rosbella is inside Peter's house, as the mother", !!peterHouse && /Rosebella Rugut/.test(peterHouse.textContent) && peterHouse.querySelectorAll(".kid").length >= 7,
    peterHouse ? `${peterHouse.querySelectorAll(".kid").length} chips` : "house not found");
}
click(d.querySelector("#mode-map"));
await wait(300);
check("back on the canvas", !d.querySelector("#app").classList.contains("is-tree") && d.querySelectorAll(".card").length > 50);
check("the choice is remembered", w.localStorage.getItem("kapchesaniak.mode.v3") === "map");
check("no console errors", errs.length === 0, errs.slice(0, 2).join(" | "));

/* a named link */
const linked = await boot("#aron-kipngetich-mutai");
check("a #link still opens that person",
  !linked.d.querySelector("#drawer").hidden && /Kipngetich/.test(linked.d.querySelector(".drawer-title h2").textContent));

console.log(`\n${pass} passed, ${fail} failed`);
srv.close();
process.exit(fail ? 1 : 0);
