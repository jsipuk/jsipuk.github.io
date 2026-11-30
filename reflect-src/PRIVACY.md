# Reflect privacy note

**Short version:** your answers stay on your device. Nothing is uploaded, tracked or analysed by anyone but you.

## What Reflect stores

- Your check-ins, unsaved drafts and settings, in the browser's IndexedDB storage (database `reflect`) on this device and in this browser only.
- The Cache API holds the app's own files (HTML, JavaScript, CSS, icons) for offline use. Never your answers.

## What Reflect does not do

- No account, login, server, database service or backend.
- No analytics, telemetry, ads, third-party scripts, remote fonts or AI calls.
- No background sync, push notifications or automatic upload of any kind.
- No access to your calendar, contacts, microphone, location, work accounts or messages.
- Answers never appear in URLs, request bodies, logs or caches. The automated tests check this.

## What the website host sees

Ordinary requests for the app's files (like any website): your IP address, browser type and the file requested. Never your answers.

## Exports

Backups, CSV and assessment exports are plain text files you create on purpose. Once you share or save one, it's outside Reflect's control. Assessment exports leave out typed text by default; you choose whether to add it after seeing a preview.

## Limits, honestly

- Browser storage isn't encrypted by Reflect. Protect the device with a passcode.
- iOS can clear website data that hasn't been used for a while, and data is lost with the device or if you remove the app. Back up.
- Code from the same web origin could read Reflect's storage. That's why the recommended address is its own subdomain (`reflect.jsip.uk`) rather than a path on `jsip.uk`.
- If the site's code were changed by whoever controls the deployment, that code would run with access to the stored data. Keep control of the repository and hosting account.

## Not a clinical or workplace tool

Reflect is a personal self-report diary. It doesn't diagnose, score, rank or advise. Keep names, customer details and confidential work information out of it.

## Deleting data

- One day: History → pick the day → Delete.
- Everything: Settings → Delete all data (type "delete" to confirm). This can't be undone. Exported files aren't affected.
- Removing the Home Screen app or clearing Safari website data also removes it.
