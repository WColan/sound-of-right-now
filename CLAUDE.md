# Sound of Right Now — Claude Instructions

## Apps in This Repository

| App | Folder | Version | README | Deploy | Site |
|---|---|---|---|---|---|
| Sound of Right Now (original) | `src/` | `src/version.js` | `README.md` | Built from `main` by Vercel | https://sound-of-right-now.vercel.app |
| Sound of Now | `now/` | `now/VERSION` | `now/README.md` | `sh deploy.sh now` | https://sound-of-now.vercel.app |
| SNOW | `ride/` | `ride/VERSION` | `ride/README.md` | `sh deploy.sh snow` | https://snow-now.vercel.app |
| Sugarloaf | `sugarloaf/` | `sugarloaf/VERSION` | `sugarloaf/README.md` | `sh deploy.sh sugarloaf` | https://snow-loaf.vercel.app |

- Work on one app at a time and keep changes inside its folder. Read its README first.
- Deploy `now/`, `ride/` and `sugarloaf/` only with `deploy.sh`. A plain `vercel deploy` here goes to the original site.
- Everything below "Versioning" describes the original app only.

**Shared code.** SNOW uses `now/core` (the music engine), files in `now/web/src`, `now/artifact/places.json`, and the map and credits in `now/web/public`. A change there can affect SNOW the next time it is built, so also run `npm test` in `ride/`. Changes in `ride/` never affect Sound of Now. Sugarloaf also builds from `now/`, and `people.js`, `chats.js`, `group.js`, `pages.js` and `slots.js` in its `web/src` are the same files as in `ride/web/src`: change both.

**Tests.** `npm test` at the root for the original app, in `ride/` for SNOW and in `sugarloaf/` for Sugarloaf. `cargo test --release` in `now/core`, `ride/core` or `sugarloaf/core` for the engines.

**New checkout or worktree.** Run `npm install` at the root, and `npm install` then `./build.sh` in `ride/`. SNOW's engine and map are built, not kept in git, and need Rust with `wasm32-unknown-unknown`. `deploy.sh` does this by itself.

**This repository is public.** Never commit private addresses, keys or personal details.

## Release Checklist (Required Before Every Vercel Deploy)

Before any deployment to Vercel — no exceptions, no reminders needed — always do both of these:

1. **Bump the version** of the app being deployed: `src/version.js`, `now/VERSION`, `ride/VERSION` or `sugarloaf/VERSION`. Leave the others alone.
   - Format: `YYYY.MM.DD.N` (CalVer — use today's date, increment `N` if multiple releases on same day).
   - Example: `'2026.03.13.1'`

2. **Update that app's README** to reflect any new features, controls, voices, or architectural changes introduced in this release.
   - Controls section (keyboard shortcuts, panels, UI)
   - Voices table (if voices were added/removed/renamed)
   - Architecture diagrams (if signal path changed)
   - Any other sections that are now out of date

Do this as part of the commit before deploying, not as an afterthought. The local pre-commit hook only knows `src/version.js`, so commits for `now/` and `ride/` need `git commit --no-verify`.

## Versioning

- Files: `src/version.js`, `now/VERSION`, `ride/VERSION`, each counted separately
- Scheme: CalVer `YYYY.MM.DD.N[.P]`
  - `N` = daily build counter (start at 1, increment for same-day releases)
  - `P` = optional point release for patches within the same build

## Tech Stack

- Vanilla JS (ES modules), Vite v7, Tone.js v15, Canvas 2D, Vitest
- Deployed to Vercel

## Key Paths

- Version: `src/version.js`
- Entry: `src/main.js`
- Music engine: `src/music/engine.js`
- Weather → Music mapping (pure fn): `src/music/mapper.js`
- Parameter interpolation: `src/music/interpolator.js`
- Chord/harmony progression: `src/music/progression.js`
- Long-form expression arcs: `src/music/movement.js`
- Scale/note utilities: `src/music/scale.js`
- UI: `src/ui/`
- Weather fetching: `src/weather/fetcher.js`
- Voices: `src/music/voices/` (pad, arpeggio, bass, drone, melody, texture, percussion, windchime, choir)

## Dev Commands

```
npm run dev          # Dev server at localhost:5173 (HMR enabled)
npm run build        # Production bundle → dist/
npm test             # Run tests once
npm run test:watch   # Continuous test watch
```

## Architecture: Data Flow

```
[Weather APIs] → fetcher.js → mapper.js → interpolator.js → engine.js → Audio
                                                                ↓
                                                     visualizer.js / display.js
```

- `mapper.js` is a **pure function** — no side effects, easy to unit test without Tone.js
- `interpolator.js` distinguishes **continuous params** (ramp smoothly) vs **discrete params** (snap at musical boundaries like key changes)
- `engine.js` owns the full Tone.js audio graph; all 9 voices connect here

## Adding a New Voice

1. Create `src/music/voices/yourvoice.js` — export `createYourVoice()` returning the voice interface (see below)
2. Instantiate in `engine.js` and wire into the audio graph (gain → effects → master bus)
3. Add volume/param handling in `engine.js` `updateParams()`
4. Add relevant output params to `mapper.js` (the weather → music mapping)
5. Add those params to `interpolator.js` `CONTINUOUS_PARAMS` or `DISCRETE_PARAMS`
6. Update README.md voices table

### Voice Interface Contract

Every voice must implement:
```js
{
  output: Tone.Gain,           // Connect this to the audio graph
  play(note, duration, vel),   // Play a single note
  playChord(notes, duration),  // Play multiple notes
  stop(),                      // Stop all sound immediately
  pause(),                     // Pause (preserve state)
  resume(),                    // Resume from paused state
  dispose(),                   // Tear down all Tone.js nodes
}
```
Some voices also expose `rainOutput` (texture voice) for parallel routing.

## Testing Conventions

- Tests are **colocated** with source files as `*.test.js`
- Framework: Vitest (`describe`, `it`, `beforeEach`, `expect`)
- Tone.js synthesizers and `Tone.Loop` must be mocked — see existing tests for patterns
- Pure functions (mapper, scale, movement) need no Tone.js mocking
- DOM tests use `src/test/fake-dom.js` helpers

## Parameter Types (Interpolator)

When adding mapper output params, classify them in `interpolator.js`:
- **Continuous** — volumes, filter cutoffs, reverb decay, LFO rates → ramp smoothly (3–30s)
- **Discrete** — root note, scale mode, arpeggio pattern, category — snap only at musical phrase boundaries
- **Metadata** — display strings (location, weather description) — ignored by interpolator

## External APIs (All Free, No Keys Required)

- **Weather + Air Quality:** Open-Meteo (`open-meteo.com`)
- **Geocoding / Reverse Geocoding:** Open-Meteo Geocoding API
- **Tides:** NOAA Tidal Predictions (`api.tidesandcurrents.noaa.gov`)
- **Moon phase / Season / Biome:** Local calculations or Open-Meteo land-cover
