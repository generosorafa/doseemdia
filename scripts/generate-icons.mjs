import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const outputDirectory = new URL("../public/icons/", import.meta.url);

function iconSource(maskable = false) {
  const tilePosition = maskable ? 126 : 100;
  const tileSize = maskable ? 260 : 312;
  const tileRadius = maskable ? 78 : 96;
  const pillPosition = maskable ? 184 : 168;
  const pillScale = maskable ? 6 : 7.33;

  return Buffer.from(`
    <svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="background" cx="0" cy="0" r="1" gradientTransform="translate(406 82) rotate(132) scale(505)">
          <stop stop-color="#1f5248"/>
          <stop offset="1" stop-color="#102d29"/>
        </radialGradient>
        <linearGradient id="tile" x1="128" y1="112" x2="390" y2="410" gradientUnits="userSpaceOnUse">
          <stop stop-color="#72dfb6"/>
          <stop offset="1" stop-color="#4cbe94"/>
        </linearGradient>
      </defs>
      <rect width="512" height="512" fill="url(#background)"/>
      <circle cx="430" cy="72" r="150" fill="#5ccba2" fill-opacity=".07"/>
      <g transform="rotate(-7 256 256)">
        <rect x="${tilePosition}" y="${tilePosition}" width="${tileSize}" height="${tileSize}" rx="${tileRadius}" fill="url(#tile)"/>
        <g transform="translate(${pillPosition} ${pillPosition}) scale(${pillScale})" fill="none" stroke="#102d29" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
          <path d="m8.5 8.5 7 7"/>
        </g>
      </g>
    </svg>
  `);
}

await mkdir(outputDirectory, { recursive: true });

const regularIcon = sharp(iconSource());
const maskableIcon = sharp(iconSource(true));
const outputPath = (name) => fileURLToPath(new URL(name, outputDirectory));

await Promise.all([
  regularIcon
    .clone()
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toFile(outputPath("icon-512.png")),
  regularIcon
    .clone()
    .resize(192, 192)
    .png({ compressionLevel: 9 })
    .toFile(outputPath("icon-192.png")),
  regularIcon
    .clone()
    .resize(180, 180)
    .png({ compressionLevel: 9 })
    .toFile(outputPath("apple-touch-icon.png")),
  regularIcon
    .clone()
    .resize(32, 32)
    .png({ compressionLevel: 9 })
    .toFile(outputPath("favicon-32.png")),
  regularIcon
    .clone()
    .resize(16, 16)
    .png({ compressionLevel: 9 })
    .toFile(outputPath("favicon-16.png")),
  maskableIcon
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toFile(outputPath("icon-maskable-512.png")),
]);
