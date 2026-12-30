/* one line of pencil, blown up: node tools/read/zoom.mjs in.png out.png left top width height [outWidth] */
import { createRequire } from "node:module";
const sharp = createRequire(process.env.HARNESS || "/tmp/t/")("sharp");
const [src, out, left, top, width, height, ow] = process.argv.slice(2);
const meta = await sharp(src).metadata();
const l = Math.round(Number(left) * meta.width);
const t = Math.round(Number(top) * meta.height);
const w = Math.min(Math.round(Number(width) * meta.width), meta.width - l);
const h = Math.min(Math.round(Number(height) * meta.height), meta.height - t);
await sharp(src).extract({ left: l, top: t, width: w, height: h })
  .resize({ width: Number(ow || 1500) }).sharpen({ sigma: 1.1 }).png().toFile(out);
console.log(out, `${l},${t} ${w}x${h}`);
