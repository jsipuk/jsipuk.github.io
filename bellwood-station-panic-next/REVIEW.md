# Bellwood Station Panic v2.1.0: review, QA and plan

27 December 2026. Test copy only. The live game is still v2.0.2 and has not been touched.

## 1. Where it stands

| Item | Result |
|---|---|
| Rush Hour mode | Built, all 5 stations open from the start |
| Automated checks | 144 passed, 0 failed, on desktop and 7 phone or tablet layouts |
| Story mode | Same maps, times, errands and dialogue. Movement, clock and panic match v2.0.2 frame by frame at stations 1, 2, 3 and 5 |
| Not tested | A real phone, Safari, Firefox, and sound by ear. Everything ran in Chromium |
| Not proven | That the difficulty feels right. A bot set the times, not people |

## 2. Rush Hour

Bags 1 to 4 in order, then the train. No errands, no dialogue. The dog calms you as you run past and press the button.
A bump costs 12 panic and 2 seconds. Your time is the seconds used, bump penalties included.

| Station | Seconds | Commuters | Average bot | Careless bot wins |
|---|---|---|---|---|
| 1 Bellwood | 35 | 4 | 24.1 | 40 of 40 |
| 2 Lakeside Halt | 32 | 5 | 23.3 | 33 of 40 |
| 3 Market Junction | 40 | 6 | 29.9 | 40 of 40 |
| 4 Hillcrest | 44 | 7 | 35.2 | 24 of 40 |
| 5 Lantern Terminus | 46 | 8 | 35.9 | 36 of 40 |

The average bot dodges, but reacts late and takes wrong turns. The careless bot never dodges. Both know the route, so a new player will be slower.
All of these numbers sit in the `RUSH` table in `index.html`.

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
| 3 | Make the small HUD line bigger on phones. It is about 6 pixels tall on an iPhone 13 | Small |
| 4 | Let finished players replay any story station. CONTINUE only offers station 5 | Small |
| 5 | Make the market trolley roll in. It currently appears from nowhere | Medium |
| 6 | Sixth station, placed before Lantern Terminus, with saves migrated | Large |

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

It takes about 10 seconds. Seven faults were added on purpose to test the suite, and it caught all seven.
