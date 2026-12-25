# CounterThyme releases

| Version | GitHub reference | Planner assets |
| --- | --- | --- |
| v1.1.4 | `releases/counterthyme/v1.1.4` at `1926228095be46242c646d1ff3e5d8ed31ad852f` | `supper-club/` |
| v1.2.0 | `releases/counterthyme/v1.2.0` at `45fba7cfa01c7c30ff8b77faf6d8b0beb367d0f4` | `counterthyme/v1.2.0/` plus the existing brand assets and base stylesheet |
| v1.3.0 | `e402e18` | `counterthyme/v1.3.0/` plus the shared v1.2.0 modules and styles |
| v1.4.0 | First release on counterthyme.com | `counterthyme-src/public/v1.4.0/` plus the v1.3.0 and v1.2.0 modules and styles |

From v1.4.0 the planner lives at <https://counterthyme.com/>, served by the Cloudflare Worker `counterthyme`. Its files are in `counterthyme-src/public/`, with `index.html` as the entry point. `supper-club/` inside that folder holds the shared fonts, icons and base stylesheet; it keeps its name because earlier releases ask for it there. The old pages at `jsip.uk/counterthyme/` and `jsip.uk/supper-club/` forward to the new address. Meals saved at the old address don't carry over, because browsers keep storage separate for each domain.

Paths in the v1.1.4 to v1.3.0 rows are from before the move.

## Deploy

A push to GitHub doesn't update counterthyme.com. Deploy from `counterthyme-src/` with a Cloudflare API token in `CLOUDFLARE_API_TOKEN`:

```sh
npx wrangler@4 deploy
```

To go back a version, run `npx wrangler@4 rollback`.

`counterthyme.com` is set in `wrangler.jsonc`. A redirect rule in the Cloudflare zone sends `www` to it.

## Analytics

`v1.4.0/privacy.js` loads Cloudflare Web Analytics and posts four action names to `/api/events`: `meal_started`, `dish_added`, `preset_loaded` and `cooking_started`. `src/worker.js` writes them to the Analytics Engine dataset `counterthyme_events`. Nothing about the meal is sent. Counts run only on counterthyme.com, and stay off when the cook turns them off, when the browser sends Global Privacy Control or when storage is unavailable. If you add an action, update the privacy text in `index.html` too.

Keep Cloudflare's automatic Web Analytics setup for the zone off. It injects its own script, which ignores the off switch. The page's content security policy blocks it as a second guard.

## Contact and tips

"Questions or feedback" in the privacy panel opens an email to `hello@counterthyme.com`. Cloudflare Email Routing forwards it to the owner's inbox, and it only receives mail. The owner wants contact kept low-key, so the address isn't written on the page. Cloudflare's email obfuscation also hides it from scrapers in the live HTML, so that page differs slightly from `index.html`.

The footer's Ko-fi link is a plain link. Nothing loads from Ko-fi until someone follows it.

## Roll back v1.3.0 to v1.2.0 (before the move)

Create a branch from the current `main`. Restore just the previous entry point and submit that change for review. The commit ID identifies the exact release even if branch names change.

```sh
git fetch origin
git switch -c rollback/counterthyme-v1.2.0 origin/main
git restore --source=45fba7cfa01c7c30ff8b77faf6d8b0beb367d0f4 -- counterthyme/index.html
git diff -- counterthyme/index.html
git add counterthyme/index.html
git commit -m "Restore the CounterThyme v1.2.0 entry point"
```

The owner approves the rollback pull request before merge. Keep the versioned assets when restoring the entry point. To roll forward, revert the rollback commit in another reviewed pull request.

v1.2.0 still schedules cooking and resting. v1.3.0 also saves a local backup of the extra steps and manual ticks by dish ID. On rolling forward, only dishes that still exist regain their checklists. If storage is full, the backup may be unavailable. Copy important steps before switching versions in that case.

v1.1.4 reads serving times, dishes, cooking minutes and notes. It schedules by cooking time alone. During a rollback, cooks should account for resting separately. v1.2.0 keeps a local copy of rest times by dish ID for the return to v1.2.0. If browser storage is full that extra copy can fail, so record important rest times before switching.

## Check the candidate

The Worker serves the checked-in HTML, CSS, modules and fonts directly. Run these checks from the repository root with Python Playwright and Chromium installed. The rollback tests use the repository’s Git history.

```sh
for module in counterthyme-src/public/v1.*/*.js; do node --check "$module" || exit 1; done
node --test 'counterthyme-src/test/*.test.mjs'
python -B -m unittest discover -s .github/counterthyme-tests -v
sha256sum -c .github/counterthyme-tests/runtime-v1.4.0.sha256
```

For the next update, create a release reference at the known-good production commit, record its SHA here and use a new asset directory. Run the saved-meal upgrade and rollback tests before requesting approval for the new entry point.

## Owner checks

- On iPhone Safari, serve at 00:10 with dishes lasting 50m and 10m. Check 23:20 on the previous day and 00:00 on the serving day after dismissing the picker, rotating and reloading. Exercise the preset sheet with VoiceOver and the on-screen numeric keyboard.
- Recheck mobile performance on the candidate device. The previous build’s mobile Lighthouse LCP was 6.01s against the 2.5s target.
