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
| `map.js` | Draws the map |
| `app.js` | The page: labels, timeline, panels |

- No build step and no requests to anyone else.
- An island is its number: `/hill/#isle-28` is always the same place, until the
  language or land code changes. The opening one is `FIRST` in `app.js`; if you
  change those files, check it still opens on a good hill.
- Each people gets the device voice that suits its sounds best. Only voices stored
  on the device are used, so no words leave it; with none, the robot reads. The
  scores in `tongues.js` come from `node hill/test/tongues.js --table`, which needs
  `espeak-ng`.
- Words people leave are kept in their own browser, under `hill3:` keys.
- Fonts are unmodified copies from Fontsource. They sit here rather than in
  `/fonts` because that folder is basic Latin only, and these names need more.
  Both are under the SIL Open Font Licence; the texts are alongside.
