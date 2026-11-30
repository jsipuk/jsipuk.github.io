# Reflect

A private, 30-second end-of-day check-in for iPhone and desktop. Tap a few ratings and chips, save, done. Answers stay on the device. No account, server, analytics or AI.

- **Stack:** React 19 + TypeScript + Vite 8, `idb` for IndexedDB, a hand-written service worker. Three runtime dependencies.
- **Output:** a static site in `dist/` (about 100 KB gzipped).
- **Status:** v1 complete and tested in Chromium. Not yet deployed. Not yet tried on a physical iPhone (see the checklist below).

Related docs: [PRIVACY.md](PRIVACY.md) · [TESTING.md](TESTING.md)

---

## 5-minute setup (estimate)

1. **Deploy** to `https://reflect.jsip.uk/` (needs your approval; steps in [Deploy](#deploy)).
2. **Install:** open the address in Safari → Share → Add to Home Screen → Add.
3. **Open Reflect from the Home Screen icon** and do today's check-in.
4. **Reminder:** in Reflect, Settings → Daily reminder → follow the five steps (Reminders app, 17:25, Monday to Friday, paste the URL).
5. **Back up** once a week: Settings → Back up (JSON). Reflect nudges you after 7 new entries.

Use the Home Screen app every time. Safari and the Home Screen app keep separate data on iOS.

---

## Local commands

Run from `reflect-src/`. Node 20 or newer.

| Task | Command |
|---|---|
| Install exact locked deps | `npm ci` |
| Dev server (http://localhost:5173) | `npm run dev` |
| Production build → `dist/` | `npm run build` |
| Preview the build (http://localhost:4173) | `npm run preview` |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests (Vitest) | `npm test` |
| Browser tests (Playwright, needs a build) | `npm run test:e2e` |
| Everything, in order | `npm run check` |
| Regenerate icons | `npm run icons` |

The service worker only registers in a production build, so test offline behaviour with `npm run build && npm run preview`. The dev server has no CSP (Vite needs inline styles); the build adds one.

**Deployment base.** Default is `/` (a dedicated origin). For a sub-path build: `REFLECT_BASE=/reflect/ npm run build`. Invalid values (`reflect`, `/a/../`) fail the build.

---

## Deploy

Nothing has been deployed, and no DNS, repository or hosting setting has been changed. Each step below needs your go-ahead.

### Why a separate origin

`https://reflect.jsip.uk/` gives Reflect its own browser storage. A path such as `jsip.uk/reflect/` shares an origin with every other app on jsip.uk (there are 40+ in this repo), so any script on jsip.uk could read Reflect's IndexedDB. Use the sub-path only if you accept that.

### Recommended: GitHub Pages, dedicated repository

`jsip.uk` is served by GitHub Pages from `jsipuk/jsipuk.github.io` (CNAME file: `jsip.uk`). A project repository with its own custom domain gets its own origin.

1. Create a repository, e.g. `jsipuk/reflect`. Public is fine: the app code holds no data or secrets. (Pages on a private repo needs a paid plan.)
2. Copy the contents of `reflect-src/` to its root (not `node_modules/` or `dist/`).
3. Copy `deploy/github-pages-deploy.yml` to `.github/workflows/deploy.yml` in that repo.
4. Repo **Settings → Pages → Source: GitHub Actions.**
5. DNS at your domain registrar: add `CNAME reflect → jsipuk.github.io`. Don't touch the existing `jsip.uk` records.
6. Repo **Settings → Pages → Custom domain:** `reflect.jsip.uk`. Wait for the DNS check, then tick **Enforce HTTPS**.
7. Recommended: verify `jsip.uk` under your GitHub account's **Settings → Pages → Verified domains** to block subdomain takeover.
8. Push to `main`. The workflow runs every check, builds with `REFLECT_BASE=/` and deploys.
9. Open `https://reflect.jsip.uk/version.json` to confirm the live version.

GitHub Pages can't set response headers. The CSP still applies via a meta tag; `frame-ancestors` and HSTS headers don't. If that matters, use a host below.

### Other static hosts (Cloudflare Pages, Netlify)

```sh
npm ci && npm run build && cp deploy/_headers dist/
```

Upload `dist/`, point `reflect.jsip.uk` at it, enable HTTPS. `deploy/_headers` adds CSP with `frame-ancestors 'none'`, `nosniff`, `no-referrer`, a permissions policy, HSTS and cache rules (`sw.js` and `index.html` never cached long; hashed assets cached for a year).

Any host must serve `sw.js` from the app root with `Content-Type: text/javascript` and should send `Cache-Control: no-cache` for it.

### Sub-path fallback (less isolated)

```sh
REFLECT_BASE=/reflect/ npm run build
```

Then copy `dist/` to `reflect/` in `jsipuk.github.io`. Read [Why a separate origin](#why-a-separate-origin) first. Reflect's service worker only deletes caches named `reflect-shell-*`, so other jsip.uk apps' caches are safe.

### Updates

Each build gets a content-hash version. When a new version is live, the app shows "An update to Reflect is ready" with a Reload button. It never reloads by itself, and the button is disabled while a check-in has unsaved changes. Updates never touch IndexedDB.

---

## Install on iPhone

1. Open the final address in **Safari**.
2. Tap **Share** (or the ••• menu, then Share).
3. Tap **Add to Home Screen** (scroll down if needed).
4. If you see **Open as Web App**, leave it on.
5. Tap **Add**. Open Reflect from that icon from now on.

Menus differ between iOS versions. Reflect can't trigger install itself.

## Daily reminder (native Reminders)

Reflect v1 sends no notifications and asks for no notification permission. Use the Reminders app:

1. New reminder, title **Reflect – 30-second check-in** (Settings has a copy button).
2. Details (ⓘ) → Date and Time on → **17:25**.
3. Repeat → Custom → Weekly → **Mon–Fri** (some versions offer "Weekdays").
4. URL field: paste the app address (Settings → Copy address).
5. Done. When it fires, open Reflect from the Home Screen icon, check in, mark the reminder complete.

The time and days in Reflect's Settings only fill in these instructions. Changing them doesn't change your phone's reminder; the app says so on screen.

**Check once on your phone** whether tapping the reminder's link opens the Home Screen app or Safari. If Safari, use the icon instead, or you'll end up with two separate sets of data.

**Calendar alternative:** Settings → Prefer your calendar? → Download calendar event (.ics). It's a weekly event on your chosen days at your chosen time, `Europe/London` with BST/GMT rules. Open it and choose Add to Calendar.

**Shortcuts:** optional instructions in Settings. A Shortcuts notification opens Shortcuts, not Reflect, so it's the weakest option.

## Backup and restore

- **Back up (JSON):** every saved entry plus settings. Drafts only if you tick the box. Plain text; keep it private.
- **Spreadsheet (CSV):** one row per entry. Lists are JSON (`["interest","quiet_time"]`), `[]` means "Nothing significant", `["unsure"]` means "Not sure", a blank cell means unanswered. Dates are ISO `YYYY-MM-DD`. Cells that start with `= + - @` get a leading `'` so spreadsheets don't run them as formulas.
- **Restore:** Settings → Restore. Shows count, date range, new / identical / different. Choose Merge (with a rule for differing dates: keep this device's, use the backup's, or newest) or Replace everything (you type "replace"). One transaction: if any entry fails validation, nothing changes. Max 5 MB.

On iPhone, Back up opens the share sheet; choose **Save to Files**. Reflect can't confirm the file was saved, and says so.

## Assessment export

Settings → Prepare assessment export. Two formats:

- **Readable summary (Markdown):** coverage, ratings with denominators, factor counts, optional daily rows, uncertainties, and the line *"Self-reported observations, not verified work activity or clinical evidence."*
- **Data (JSON):** version, range, timezone, coverage, field definitions, rows, optional totals. No IDs, no timestamps.

Typed text (notes, "Other", short answers) is excluded until you tick the box under the live preview. You can also drop dates (days become "Day 1, Day 2…"). Nothing is sent anywhere; you pick where the file goes. Only share what you're authorised to share, and keep work details out of Reflect in the first place.

---

## What's in the check-in

Core (all optional, all start unanswered):

| Field | Scale / choices |
|---|---|
| Energy | 1 Very low · 3 Average · 5 Very high |
| Focus | 1 Very difficult · 3 Variable · 5 Very easy |
| Sense of achievement | 1 Very little · 3 Some · 5 Very strong |
| What helped you today? | 8 core chips, 7 more behind "More", Nothing significant, Not sure |
| What got in your way? | 9 core chips, 9 more behind "More", Nothing significant, Not sure |
| Day type | Workday · Day off · Leave · Mixed (blank = not specified) |

"A little more detail" (collapsed): what drew you in, what you put off (+ a few words each), whether you put off something you intended to start (+ reasons if yes), getting-started and stopping/switching difficulty, meeting load, best focus period, and a 1,000-character note.

Questionnaire version `1.0`. Defined in `src/lib/schema.ts`. Don't edit labels or options during the 10-workday baseline; any change must bump `QUESTIONNAIRE_VERSION`.

### Data rules

- `null` = unanswered. Never 0 or 3.
- Chips: `null` unanswered, `[]` "Nothing significant" (or "Nothing" for put-off), `["unsure"]` "Not sure". "Nothing" and "Not sure" clear other picks and vice versa.
- One entry per `reflectionDate` (local calendar date in the chosen IANA timezone, from `Intl`, never by slicing a UTC string). Edits update the entry and keep its `id`, `createdAt` and original timezone.
- Future dates are refused. Backfilled entries keep their real `createdAt` and show "Written later".
- Save needs at least one answer (a "Not sure" or a day type counts). The "Saved" state appears only after the IndexedDB transaction commits.
- Unsaved answers are kept as a separate draft per date, never mixed into History, Insights or exports.

## Insights

Last 7 days, last 28 days, this month, or custom; optional "only days marked Workday" (uses the explicit day type, never the weekday).

- Coverage, with days lacking a reflection shown neutrally.
- Per rating: average with "from N answers", blanks noted separately, a 1–5 distribution, and a day-by-day line with gaps (no zero fill). Each chart has a text table.
- Top helped / got-in-the-way factors as "count of answered".
- Compare days: one factor, with vs without, for each rating. Needs 5+ days in each group; always shows n; labelled exploratory.
- Optional 10-workday baseline: date-by-date coverage. No streaks.

No correlations, scores, predictions, rankings or advice.

---

## Project layout

```
reflect-src/
  index.html               app shell (CSP added at build)
  public/                  manifest, icons
  src/
    App.tsx                tabs, data loading, update notice
    components/            Today, History, Insights, Settings, export/import, controls
    lib/
      dates.ts             timezone-aware calendar maths
      schema.ts            questionnaire v1.0 (stable IDs)
      reflection.ts        types, normalising, runtime validation
      db.ts                IndexedDB store, migrations, transactions
      insights.ts          descriptive statistics
      exports.ts           backup, CSV, Markdown, assessment JSON, import planning
      ics.ts               calendar file
      files.ts             share sheet / download / copy
      sw-register.ts       service worker registration and updates
  build/                   Vite plugins: CSP, service worker generator
  tests/                   Vitest unit tests (synthetic data only)
  e2e/                     Playwright tests and a logging static server
  deploy/                  headers file, GitHub Pages workflow template
  scripts/make-icons.mjs   renders PNG icons from SVG
```

Adding a schema change later: add an `if (oldVersion < 2)` step in `upgradeDatabase` (`src/lib/db.ts`), bump `DB_VERSION`, never delete a store holding user data.

---

## Physical iPhone checklist

Browser automation isn't proof of iOS Safari behaviour. Tick these on your phone after deploying:

- [ ] Safari loads `https://reflect.jsip.uk/` with a padlock; Today opens straight away.
- [ ] Add to Home Screen shows the teal icon and the name "Reflect".
- [ ] Launch from the icon: no Safari bars; content clears the notch and home indicator.
- [ ] Tap Energy, Focus and a chip; Save. "Today's reflection saved" appears.
- [ ] Force-quit the app, reopen from the icon: saved state still there.
- [ ] Start an answer, switch apps, force-quit, reopen: "Unsaved answers … restored".
- [ ] Type a note with keyboard dictation; the tab bar hides while typing and Save stays reachable and isn't hidden by the keyboard.
- [ ] Change date opens the iOS date picker; future days are refused.
- [ ] Aeroplane mode, reopen from the icon: app loads; save works; reopen still shows it.
- [ ] Settings → Storage: note whether persistent storage was granted.
- [ ] Back up (JSON) → share sheet → Save to Files; the file opens in Files.
- [ ] Restore that file: preview shows "Already here and identical".
- [ ] Download the .ics; Calendar offers to add a weekday 17:25 event.
- [ ] Set the Reminders reminder; when it fires, tap its link. Note whether it opens the Home Screen app or Safari.
- [ ] Dark mode (Control Centre) and Larger Text (Settings → Accessibility) both look right.
- [ ] VoiceOver: ratings read as "Energy: 3, Average", chips announce selected/not selected.

---

## Known limitations

- **iOS storage:** Safari may clear website data after weeks without use; Home Screen apps are treated better but nothing is guaranteed. Lose the phone or delete the app and the data goes too. Back up.
- **Separate data per context:** Safari, the Home Screen app, other browsers and other devices each have their own data. No sync.
- **Reminder links:** may open Safari instead of the installed app, depending on iOS version. Not verified on a device.
- **No encryption at app level.** Browser storage relies on the device passcode. Other scripts on the same origin could read it (one more reason for the dedicated subdomain).
- **GitHub Pages headers:** no `frame-ancestors`, HSTS or custom cache headers there.
- **ICS for non-London timezones** uses the IANA name without a `VTIMEZONE` block. Apple and Google Calendar accept this; strict parsers may not.
- **Offline first visit** isn't possible; the app must load online once.
- **File saving:** browsers can't confirm a download or share-sheet save succeeded.
- **Not tested on:** physical iPhone, Safari/WebKit engine, Firefox, VoiceOver, Android. Tests ran in Chromium only.

## Decisions and assumptions

- **Day type sits in the core form** (after the two chip questions) rather than inside "A little more detail". The workday filter and baseline depend on it, and one optional tap is cheap. Still optional; never guessed from the weekday.
- **"Nothing significant" and "Not sure" appear on both chip questions.** The spec listed "Nothing significant" only for barriers, but asked for both specials on either list.
- **"What did you put off?" uses "Nothing"** as its none choice; "What drew you in?" has no none choice, per the spec.
- **"Not sure" counts as an answer** for enabling Save. It records a deliberate check-in.
- **Ratings 2 and 4 show "2 of 5" / "4 of 5"** rather than invented labels; only 1, 3 and 5 have anchors.
- **Means need 3 answers; comparisons need 5 per group.**
- **"Missed yesterday?" link:** shown only on a blank Today form when yesterday was Monday–Friday and has no entry. A quiet link, not a prompt.
- **Hand-written service worker** instead of Workbox: about 60 lines, and nothing else caches.
- **ESLint pinned at 10.16.0** to clear a moderate `minimatch` advisory in 10.1.0 (dev-only tool). `npm audit`: 0 vulnerabilities.

## Outstanding approvals

1. Create the `jsipuk/reflect` repository (or choose another host).
2. Add the `reflect` CNAME record in DNS.
3. Set the custom domain and enforce HTTPS.
4. First production deploy.

## Out of scope (v1)

Cloud sync, sign-in, push notifications, AI summaries, scoring or diagnosis, employer integrations, streaks or badges, multiple users, App Store packaging.
