// Makes the private claude.ai test page: the game plus capture.js.  node build.js <output file>
// The page needs capabilities {ui:{claims:'all'}, db:{rules:[owner only]}}. Never publish this version to jsip.uk.
const fs = require('fs'), path = require('path');
const game = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8'), capture = fs.readFileSync(path.join(__dirname, 'capture.js'), 'utf8');
const about = '<meta name="claude:search" content="A retro pixel-art arcade game about catching trains while keeping panic down. The story follows someone carrying their gran\'s lanterns through five stations to the Lantern Festival. Also has Rush Hour, a timed mode with numbered bags and best times. Plays with a keyboard or touch buttons. Saves a log of each play for review.">';
if (game.split('</title>\n').length !== 2) throw new Error('title not found');
fs.writeFileSync(process.argv[2], game.replace('</title>\n', () => '</title>\n' + about + '\n<script>\n' + capture + '</script>\n'));
