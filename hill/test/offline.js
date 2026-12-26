/* Checks that sw.js saves every file the page uses, under a version that matches what's in them.
   node hill/test/offline.js          check
   node hill/test/offline.js --write  set the version after a change */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f));
const sw = String(read('sw.js')), html = String(read('index.html')), css = String(read('style.css'));
const files = eval(/const FILES = (\[[\s\S]*?\]);/.exec(sw)[1]).map(f => f === './' ? 'index.html' : f);
const used = [...html.matchAll(/(?:src|href)="(?!https?:|data:|#)([^"]+)"/g)].map(m => m[1]).concat([...css.matchAll(/url\("([^"]+)"\)/g)].map(m => m[1]), JSON.parse(read('manifest.webmanifest')).icons.map(i => i.src));
const missed = [...new Set(used)].filter(f => !files.includes(f));
if (missed.length) { console.error('Not saved for offline use: ' + missed.join(', ')); process.exit(1); }
const h = crypto.createHash('sha256'); files.forEach(f => h.update(f).update(read(f))); h.update(sw.replace(/const VERSION = '[^']*'/, ''));
const want = 'hill-' + h.digest('hex').slice(0, 10), have = /const VERSION = '([^']*)'/.exec(sw)[1];
if (process.argv.includes('--write')) { fs.writeFileSync(path.join(root, 'sw.js'), sw.replace(`'${have}'`, `'${want}'`)); console.log(want); }
else if (have !== want) { console.error(`Files have changed since ${have}. Run: node hill/test/offline.js --write`); process.exit(1); }
else console.log(`${files.length} files, version ${have}: all good`);
