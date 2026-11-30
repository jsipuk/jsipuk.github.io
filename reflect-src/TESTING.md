# Reflect test record

Run on 30 November 2026 in a Linux cloud container: Node 22.23.5, Chromium (Playwright 1.63.0) at a 390 × 844 viewport with touch and mobile emulation, timezone Europe/London. All test data is synthetic.

## Results

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass, 0 errors |
| Lint | `npm run lint` | Pass, 0 errors, 0 warnings |
| Unit tests | `npm test` | **69 passed**, 0 failed (6 files) |
| Production build | `npm run build` | Pass. JS 314 KB (96 KB gzip), CSS 14 KB (4 KB gzip) |
| Sub-path build | `REFLECT_BASE=/reflect/ vite build` | Pass; all asset links prefixed `/reflect/` |
| Invalid base | `REFLECT_BASE=reflect vite build` | Fails with a clear message, as intended |
| Browser tests | `npm run test:e2e` | **24 passed**, 0 failed |
| Flakiness check | `playwright test --repeat-each=3` | **72 passed**, 0 failed, 0 flaky |
| Preview server | `npm run preview` | Serves `/` and `/sw.js` (200) |
| Dev server | `npm run dev` | Serves `/` (200) |
| Dependency audit | `npm audit` | 0 vulnerabilities |
| Bundle scan | grep built JS | No third-party URLs fetched; one `fetch` is Vite's same-origin module-preload polyfill |

## Unit tests (Vitest, `tests/`)

- **Dates** (`dates.test.ts`): London date at UTC midnight; BST start (29 Mar 2026) and end (25 Oct 2026); Tokyo and New York around midnight; leap day 2028; month and year boundaries; Monday-start weeks and month grid; future-date refusal per timezone; backfill detection.
- **Answers** (`reflection.test.ts`): everything starts `null`; meaningful-answer rule; chip toggling with "Nothing significant" / "Not sure" exclusivity; text trimming and dependent-field clearing; `id` / `createdAt` / timezone kept on edit; 14 kinds of invalid record rejected, unknown keys and `__proto__` stripped.
- **Storage** (`db.test.ts`, fake-indexeddb): one entry per date; edit updates in place; overwrite conflict detected; draft removed in the same transaction as save; invalid writes refused; all-or-nothing import; replace import; delete one / delete all; reopening keeps data; unreadable records skipped and left in place; default settings 17:25 Mon–Fri, Europe/London.
- **Insights** (`insights.test.ts`): denominators exclude blanks; none / unsure / unanswered separated; coverage counts missing days neutrally; workday filter uses explicit day type; trend gaps stay `null`; comparisons need 5 per group and skip unsure/blank; baseline stops at 10 workday entries.
- **Exports** (`exports.test.ts`): backup round trip with no duplicates; drafts only when asked; conflict planning and three merge rules; 9 bad backups rejected (bad JSON, wrong format, assessment file, future version, script in a rating, duplicate dates, prototype pollution, over 5 MB); CSV formula neutralising, quoting, Unicode, BOM, CRLF, nulls empty; Markdown and assessment JSON exclude typed text, IDs and timestamps by default; dates can be omitted; text included only when chosen and escaped.
- **Calendar file** (`ics.test.ts`): Mon–Fri 17:25 `Europe/London` with BST/GMT rules; first date lands on a chosen weekday; 75-octet folding without splitting multi-byte characters; text escaping; empty day list refused.

## Browser tests (Playwright, `e2e/`)

Run against the production build through a logging static server.

- **Check-in:** opens straight to Today, nothing pre-selected, Save disabled, nothing written; tap → save → "Today's reflection saved" → reload keeps it → edit updates the same record (createdAt ≠ updatedAt); rating clear by re-tap and by Clear; chip exclusivity; "More" and "Other" text; draft survives reload, marked unsaved, not in the database, discard works; backfill shows "Written later"; future date refused; simulated quota error shows "Not saved" and keeps answers.
- **History and exports:** calendar → detail → edit → delete with confirm dialog; JSON backup and CSV download; delete-all needs typed "delete"; restore round trip including settings; second restore finds 2 identical and writes nothing; malicious and non-JSON imports rejected with data untouched; assessment preview excludes the note until ticked; .ics has the weekday rule and London timezone; Insights shows "Not enough reflections yet" with one entry.
- **PWA and privacy:** after first load, offline reload works, offline save works, reopen shows it; Cache API holds only `reflect-shell-*` app files; every request is same-origin GET with no answer text in URL or body (checked in the browser and in the server log); no CSP violations; manifest fields and all four icons served; **update flow:** a changed `sw.js` shows the update bar, Reload is disabled while a check-in is unsaved, after reload the saved entry and another app's cache survive and the old Reflect cache is deleted.
- **Layout and accessibility:** no horizontal scroll on all four tabs at 320, 375, 390 and 430 px; Save sits above the tab bar and is at least 44 px tall; every visible button, chip and rating is at least 44 × 44 px; keyboard-only answer and save with a visible focus outline; selected ratings underlined and selected chips show a check icon (not colour alone); dark mode with reduced motion renders.

## Bugs found and fixed during testing

1. Semicolons in calendar text weren't escaped (caught by lint).
2. Service worker never registered when React mounted after the page `load` event.
3. Tapping Save straight after typing shifted the layout mid-tap (tab bar reappearing), so the tap missed. Fixed by delaying the layout change.
4. Backup comparison treated identical entries as different because of key order.
5. Service-worker asset list injected into a comment instead of the code.
6. Restoring settings from a backup didn't refresh the app's in-memory settings, so the next settings change would have overwritten them. Now covered by the round-trip browser test.

## Manual visual review

Screenshots checked at 390 px (light and dark) and 320 px for Today, saved state, History, Insights (with 20 synthetic entries) and Settings. The save bar was tightened to one row at 320 px after review.

## Not tested

- A physical iPhone, iOS Safari or the WebKit engine; Home Screen install; Reminders link behaviour; share sheet; iOS storage eviction. See the checklist in the README.
- Firefox, Android, screen readers (VoiceOver, TalkBack).
- Importing the .ics into a real calendar app.
- A real deployment (HTTPS, custom domain, headers).
