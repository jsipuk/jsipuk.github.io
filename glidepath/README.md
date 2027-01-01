# Glidepath

Every project is a plane on its way in. You're the tower, and you land one at a time.

A work planner in one HTML file: customers, RFPs, POVs, meetings and follow-ups. The yellow sign shows the one thing to do next; everything else stays out of the way until you look for it. Finish a project and you watch it land.

Turn on Gmail, Calendar, Teams, Slack, Salesforce and the rest, and it spots replies, promises and next steps for you to say yes or no to. Email is only ever drafted.

No libraries. No AI calls while you use it, except one button that says so. Everything in this folder is made-up data, and the connectors in the made-up week are pretend.

## Change it

```
node build.js                                   # src/ -> index.html
TZ=Europe/London node test/model.test.js        # the planning, at awkward dates and times
node test/store.test.js                         # two devices, one unreliable database
TZ=Europe/London node test/io.test.js           # calendars, spreadsheets, pasted notes
node test/page.test.js [name,name]              # the built page in a real browser (needs Playwright)
node test/links.test.js [name,name]             # the connectors, pretend and awkward (needs Playwright)
SCORE=mix.wav node test/film.js                 # films demo.mp4 from the page, about 15 minutes (needs ffmpeg)
```

`src/` holds 18 small files and each starts with a comment saying what it does. Start with `model.js`: every decision the page makes is in there.

| To change | Edit |
|---|---|
| What the sign picks next, health, "too much work" | `model.js`: `score`, `grade`, `forecast` |
| The tasks a new RFP or POV arrives with | `model.js`: `seed` |
| The made-up customers | `sample.js` |
| What the importer understands | `io.js` |
| A connector it doesn't recognise | `links.js`: `KIND` (their names), `SAME` (what their tools call things) |
| What counts as a promise, a question or a next step | `reader.js` |
| What the page asks permission for | `shell.js`: `NEEDS` |
| Words and screens | `views.js` |
| Colours and layout | `style.css` |
| The landing | `landing.js` (camera), `scene.js` (the sky), `audio.js` (the score) |

## Credits

Pictures, music and sound effects are made by the page as it runs. Type: B612 (SIL Open Font Licence), loaded from Google Fonts. The radio call is the one recording, made with SVOX Pico (Apache Licence 2.0) by `test/audio/voice.sh`.
