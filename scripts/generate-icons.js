// Genera los íconos de la app a partir del logotipo. Uso: node scripts/generate-icons.js
/* eslint-disable @typescript-eslint/no-require-imports */
const path = require('path');
const sharp = require('sharp');

const PUBLIC = path.join(__dirname, '..', 'public');
const BOOK = 'M2 13Q13 12 24 20V45Q12 38 2 39M48 13Q37 12 26 20V45Q38 38 48 39';
const STARS =
  'M24 0Q25 9 33 10Q25 11 24 18Q22 11 15 10Q22 9 24 0M38 0L40 4L44 6L40 7L38 11L36 7L32 6L36 4Z';

/** `area`: parte del ícono que ocupa el dibujo. Los «maskable» dejan más aire para el recorte de Android. */
function icon({ area, radius }) {
  const scale = (100 * area) / 50;
  const offset = (100 - 50 * scale) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1024" height="1024">
    <defs><linearGradient id="v" x2="0" y2="1"><stop stop-color="#9154ff"/><stop offset="1" stop-color="#7133ef"/></linearGradient></defs>
    <rect width="100" height="100" rx="${radius}" fill="url(#v)"/>
    <g transform="translate(${offset} ${offset + 2}) scale(${scale})">
      <path fill="#fff" d="${BOOK}"/><path fill="#ffc232" d="${STARS}"/>
    </g></svg>`);
}

async function main() {
  const rounded = icon({ area: 0.72, radius: 22 });
  const square = icon({ area: 0.68, radius: 0 });
  const maskable = icon({ area: 0.54, radius: 0 });
  const save = (svg, size, file) => sharp(svg).resize(size).png().toFile(path.join(PUBLIC, file));

  await Promise.all([
    ...[72, 96, 128, 144, 152, 192, 384, 512].map((s) => save(rounded, s, `icons/icon-${s}.png`)),
    ...[192, 512].map((s) => save(maskable, s, `icons/icon-maskable-${s}.png`)),
    save(square, 180, 'apple-touch-icon.png'),
    save(rounded, 48, '../app/icon.png'),
  ]);
}

main();
