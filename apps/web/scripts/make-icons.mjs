import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const defs = `<defs>
  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#12957a"/>
    <stop offset="1" stop-color="#073f36"/>
  </linearGradient>
</defs>`;

const mark = `<rect width="512" height="512" rx="112" fill="url(#g)"/>
  <path d="M128 336c48-104 108-156 184-156 26 0 50 6 70 19" fill="none" stroke="#ffffff" stroke-width="37" stroke-linecap="round"/>
  <path d="M128 416c56-72 112-108 176-108 22 0 43 4 62 13" fill="none" stroke="#8ce6cf" stroke-width="27" stroke-linecap="round" opacity="0.95"/>
  <circle cx="376" cy="152" r="34" fill="#e8b25a"/>`;

function svg(inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}${inner}</svg>`;
}

const rounded = svg(mark);
const maskable = svg(
  `<rect width="512" height="512" fill="#083f36"/>
   <g transform="translate(77 77) scale(0.7)">${mark}</g>`,
);
const favicon = svg(`<g transform="translate(32 32) scale(0.875)">${mark}</g>`);

await mkdir('public/icons', { recursive: true });

await Promise.all([
  sharp(Buffer.from(rounded)).resize(192, 192).png().toFile('public/icons/icon-192.png'),
  sharp(Buffer.from(rounded)).resize(512, 512).png().toFile('public/icons/icon-512.png'),
  sharp(Buffer.from(maskable)).resize(512, 512).png().toFile('public/icons/icon-maskable-512.png'),
  sharp(Buffer.from(rounded)).resize(180, 180).png().toFile('public/icons/apple-touch-icon.png'),
  sharp(Buffer.from(rounded)).resize(32, 32).png().toFile('public/icons/favicon-32.png'),
  sharp(Buffer.from(favicon)).toFile('public/favicon.svg'),
]);

console.log('Rifd icons generated.');
