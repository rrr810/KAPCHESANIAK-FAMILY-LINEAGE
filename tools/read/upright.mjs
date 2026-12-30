/*
  Reading helpers for the photographs of the 2026 book.

  The JPEGs all arrive rotated 90° anticlockwise, so everything here rotates first and
  then works on the upright image. Kept in the repo because the sandbox wipes /tmp and
  these were rewritten from memory too many times.

    cd /tmp/t && npm i sharp
    node tools/read/upright.mjs records/raw/v2/p10.jpeg /tmp/v2/p10.png 2600
    node tools/read/crop.mjs /tmp/v2/p10.png /tmp/v2/p10-top.png 0 800 1500

  HARNESS is the directory sharp is installed in.
*/
import { createRequire } from "node:module";

const HARNESS = process.env.HARNESS || "/tmp/t/";
const require = createRequire(HARNESS);
const sharp = require("sharp");

/** rotate an upright page out of a sideways photograph, sharpened for pencil */
export async function upright(src, out, targetWidth = 2400) {
  const img = sharp(src).rotate(90);
  const meta = await img.metadata();
  /* after rotation the page's height is the photograph's width */
  const pageH = meta.width;
  const scale = Math.min(1.6, targetWidth / pageH);
  await img
    .resize({ height: Math.round(pageH * scale) })
    .sharpen({ sigma: 0.55 })
    .png()
    .toFile(out);
  const m2 = await sharp(out).metadata();
  return { path: out, width: m2.width, height: m2.height };
}

/** a horizontal band of a page, enlarged — for one line of pencil in dim light */
export async function crop(src, out, top, height, width = 1500) {
  const meta = await sharp(src).metadata();
  const h = Math.min(Number(height), meta.height - Number(top));
  await sharp(src)
    .extract({ left: 0, top: Number(top), width: meta.width, height: h })
    .resize({ width: Number(width) })
    .sharpen({ sigma: 0.8 })
    .png()
    .toFile(out);
  return out;
}
