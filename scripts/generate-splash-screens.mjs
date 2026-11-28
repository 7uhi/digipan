// Generates the app icons and the iPhone launch screens (iOS ignores the manifest for these)
// from the "Fresh timer" artwork below.
// Run after changing the icon: node scripts/generate-splash-screens.mjs
// Then commit public/favicon.svg, public/*.png, public/splash/* and lib/splash-screens.json.
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

const GREEN = '#1F4A3A';
const CREAM = '#FBF7F0'; // the app background and manifest background_color

// The artwork on a 100×100 canvas. Everything sits within 38 units of the center,
// inside the 40-unit maskable safe zone, so full-bleed icons survive any mask shape.
const ARTWORK = `<rect x="44" y="13" width="12" height="8" rx="3" fill="#DCF2A7"/><circle cx="50" cy="54" r="30" fill="${CREAM}"/><path d="M50 29v4M75 54h-4M50 79v-4M25 54h4" stroke="#C9BFAE" stroke-width="3" stroke-linecap="round"/><path d="M50 54c0-11 6.5-18 19-20-1.5 12.5-8 19.5-19 20z" fill="#5FA04A"/><path d="M50 54H38" stroke="${GREEN}" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="54" r="4" fill="${GREEN}"/>`;

// Below about 48px the tick marks blur, so small sizes drop them and thicken the hand.
const SMALL_ARTWORK = `<rect x="44" y="13" width="12" height="8" rx="3" fill="#DCF2A7"/><circle cx="50" cy="54" r="30" fill="${CREAM}"/><path d="M50 54c0-11 6.5-18 19-20-1.5 12.5-8 19.5-19 20z" fill="#5FA04A"/><path d="M50 54H37" stroke="${GREEN}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="54" r="4.5" fill="${GREEN}"/>`;

const svg = (body, { rounded = false, scale = 1 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100"${rounded ? ' rx="22"' : ''} fill="${GREEN}"/>` +
  (scale === 1 ? body : `<g transform="translate(50 50) scale(${scale}) translate(-50 -50)">${body}</g>`) +
  '</svg>';

const ROUNDED = svg(ARTWORK, { rounded: true });
const png = (source, size) => sharp(Buffer.from(source), { density: Math.ceil((72 * size) / 100) * 2 }).resize(size, size).png({ compressionLevel: 9 });

writeFileSync('public/favicon.svg', svg(SMALL_ARTWORK, { rounded: true }) + '\n');
// Home-screen icons are full-bleed squares: iOS and Android round the corners themselves.
await png(svg(ARTWORK), 192).flatten({ background: GREEN }).toFile('public/icon-192.png');
await png(svg(ARTWORK), 512).flatten({ background: GREEN }).toFile('public/icon-512.png');
await png(svg(ARTWORK), 180).flatten({ background: GREEN }).toFile('public/apple-touch-icon.png');
// Some Android launchers crop maskable icons to small circles; this one keeps extra margin.
await png(svg(ARTWORK, { scale: 0.82 }), 512).flatten({ background: GREEN }).toFile('public/icon-maskable-512.png');

// Portrait CSS sizes and pixel ratios of iPhones from the 8/SE up to the 17 series.
const DEVICES = [
  [440, 956, 3], // 16 Pro Max, 17 Pro Max
  [430, 932, 3], // 14 Pro Max, 15 Plus/Pro Max, 16 Plus
  [428, 926, 3], // 12/13 Pro Max, 14 Plus
  [420, 912, 3], // Air
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [402, 874, 3], // 16 Pro, 17, 17 Pro
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [390, 844, 3], // 12, 13, 14, 12/13 Pro, 16e
  [375, 812, 3], // X, XS, 11 Pro, 12/13 mini
  [414, 736, 3], // 6s/7/8 Plus
  [375, 667, 2], // 6s/7/8, SE 2nd/3rd gen
];

const screens = [];
for (const [width, height, ratio] of DEVICES) {
  const w = width * ratio;
  const h = height * ratio;
  // The rounded icon, 96pt wide, on the app's cream background.
  const icon = await png(ROUNDED, 96 * ratio).toBuffer();
  const file = `splash/iphone-${w}x${h}.png`;
  await sharp({ create: { width: w, height: h, channels: 3, background: CREAM } })
    .composite([{ input: icon, gravity: 'center' }])
    .png({ compressionLevel: 9, palette: true })
    .toFile(`public/${file}`);
  screens.push({
    url: `/${file}`,
    media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
  });
}
writeFileSync('lib/splash-screens.json', JSON.stringify(screens, null, 2) + '\n');
console.log(`Wrote icons and ${screens.length} launch screens.`);
