/* Makes the daily digs, and checks them.
   node hill/test/digs.js          check that digs.js still matches what the island does
   node hill/test/digs.js --write  make a new year of them (about 40 seconds). This changes every dig, so don't do it lightly
   node hill/test/digs.js --show 9 print the first 9 */
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
for (const f of ['sounds', 'land', 'history']) require(path.join(root, f + '.js'));
const { Annals: H, Sounds: S } = globalThis, ISLE = '92', DAYS = 365, START = '2026-12-23';

/* what a village might have been named after. The phrase finishes "somebody named a village after…" */
const KINDS = {
  animal: ['an animal', 'Badger Hedgehog Squirrel Rabbit Elephant Giraffe Kangaroo Crocodile Leopard Buffalo Hamster Gorilla Panther Donkey Reindeer Camel Cheetah Alligator Antelope Porcupine Tortoise Armadillo Chipmunk Wombat Platypus Meerkat Monkey Panda'],
  bird: ['a bird', 'Penguin Blackbird Kingfisher Peacock Pelican Flamingo Ostrich Sparrow Magpie Nightingale Woodpecker Seagull Chicken Turkey Albatross Partridge Cormorant Canary Toucan Budgerigar Cuckoo Swallow Parrot Vulture'],
  sea: ['something from the sea', 'Dolphin Octopus Lobster Mackerel Jellyfish Starfish Seahorse Barracuda Haddock Sardine Barnacle Walrus Swordfish Stingray Oyster Narwhal Anchovy Plankton Mermaid Submarine Anchor Lighthouse'],
  food: ['something to eat', 'Sandwich Omelette Porridge Spaghetti Hamburger Lasagne Dumpling Pancake Sausage Casserole Crumpet Mustard Kebab Meatball Burrito Popcorn Macaroni Noodles Pickle Gravy Toast Risotto Ketchup Mayonnaise'],
  sweet: ['something sweet', 'Biscuit Doughnut Pavlova Trifle Marmalade Chocolate Custard Marzipan Meringue Tiramisu Flapjack Gingerbread Lollipop Marshmallow Pudding Brownie Caramel Shortbread Cupcake Nougat Crumble Toffee Sorbet Profiterole'],
  drink: ['a drink', 'Lemonade Coffee Whisky Champagne Smoothie Cocoa Brandy Cappuccino Espresso Buttermilk Claret Absinthe Milkshake Sherry Burgundy Vodka Cider Tequila Cordial Bitter Squash Limoncello'],
  fruit: ['a fruit', 'Banana Pineapple Strawberry Mandarin Clementine Raspberry Apricot Blackcurrant Pomegranate Coconut Tangerine Nectarine Avocado Gooseberry Satsuma Papaya Cherry Lemon Melon Damson Kumquat Cranberry'],
  veg: ['a vegetable', 'Cabbage Broccoli Potato Beetroot Cauliflower Artichoke Asparagus Cucumber Parsnip Radish Pumpkin Turnip Lettuce Spinach Mushroom Courgette Aubergine Carrot Celery Onion Pepper Marrow'],
  flower: ['a flower', 'Daffodil Buttercup Snowdrop Bluebell Marigold Lavender Sunflower Carnation Geranium Magnolia Orchid Dandelion Primrose Foxglove Crocus Petunia Poppy Hydrangea Gardenia Pansy Begonia Cornflower'],
  city: ['a city', 'Paris London Tokyo Barcelona Istanbul Amsterdam Lisbon Copenhagen Mumbai Toronto Budapest Singapore Venice Marrakesh Berlin Nairobi Melbourne Stockholm Helsinki Bangkok Madrid Havana Chicago Kathmandu Dublin Jakarta'],
  country: ['a country', 'Brazil Portugal Denmark Canada Mongolia Australia Finland Madagascar Argentina Bulgaria Scotland Colombia Guatemala Morocco Iceland Belgium Zimbabwe Indonesia Germany Vietnam Norway Mexico Tanzania Greenland'],
  town: ['a place in Britain', 'Manchester Birmingham Edinburgh Blackpool Nottingham Plymouth Bournemouth Aberdeen Swansea Brighton Sunderland Portsmouth Cambridge Leicester Glasgow Peterborough Canterbury Doncaster Bristol Middlesbrough Oxford Dundee'],
  job: ['a job', 'Plumber Carpenter Butcher Detective Librarian Astronaut Milkman Magician Blacksmith Dentist Gardener Policeman Postman Shepherd Lumberjack Optician Fisherman Electrician Bricklayer Acrobat Pirate Barber Conductor'],
  wear: ['something you wear', 'Cardigan Trousers Waistcoat Slippers Pyjamas Jumper Mittens Dungarees Sandals Moccasin Raincoat Bikini Bonnet Kimono Leggings Corset Necktie Balaclava Tracksuit Garters Tuxedo Jacket'],
  music: ['a musical instrument', 'Trombone Clarinet Bassoon Saxophone Harmonica Accordion Tambourine Mandolin Banjo Trumpet Bagpipes Piccolo Cymbals Guitar Glockenspiel Marimba Ukulele Piano Harpsichord Didgeridoo Cornet Bongos'],
  sport: ['a sport', 'Cricket Badminton Football Hockey Wrestling Karate Gymnastics Snooker Tennis Rugby Basketball Netball Marathon Surfing Skateboard Curling Croquet Volleyball Baseball Fencing Bowling Darts Triathlon'],
  kitchen: ['something in the kitchen', 'Teapot Saucepan Dishwasher Toaster Colander Corkscrew Microwave Spatula Kettle Cupboard Teaspoon Ladle Blender Chopsticks Wok Casserole Saucer Tablecloth Napkin Teacup Grater Cutlery'],
  house: ['something in the house', 'Curtain Wardrobe Carpet Chandelier Doorbell Mattress Radiator Television Umbrella Bathtub Armchair Pillow Bookcase Letterbox Candlestick Staircase Mirror Blanket Cushion Lampshade Doormat Bannister'],
  tool: ['something from the shed', 'Hammer Screwdriver Lawnmower Bucket Spanner Wheelbarrow Paintbrush Chisel Hosepipe Pitchfork Hacksaw Ladder Trowel Sandpaper Flowerpot Toolbox Broomstick Padlock Compost Deckchair Lantern Tarpaulin'],
  ride: ['something to travel in', 'Bicycle Helicopter Caravan Tractor Hovercraft Motorbike Gondola Ambulance Aeroplane Tram Scooter Minibus Steamboat Balloon Rowboat Catamaran Rocket Unicycle Canoe Dinghy Stagecoach Pushchair'],
  bug: ['a creepy-crawly', 'Butterfly Ladybird Spider Mosquito Beetle Centipede Bumblebee Caterpillar Grasshopper Dragonfly Cockroach Tarantula Woodlouse Maggot Termite Earwig Scorpion Hornet Cricket Millipede Locust Glowworm'],
  xmas: ['something Christmassy', 'Mistletoe Rudolph Snowman Tinsel Turkey Bethlehem Shepherd Stocking Gingerbread Cracker Pantomime Reindeer Chimney Frankincense Bauble Sleigh Candle Chestnut Snowflake Nutcracker'],
  toy: ['a toy or a game', 'Dominoes Skittles Monopoly Marbles Trampoline Jigsaw Teddy Puppet Hopscotch Backgammon Conkers Lego Boomerang Tiddlywinks Chess Roundabout Scrabble Football Rattle Frisbee Dollhouse Juggling'],
  myth: ['something out of a story', 'Dragon Unicorn Werewolf Vampire Goblin Minotaur Leprechaun Centaur Pegasus Medusa Phoenix Cyclops Bigfoot Gargoyle Wizard Kraken Banshee Goldilocks Cinderella Rapunzel Pinocchio Gandalf'],
  sky: ['something up in the sky', 'Jupiter Saturn Thunder Lightning Rainbow Comet Mercury Neptune Sunshine Meteor Eclipse Blizzard Satellite Hurricane Moonlight Drizzle Asteroid Snowflake Tornado Galaxy Starlight Hailstone'],
};
// worn-down names I'd rather nobody met over breakfast (the island has its own list too)
const UNKIND = /cun|[^e]ass$|nig|crap|bender|shit|fuk|fuc|slut|rape|nazi|kike|coon|homo|pakk?i|jap|jew|negr|tits|tit$|wank|twat|turd|piss|spas|spaz|mongo|retar|hitl|dyke$|^pis|midg|dik/;
const lists = Object.fromEntries(Object.entries(KINDS).map(([k, [, w]]) => [k, [...new Set(w.split(' '))]]));

/* how alike a worn name and a word look and sound, 0 to about 1 */
const lev = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
const flat = t => t.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''), ear = new Map(), heard = w => { if (!ear.has(w)) ear.set(w, S.hear(w).flat()); return ear.get(w); };
const far = (l, w) => { const a = l.own, b = heard(w), x = flat(l.ownText), y = flat(w); return S.wordDist(a, b) / Math.max(a.length, b.length) * .55 + lev(x, y) / Math.max(x.length, y.length) * .45; };

const paint = s => s.sp.map(w => { let out = '', cur; w.forEach(t => { const p = s.parts[t.m], l = !p || p.yours ? 4 : p.lang; if (l !== cur) out += cur = l; out += t.t; }); return out; }).join(' ');
const phon = s => s.words.map(w => w.map(x => (x.s === 1 ? "'" : '') + x.p + (x.l ? 'ː' : '')).join('')).join(' ');
function layers(f) { // today's name, two on the way down, and the first
  const forms = []; f.live.stages.forEach(s => { const t = S.plain(s.sp); if (!forms.length || forms[forms.length - 1].t !== t) forms.push({ t, s }); }); const n = forms.length - 1; if (n < 3) return null;
  const at = [n, Math.round(n * 2 / 3), Math.round(n / 3), 0]; if (new Set(at.map(i => forms[i].t)).size < 4) return null;
  return at.map(i => { const { s, t } = forms[i], mine = x => { const p = s.parts[x.m]; return !p || p.yours; }; return { t, year: s.year, lang: s.lang, paint: paint(s), phon: phon(s), own: s.words.flat().filter(mine), ownText: s.sp.flat().filter(mine).map(x => x.t).join('') }; });
}
const line = (kind, d) => [kind, d.at, d.year, d.six.indexOf(d.word) + d.six.map(w => ' ' + w).join(''), ...d.L.map(l => [l.year, l.lang, l.paint, l.phon].join(','))].join('|');

function make() {
  const world = H.build(ISLE), villages = world.F.filter(f => f.type === 'village'), rnd = S.rng('digs/1'), pool = {};
  for (const kind in lists) pool[kind] = lists[kind].map(word => {
    const good = []; villages.forEach((v, i) => {
      const year = [100, 200, 300, 400, 500][S.hash(word + i) % 5], f = H.plant(world, word, v.at, year); if (!f || (f.old && f.old.length)) return; const L = layers(f); if (!L) return;
      const now = L[0], len = flat(now.t).length; if (len < 4 || len > 10 || flat(now.ownText).length < 3 || L.some(l => H.rude(l.t) || l.t.split(' ').some(t => UNKIND.test(flat(t))))) return;
      const d = L.map(l => far(l, word)); if (d[0] < .3 || d[0] > .8 || d[3] > .55 || d[3] >= d[0]) return;
      good.push({ word, at: v.at, year: f.live.born, asked: year, L, d, joy: (f.live.stages.some(s => s.kind === 'mishear') ? .25 : 0) + rnd() * .3 - Math.abs(d[0] - .55) });
    }); return good.sort((a, b) => b.joy - a.joy).slice(0, 3);
  }).filter(g => g.length);

  // a player who always guesses the nearest word left: which layer do they get it on?
  const solve = (g, six) => { let left = [...six]; for (let k = 0; k < 4; k++) { const pick = left.reduce((a, b) => far(g.L[k], b) < far(g.L[k], a) ? b : a); if (pick === g.word) return k + 1; left = left.filter(w => w !== pick); } return 5; };
  const days = [], used = new Set(), recent = [], date = i => new Date(Date.parse(START) + i * 864e5);
  for (let i = 0; i < DAYS; i++) {
    const d = date(i), day = d.getUTCDay(), noel = d.getUTCMonth() === 11 && d.getUTCDate() >= 24 && d.getUTCDate() <= 25, want = { 1: 1, 2: 2, 3: 2, 4: 2, 5: 2, 6: 3, 0: 3 }[day]; let got = null;
    for (let tries = 0; tries < 400 && !got; tries++) {
      const kinds = noel ? ['xmas'] : Object.keys(pool).filter(k => k !== 'xmas' && !recent.slice(-9).includes(k)), kind = kinds[Math.floor(rnd() * kinds.length)], left = pool[kind].filter(g => !used.has(g[0].word)); if (!left.length) continue;
      const options = left[Math.floor(rnd() * left.length)], g = options[Math.floor(rnd() * options.length)];
      const near = lists[kind].filter(w => w !== g.word).map(w => [w, far(g.L[0], w) + far(g.L[1], w)]).sort((a, b) => a[1] - b[1]).map(x => x[0]).slice(0, 13); let best = null;
      for (let t = 0; t < 40; t++) { const five = near.map(w => [w, rnd()]).sort((a, b) => a[1] - b[1]).slice(0, 5).map(x => x[0]), six = [g.word, ...five]; if (new Set(six.map(w => w.slice(0, 3))).size < 5) continue; const at = solve(g, six); const gap = Math.min(...five.map(w => far(g.L[3], w))) - g.d[3]; if (at === (tries > 250 ? Math.min(3, Math.max(1, at)) : want) && gap > .08 && (!best || gap < best.gap)) best = { six, gap, at }; }
      if (best) got = { kind, ...g, six: best.six.map(w => [w, rnd()]).sort((a, b) => a[1] - b[1]).map(x => x[0]), hard: best.at };
    }
    if (!got) throw Error('No dig for day ' + (i + 1)); used.add(got.word); recent.push(got.kind); days.push(got);
  }
  return { world, days };
}

const file = path.join(root, 'digs.js');
if (process.argv.includes('--write')) {
  const { world, days } = make();
  fs.writeFileSync(file, `/* digs.js — a year of daily digs. Made by test/digs.js; don't edit by hand.
   Each day: what sort of thing | where | year | the answer's place among the six words | then four layers, today's first.
   A layer: year, whose ground, the name (4 marks letters left from the word; 0 to 3, a people's own), how it's said. */
(function (G) {
'use strict';
G.Digs = { start: '${START}', isle: '${ISLE}', island: ${JSON.stringify(world.F.find(f => f.type === 'mainland').name)}, people: ${JSON.stringify(world.langs.map(l => l.people))},
kinds: ${JSON.stringify(Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v[0]])))},
days: \`
${days.map(d => line(d.kind, { ...d, year: d.asked })).join('\n')}
\`.trim().split('\\n') };
})(typeof window !== 'undefined' ? window : globalThis);
`);
  const tally = [0, 0, 0, 0, 0]; days.forEach(d => tally[d.hard - 1]++); console.log(`${days.length} digs written. A player who always picks the nearest word gets them on layer 1, 2, 3, 4: ${tally.slice(0, 4).join(', ')}`);
} else {
  require(file); const { Digs } = globalThis;
  const show = process.argv.indexOf('--show'); if (show > 0) {
    Digs.days.slice(0, +process.argv[show + 1] || 7).forEach((d, i) => { const [kind, , year, six, ...L] = d.split('|'), w = six.split(' '), clean = t => t.replace(/4([^0-4]*)/g, '$1').replace(/[0-3]([^0-4 ]*)/g, '($1)'); console.log(`${i + 1}. ${kind}, ${year}: ${w.slice(1).join(' / ')}\n   ${L.map(l => clean(l.split(',')[2])).join('  <  ')}   [${w[1 + +w[0]]}]`); });
  } else {
    const world = H.build(Digs.isle); let bad = 0; const seen = new Set();
    Digs.days.forEach((d, i) => { const [kind, at, year, six, ...L] = d.split('|'), w = six.split(' '), word = w[1 + +w[0]], f = H.plant(world, word, +at, +year), now = f && layers(f); if (!now || now.map(l => [l.year, l.lang, l.paint, l.phon].join(',')).join('|') !== L.join('|') || w.length !== 7 || new Set(w).size !== 7 || !Digs.kinds[kind] || seen.has(word)) { bad++; if (bad < 4) console.error(`Dig ${i + 1} (${word}) no longer matches the island.`); } seen.add(word); });
    if (bad || Digs.days.length !== DAYS) { console.error(`${bad} of ${Digs.days.length} digs are out of step. Undo the language or land change, or run: node hill/test/digs.js --write`); process.exit(1); } console.log(`${Digs.days.length} digs, all matching the island`);
  }
}
