# Bellwood Station Panic v2.1.0: review, QA and plan

27 to 29 December 2026. v2.1.1 is live. New work happens in this test copy first.

## 1. Where it stands

| Item | Result |
|---|---|
| Build | v2.1.1 TEST COPY 6 (the label is on the title screen). Live is v2.1.1 |
| Released | v2.1.0 went live on 29 December 2026, commit `dfeb027` on main, on John's word. Only `index.html` was released. To undo it, revert that commit. v2.1.1 (iPhone sound) followed the same day, commit `1ca69c8` |
| Story mode | Rebuilt: new premise, opening, five new maps, a twist per station, carriage scenes, a finale and a hook |
| Rush Hour mode | Rules, maps and crowds identical to test copy 4, checked by fingerprint |
| Automated checks | 275 passed, 0 failed, on 5 window sizes and 7 phone or tablet layouts |
| Not tested | A real phone, Safari, Firefox, and sound by ear. Everything ran in Chromium |
| Not proven | That the difficulty and the story land. Bots set the numbers, and only people can judge the rest |

## 2. Rush Hour

Bags 1 to 4 in order, then the train. No errands, no dialogue. The dog calms you as you run past and press the button.
A bump costs 18 panic and 4 seconds. Your time is the seconds used, bump penalties included.

Share of runs won, 60 per cell. `qa/balance.js` reprints this table.

| Station | Seconds | Commuters | Start panic | Careful | Average | Clumsy | Ignores the crowd |
|---|---|---|---|---|---|---|---|
| 1 Bellwood | 35 | 12 | 40 | 100% | 95% | 68% | 3% |
| 2 Lakeside Halt | 35 | 5 | 43 | 100% | 85% | 68% | 5% |
| 3 Market Junction | 43 | 6 | 38 | 98% | 97% | 73% | 0% |
| 4 Hillcrest | 46 | 7 | 36 | 100% | 87% | 62% | 5% |
| 5 Lantern Terminus | 52 | 8 | 40 | 97% | 82% | 50% | 3% |

All bots know the route, so a new player will do worse. The numbers sit in the `RUSH` table in `index.html`.

### Fixes from the test report of 27 December 2026

| # | Asked for | What was done |
|---|---|---|
| 1 | Make bumps matter | 4 seconds and 18 panic, as suggested. That alone only fixed Lakeside, because commuters rarely crossed the player's path (0.3 bumps a run at Bellwood). Rush Hour now has its own lanes between the bags, more panic, and a little more time at stations 2 to 5 |
| 2 | Touch mode on touch devices only | The window width test is gone. Narrow desktop windows get keyboard hints, and the four buttons now shrink to fit down to 500 pixels |
| 3 | Held input through Retry | Held arrows and thumbs carry on after R, Space or RETRY, in both modes. A new station still waits for a fresh press |
| 4 | One RETRY on the fail screen | RETRY stays where it sits during play. The main button goes grey. MENU is still there |
| 5 | Two tabs keep both records | Saved times are read again and merged before every save. If two saves cross, the faster time is put back |

### Second test report, same day

The retest found that crowd-ignoring bots with wrong turns still win too often. We re-ran it before changing anything: 60 runs per cell, a decision every 0.225 seconds, crowd ignored.

| Station | Retest, 10% wrong turns | Ours, straight at each bag, 3 / 10 / 15% | Ours, diagonal first, 3 / 10 / 15% |
|---|---|---|---|
| 1 Bellwood | 97% | 98 / 95 / 87% | 17 / 5 / 2% |
| 2 Lakeside Halt | 56 to 64% | 58 / 67 / 60% | 32 / 47 / 42% |
| 3 Market Junction | 33 to 35% | 3 / 10 / 17% | 0 / 5 / 13% |
| 4 Hillcrest | 47 to 71% | 2 / 7 / 7% | 37 / 35 / 25% |
| 5 Lantern Terminus | 39 to 43% | 37 / 12 / 8% | 38 / 20 / 7% |

We match the retest at Bellwood and Lakeside and come out lower at the other three. The path a bot takes matters more than its wrong turns: at Bellwood, walking dead straight at each bag slips past the commuters. The win rates in the table above came from the diagonal bot alone, so they made Bellwood look better balanced than it was.

**Retuned in test copy 4: Bellwood only**, because John's verdict names it (a bit easy, and no crowd to be seen). It now has 12 commuters where it had 5, seven of them new and most crossing the player's path. Time and starting panic are the same.

| Bellwood player, 40 runs | 5 commuters | 12 commuters |
|---|---|---|
| Careful | 100% | 100% |
| Average | 100% | 95% |
| Clumsy | 85% | 70% |
| Ignores the crowd, straight at each bag, 3 / 10 / 15% wrong turns | 100 / 93 / 88% | 15 / 3 / 10% |

Still open: walking straight at each bag beats Lakeside 58 to 80% of the time. John has not called Lakeside easy, so it has been left alone.

| Asked for | What was done |
|---|---|
| Fresh best times | New save key, so times from the easier version are left behind. It moves on whenever `RUSH_RULES` goes up |
| Mute wiping story progress | Each story save re-reads the stored copy and changes only its own part. New Journey still clears progress |
| No sound on iPhone Safari | Sounds were very quiet (2.5% of full level) and bumps were 70 to 100 Hz, which phone speakers barely play. They are now 5 to 16 times louder and all above 150 Hz. Sound also starts on the end of a touch, as Safari expects, and restarts after an interruption. John then tested v2.1.0 on his iPhone: still no sound. The likely cause is silent mode, which mutes Web Audio on iPhones; VOID met the same bug. v2.1.1 moves the game to the media channel while SOUND is ON, and lets go when it is OFF or the page is hidden. John heard it on his iPhone on 29 December 2026, in the Claude app. His log shows the silent loop playing while the newer setting stayed on `auto`, so keep the loop. Safari itself is still to be confirmed |
| Swap the controls | Arrows on the right, buttons on the left, upright and sideways |
| Play logs | See section 8 |
| Pause and home | PAUSE was there, with MENU behind it, and John missed it. The pause screen now says HOME, and it goes to the title screen in both modes |

## 3. Bugs found in v2.0.2, all fixed in the test copy

| # | Bug | Where it shows |
|---|---|---|
| 1 | One commuter starts inside the bench at Hillcrest and jogs on the spot for the whole level | Story 4 |
| 2 | Sliding a thumb from one arrow to another did nothing, and there were no diagonals | Phones |
| 3 | Ctrl+R and Cmd+R restarted the station instead of reloading the page | Desktop |
| 4 | Tab to MUTE, press Enter: it started the game instead of muting | Keyboard users |
| 5 | A held key was dropped after a pause or dialogue | Desktop |
| 6 | The fail message read "Tap RETRY or tap RETRY" | Phones |
| 7 | The train came back, with you beside it, after it had left | Every station |
| 8 | No way back to the menu during a station | Everywhere |

Still in the live game, fixed in test copy 3: with two tabs open, pressing MUTE in the older tab wipes story progress made in the other.

## 4. Story mode in test copy 5

**Premise.** Last year you froze at Bellwood, the last train left, and Gran lit the Lantern Festival alone. Tonight her lanterns are in your four cases.

| Station | Chapter | Twist | Seconds | Start panic | Crowd |
|---|---|---|---|---|---|
| 1 Bellwood | The same platform | Last year's crowd. The dog joins you | 43 | 34 | 10 |
| 2 Lakeside Halt | The fog | You see about 128 pixels. The train is at the west end | 47 | 36 | 8 |
| 3 Market Junction | Too loud | One case rides on a barrow. A trolley blocks the middle | 46 | 38 | 10 |
| 4 Hillcrest | The change | The train swaps ends once you are ready. The conductor adds 10 seconds | 51 | 40 | 10 |
| 5 Lantern Terminus | Lights out | A blackout until the host gets matches. The crowd carries lights | 60 | 42 | 12 |

| New | How it works |
|---|---|
| BREATHE | Replaces the greyed-out INTERACT. Holds you still for 2.4 seconds and takes 16 off panic. A bump breaks it |
| The dog | Follows you after Bellwood. A pet takes 15 off panic, every 14 seconds |
| The worry | Speaks at 45, 65 and 85 panic. At the last station your friends speak instead |
| Feeling it | A heartbeat from 50, the edges closing in, strangers turning to look. Rush Hour has a lighter version |
| Bumps | 20 to 22 panic, and you stop for 0.8 seconds to apologise |
| A kinder clock | After two failed tries at a station the train is held 5 seconds, then 10, then 15 |

Share of runs won, 30 per cell. `qa/balance.js 30 story` reprints it.

| Station | Careful | Never breathes | Average | Clumsy | Ignores the crowd |
|---|---|---|---|---|---|
| 1 | 100% | 87% | 97% | 73% | 60 to 67% |
| 2 | 100% | 63% | 87% | 80% | 57 to 90% |
| 3 | 93% | 53% | 87% | 63% | 67 to 77% |
| 4 | 100% | 53% | 87% | 50% | 50 to 57% |
| 5 | 93% | 30% | 90% | 67% | 70 to 83% |

The crowd-ignoring bots here still breathe and pet the dog, which is what saves them. Story mode is meant to forgive more than Rush Hour does.

All story text and maps sit in one block of `index.html`, between `const BREATH` and the end of `FINALE`. `STORY-BRIEF.md` is a ready-made prompt for getting new story ideas in the right shape.

**Saves.** The old story's progress starts again, because this is a new story. The mute choice is kept.

## 5. Feedback log and plan

John's phone comments of 27 December 2026. He first played the **live v2.0.2** by mistake, then retested on the test copy the same day. His words then: "most of my comments still stand (except the screen size one). It's definitely good and getting there, still didn't see a crowd. And still don't get the story." The play log was empty, so that retest was on a copy without the log.

| # | Comment | What we found | Status |
|---|---|---|---|
| F1 | Bellwood is a bit easy. Lantern is OK | Bots agree: ignoring the crowd won about 93% there | Rush Hour retuned in test copy 4, story in test copy 5 |
| F2 | Can complete quickly and easily | Story mode was gentle: 60 to 80 seconds, panic from 25, and bots that ignored everyone still won | Built in test copy 5, needs John's verdict |
| F3 | The levels are a bit samey | All five stations share one floor plan | Built in test copy 5, needs John's verdict |
| F4 | Items and bags in similar places | True. Each of the four bags sits within about 40 pixels of the same spot at every station | Built in test copy 5, needs John's verdict |
| F5 | It doesn't feel like an anxiety game. Not much to cause anxiety | Panic is a bar and a number. The bar turns red above 75, and nothing else on screen or in the sound changes | Built in test copy 5, needs John's verdict |
| F6 | I don't remember the premise | The live title screen doesn't give one. The opening briefing does, but it is never shown | Built in test copy 5, needs John's verdict |
| F7 | No story from title, to opening, to each level, to the finale | The five station briefings are written but never shown | Built in test copy 5, needs John's verdict |
| F8 | The last screen is a let-down. Everyone stood in a row, no pay-off, no hook for another series | True. It is one still scene with one message | Built in test copy 5, needs John's verdict |
| F9 | The game screen should be taller | Live fills 52% of an iPhone 13 held upright. The test copy already fills 74%. Sideways is 47% in both | Closed by John after the retest |
| F10 | No sound on iPhone Safari | v2.1.0 did not fix it. See section 2 | Fixed in v2.1.1. John heard it in the Claude app |
| F11 | Arrows on the right, buttons on the left | | Done |
| F12 | Play logs, like Lowbridge | | Done |
| F13 | Still didn't see a crowd | Story stations have 3 to 5 commuters. Rush Hour had 5 to 8 | Story now has 8 to 12 walking, plus 10 waiting by the building and faces in the train windows. Bellwood Rush Hour has 12 |
| F14 | No pause or home button? | Both existed, but home was hidden behind PAUSE as MENU | Now says HOME |

| Order | Job | Size |
|---|---|---|
| 1 | John plays the story start to finish on his phone, about 10 minutes | Small |
| 2 | Read the play log, then fix what his verdict names | Small |
| 3 | Release v2.1.0 (section 6) once he approves | Done 29 December 2026 |
| 4 | If he likes the Bellwood crowd, do the same for Rush Hour stations 2 to 5 | Small |
| 5 | Make the small HUD line bigger on phones. It is about 6 pixels tall on an iPhone 13 | Small |
| 6 | Let finished players replay any story station. CONTINUE only offers station 5 | Small |
| 7 | The Winter Line, the next story | Large |

## 6. Release steps, after approval

Used for v2.1.0. The test copy and `qa/` stay on the work branch, off the public site.

1. Copy `bellwood-station-panic-next/index.html` over `bellwood-station-panic/index.html`.
2. In the live file, set `SAVE_KEY` back to `bellwood-journey-v1`. Best times and the TEST COPY label follow from it.
3. Leave `bellwood-station-panic-next/` on the work branch.
4. Release `index.html` only. The play log listener lives in `qa/test-page/` and stays private.
5. Load the live page with an existing save and check CONTINUE.

## 7. Running the checks

From the repo root, with Node and Playwright installed:

```bash
NODE_PATH=$(npm root -g) node bellwood-station-panic-next/qa/test.js
```

`qa/balance.js` prints the Rush Hour win rates, and `qa/balance.js 30 story` prints the story ones in about 90 seconds.
For test copy 5, eight faults were added on purpose. Seven were caught at once; the eighth (progress not saving) showed a gap in one suite, which now has a check for it.

## 8. Play log

The game sends nothing anywhere. It fires a `bellwood:log` event inside the page, and only the private claude.ai test page listens (`qa/test-page/capture.js`), saving to that page's own database. Lowbridge works the same way.

| Collection | One row per | Holds |
|---|---|---|
| `trips` | Attempt at a station | Mode, station, attempt number, result, seconds, bumps, dog pets, breaths, extra seconds given, peak panic, when each bag was found, where each bump happened, and the player's path twice a second |
| `events` | Start-up, sound change, mute press or skipped scene | Screen size, version, saved progress, whether the sound engine is running |
| `errors` | Page error | The message |

Every row also has the time, a random visit ID, and the browser name. Build the page with `node bellwood-station-panic-next/qa/test-page/build.js <file>`.
