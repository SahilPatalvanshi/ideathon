// Draws the AasPass brand mark (see src/components/brand.tsx) as app icons for the website and the mobile app.
// Run from the frontend folder after changing the logo:  node scripts/generate-icons.mjs
// `sharp` comes with Next.js, so no extra dependency is needed. The pictures are committed.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const frontend = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(frontend, "public", "icons");
const mobile = path.join(frontend, "..", "mobile", "assets", "images");

const S = 1024;
const WHITE = "#ffffff";

/**
 * The mark on its 100-unit grid (same shapes as BrandMark), `share` of the canvas wide, in the middle.
 * `lit` fills the inside; Android's one-colour icon goes without.
 */
function mark(share, lit = true) {
  const scale = (S * share) / 100;
  const at = (S * (1 - share)) / 2;
  return `<g transform="translate(${at} ${at}) scale(${scale})">
    ${lit ? '<path d="M50 11.8 91.9 88.3V96.3H8.1V88.3Z" fill="url(#glow)"/>' : ""}
    <path d="M8.1 88.3 50 11.8 91.9 88.3" fill="none" stroke="${WHITE}" stroke-width="16.1" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="50" cy="73" r="13" fill="${WHITE}"/>
  </g>`;
}

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a35c4"/><stop offset="1" stop-color="#3b1f73"/></linearGradient>
    <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa04d"/><stop offset="1" stop-color="#e2561a"/></linearGradient>
  </defs>
  ${body}
</svg>`);
const full = `<rect width="${S}" height="${S}" fill="url(#g)"/>`;
const rounded = `<rect width="${S}" height="${S}" rx="230" fill="url(#g)"/>`;

const png = (body, size, opaque = false) => {
  const image = sharp(svg(body)).resize(size, size);
  return (opaque ? image.removeAlpha() : image).png({ compressionLevel: 9 }).toBuffer();
};

/** An .ico file holding PNG pictures of several sizes. */
async function ico(body, sizes) {
  const pictures = await Promise.all(sizes.map((size) => png(body, size)));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((size, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(pictures[i].length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += pictures[i].length;
  });
  return Buffer.concat([head, ...pictures]);
}

const outputs = [
  [path.join(web, "icon-192.png"), await png(rounded + mark(0.6), 192)],
  [path.join(web, "icon-512.png"), await png(rounded + mark(0.6), 512)],
  // Android may crop this one to a circle: the mark stays inside the 80% safe zone.
  [path.join(web, "maskable-512.png"), await png(full + mark(0.5), 512)],
  // iOS draws its own rounded corners and shows black behind transparency, so full-bleed and opaque.
  [path.join(web, "apple-touch-icon.png"), await png(full + mark(0.58), 180, true)],
  [path.join(frontend, "src", "app", "favicon.ico"), await ico(rounded + mark(0.68), [16, 32, 48])],
  [path.join(mobile, "icon.png"), await png(full + mark(0.58), 1024, true)],
  [path.join(mobile, "favicon.png"), await png(rounded + mark(0.68), 48)],
  // Android adaptive icon: only the middle 61% is always visible.
  [path.join(mobile, "android-icon-foreground.png"), await png(mark(0.42), 512)],
  [path.join(mobile, "android-icon-background.png"), await png(full, 512)],
  [path.join(mobile, "android-icon-monochrome.png"), await png(mark(0.42, false), 432)],
  [path.join(mobile, "splash-icon.png"), await png(mark(1), 456)],
];

await mkdir(web, { recursive: true });
for (const [file, data] of outputs) {
  await writeFile(file, data);
  console.log(`wrote ${path.relative(path.join(frontend, ".."), file)}`);
}
