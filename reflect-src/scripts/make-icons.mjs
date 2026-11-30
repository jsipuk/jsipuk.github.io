// Renders the Reflect icon SVG to the PNG sizes the manifest and iOS need.
// Uses the pre-installed Playwright Chromium. Run: npm run icons
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const mark = (scale = 1) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)" fill="#f1f5f4">
    <path d="M136 268a120 120 0 0 1 240 0z"/>
    <rect x="104" y="286" width="304" height="16" rx="8"/>
    <rect x="160" y="322" width="192" height="16" rx="8" opacity=".72"/>
    <rect x="208" y="358" width="96" height="16" rx="8" opacity=".48"/>
  </g>`;

const svg = ({ rounded, scale }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="#0f766e"/>${mark(scale)}</svg>`;

writeFileSync('public/icons/icon.svg', svg({ rounded: true, scale: 1 }) + '\n');

const targets = [
  ['public/icons/icon-192.png', 192, { rounded: true, scale: 1 }],
  ['public/icons/icon-512.png', 512, { rounded: true, scale: 1 }],
  ['public/icons/icon-maskable-512.png', 512, { rounded: false, scale: 0.78 }],
  ['public/icons/apple-touch-icon-180.png', 180, { rounded: false, scale: 0.9 }],
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [file, size, opts] of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg(opts).replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  writeFileSync(file, await page.locator('svg').screenshot({ omitBackground: true }));
}
await browser.close();
console.log('icons written');
