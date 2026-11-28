// Generates iPhone launch screens (iOS ignores the manifest for these).
// Run after changing the icon: node scripts/generate-splash-screens.mjs
// Then commit public/splash/* and lib/splash-screens.json.
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

const BACKGROUND = '#193f32'; // matches the icon background and theme color
const ICON = 'public/icon-512.png';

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
  const iconSize = Math.round(w * 0.36);
  const icon = await sharp(ICON).resize(iconSize, iconSize).toBuffer();
  const file = `splash/iphone-${w}x${h}.png`;
  await sharp({ create: { width: w, height: h, channels: 3, background: BACKGROUND } })
    .composite([{ input: icon, gravity: 'center' }])
    .png({ compressionLevel: 9, palette: true })
    .toFile(`public/${file}`);
  screens.push({
    url: `/${file}`,
    media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
  });
}
writeFileSync('lib/splash-screens.json', JSON.stringify(screens, null, 2) + '\n');
console.log(`Wrote ${screens.length} launch screens.`);
