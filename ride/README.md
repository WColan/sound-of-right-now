# Ride

A snowboard game driven by [Sound of Now](../now). The mountain belongs to a place, the light is the light there now, and the music is Sound of Now's own.

Status: milestone 0 of 6. One open slope, free ride, for measuring speed and controls.

## Run

```
cd ride
npm install
./build.sh       # Rust to WebAssembly, needs wasm32-unknown-unknown
npm run dev      # http://localhost:5291
```

`?at=lat,lon&name=Name` starts at a set place. `&auto` lets the rider steer themself.

## Controls

| | Keyboard | Touch | Controller |
|---|---|---|---|
| Steer | A D, arrows | Left half, drag | Left stick |
| Jump | Hold and release Space | Right half, hold and release | A / ✕ |
| Brake | Shift | Two fingers on the right half | Left trigger |
| Boost | E | None yet | Right trigger |
| Restart | R | Button | View |
| Pause | Esc | Button | Menu |

## Parts

| | |
|---|---|
| `core/src/mountain.rs` | Height, trees and sunlight at any point |
| `core/src/ride.rs` | Riding physics, 120 steps a second |
| `core/src/ffi.rs` | C interface; also exports Sound of Now's |
| `web/src/ground.js` `plants.js` `sky.js` `light.js` | Terrain, trees, sky and shared light |
| `web/src/game.js` `input.js` `here.js` | Loop and camera, controls, place and readings |
| `artifact/build.sh` | Offline version for a Claude artifact |

Downhill faces the equator, as the listener does in Sound of Now, so the Sun, the Moon and each note sit where they are heard.

Tests: `cd core && cargo test --release`
