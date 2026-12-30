import { crop } from "./upright.mjs";
const [src, out, top, height, width] = process.argv.slice(2);
console.log(await crop(src, out, top, height, width || 1500));
