// Make the link-preview picture and the app icons from the game's own title art.
//   npm run build && npm run preview     (in one terminal)
//   node scripts/share-image.mjs [url]   (in another; writes into public/)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
}
const url = process.argv[2] ?? 'http://localhost:4173/lowbridge/';
const out = fileURLToPath(new URL('../public/', import.meta.url));
const browser = await chromium.launch();

const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(url);
await page.waitForFunction(() => window.lowbridge?.snapshot());
await page.addStyleTag({
  content: `.title-foot,.title-recap,.title-eyebrow{display:none!important}
    .title-body{top:44px!important;left:58px!important;max-width:none!important}
    .title h1{font-size:172px!important}.title h1 em{animation:none!important}`,
});
// Wait for the van to be well onto the bridge.
await page.waitForTimeout(5200);
await page.screenshot({ path: `${out}share.jpg`, type: 'jpeg', quality: 84 });

for (const size of [192, 512]) {
  const icon = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512 });
  await icon.setContent(`<body style="margin:0">${ICON()}</body>`);
  await icon.screenshot({ path: `${out}icon-${size}.png` });
}
await browser.close();
console.log('wrote share.jpg, icon-192.png, icon-512.png');

/** The van on the low bridge under an amber moon: readable at 60 px. */
function ICON() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b2430"/><stop offset="1" stop-color="#2a6266"/></linearGradient>
  <radialGradient id="m"><stop offset="0" stop-color="#ffd48a"/><stop offset=".45" stop-color="#ffb347" stop-opacity=".45"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>
  <rect width="512" height="512" fill="url(#s)"/><circle cx="256" cy="176" r="210" fill="url(#m)"/><circle cx="256" cy="176" r="92" fill="#ffc870"/>
  <path d="M0 300h40v-46h26v-24h20v24h30v46h278v-60h34l26-28 26 28v60h32v40H0z" fill="#0c2029"/>
  <path d="M0 330h512v96H0z" fill="#08171e"/><path d="M36 430a92 78 0 0 1 184 0zM292 430a92 78 0 0 1 184 0z" fill="#2f7f7a"/>
  <path d="M0 424h512v88H0z" fill="#123b44"/><g fill="#ffc870" opacity=".7"><rect x="196" y="444" width="120" height="9" rx="4"/><rect x="216" y="464" width="80" height="9" rx="4"/><rect x="232" y="484" width="48" height="9" rx="4"/></g>
  <path d="M352 286l160-34v70l-160-14z" fill="#fff0c4" opacity=".5"/>
  <path d="M136 314V196q0-16 16-16h132q26 0 40 30l14 32 34 12v60z" fill="#efe4c8"/><path d="M136 252h186v18H136z" fill="#2f7f7a"/>
  <path d="M268 196h16q14 0 22 18l12 28h-50z" fill="#143038"/><rect x="360" y="272" width="14" height="18" fill="#fff6d8"/><rect x="132" y="272" width="8" height="22" fill="#e2402f"/>
  <circle cx="186" cy="316" r="28" fill="#0a1114"/><circle cx="186" cy="316" r="11" fill="#8fa0a4"/><circle cx="322" cy="316" r="28" fill="#0a1114"/><circle cx="322" cy="316" r="11" fill="#8fa0a4"/>
  </svg>`;
}
