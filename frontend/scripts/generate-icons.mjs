// Draws the ShopNear brand mark (see src/components/brand.tsx) as PNG app icons for the PWA.
// Run once after changing the logo:  node scripts/generate-icons.mjs
// `sharp` comes with Next.js, so no extra dependency is needed. The PNGs are committed.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// Lucide "map-pin" on a 24-unit grid.
const PIN = `
  <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/>
  <circle cx="12" cy="10" r="3"/>`;

/**
 * @param {object} o
 * @param {boolean} o.maskable full-bleed square, logo kept inside the 80% safe zone
 */
function svg({ maskable }) {
  const size = 512;
  // Regular icon: rounded tile with a little margin. Maskable: the OS crops, so fill everything.
  const tile = maskable
    ? `<rect width="${size}" height="${size}" fill="url(#g)"/>`
    : `<rect x="16" y="16" width="480" height="480" rx="112" fill="url(#g)"/>`;
  const pinSize = maskable ? 230 : 280; // in px on the 512 canvas
  const scale = pinSize / 24;
  const pinX = (size - pinSize) / 2;
  const pinY = (size - pinSize) / 2 + (maskable ? 6 : 8);
  // Pink notification dot, top-right of the pin like the header logo.
  const dot = maskable ? { cx: 338, cy: 178, r: 30 } : { cx: 370, cy: 150, r: 38 };
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6d4aff"/>
      <stop offset="1" stop-color="#2d1287"/>
    </linearGradient>
  </defs>
  ${tile}
  <g transform="translate(${pinX} ${pinY}) scale(${scale})" fill="none" stroke="#ffffff"
     stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${PIN}
  </g>
  <circle cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}" fill="#ef1c74" stroke="#ffffff" stroke-width="${maskable ? 10 : 12}"/>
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
