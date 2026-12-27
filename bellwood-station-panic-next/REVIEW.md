# Bellwood Station Panic v2.1.0: review, QA and plan

27 December 2026. Test copy only. The live game is still v2.0.2 and has not been touched.

## 1. Where it stands

| Item | Result |
|---|---|
| Build | v2.1.0 TEST COPY 2 (the label is on the title screen) |
| Rush Hour mode | Built, all 5 stations open from the start |
| Automated checks | 195 passed, 0 failed, on 5 window sizes and 7 phone or tablet layouts |
| Story mode | Same maps, times, errands and dialogue. 75 bot runs gave the same times as v2.0.2 at every station |
| Not tested | A real phone, Safari, Firefox, and sound by ear. Everything ran in Chromium |
| Not proven | That the difficulty feels right. A bot set the times, not people |

## 2. Rush Hour

Bags 1 to 4 in order, then the train. No errands, no dialogue. The dog calms you as you run past and press the button.
A bump costs 18 panic and 4 seconds. Your time is the seconds used, bump penalties included.

Share of runs won, 60 per cell. `qa/balance.js` reprints this table.

| Station | Seconds | Commuters | Start panic | Careful | Average | Clumsy | Ignores the crowd |
|---|---|---|---|---|---|---|---|
| 1 Bellwood | 35 | 5 | 40 | 100% | 100% | 88% | 5% |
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

Best times set in the first test copy came from the easier version, so they are not a fair comparison.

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

Still open, and in the live game too: with two tabs open, pressing MUTE in the older tab wipes story progress made in the other. It is the same cause as the best times fault. Left alone because the brief covered best times only.

## 4. Changes you will notice in story mode

| Change | Why |
|---|---|
| Upright phones show almost the whole platform | It used to be blank bars above and below |
| The view drops a little once you move | You could only see about 35 pixels below you, so commuters appeared late |
| Walking up beside the train door slides you in | The doorway is only 18 pixels wide |
| The Hillcrest commuter now walks | Bug 1. Hillcrest is slightly harder as a result |
| New title screen with two cards | Story on the left, Rush Hour on the right |

Tried and removed: pointing the BAG marker at the nearest bag. It was 1 to 2 seconds quicker at three stations and about 2 slower at the other two.

## 5. Improvement plan

| Order | Job | Size |
|---|---|---|
| 1 | John plays all 5 Rush Hour stations on his phone. Adjust times from that | Small |
| 2 | Release v2.1.0 (section 6) | Small |
| 3 | Protect story progress across two tabs, as best times now are | Small |
| 4 | Make the small HUD line bigger on phones. It is about 6 pixels tall on an iPhone 13 | Small |
| 5 | Let finished players replay any story station. CONTINUE only offers station 5 | Small |
| 6 | Make the market trolley roll in. It currently appears from nowhere | Medium |
| 7 | Sixth station, placed before Lantern Terminus, with saves migrated | Large |

Needs a decision from John: the five station briefings are written but never shown. They have been left alone.

## 6. Release steps, after approval

1. Copy `bellwood-station-panic-next/index.html` over `bellwood-station-panic/index.html`.
2. In the live file, set `SAVE_KEY` back to `bellwood-journey-v1`. Best times and the TEST COPY label follow from it.
3. Move `qa/` into the live folder if wanted, then delete `bellwood-station-panic-next/`.
4. Load the live page with an existing save and check CONTINUE.

## 7. Running the checks

From the repo root, with Node and Playwright installed:

```bash
NODE_PATH=$(npm root -g) node bellwood-station-panic-next/qa/test.js
```

It takes about 15 seconds. `qa/balance.js` prints the Rush Hour win rates and takes about 25.
The suite was checked against faults added on purpose and against the first test copy, and it caught every one.
