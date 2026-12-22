# CounterThyme releases

| Version | GitHub reference | Planner assets |
| --- | --- | --- |
| v1.1.4 | `releases/counterthyme/v1.1.4` at `1926228095be46242c646d1ff3e5d8ed31ad852f` | `supper-club/` |
| v1.2.0 candidate | See the feature pull request | `counterthyme/v1.2.0/` plus the existing brand assets and base stylesheet |

The entry point is `counterthyme/index.html`. The old bookmark at `/supper-club/` opens the same planner. Both paths share the saved meal on the same origin. Each release keeps the asset URLs used by earlier documents so returning cooks can finish a session during a release change.

## Roll back v1.2.0 after an approved release

Create a branch from the current `main`. Restore just the previous entry point and submit that change for review. The commit ID identifies the exact release even if branch names change.

```sh
git fetch origin
git switch -c rollback/counterthyme-v1.1.4 origin/main
git restore --source=1926228095be46242c646d1ff3e5d8ed31ad852f -- counterthyme/index.html
git diff -- counterthyme/index.html
git add counterthyme/index.html
git commit -m "Restore the CounterThyme v1.1.4 entry point"
```

The owner approves the rollback pull request before merge. Keep the v1.2.0 assets when restoring the entry point. To roll forward, revert the rollback commit in another reviewed pull request.

v1.1.4 reads serving times, dishes, cooking minutes and notes. It schedules by cooking time alone. During a rollback, cooks should account for resting separately. v1.2.0 keeps a local copy of rest times by dish ID for the return to v1.2.0. If browser storage is full that extra copy can fail, so record important rest times before switching.

## Check the candidate

Pages serves the checked-in HTML, CSS, modules and fonts directly. Run these checks from the repository root with Python Playwright and Chromium installed. The rollback tests use the repository’s Git history.

```sh
node --check supper-club/app.js
for module in counterthyme/v1.2.0/*.js; do node --check "$module" || exit 1; done
python -B -m unittest discover -s .github/counterthyme-tests -v
sha256sum -c .github/counterthyme-tests/runtime-v1.2.0.sha256
```

For the next update, create a release reference at the known-good production commit, record its SHA here and use a new asset directory. Run the saved-meal upgrade and rollback tests before requesting approval for the new entry point.

## Owner checks

- On iPhone Safari, serve at 00:10 with dishes lasting 50m and 10m. Check 23:20 on the previous day and 00:00 on the serving day after dismissing the picker, rotating and reloading. Exercise the preset sheet with VoiceOver and the on-screen numeric keyboard.
- Recheck mobile performance on the candidate device. The previous build’s mobile Lighthouse LCP was 6.01s against the 2.5s target.
- Before enabling HTTPS enforcement, ask cooks using HTTP to copy their serving time, dishes and timings for re-entry. Browser storage is separate for HTTP and HTTPS. In GitHub Pages settings, confirm `jsip.uk` and enable **Enforce HTTPS**. Verify the first response from the HTTP apex, `www` and slashless planner addresses on an independent network. Each should return 301 or 308 to HTTPS.
