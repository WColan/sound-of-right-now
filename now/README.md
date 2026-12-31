# Now

Generative music and visuals for a place at the current moment. A Rust engine composes and synthesises everything live from public data. There are no samples or recordings.

## Run

| Command | Purpose |
|---|---|
| `now/build.sh` | Build the engine to WebAssembly and regenerate `web/src/fields.js` |
| `node_modules/.bin/vite now/web --port 5192` | Development server |
| `node_modules/.bin/vite build now/web` | Production build to `now/dist` |
| `sh deploy.sh now` | Build and update https://sound-of-now.vercel.app |
| `cargo test --release` (in `now/core`) | Engine tests |
| `node now/tools/moment.mjs <lat> <lon> <id> <seconds> <outdir> [name]` | Record a place as it is now |
| `render nights [local hour]` / `render score <scene> <n>` (in `now/core/target/release`) | Print day or night types for 16 places / scores |

## Behaviour

- Plays the device's location. If location is refused, uses the time zone's city and says so. Another place can be chosen.
- Time cannot be changed. After a pause or sleep, playback rejoins the present.
- Coordinates are rounded to 0.1° before any request.
- If a source fails, playback continues from climate data and astronomy.
- Text is white or dark, whichever reads better on the picture at that moment, including while it fades up from black.

## Claude artifact

`now/artifact/build.sh` assembles `now/dist-artifact`, a version that needs no network and no location permission. It uses the live app's own files, with `data.js` and `place.js` replaced.

| | Web app | Artifact |
|---|---|---|
| Location | Device, or time zone | Time zone, search (70,285 towns), map or coordinates. The last place chosen in the device's own time zone is kept as Home |
| Weather, air, waves, birds, earthquakes, geomagnetic | Live | Unavailable; climate averages instead |
| Sun, moon, planets, season, population, language | Yes | Yes |

`artifact/places.json` is made by `tools/places.py` from GeoNames cities5000 (CC BY 4.0).

## Gallery mode

Add `?gallery` to the address, or press G. Hides all controls and defaults to speakers.

| Option | Effect |
|---|---|
| `?gallery&at=40.8,-74.2&name=Glen%20Ridge` | Fix the venue's location |
| `?gallery&travel=22` | Change place every 22 minutes |
| `?gallery&speakers=8` | Play to a level ring of 3 to 8 speakers. Speaker 1 is just left of straight ahead; the rest follow clockwise, evenly spaced. Needs an audio interface with that many output channels, otherwise stereo |

Browsers require one tap before audio starts. Chrome starts unattended with `--autoplay-policy=no-user-gesture-required`.

## How it works

`World` (raw data) → `Sense` (0 to 1 values) → `Chapter` (key, mode, tempo, instruments; every 7 min 12 s) → phrases → synthesis → third-order ambisonics → headphones, stereo or a speaker ring.

| File | Contents |
|---|---|
| `core/src/world.rs` | Inputs and derived values |
| `core/src/score.rs` | Composition |
| `core/src/engine.rs`, `core/src/dsp/` | Synthesis, reverb, spatial output, levelling |
| `web/src/forms.js`, `view.js`, `colour.js` | Ten visual forms, shader, palette |
| `web/src/why.js` | Details panel, read back from the engine |

### What belongs to a place

| Property | Scope |
|---|---|
| Melody: one figure, stated three times | Opening shared across 9°, middle across 1.5°, ending across 0.1° |
| Home key, usual melody instrument, tempo and mode offsets | 0.1° |
| Night type: tide, city, grove, open, frost, vigil | Weighted by inputs, with a fixed local bias |
| Day type: shore, street, canopy, field, plain, ice | Weighted by inputs, with a fixed local bias |

A place uses its second-ranked type in up to 30% of chapters. Loudness aims for −18 LUFS by day and −20.5 LUFS at night.

## Data

| Source | Used for | Fetched |
|---|---|---|
| Open-Meteo | Weather, air quality, sea state, history, place search | Live |
| NOAA SWPC | Geomagnetic Kp index | Live |
| USGS | Earthquakes | Live |
| GBIF | Bird records | Live |
| BigDataCloud | Place names | Live |
| CHELSA 2.1 | Climate averages | Bundled |
| NOAA ETOPO 2022 | Elevation | Bundled |
| Natural Earth | Land, countries | Bundled |
| GeoNames | Cities, country facts | Bundled |
| Glottolog, WALS | Languages | Bundled |

Sun, Moon and planet positions are calculated.

`node tools/fetch.mjs data/raw` downloads the climate and elevation, and `node tools/pack.mjs data/raw web/public/world.bin.gz` builds the bundled map. `web/public/sources.html` credits every source and is linked from Details. Open-Meteo's free service is for non-commercial use only.
