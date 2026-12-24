// Prepare the files that make https://jsip.uk/lowbridge/ live.
//   node scripts/release.mjs           says what it would do, changes nothing
//   node scripts/release.mjs --write   copies the build into ../lowbridge/ and adds the home page card
// It never commits, pushes or merges: publishing is the owner's decision (AGENTS.md).
import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const write = process.argv.includes('--write');
const src = fileURLToPath(new URL('../', import.meta.url));
const site = fileURLToPath(new URL('../../', import.meta.url));
const dist = `${src}dist`;
const live = `${site}lowbridge`;
const run = (cmd) => execSync(cmd, { cwd: src, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();

if (run('git status --porcelain -- .')) {
  console.error('There are uncommitted changes in lowbridge-src. Commit them first, so the build ID names real code.');
  process.exit(1);
}
run('npm run typecheck');
run('npm test');
run('npm run build');

const files = readdirSync(dist, { recursive: true }).filter((f) => statSync(`${dist}/${f}`).isFile());
const size = files.reduce((n, f) => n + statSync(`${dist}/${f}`).size, 0);
const id = readFileSync(`${dist}/sw.js`, 'utf8').match(/lowbridge-(ch1-[\w-]+)/)?.[1];
console.log(`Build ${id}: ${files.length} files, ${(size / 1e6).toFixed(1)} MB`);

const CARD = `
        <article class="card">
          <p class="card-meta">Night courier</p>
          <h3>Lowbridge After Dark</h3>
          <p class="card-desc">Drive nights in a rainy British river town. Three shifts, three odd companions and a flood, plus a Daily Round with the same eight doors for everyone. No adverts, no accounts, no streaks.</p>
          <ul class="tags"><li>iPhone</li><li>Story</li><li>Offline</li></ul>
          <a class="card-link" href="/lowbridge/">Start the shift</a>
        </article>
`;
const home = readFileSync(`${site}index.html`, 'utf8');
const play = home.search(/<h2 class="sec-title">Play<\/h2>/);
const grid = home.indexOf('<div class="grid">', play) + '<div class="grid">'.length;
const listed = home.includes('href="/lowbridge/"');
if (!listed && (play < 0 || grid < play)) throw new Error('The home page has changed: add the card to its Play section by hand.');

if (!write) {
  console.log(`Would ${existsSync(live) ? 'update' : 'create'} /lowbridge/${listed ? '' : ' and add a card to the home page'}. Nothing changed; add --write to do it.`);
} else {
  // Old hashed bundles stay, so a tab that's open during the release can still load its own.
  cpSync(dist, live, { recursive: true });
  if (!listed) writeFileSync(`${site}index.html`, `${home.slice(0, grid)}\n${CARD.trimEnd()}${home.slice(grid)}`);
  console.log('Written. Review with git diff, then commit, and merge to main to publish.');
}
