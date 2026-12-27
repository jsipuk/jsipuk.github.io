# Lowbridge After Dark

A single-player, top-down iPhone game set in a British river town. You work the night shift as a courier. The roads belong to rival crews. Some of the things living beside them will ride with you.

**Status** • Chapter one, Riverside, is complete: three shifts from the first phone call to the flood, a boss contest, three companions, the Daily Round (the same eight doors for everyone, each day), free play, an original generated score and an ending. Unit tests and scripted browser runs pass. First released to https://jsip.uk/lowbridge/ on 26 December 2026. Still to do on a real iPhone: the offline and Home Screen checks; see the [build board](docs/05-build-board.md).

## Run it

Needs Node 22.18 or later (`.nvmrc` says 22) and npm. Run everything from this folder.

| Step | Command | Open |
| --- | --- | --- |
| Install | `npm ci` | |
| Play while editing | `npm run dev` | http://localhost:5173/lowbridge/ |
| Checks | `npm run typecheck && npm test` | |
| Production build | `npm run build` | writes `dist/` |
| Preview the build | `npm run preview` | http://localhost:4173/lowbridge/ |
| Phone on the same Wi-Fi | `npm run preview:lan` | the `Network:` address it prints, plus `/lowbridge/` |
| Browser play-through | `node scripts/smoke.mjs` while the preview runs | needs Playwright and Chromium; `SMOKE_ONLY=shift,offline` runs a subset, `SMOKE_JOBS=2` sets how many run side by side |
| claude.ai test page | `node scripts/test-page/build.mjs <out-dir>` after a build | publish `index.html` with its `assets/` bundle, capabilities `{db: {}, user: {}}` |
| Storage failure test | open the preview with `?failsave=1` | saving is switched off for that tab |

`npm run build` does not touch the live site. Releasing is a separate step that needs the owner's say-so:

1. `npm run release` checks, builds and says what would change. `npm run release -- --write` copies the build into the repository's `/lowbridge/` folder and adds the home page card.
2. Review `git diff`, commit, and merge to `main`. GitHub Pages does the rest.
3. Open https://jsip.uk/lowbridge/ on a phone and run A11 (offline) from [the playtests](docs/06-playtests.md).

`node scripts/share-image.mjs` redraws the link preview and icons from the title art (preview server running).

The 30-second trailer is made from the released game in `/lowbridge/`, one frame at a time, so it's smooth on any machine. The story, cut, captions and the web address on the end screen (`LINK`) are in [scripts/trailer/edit.js](scripts/trailer/edit.js); what each clip shows is in [clips.mjs](scripts/trailer/clips.mjs). It needs ffmpeg, Playwright and about 1 GB of space outside the repository:

1. `node scripts/trailer/record.mjs <dir> <clip>` for each clip.
2. `node scripts/trailer/cut.mjs <dir> frames 0 1800`, then `sound`, then `encode trailer.mp4`.

**Keyboard:** WASD or arrows walk. In the van with the default steering they're the way to go on the screen, and pressing away from where it faces reverses it. Space brakes then reverses, B boosts where the van has it, H is the horn, E or Enter does the action on the amber button, Esc pauses, M mutes. 1, 2 and 3 switch steering: One thumb (A), Wheel (D) and Point (C). In Wheel, left and right turn the van and up and down are the pedals. In Point, the arrows set where the van should face on the screen and Shift is Go. A read-only `window.lowbridge.snapshot()` reports state for agents, and a `lowbridge:lap` window event fires when a lap is logged.

## Start in Codex or Claude Code

1. Extract the ZIP. Open the extracted folder as a new project, or bring its planning files into a new game directory in your existing website repository. Preserve any existing root instructions. (Done: this pack lives in `jsipuk.github.io/lowbridge-src/`.)
2. Paste the prompt below. It applies equally to a fresh repository or an existing site.
3. The first delivery is a locally playable steering test. Use the physical-phone test before committing to final controls.

> Read AGENTS.md, docs/01-game-design.md, docs/02-first-shift.md and docs/05-build-board.md. Inspect the repository and implement milestone M0 only. Produce a playable top-down block with touch and keyboard controls, a van to enter and exit, a parking bay and a ringing phone to answer. Include both steering presets in the test build. Run the available checks and build. Tell me the exact launch command, preview path and two-minute iPhone test. Record what you verified and which physical-device checks remain.

## Read in this order

| File | Use it for |
| --- | --- |
| [Game plan](lowbridge-game-plan.pdf) | Four-page illustrated overview for John or a collaborator. |
| [Game design](docs/01-game-design.md) | Session lengths, control feel, creatures, crews, rules and art direction. |
| [The first shift](docs/02-first-shift.md) | First job, district layout, branching outcomes, optional pursuit and first 20–30 minutes. |
| [Campaign](docs/03-campaign.md) | Nine shifts, three districts, optional collecting and how progress lasts across weeks. |
| [Technical plan](docs/04-technical-plan.md) | Stack, map/content boundaries, save contract, offline support, deployment and sources. |
| [Build board](docs/05-build-board.md) | Milestones, task IDs, dependencies and acceptance gates. |
| [Playtests](docs/06-playtests.md) | Device, branch, interruption and real-player tests. |
| [First-job fixture](fixtures/riverside-first-job.json) | Canonical IDs, route graph, checkpoints and outcomes. A design fixture for implementation. |

**Agreed direction:** Lowbridge, iPhone first, short play and longer sessions, progress that carries across weeks. **Proposed defaults:** landscape driving, a finite single-player campaign, offline local saves and a static build at `/lowbridge/`. The map sizes, content budget and timing targets can change after playtests.

The original concept brief has been incorporated. No previous chat, paid service, game assets or production access is required to start M0.
