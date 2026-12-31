# Midnight over London: how it's made

The finished page is the folder next door, `newyearlive/`, live at https://jsip.uk/newyearlive. It has no build step and loads nothing from other sites, so you can copy that folder anywhere and it runs. This folder holds the two scripts that made its sound and its Earth.

## What happens

| Clock | On screen |
|---|---|
| any time | Earth from orbit, with midnight sweeping round it and each city's fireworks going up as it arrives |
| 23:59:22 | if the page is open, it dives to the Thames by itself |
| 23:59:50 | drones count down from 10 |
| 00:00:00 | Big Ben, "2027" with the London Eye as the zero, then a scored display with your words in the sky |
| 00:02:50 | back up to orbit |

It uses the clock and time zone of the device it's on. Tap once beforehand, because browsers block sound until you do.

## Files

- `newyearlive/js/show.js`: the whole running order. Fireworks, cameras, lyrics and drones, all timed in bars from midnight (100 bpm).
- `newyearlive/js/fireworks.js`: every kind of shell, worked out on the graphics chip from its launch time alone.
- `newyearlive/js/city.js`: London, in metres, turned 13° so the river runs up the screen.
- `newyearlive/js/earth.js`: the globe, the city list and their time zones.
- `newyearlive/js/render.js`, `gl.js`: sky, water, smoke, glow and the final picture.
- `newyearlive/js/audio.js`: plays the score, and makes every bang live.
- `newyearlive/js/main.js`: moves between orbit, dive, show and free play.

## Rebuild the sound

Needs Python with numpy and scipy, plus `espeak-ng` and `ffmpeg`.

    python3 score.py ../newyearlive/assets/score.mp3

The file starts 34 seconds before midnight. If you change its length or tempo, change `START`, `END` and `BAR` in `show.js` to match.

## Rebuild the Earth

`textures.py` makes the three `.webp` maps from the example images in the npm package `three-globe` 2.31.0.

    npm pack three-globe@2.31.0 && tar xzf three-globe-2.31.0.tgz
    python3 textures.py package/example ../newyearlive/assets

## Test it without waiting for midnight

Open the page, then in the browser console:

    midnight.seek(1.9)      // freeze the show 1.9 seconds after midnight
    midnight.go()           // run it now
    midnight.state          // where it's got to

## Re-record the film

The film at `newyearlive/film/` is the page itself, drawn one frame at a time at 1920 by 1080 and 30 frames a second. It needs Node with Playwright, plus numpy, scipy and `ffmpeg`. Run it from a scratch folder; on four processors it takes about 25 minutes.

    mkdir -p film
    for i in 1 2 3 4; do node film.js film/hd 1920x1080 & done; wait   # stills
    node film-sound.js film/show.wav                                   # the score and every bang, mixed as the page mixes them
    python3 film-pad.py                                                # adds the music under the opening and the ending

Then join the `a_*.jpg` frames (the opening) and the `s_*.jpg` frames (the rest) with `film/mix.wav` in `ffmpeg`.

## Credits

- Earth imagery: NASA Blue Marble and Black Marble, public domain.
- Fonts: Hammersmith One and Cabin, SIL Open Font License.
- Westminster Quarters and "Auld Lang Syne": traditional, public domain. This arrangement was made for this page.
