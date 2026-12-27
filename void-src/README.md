# VOID

The game at <https://playvoid.co.uk/>, served by the Cloudflare Worker `void`. Everything in `public/` is served as it is: no build step.

- `public/index.html` page, styles and the privacy panel
- `public/game.js` the game
- `public/counts.js` optional anonymous counts
- `src/worker.js` serves the files and records counts sent to `/api/events`

## Deploy

A push to GitHub doesn't update playvoid.co.uk. Deploy from `void-src/` with a Cloudflare API token in `CLOUDFLARE_API_TOKEN`:

```sh
node --test test/worker.test.mjs
npx wrangler@4 deploy
```

To go back a version, run `npx wrangler@4 rollback`. A redirect rule in the Cloudflare zone sends `www` to the main address.

## Analytics

`counts.js` loads Cloudflare Web Analytics and posts three action names to `/api/events`: `game_started`, `game_finished` and `score_shared`. The Worker writes them to the Analytics Engine dataset `void_events`. Scores and times are never sent. Counts run only on playvoid.co.uk, and stay off when the player turns them off, when the browser sends Global Privacy Control or when storage is unavailable. If you add an action, update the privacy text in `index.html` too.

Keep Cloudflare's automatic Web Analytics setup for the zone off: it injects its own script, which ignores the off switch.

## The old address

`jsip.uk/void` and `jsip.uk/m/void` forward here. Browsers keep storage separate for each domain, so the old page passes a player's best time along as `#best=<milliseconds>` and `game.js` keeps it if it's higher.
