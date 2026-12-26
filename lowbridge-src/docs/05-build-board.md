# Build board

Start with M0. Each milestone produces something a person can play. Physical iPhone checks are explicit design evidence; if only a desktop environment is available, deliver the working preview and mark the device gate pending. Record decisions in this board as evidence arrives.

| Release | Player gets | Scope boundary |
| --- | --- | --- |
| M0 • Handling test | Walk, drive, park, exit, answer a phone. | One junction and one parking bay. |
| M1 • Five-minute demo | Deliver the battery by either route, optionally recruit Clatterjack, see a different ending and resume. | One job, one pursuit, two named crews. |
| M2 • One whole shift | Join the calls into a 20–30 minute case, break between beats, take short jobs and play offline. | Riverside shift 1. Enable backup before inviting longer play. |
| M3 • Complete Riverside | Three shifts, a captain, three species and a permanent road into the next district. | One complete district with a seven-day return test. |
| M4 • Campaign | Brickworks and High Locks, final choice, free roam and multi-week test. | Release candidate for the proposed website. |

## Work in dependency order

| Ticket | After | Deliver | Verify |
| --- | --- | --- | --- |
| T01 | Start | Inspect repo, choose an isolated game directory, lock dependencies, add dev/typecheck/build scripts and load an empty street at the intended base. | Fresh install, clean typecheck and production preview load. Record exact commands. |
| T02 | T01 | Draw the walking block, kerbs, phone and parking bay. Add camera, on-foot input and an “Answer” interaction. | Keyboard and touch take a player from pavement to phone, with a visible and captioned response. |
| T03 | T02 | Add one van, enter/exit, collision, brake/reverse and both steering presets. Clear held input on interruptions. | Drive the same lap with each preset; two simultaneous thumb inputs work; park and get out safely. **M0.** |
| T04 | T03 | Expand the block using the fixture, including the closed yard, ring road and both destinations. | Reach both destinations by the ring road with the shutter shut. |
| T05 | T04 | Implement the Q01 rules and durable transaction, scene updates and return summary for both handovers. | Fresh runs for both choices and a double-tap/reload give one receipt, the right street state and the right next call. |
| T06 | T05 | Implement creature interaction, one roster entry and persistent shutter collision. | Can skip, leave, resume, recruit and open. Route stays open on reload. |
| T07 | T05 | Add express car, readable pursuit, escape/recovery and parking/handovers while heat is clear. | Battery and both recipients remain available after capture. |
| T08 | T06, T07 | Test both endings with the recruit skipped and obtained, plus interrupts; tune opening pace. | Short-session gate below and the M1 tests pass. **M1.** |
| T09 | T08 | Ship both Q02 branches, Q03, Q04 and shift close. Persist the next lead between calls. | Both routes reach the close. One continuous run and one split run earn equivalent progress for the same choices. |
| T10 | T08 | Add two quick-job formats and a compact dispatch board with Park/Continue and duration estimates. | Can finish a quick job between story calls and return to the correct beat. |
| T11 | T08 | Add scoped offline assets, export/import, backup recovery and staged-update handling. | Offline cold relaunch, export round trip and save-compatibility checks pass in Safari and Home Screen. |
| T12 | T09, T10, T11 | Test the full shift in real sessions and split sessions; trim dead travel and improve clues. | Longer-session gate below passes. **M2.** |
| T13 | T12 | Build Riverside shifts 2–3, Reedling, team selection, mastery, trust recovery and the first captain contest. | Both crews can be reconciled. The starter can win. Earn the first mark and open the goods road. |
| T14 | T13 | Tune district pacing and run the seven-day return test with backup enabled. | Returning testers can name their next goal and finish an activity from their existing save. **M3.** |
| T15 | T14 | Author Brickworks shifts 4–6, its three species, quick jobs, captain and crossing outcome. | A complete second district runs on an existing Riverside save for either initial battery choice. |
| T16 | T15 | Author High Locks shifts 7–9, its three species, quick jobs, captain, finale and epilogue. | Both finale operators reachable; optional guide entries remain attainable afterwards. |
| T17 | T16 | Run multi-week tests, exercise upgrades/rollback in preview, fix device or progression blockers and package the static build. | Production-candidate gate below. **M4.** |

## Gates and decision rules

- **M0, controls.** Three people try a lap, park, exit and answer the phone on iPhone. At least two complete it without coaching. Record the preferred scheme, overshot junctions and thumb occlusion. If both schemes fail, tune camera and braking before drawing the district.
- **M1, quick play.** In five fresh tests aim for four direct-route players to reach a handover within five minutes without coaching (offer the curious route separately). Ask what changed in town. If the player only remembers the waypoint, improve the handover and street response.
- **M2, a longer session.** Try three first-time shift runs and one five-part split run. Aim for two of the three to finish within 20–30 minutes and describe how the battery choice led to the final call. Reward state must match across equivalent split and continuous runs. Shorten travel or improve the mystery if that link is lost.
- **M3, the return.** Invite three testers back roughly a week later. Aim for two to resume independently within 30 seconds and choose a meaningful next activity. Record any save loss separately as a defect.
- **M4, production candidate.** Play both campaign paths, test a save from the previous candidate, complete the device and offline checks, and run an optional four-week playtest. Collect the activity chosen and where players actually stopped. Fix data loss, inaccessible endings and broken routes before publication. Select a release path after confirming the actual site setup.

## Next prompt after M0

Use this pattern at each handoff: “Read the build board and previous test results. Implement milestone M1, T04–T08, keeping both battery outcomes and the optional creature route. Run the relevant checks. Return a playable preview with the actual commands, results and device checks still to do.” Substitute the desired milestone and ticket range for subsequent releases.

## M0 record • handling test (T01–T03)

Built 21 November 2026 in `jsipuk.github.io/lowbridge-src/`, beside the site's other `*-src` apps. Physical iPhone gate: **pending**. Nothing below was run on a phone.

### Decisions where the build differs from or fills in the spec

| Area | Chosen behaviour | Reason |
| --- | --- | --- |
| Location | Source in `lowbridge-src/`; `npm run build` writes `lowbridge-src/dist/` with base `/lowbridge/`. | Matches the repository's `merge-life-src`, `tcg-src` pattern. Copying `dist/` to `/lowbridge/` would publish it on jsip.uk, so that stays a separate release step. |
| Tests | Node's built-in runner (`node --test`, type stripping) instead of Vitest. Node 22.18 or later. | npm 10.9 crashes resolving Vitest 4 and 5 peer dependencies (`Cannot read properties of null (reading 'edgesOut')`). `tcg-src` already uses `node --test`. |
| Pinned stack | Phaser 4.2.1, Vite 8.3.6, TypeScript 5.9.3, @types/node 22.19.1. Exact versions, lockfile committed. | Spec baseline for Phaser; Vite and TypeScript versions already used elsewhere in the repository. |
| M0 block | A loop in the fixture's 72 × 48 frame: Depot Lane (x 9), Station Road (y 30), **Ticket Street** (x 34) and **Back Lane** (y 44). Station Road ends at a "closed" barrier at x 40, where T04's ring road continues. | T03 asks to drive "the same lap". The fixture has no loop near the depot, so M0 adds two back streets. No fixture connection is removed; Ticket Street sits on the yard_out/merge column. T04 can keep or drop them. |
| Landmarks | Depot and forecourt west of Depot Lane. Ticket office on the south side of Station Road. A shut builders' yard gate north of Station Road at x 20–24, where T04's yard road leaves ticket_office (22,30). | Keeps x 22 north of Station Road clear for the yard road and shutter. |
| Bay and phone | Bay on the northbound (left-hand) kerb of Depot Lane; payphone on the pavement beside its north end. | Fixture puts the payphone at the depot. The lap ends where it started: park, get out, answer. |
| Phone | Rings at spawn, as in Q01. Answering early plays Mo's line. It rings again once you park after a lap; answering then logs the lap. | Both "answer first" and "ignore it" stay valid, and each preset run still ends on answering. |
| Pad preset (A) | The van moves towards the thumb. Ahead or to the side: it steers to face that way (full lock at 26° off), easing throttle on sharp turns. Pulled back more than about 115° from its facing: it brakes in a straight line, then reverses with the rear swinging towards the thumb, and stays in reverse until the thumb is back within about 80°. Release rolls to a stop. The Brake/Reverse button still works, with the same rear-towards-thumb steering. | Same physics as B; only the input mapping differs. Pull-back reverse added on 21 November after the first phone session found the pad plus a separate reverse button tricky. |
| Wheel preset (B), retired | Left/Right steer buttons, Go, separate Brake/Reverse. Removed from the game on 22 November. | The owner liked its Go and Brake but not the big Left/Right buttons; steering C keeps the pedals with a pad instead. Older lap logs show it as "B · Wheel and pedals (retired)". |
| Third preset (C, "Pad and pedals") | Thumb pad on the left (label "Steer") always says which way the front of the van should point, going forwards or backwards. Go on the right only drives forwards; pointing behind with Go swings the van round. Brake/Reverse is the only way back and reverses straight with the pad idle. Keyboard: arrows point, Shift is Go, Space reverses, 3 selects it. | Owner liked B's pedals but not its big Left/Right buttons, and asked for a direction pad on the left with Go on the right. Added beside A and B, not replacing B, so lap records stay comparable. The first version also reversed on Go with the pad pulled back; the owner found the forward/back rules counterintuitive, so C now has one rule per control. |
| Stopping near points of interest | Rolling drag doubles within 56 px of the bay. | "Short stopping distance near points of interest." |
| Kerbs | Pavements are drivable but cap the van at 80 px/s. Buildings, lamp posts, the phone box and the barrier are solid. | Readable bumps without trapping the van. |
| Getting out | Allowed below 14 px/s. Tries the driver's door (right, right-hand drive), the left door, a longer step to the kerb, then rear and front, preferring pavement. | "Exit only when slow and a walkable exit point exists." |
| Interruptions | Blur, hidden page and pagehide clear held input and pause. Orientation change clears held input. A key held through an interruption must be pressed again. | A01 and the two-minute test. |
| Time | Fixed 1/60 s step; a frame counts at most 0.1 s; accumulated time resets on resume. | No giant step after backgrounding. |
| Job arrow | While driving, the arrow points at the next junction along the roads (shortest way round), or straight at the target when it is on the same road. Built from the roads' overlaps in `src/rules/route.ts`. | The spec asks for "an arrow towards its street junction". The first build pointed straight at the target, which on Station Road meant through the ticket office; the owner's only bump on 4100c9d was that wall. |
| Courier look | Seen from above: jacket shoulders with a reflective band, head a little forward. Walking steps a light trainer out in front and swings the opposite hand forward, timed by distance walked, so it stands still when you do. Jacket colour is a menu setting: Hi-vis amber (default), Canal teal, Post-box red, Cream, Night blue, each named beside its swatch. | Owner asked to see the courier walk, with legs poking out in front, arms optional depending on pixel detail, and a colour option. Hands are kept small; remove them if they read as clutter on the phone. |
| Steering choice | Settings offer C (default) and A. | Owner, 22 November: keep both as options; slightly prefers C, final call depends on real missions. |
| Steering, 26 December | **A, "One thumb", is the default, with the pad under the right thumb.** D ("Wheel") and C ("Point") stay as options, and Menu → Thumb pad swaps the sides. D was the default for one build that morning. See the two steering records under M3. | Owner, after trying all three in one sitting: "One thumb I felt was better I think. Though perhaps switch brake/dpad (pad on right thumb?) or offer it as an option in the settings." |
| Camera | North-up. Zoom shows about 26 tiles across and at least 14 tiles top to bottom (1.74× on an 844 × 390 iPhone, 3× cap on desktop). Look-ahead is 0.6 s of travel, capped at 28% of the view. Bounds extend 10 tiles past the block so the courier stays mid-screen, clear of the thumb controls. | First screenshot showed the pad covering the van at the map edge. |
| Storage | Steering, sound, reduced motion and a lap log in `localStorage`, guarded. | Convenience only. Story saves go to IndexedDB in M1. |
| Playtest capture | The game sends nothing anywhere. It fires a `lowbridge:lap` DOM event when a lap is logged, including what each bump hit and its tile (`hits`). Only the private claude.ai test page listens for it, saving each lap and any page error (with build ID, screen size and browser) to that page's own store for Claude to read. | Requested by the owner so remote phone sessions can be reviewed. The technical plan's no-telemetry rule still holds for the jsip.uk build. |
| Rendering | Canvas-drawn placeholder art at 2×; device pixel ratio capped at 2. | Crisp on iPhone without rendering 3× pixels. |

### Van tune (src/rules/vehicle.ts)

Top speed 110 px/s (6.9 tiles/s), reverse 45, pavement 60, accel 150 px/s², brake 460, coast 115 (240 near the bay), turning radius 24 px + 0.26 × speed, yaw cap 3 rad/s. From top speed the brake stops in about 13 px; coasting takes about 50 px. First tune was 150 top speed and 200 accel; slowed on 22 November after the owner asked for "a bit slower".

**Speed boost (owner idea, not built).** "Have a boost during some missions." The spec already gives M1 a quicker express car with a wider turning circle that draws the patrol. Consider that the boost, or a short boost tied to pursuit jobs, when building T07.

### Evidence

| Check | Result | Environment |
| --- | --- | --- |
| Fresh `npm ci`, `npm run typecheck`, `npm test`, `npm run build` | Pass. 37 of 37 tests: full scripted laps with C and A, and a sweep from over 500 road positions showing the job arrow never points through a building. JS about 370 KB gzipped (budget 5 MB). | Linux container, Node 22.23.5, npm 10.9.9 |
| Rules: both presets complete the lap, park, get out on the pavement and answer (scripted, no rendering) | Pass, no bumps | `npm test` |
| Preview at `/lowbridge/` loads with no page errors | Pass | Headless Chromium (Playwright 1.63), 844 × 390 |
| Keyboard lap in the browser | Steering C: walk, get in, lap, park, get out, answer, lap logged; 32 s, 0 bumps. Steering A: drove north, let go and rolled to a stop, pulled back and reversed, reversed on Brake, got out. Steering C short check: pointing alone stays put, Go drives. | `scripts/smoke-m0.mjs` (retired in M1; in git history) |
| Hold a key, lose focus, resume with the key still down | Pass. Paused on blur; 0 px of movement after resume until a fresh press. | `scripts/smoke-m0.mjs` (retired in M1; in git history) |
| First phone session (owner) | "Felt smooth." Pad steering with the separate reverse button was tricky, which led to pull-back reverse. | iPhone, inside the private claude.ai page, not standalone Safari. Device and iOS version not recorded. |
| Fifth phone session (owner), slower van | C: 0:17 with no bumps, then 0:27 with 1 ("wall at 23,34", the ticket office front). A: 0:34, no bumps. Owner slightly prefers C; keep A as an option. | Same iPhone and Claude app, build 4100c9d. |
| Fourth phone session (owner), first steering C | Two laps: 0:45 with 3 bumps, 0:31 with 2. Still "a bit tricky"; forward/back and Go/reverse felt counterintuitive; asked for a slower van. Led to the slower tune, the simpler C and bump logging. | Same iPhone and Claude app. Lamps already moved for these laps. |
| Third phone session (owner), steering B | Two laps: 0:41 with 3 bumps, then 0:17 with no bumps (fastest so far). Liked the pedals, not the big Left/Right buttons. Led to steering C. | Same iPhone and Claude app as above. |
| Second phone session (owner), pull-back reverse | Two full laps logged with steering A: 28 s and 36 s, 2 bumps each, no page errors. | iPhone, iOS 18.7, inside the Claude app at 750 × 324. Captured automatically. |
| Two thumbs at once, rotation, standalone Safari, Home Screen | **Not run.** | |
| M0 gate: three people, iPhone, lap/park/exit/answer, preferred scheme | **Pending** | |

### Known issues and things to watch on the phone

- Lamp posts and the phone box caused every bump in the owner's steering-A laps (lamps were 3 px from the kerb, the phone box 10 px from the bay). Fixed in build after c16a8ce: lamps moved to the back of the pavement, phone box moved 8 px further from the bay. Laps before and after this change are not directly comparable.
- Pull-back reverse is new; the owner rated it better than the separate button. With other testers, check that nobody triggers it by accident when swinging round a corner.
- Keyboard in the pad preset gives eight directions only. A diagonal means "turn 45°", so a scripted driver weaved on straights and overshot corners. Touch is analogue and the rules tests lap cleanly with it, but watch for overshot junctions in the pad preset.
- Turning late into a wall with the pad preset scrapes along it; pulling back or Brake/Reverse backs out. Note whether testers find that without coaching.
- Look-ahead and zoom were tuned on desktop emulation. Check on the phone that the next junction is visible before you reach it.
- Each iPhone tap on Get in, Get out and Answer fires on release. Check it feels immediate while the other thumb holds the pad.
- Audio is synthesised and quiet. Starts only after the Start tap.

### Placeholder call

Answering the payphone always plays Mo's opening line and changes nothing else. That is deliberate for M0. In M1 (T05) answering accepts Q01: the battery enters custody, the quay is marked, and Nell's counteroffer fires on leaving the depot.

### M0 gate status

The owner has completed laps with every scheme on a physical iPhone, but inside the Claude app rather than standalone Safari, and alone. Preferred scheme so far: C, with A kept as an option. Still to do for the formal gate: three people, Safari, without coaching.

### Next ticket

T04: expand the block from the fixture (closed yard, ring road, quay and market), after the M0 phone gate records a preferred steering scheme.

## M1 record • five-minute demo (T04–T08)

Built 22 November 2026, autonomously, on the C and A steering chosen in M0. Every check below ran in the Linux container (Node 22.23.5, headless Chromium via Playwright 1.63). **No M1 check has run on a phone or with a person yet.**

### Decisions where the build differs from or fills in the spec

| Area | Chosen behaviour | Reason |
| --- | --- | --- |
| Node positions | Connections match the fixture; four nodes moved: ring_north (61,12→16), merge (34,12→16), yard_in and yard_out (y 20→23), fork, quay and market (y 7→6). | Five-tile roads need pavement and a building row between them. At the fixture's y 7 and y 12 the harbour road and the ring road would touch. The spec allows the skeleton to move if connections stay. |
| Shutter position | In the yard's south gateway, 4 tiles north of Station Road, instead of on the yard_in–yard_out stretch inside. The gated route is still the only shortcut, and routing treats the gate road as closed until the flag is set. | "On the first lap a camera sightline should reveal the shutter from the main road." At 14 tiles of view height, anything 10 tiles north of Station Road is off-screen. |
| Yard | Fenced on all sides. Reached from Station Road only through the shutter; the inside is also reachable from the north via the yard lane (as in the fixture, where yard_out–merge is always open). | Matches the fixture's open edges. Tests check the fence has no gaps. |
| Footpath | A three-tile alley from Station Road to the ring road, closed to vehicles by bollards a walker can pass between. | "Footpaths also let a player reach either recipient." |
| Washer | The courier carries one from the start (the van's toolbox) and never loses it. | The spec offers a washer without saying where it comes from. |
| Job arrow with two recipients | Points to whichever of Mo or Nell is nearer by road; pins mark both. | One line, one arrow; the pins keep both choices visible. |
| Counteroffer | Captioned radio line that does not stop play, fired the first time the courier leaves the depot area with the battery, on foot or in any vehicle. | "A radio call is captioned." Stopping play mid-drive would be worse. |
| Patrol | Spawns at the ring road's north-east corner 2 s after the car is taken, drives to where it was reported, then chases whatever it can see within 15 tiles. It only knows where it last saw you. The 6 s escape clock starts once it reaches the report or has seen you. Top speed 120 (van 110, express car 165). | First version always knew where you were, so escape was near impossible; a person hides round corners. |
| Express car | Quicker (165), wider turning circle (34 px + 0.34 × speed). Heat once per new taking: taking it from the lay-by. After capture it returns to the lay-by, so the next taking raises heat again. | "Borrowing the express car triggers the patrol once per new taking." |
| Capture | Courier on foot at the depot, van recovered to the forecourt, express car back in the lay-by, battery kept, a "Caught" card. | As specified. |
| Saving | IndexedDB database `lowbridge`, store `saves`, keys `current` and `previous`. Every story change is one transaction that checks the revision, writes the new envelope and keeps the old one as `previous`. Position checkpoints every 5 s of play, never mid-chase, and always with the last committed progress so they cannot roll a story change back. Settings stay in `localStorage`. | Save contract in the technical plan. |
| Reload mid-chase | Restarts the chase from the lay-by in the express car. | "Restore an authored safe chase restart without paying rewards." |
| Storage failure | "Progress hasn’t saved" bar with Try again; the handover is refused until it commits ("Nothing has changed hands"). `?failsave=1` simulates it. | As specified; the query is for testing. |
| Newer or damaged saves | A newer schema is left untouched and the session plays without saving. A damaged current save falls back to `previous` with a "Recovered your last good save" screen. | As specified. Export/import is still M2 (T11). |
| Result card | Appears 2 s after the handover, so the ferry lights or the stalls light up before the card covers the street. Park up and Take the next call are styled the same. | "Stand in the street and see what you changed." |
| Take the next call | Shows the next call's name, lead and duration and says it arrives in the next build; free roam continues. | Q02 is M2 (T09). |
| Playtest events | The game fires `lowbridge:event` on the window for answers, recruits, the shutter, handovers (with simulation and real seconds since Start), heat, escape, capture and bumps. Only the private claude.ai test page records them. | Gate evidence without telemetry in the game. |

### Evidence

| Check | Result | Environment |
| --- | --- | --- |
| `npm run typecheck`, `npm test`, `npm run build` | Pass. 53 tests. JS about 384 KB gzipped. | Container |
| Fixture match | Q01 IDs, branches, trust deltas, flags, next jobs and initial state equal the fixture; every fixture node exists on a road. | `tests/content.test.ts`, `tests/map.test.ts` |
| T04: both destinations by the ring road, shutter shut | Pass; the yard route is less than half the distance once open. | `tests/map.test.ts` |
| T05/A02: direct run to Mo, and to Nell, no recruit | Pass in rules tests and in the browser. Browser handovers at 37 s (Mo) and 41 s (Nell) of simulation by a cautious scripted driver. | `tests/session.test.ts`, `scripts/smoke-m1.mjs` |
| A07: double tap, stale tab, damaged save | One receipt and one trust award; the stale tab adopts the committed outcome; a damaged current save falls back to `previous`. Double tap also passes in the browser. | Tests and smoke |
| Reload | After Park up, reload shows "You gave Mo the battery…". After recruit and Lift, reload keeps the shutter open and Clatterjack in the roster. | `scripts/smoke-m1.mjs` (real IndexedDB) |
| T06/A04: encounter | Early washer bounces and costs a turn; leaving and resuming keeps the turn; Dim then washer recruits once; full team sends to roster; Lift needs Clatterjack. | Tests and smoke |
| T07/A05/A06: express car and patrol | Heat on taking; handover and encounter refused with "Lose the patrol first"; pause freezes the chase; sitting still gets you caught with the battery kept; hiding for 6 s clears heat; reload mid-chase restarts at the lay-by. | Tests; capture and pause also in the browser |
| A10 (failure message part) | `?failsave=1`: "Progress hasn’t saved" shows and nothing changes. | Smoke |
| M1 gate: five people, four reach a handover within five minutes | **Pending.** Needs people. The test page records each handover's real time since Start. | |

### Known issues

- The arrow picks the nearer recipient; a player heading for the other one follows the pins instead. Watch whether that confuses anyone.
- Driving is still the main source of bumps; the patrol now adds car-to-car contact.
- On a narrow phone frame (750 × 324) the job line, caption and toast stack at the top; the patrol chip sits bottom centre between the thumbs.
- Unnamed buildings have no roof outline, so some blocks read as plain dark brick.

### Next ticket

T09–T11 (M2): Q02 both branches, Q03, Q04 and the shift close; quick jobs and the dispatch board; offline assets and export/import. First, run the M1 gate with five people and the M0 controls gate in Safari.

## M2 record • one whole shift (T09–T12)

Built 22 November 2026, autonomously, straight after M1 (the owner asked to continue without testing M1). Every check below ran in the Linux container (Node 22.23.5, headless Chromium via Playwright 1.63). **No M2 check has run on a phone or with a person yet.**

### Decisions where the build differs from or fills in the spec

| Area | Chosen behaviour | Reason |
| --- | --- | --- |
| Story beats as data | Each beat in `src/rules/content.ts` is a caller line plus steps at authored places (talk, act, Wickwing reveal, pickup, puzzle, watch). Small named handlers in `session.ts` do the special parts. One commit per step, so every step is a checkpoint. | "Plain data with small named rule handlers." |
| Q02F Low water | Talk to Mo on the quay, then follow wet footprints (drawn only during that step) to an old council post: a rubbing of the left half of the plate, stamped ≈ Waves, and the old ticket-office address. | As specified; the stamp feeds Q04. |
| Q02M Under the stalls | Talk to Nell, then listen along the stalls; a caption says when the ringing is louder; open the hatch under the end stall: the right half, stamped Ω Bell, and the same address. | "Trace a bell under her stall." Both branches give the same address, so they converge at Q03. |
| Q03 Return to sender | At the ticket office: look under the counter (matching half), then "Dim · Wickwing" reads the painted-over number: depot switchboard, line 3, stamped ◎ Three rings. A missed Clatterjack is still hinted by the coins on the ticket machine. | Uses the starter's field skill. |
| Q04 Crossed lines | Take the relay from the depot switchboard, carry it to a cabinet inside the builders' yard (through the shutter if open, otherwise round the ring road and in by the yard lane), then pick the two symbols from your journal: your branch's stamp plus Three rings. A wrong pair buzzes and you try again; nothing is lost. | "Match two large symbols shown in the journal." Works with or without Clatterjack. |
| Shift close Three rings | The riverside warning lamp lights after Q04. At the viewing point, "Watch the mud": Reedlings ring in turn along the water's edge; log the sighting, then radio Mo or Nell first. Their reply and the journal line differ. Shift one is then complete; shift two is marked as a later build. | As specified. Reedling is a sighting only (recruitable in M3). |
| Next lead | Saved as `shift.lead` and offered by "Take the next call" on every result card, and on the dispatch board (Pause → Dispatch board). | "Persist the next lead between calls." |
| Dispatch board | One card: the waiting story call with its duration, Last post with your best, Lost property with how many found, Drop for a running quick job, Park up, Back to the street. One job at a time. | "Compact dispatch board with Park/Continue and duration estimates." |
| Last post | Collect the sorted mail at the depot switchboard, post it at the quay post box. The clock runs in simulation time only, from collecting the mail. Any heat during the run puts it in the chase category, even if heat clears before posting. Quiet and chase bests are kept apart. | "Quiet runs compete against quiet runs." |
| Lost property | Three sites (a glove at the market, an umbrella by the ring road, a scarf on Back Lane). Each run marks the first one not yet found, then goes round again; hand it in at the depot. Each site is recorded once. Never moves trust. | As specified. |
| Save schema 2 | Adds `shift`, `quick`, `journal` and `sightings`. Schema 1 (M1) saves and exports are migrated in memory on load and written as schema 2 at the next commit. `tests/fixtures/save-v1-mo.json` is a saved M1 export used as the migration fixture. | "An older supported format migrates in a transaction; test with a saved older fixture." |
| Export and import | Pause → Your save. Export downloads a `lowbridge-save` JSON file and also shows the text to copy, because some views block downloads. Import takes a file or pasted text, previews it with its return line, and only replaces the save when you confirm. The replaced save becomes the "previous" slot, so Restore previous save undoes it. Newer, malformed and damaged files are refused and nothing changes. | "Preview the import and retain the previous good save." Safari and Home Screen saves are separate; export/import is the transfer route. |
| Offline | `vite.config.ts` writes `sw.js` at build time with this build's exact file list and a `lowbridge-<build>` cache. Housekeeping deletes only `lowbridge-` caches, as the site's other apps do. Cache-first, with the page shell for navigations. "Available offline" appears in Pause only after the worker reports every file cached and controls the page. Manifest (landscape, standalone) and 192/512 icons added. | Technical plan, offline section. |
| Staged updates | A new build installs beside the old one and waits (no automatic skipWaiting). Pause shows "Update ready · restart now"; pressing it saves a checkpoint, switches workers and reloads. | "Offer a restart at a saved boundary." Pause is a safe boundary. |

### Evidence

| Check | Result | Environment |
| --- | --- | --- |
| `npm run typecheck`, `npm test`, `npm run build` | Pass. 65 tests. | Container |
| T09: both branches reach the close (rules) | Q02F and Q02M run through Q03, Q04 (wrong pair refused) and the close; trust only moves with the battery. | `tests/shift.test.ts` |
| T09: both branches in a session | The Mo branch played straight through; the Nell branch played straight through and split across five relaunches from the save. | `tests/shift.test.ts` |
| A09: continuous vs split | Identical progress for the same choices (receipts compared without instance IDs). | `tests/shift.test.ts` |
| A08: quick job between calls | Park after Q01, relaunch, do Lost property, then take the call: Nell calls, Q02M starts; no trust from the quick job. | `tests/shift.test.ts` |
| A16: chase category and paused time | Paused time is not scored; heat during the run files it as a chase even after heat clears; the quiet best is untouched. | `tests/shift.test.ts` |
| A10: import cases | Saved M1 export migrates with everything earned and the next lead; malformed, newer and damaged files refused; failed import leaves the slot untouched; export round-trips. Browser: export, two refusals with no change, round trip into a fresh profile. | Tests and `scripts/smoke.mjs` |
| A11 (browser half) | After "Available offline on this device", cutting the network and reloading boots the cached build. | `scripts/smoke.mjs` offline |
| Last post in the browser | From an imported M1 save: board, collect, post, quiet best recorded, trust unchanged. | `scripts/smoke.mjs` lastpost |
| Full Mo branch in the browser | From an imported M1 save: Q02F (talk, rubbing), Q03 (counter, Wickwing), Q04 (relay, cabinet pair), the close (watch, radio Mo first), then reload shows “Shift one is done…”. No page errors. | `scripts/smoke.mjs` shift |
| Safari, Home Screen, flight-mode relaunch on a phone (A11), preview deploy over an older build (A12) | **Pending.** Needs a phone and a hosted preview at /lowbridge/. | |
| M2 gate: three first-time shift runs, one five-part split run | **Pending.** Needs people. | |

Full browser suite on the final build: 11 scenarios (7 from M1, 4 from M2). Nine passed in one run; ferry and Last post failed on the scripted walker (it side-stepped too eagerly on a slow page), passed after a fix to the script's stuck check. The game code did not change between the runs.

### Known issues

- The scripted browser walker is timing-sensitive on a busy machine. Rerun a failed scenario on its own before suspecting the game.
- Story steps are short walks between existing landmarks. Playtests may find the shift under 20 minutes; the spec says to add a return journey or discovery rather than slow driving.
- The dispatch board lives in Pause and on result cards; there is no in-world board yet.
- Offline was checked in headless Chromium only. iOS Safari and Home Screen behave differently and must be checked on the phone.
- The claude.ai test page cannot use a service worker or start downloads, so offline and the export file only work from jsip.uk or a local preview; the export text box works everywhere.

### Next ticket

T12's people gate, then M3 (T13): Riverside shifts 2–3, Reedling as a recruit, team selection, mastery, trust recovery and the first captain contest.

## Free play record • the town between jobs (owner request, 2026-11-22)

Asked for after M2: "People will not simply follow the instructions and the story." Riverside now has things to do that aren't on the job line. None of it changes trust or the story, and all of it saves.

### Decisions where the build differs from or fills in the spec

| Area | Built | Why |
| --- | --- | --- |
| Shops | **Second Thread** (Station Road, north side) sells jackets and hats. **Riverside Body & Paint** (forecourt south of Station Road) paints the van body and roof stripe; drive onto the dashed bay and stop. **The Fry Light** (Harbour Road) does chips. | The owner's three examples: clothes, a car paint shop, things to do. |
| No money | Everything is free. Better pieces unlock by playing: make a friend of a crew, see the Reedlings, finish shift one, find all three lost things, a quiet Last post in 35 s, scatter 50 pigeons, chat to 5 people, eat chips 3 times, honk 25 times. Locked pieces say how to earn them. | The spec has no economy; a currency would need its own design. Unlocks reward exploring and the quick jobs. |
| Looks live in the save | Schema 3 adds `style`, `stats` and `chatted`. Schema 1 and 2 saves migrate on load. The pause menu jacket list now writes to the save too; a jacket picked in device settings before this build is carried into the save once. | Looks should survive export/import and a new phone. |
| People | Four named locals (Arthur on the quay, Priya on Station Road, Kez at the market, Dee on the north pavement of Station Road) and five passers-by walk set routes. Stand close and press Talk. Locals work through their own lines; passers-by pick at random. | "People you can bump into / talk to." |
| Bumps | Vehicles make people step aside. A bump is a stumble, an "oof!" and a shout in the caption, counted as a near miss. Nobody is ever hurt and nothing is lost. Walking into someone gets a milder line. | Keeps the tone of the spec (no harm to people) while still being funny. |
| Pigeons | Six flocks of six (quay, market, ticket street, depot, ring road, Harbour Road). Walk or drive through and they scatter; they land again 16–26 s later once you're 90 px away. | "Pigeons you can run through and scatter." |
| Horn | H on a keyboard, or the Horn button left of Brake while driving. Pigeons within 150 px scatter; one person within 90 px grumbles. Half-second cooldown. | A toy for the van, and a second way to move pigeons. |
| Wrong numbers | Once Mo's call is answered, the depot payphone rings now and then (first after 75 s of play, then every 110–180 s, for 25 s). Answer for a one-line wrong number. | Brings the phone back to life without a new job. |
| Saves stay small | Free-play counts are batched and saved together at most every 2 s, and only while nothing else is saving. | Avoids a save per pigeon. |
| Paint bay | After you close Body & Paint the button says "Get out" until the van leaves the bay. | Found in the browser run: the bay kept reopening the shop. |
| No hiding in shops | With a patrol on you, shops and chips say "Lose the patrol first". | A shop pauses the street, which would freeze the chase. |
| Talk comes last | A passer-by in reach never takes the button from the van, the phone, a shop or a job step. Away from those, Talk shows as normal. | People walk past constantly; "Get in" mustn't flip to "Talk" under your thumb. |
| Journal | Pause → Journal → "Around town" counts pigeons, people met, chips, honks, wrong numbers, near misses and looks unlocked. | Shows progress for the free-play unlocks. |

### Evidence

| Check | Result | Environment |
| --- | --- | --- |
| `npm run typecheck`, `npm test`, `npm run build` | Pass. 79 tests (14 for free play). | Container |
| Free play in the browser | Walked through the depot pigeons (all 6 flew), got in the van and honked, drove to Body & Paint, painted it red with a cream stripe, a locked colour explained itself, closed the shop, crossed Station Road to Second Thread, teal jacket and red beanie, Escape closed the shop, talked to Priya, counts saved, journal shows "Around town", reload kept every look. No page errors. | `scripts/smoke.mjs` freeplay |
| Touch layout | Horn sits left of Brake/Reverse; hidden on foot and in shops. | Headless Chromium, 844 × 390, touch |
| Full browser suite | 12 of 12 scenarios pass in one run (7 from M1, 4 from M2, free play). An earlier run failed Last post on the scripted walker under load (it passed alone) and the save test still expected format 2; both fixed. | `scripts/smoke.mjs` |
| On a phone | **Pending.** | |

### Known issues

- People and pigeons don't block vehicles or the courier; they step aside or fly. Fine for now; a crowded market might want real blocking later.
- Shops are menus over a paused street. There's no in-world changing room or spray animation yet.
- The scripted browser walker is timing-sensitive; rerun a failed scenario alone before suspecting the game.

## Phone fix • saving inside the Claude app (2026-11-22)

First phone session on build m2fp-2026-11-22-f455cff (iPhone, iOS 18.7, Claude app, 750 × 324): a chat at 10.07 s, then "Progress hasn't saved" at 10.1 s, with no script errors. The commit failed with a storage error, not a conflict. The Claude app's page viewer on iPhone exposes IndexedDB but refuses every write.

| Area | Built | Why |
| --- | --- | --- |
| Storage probe | At boot the game writes and deletes a scratch key (2.5 s limit, because some views hang instead of failing). If that works, saves go to IndexedDB as before. | Find out before play, instead of a red bar ten seconds in. |
| Host save slot | If the probe fails and the page offers `window.lowbridgeHostStore`, saves go there. The claude.ai test page offers one in its database under the viewer's private `data/users/<id>/lowbridge-save` (current and previous save in one document). Checkpoints drop to every 15 s there. | The test sheet's reopen and split-run checks need saving inside the Claude app. |
| No storage at all | Progress lives in memory. The start screen says "This view can't save, so progress lasts until you close it", and Pause names Export as the way to keep a copy. No red bar. | Honest, and not alarming. |
| Test page tooling | `scripts/test-page/capture.js` (event log and save slot) and `scripts/test-page/build.mjs` (assembles the page from `dist`) are now in the repo. | They lived only in a scratch folder. |

Evidence: `tests/save.test.ts` covers the probe against working, refusing and silent IndexedDB. `scripts/smoke.mjs` nostorage breaks IndexedDB in Chromium: with a host slot the answered call survives a reload ("Welcome back"); without one the start screen says it can't save and no red bar appears. **Pending:** the same on the phone.

Second phone session (m2fp-2026-11-22-e2edc0d): answered Mo's call with no save failure. The log could not show which store took it, so the game now logs a `storage` event at boot (where it saves, and why) and adds the store and error to `save_failed`. The same session showed the thumb pad through the call card (the hide rule still named an old mode) and asked what the dot circling the courier is: calls and the crab encounter now hide the touch controls, and a new game opens with a caption introducing Wickwing.

Full screen: the Claude app's viewer keeps its own bar and frame round the page, and iPhone browsers don't let a page go full screen. Real full screen comes from jsip.uk/lowbridge added to the Home Screen (the manifest opens it standalone, landscape). That needs the release step.

## Phone feedback • more screen for the street (2026-11-22)

Owner, iPhone in the Claude app: "why is it so to the right?", wants the pad see-through, Pause as a menu icon, and more of the screen for the game.

| Area | Built | Why |
| --- | --- | --- |
| Edge of town | The camera may still look 8 tiles past the west, east and south edges, so the van and courier stay clear of the thumb pad near the depot, but that margin now shows dimmed terraced rooftops instead of black. | The depot sits on the west edge; the black margin read as a sidebar. |
| Menu | A 44 px icon (three lines) top left replaces the "Pause" button. It still pauses and opens the menu; its label for screen readers says so. | Frees the corner. |
| Pad | Base and knob are see-through at rest and firm up while your thumb is on them. The Walk/Steer label is quieter. | The street shows through. |
| Go, Brake, Horn | See-through until pressed. The orange action button stays solid, because it's the one to find. | Same. |
| Job line | Slightly smaller and lighter. | Same. |

The Claude app's own top bar and side strips stay; a page can't remove them. Full screen comes from jsip.uk/lowbridge added to the Home Screen.

**Correction, same evening.** The new `storage` log shows two later phone sessions in the Claude app saving to the phone's own IndexedDB (`where: device`, "Welcome back", revision 25). So the first red bar was a one-off storage error, not a blanket block. Saves now reconnect and retry once on a storage error before the red bar shows (tested with a dropped connection: one drop saves, two in a row fails). The probe and the host slot stay as a safety net.

**Unlock toasts for story moments.** The owner's session delivered to Nell, which unlocks the plum jacket and plum van paint, but no "New in the shops" toast appeared: only free-play counts announced unlocks. Every saved change now compares looks before and after and announces anything new, named by what it is ("Market plum jacket", "Market plum van paint").

## M3 record • chapter one complete (T13–T14, December 2026)

The owner's brief: "build the game out into a real usable sharable gaming experience." Chapter one is Riverside's three shifts with an ending of its own, so what is shared is a whole thing rather than the start of one.

### The save that vanished

On 24 December the owner opened the game after a month away and the log read `welcome: new, revision 0`; in November the save was at revision 47+. iPhone clears a site's storage after about seven days without a visit. For a game built round "leaving for a week costs nothing" this was the worst defect in the project.

| Protection | Where |
| --- | --- |
| Ask for persistent storage at the first Start. Installed to the Home Screen, iPhone keeps it. | Everywhere |
| A second copy of each save with the host page, soon after progress and at most once a minute for position. If the local save is gone, or barely started, the copy comes back and the title says so. | claude.ai test page |
| "Send save link": the save, compressed, after the `#` of the address, which browsers never send to a server. Opening it offers to load that save. | jsip.uk and local |
| A note in Your save explaining the seven-day rule, shown only when nothing else protects the save. | jsip.uk in Safari |

"New game" remembers which game was put away, so its copy isn't brought back. Rules in `src/rules/backup.ts`.

### Story: decisions where the build differs from or fills in the spec

| Beat | Built | Note |
| --- | --- | --- |
| Q05 Empty till | See Nell; tail a painted coin that bolts if crowded and is lost if you fall behind; open the service door; look at the heap. | The stair is a real passage through the terrace for walkers, not a teleport. Clatterjack lifts the latch; without him Wickwing reads the key safe. |
| Q06F / Q06M Fair's fair | Drive glass across town: three hard knocks and it is back to the depot for another. | The "neutral amends dispatch". Goes to whichever crew missed the battery, +1 trust, and lights their end of the quay too, so both are lit from here. |
| Q07 The answering | Ring back a Reedling's three-tone calls, three rounds. Mistakes only replay the round, slower after three. | Recruits Reedling. Shift two ends; Gaz tunes the van, so Boost works anywhere. |
| Q08 Porter's rules | Ada's Dolly and Barrowby. The win is saved before it is shown. Rematch any time. | The Riverside mark is earned here rather than at the very end of the shift, because the tunnel it opens is needed next. |
| Q09 Goods in | Three culverts with no pin and no arrow: Wickwing's glow, a ping and six bars say how near. | "Its glow brightens near anything that rings" was already in the guide. |
| Q10 High water | Throw the switch, then stop by four lamps in any order while the river climbs over the quay, slowing anything in it. Flooded means towed back with lit lamps still lit. | 105 s from bed to market; each lamp buys back a tenth. The scripted driver takes about 35 s. |

Contest rules follow docs/01 (three resolve, brace, guard-break, swap costs the turn, intents shown). Dim takes one off the next hit; Echo tricks a brace or a wind-up into falling over; a rival off balance takes double. `tests/contest.test.ts` searches every line of play: the starter alone can win; mashing Strike loses.

### Daily Round

Eight parcels for eight of eighteen doors, chosen by the date. Every gate in town stands open and the express car is out, so the round is identical whatever a player has unlocked. Parcels are thrown as the van passes within 38 px. One second per hard knock. Medal times scale with the shortest route; over 45 simulated days a careful driver gets silver on most and a quick one gold on just over half. Open from the title screen to someone who has never played. No streaks and no penalty for missing a day, as docs/03 asks. "Challenge a friend" shares the result as text.

### Look and sound

The street is repainted (`src/street-art.ts`): slate, tin and flat roofs, lit shopfronts spilling on wet stone, puddles, lamp reflections, road markings, all under a night grade. Rain, spray, brake lights and a camera that eases back at speed. An animated title picture, which returns for the finale with the whole town on the bridge. An original score played by small synths (`src/music.ts`), measured offline for level and clipping; nobody but the owner's ears can sign off how it sounds. Display lettering is Barlow Condensed under the Open Font Licence.

### Driving, again

The scripted driver kept jamming in places a thumb would too, so the van got four kinder habits. All are in `src/rules/vehicle.ts`, `missions.ts` and `route.ts`, with tests.

| Habit | Rule |
| --- | --- |
| Turns itself round | Steering C only: nose to a wall and asked to go another way, it backs off and swings. Works from all 68 starts tried on every wide road. Steering A still reverses when you pull back. |
| Shrugs off a clipped shoulder | Under 5.5 px of overlap slides past with no bump. |
| Edges round a post | A square hit stops the van and counts as a bump. Keep pushing for 0.25 s and it works round anything it can clear within 13 px. Walls are too wide for this. |
| On foot too | Walk into a post or the edge of a doorway and you slip round it if there's a gap within 11 px. The service stair's doorway left a person 1 px of leeway before this. |
| Arrow uses the road | From a pavement with a building in the way, the job arrow leads back to the road first. |

Simulated with reaction lags up to a third of a second: 144 of 144 delivery drives and 90 of 90 Daily Rounds finish. Before these, Last post jammed in 27 of 48.

### Other defects found and fixed

- A tap that opened a card also pressed whatever button appeared under the finger: Ada's contest opened and closed in one tap. The click that follows a HUD tap is now swallowed.
- Parked right beside the person you came to see, the button said "Get in the van". The job now wins.
- The van's bumper was only checked at its middle and corners, so a lamp post could slip between.
- The flood and the Daily Round re-planned every route on every frame; now about three times a second.

### Checks, 24 December 2026, build ch1-2026-12-24-8025fb6

| Check | Result |
| --- | --- |
| `npm test` | 116 pass, 0 fail |
| `node scripts/smoke.mjs` | 19 of 19 scenarios, no page errors. Three lanes side by side; anything else heavy on the machine makes it flaky. |
| Test page | Built page opened on an emulated 750 × 324 touch screen: walks by touch, writes events and the backup save. Bundle checksum matches the one online. |
| Release helper | `npm run release`, dry run at the time. First used for real on 26 December 2026. |

All simulated. The scripted driver isn't a person, and nobody has heard the music.

### Defect: the Daily Round that never ended, 24 December 2026

The owner finished a Daily Round on an iPhone and the van went dead: no card, no error. The round ends by filing a save, and the card waited for that save.

| Clue in the phone's log | What it says |
| --- | --- |
| No `daily_done`, no `save_failed`, no error | The save neither worked nor failed. |
| Three `horn` events after the last drop | The game was still running. |
| No `noticed` as the van left the depot | Saving had stopped in the first few seconds. |
| Backup copy still at revision 1 | No later save reached the phone's storage. |

Two faults give exactly this log, and both were reproduced in a browser on the shipped build:

- **Silent.** Storage takes the request and never answers. The save queue waited for ever.
- **Wiped.** The browser clears storage under a running game. Every later save found revision 0 where it expected more, read that as "another tab is ahead", and dropped the save without a word.

That log couldn't say which one the owner met. **The 26 December session could: wiped.** Five seconds into the round the game found revision 0 where it expected 3 (`save_repaired`), and storage was empty again when the page was reopened 20 seconds after the last play. Inside the Claude app, treat browser storage as gone at any moment; the host page's copy is the real save there. Safari on a normal website hasn't been tested. Storage on that phone didn't last from 10:25 to 19:29 the same day either, so the "about seven days" explanation for November's loss is probably not the whole story inside the Claude app.

Fixes: the card goes up at the last door whether or not the save has landed; each database call gets 2 seconds and one new connection; after that saves go to a spare (the host page's copy, or `localStorage`) for the rest of the visit; a vanished or older copy of the same game is written again; the next visit picks whichever copy is furthest on. The test page now logs `save_moved` or `save_repaired`, and each `drop`. New checks: six unit tests, and the `silent` and `wiped` browser scenarios.

Also fixed: the yard machine's story caption could appear in the middle of a Daily Round, and a notice could sit half under the result card on a phone.

| Check, build ch1-2026-12-24-b099365 | Result |
| --- | --- |
| `npm test` | 122 pass, 0 fail |
| `node scripts/smoke.mjs` | 21 of 21 scenarios |
| Test page, emulated 750 × 324 touch screen, storage silent from the title | Card 0.9 s after the last drop; Done by tap; the medal is there next visit, and again after the browser's storage is emptied |

The later style fix was checked by screenshot, with the `daily`, `silent` and `wiped` scenarios. Those checks are simulated. The owner ran build ch1-2026-12-24-bb69c92 on an iPhone on 26 December: the card appeared, and the medal and the battery job were back after closing and reopening the page.

### Steering D and the upright layout, 26 December 2026

The owner, after two more phone sessions: "Steering is still tricky. It seems like it's adaptive to the way you're facing, which means it changes on the d-pad."

Steering C set a direction **on the screen**, so with the van coming down the screen a push to the left turned it to its own right. Someone thinking of a steering wheel feels that as left changing its meaning. The earlier laps agree: retired steering B (a wheel) gave the owner's quickest lap, 0:17 with no bumps, and the request that followed was for "a direction pad on the left and a go on the right".

| Part | Now |
| --- | --- |
| Wheel (D), the default for this build only | The pad is a sideways slot with an arrow at each end. Left is the van's left at every heading; up and down do nothing. Go and Brake/Reverse are pedals. Small slides steer gently (curve 1.35). |
| Straightening | Pad idle, moving, within 25° of a street: the van lines itself up. Every road is square to the screen, so this is always the right line. |
| Sliding past the end | The pad follows the thumb, so steering back the other way answers at once. |
| Nose to a wall | Go plus a side backs off and swings that way, as in C. |
| Point (C), One thumb (A) | Unchanged. The switch moved up the menu, directly under the main buttons. |
| Kept with the save | Steering, sound, music, reduced motion and seen hints now travel in the save envelope (`prefs`). The Claude app clears a page's storage, so every visit had gone back to the default. |
| Upright phones | Boost lay over the pad, Horn sat under the steering thumb and the hint covered Go. The owner had played upright all day. Buttons now stack on the right, and the hint sits above the pad. A pressed pedal lights up. |

| Check | Result |
| --- | --- |
| Slow-handed driver, 24 Daily Rounds at 0.12, 0.22 and 0.32 s reaction | D finished 72 of 72. C finished 68; four stalled at 0.32 s. Median times within 2.8 s of each other, so the medals still fit. |
| Layout | 24 combinations (8 sizes, 3 steerings): no control overlaps another or leaves the screen. |

The browser suite now drives with the default steering. Its Daily Round went from bronze with knocks (about 1:02) to gold with none (0:34.7). In the full run 21 of 22 passed; the ferry run stopped 0.2 px outside Mo's reach and gave up. The script now takes another step, as a person would, and every scenario with a handover passed again.

A scripted driver can't say whether steering feels natural. That needs the owner's thumb.

### One thumb by default, pad on the right, 26 December 2026

The owner's phone log for build 16fc02e: Wheel for 32 s (one bump, patrol shaken off), Point for 21 s, then One thumb for 37 s, up to the handover to Mo, with no walls hit and two people brushed. Then: "One thumb I felt was better I think."

| Part | Now |
| --- | --- |
| Default | One thumb, for walking and driving on the same pad. Menu order and keys 1, 2, 3 are One thumb, Wheel, Point. |
| Thumb pad | Left or right, for every steering and for walking. Right to start with. The buttons take the other side. Kept with the save. Each control's CSS says how far in it sits (`--x`); one rule picks the edge. A computer ignores it. |
| Jam: tail to a wall | In One thumb, pulling back with the tail against a wall pressed there for ever. The rescue rule only knew about noses. It now pulls out forwards, swinging round. The Brake/Reverse button is still only that. |
| Jam: nearly straight, caught on a corner | Under 20° off, there was no help. Now there is, after 0.6 s, for anything over 9°. |
| The job arrow | It pointed at junction centres, one after another, so near a corner a few pixels could swing it right round, or send it through a building. In One thumb back means reverse, so trusting it meant shuttling to and fro. It now slides along the route to the furthest point a van could drive straight to, and stays with one door when two are about as near (48 px). |
| Patrol warning | It lay over the pad and Horn. On a phone it's now at the top. |

| Check | Result |
| --- | --- |
| Thumb driver with slow hands, 24 Daily Rounds at each of three reaction speeds | Before: One thumb finished 60 of 72, Point 68, Wheel 72. After: every round run (144 at 0.12 and 0.32 s). One thumb's median at 0.32 s fell from 54.4 to 44.4 s. |
| Arrow-key driver, One thumb | Before the arrow change 17 of 24; after, 48 of 48 at two reaction speeds. The browser suite caught this one: its Daily Round never finished. |
| Medal times | Unchanged. A simulated careful driver now gets gold on about half the days, but the owner's real best is 1:31.7. Retune when there are more real times. |
| Holding a direction from 2,880 random poses round the three tight corners | Never stood still for more than 1.2 s. |
| Layout | 96 combinations (8 sizes, 3 steerings, 2 sides, chase or hint showing): nothing overlaps or leaves the screen. |

### Release, 26 December 2026

The owner said "Release it" after the One thumb build went to the test page. `npm run release -- --write` made `/lowbridge/` and the home page card; `main` was merged into the branch first. No phone session was logged on that last build before the release.

The live game and the claude.ai test page keep separate saves, because they're different sites. Menu → Your save → export and import moves one across.

### Pending

Physical iPhone play of all of the above; five fresh players for the first job; the seven-day return test (T14), which now has a mechanism to pass it; A11 (offline) and the Home Screen on a real iPhone, from jsip.uk.

