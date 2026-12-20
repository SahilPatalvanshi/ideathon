// Draws the AasPass brand mark (see src/components/brand.tsx) as PNG app icons for the PWA.
// Run once after changing the logo:  node scripts/generate-icons.mjs
// `sharp` comes with Next.js, so no extra dependency is needed. The PNGs are committed.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

/**
 * The AasPass mark (reference design): a white pin with an orange eye on an orange tile, and a red
 * notification dot. Drawn on the 44-unit grid of the header logo, then scaled.
 * @param {object} o
 * @param {boolean} o.maskable full-bleed square, logo kept inside the 80% safe zone
 */
function svg({ maskable }) {
  const size = 512;
  const tile = maskable
    ? `<rect width="${size}" height="${size}" fill="url(#g)"/>`
    : `<rect x="16" y="16" width="480" height="480" rx="112" fill="url(#g)"/>`;
  const pinScale = maskable ? 8.2 : 10; // pin path is 24 x 30 units
  const pinX = size / 2 - 12 * pinScale;
  const pinY = size / 2 - 15 * pinScale + 6;
  const dot = maskable ? { cx: 350, cy: 170, r: 30 } : { cx: 386, cy: 132, r: 40 };
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff8a3d"/>
      <stop offset="1" stop-color="#c8420c"/>
    </linearGradient>
  </defs>
  ${tile}
  <g transform="translate(${pinX} ${pinY}) scale(${pinScale})">
    <path fill="#ffffff" d="M12 29C5 20 2 16 2 11a10 10 0 0120 0c0 5-3 9-10 18z"/>
    <circle cx="12" cy="11" r="4" fill="#e2561a"/>
  </g>
  <circle cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}" fill="#ff3b5c" stroke="#ffffff" stroke-width="${maskable ? 10 : 12}"/>
</svg>`;
}

const outputs = [
  { file: "icon-192.png", size: 192, maskable: false },
  { file: "icon-512.png", size: 512, maskable: false },
  { file: "maskable-512.png", size: 512, maskable: true },
  // iOS draws its own rounded corners and shows black behind transparency, so use the full-bleed art.
  { file: "apple-touch-icon.png", size: 180, maskable: true },
];

await mkdir(outDir, { recursive: true });
for (const { file, size, maskable } of outputs) {
  await sharp(Buffer.from(svg({ maskable })))
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(outDir, file));
  console.log(`wrote public/icons/${file} (${size}x${size})`);
}
