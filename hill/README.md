# Hill Hill Hill

An invented island whose place names wear down over 2,400 years, at
[jsip.uk/hill](https://jsip.uk/hill/).

Four peoples arrive in turn. Each keeps names it can't understand, mishears
some of them, and adds its own word for "hill". The page works all of that out
as it loads, so no name is written down anywhere in the source.

| File | What it does |
| --- | --- |
| `sounds.js` | Sounds, sound-change laws, spelling systems, borrowing |
| `land.js` | Grows the island: uplift, rivers, a rising sea. Finds what's worth naming |
| `history.js` | Four languages, who lives where, and the life of every name |
| `speak.js` | The robot: a small formant speech synthesiser |
| `tongues.js` | Borrows voices already on the device, respelling each name for a Czech, Greek or other reader |
| `real.js` | Six real places the same things happened to, with where the facts came from |
| `digs.js` | A year of daily puzzles, made by `test/digs.js` |
| `map.js` | Draws the map |
| `app.js` | The page: labels, timeline, panels, links |
| `sw.js`, `offline.js` | Keep a copy on the device, so it opens with no signal |

- No build step and no requests to anyone else.
- An island is its number: `/hill/#isle-28` is always the same place, until the
  language or land code changes. The opening one is `FIRST` in `app.js`; if you
  change those files, check it still opens on a good hill.
- Links can point at one place (`#isle-92/30`) or carry a word somebody left, with
  its spot and year (`#isle-92/word/54553/0/Merry%20Christmas`). It all sits after
  the `#`, so the server never sees it.
- First-time visitors are asked for a name, any name; it lands in whichever village
  does most with it (`bestSpot` in `app.js`). What they type stays in their browser
  and out of its history unless they press send. Keep it that way, and don't ask
  for *their* name.
- The daily dig gives everyone the same village each day: its name today, and six
  words it might once have been. Dig 1 was 23 December 2026, and after 365 they
  start again. `#dig` opens today's and `#dig-12` a past one. It changes at midnight
  wherever the player is, and scores stay in their browser. The puzzles come from
  the opening island, so after changing the language or land code run
  `node hill/test/digs.js`; it says if any no longer match. `--write` makes a new
  year, which changes every past dig too. `--show 9` prints the first nine, answers
  and all.
- After changing any file here, run `node hill/test/offline.js --write`. Without
  it, returning visitors keep the old version. Run it bare to check.
- `icons/card.jpg` is the picture shown when a link is shared. It's a shot of the
  opening island, so retake it if that changes.
- Each people gets the device voice that suits its sounds best. Only voices stored
  on the device are used, so no words leave it; with none, the robot reads. The
  scores in `tongues.js` come from `node hill/test/tongues.js --table`, which needs
  `espeak-ng`.
- Words people leave are kept in their own browser, under `hill3:` keys.
- Fonts are unmodified copies from Fontsource. They sit here rather than in
  `/fonts` because that folder is basic Latin only, and these names need more.
  Both are under the SIL Open Font Licence; the texts are alongside.
