# Ride

A snowboard and ski game driven by [Sound of Now](../now). The mountain belongs to a place, the light and weather are the place's own, and the music is Sound of Now's, building with the ride.

## Run

```
cd ride
npm install
./build.sh       # Rust to WebAssembly, needs wasm32-unknown-unknown
npm run dev      # http://localhost:5291
```

`?at=lat,lon&name=Name` starts at a set place. `&mode=free|trial|race|tricks` and `&face=0..3` choose what is selected. `&auto` lets the rider steer themself. `&still` stops the clock, for tests that step time with `ride.tick(ms)`.

## Modes

| | |
|---|---|
| Free ride | No clock. Music stays near Sound of Now's own level |
| Time trial | Splits, medals, and the ghost of the best run on this device |
| Race | Five computer riders |
| Tricks | Score, with medals set by what a simulated rider scores on the course |

## Courses

Each place has one mountain with four faces: Summit, Steep, Trees (Rocks where nothing grows) and Park. Shape comes from the place and never changes. Jumps, rails and notes are laid out again each local day. A simulated rider has to finish a course before it is used.

| From now | In the game |
|---|---|
| Place | Mountain shape and tune |
| Local date | Jumps, rails and note positions |
| Climate, green cover, aridity, volcanic regions | Snow line, then grass, sand or volcanic ash |
| Sun, moon, cloud, haze, rain, snow, wind | Light, visibility, what falls, headlamp at night |
| Tune | Lights along the way down, one for each note |
| Beat | Countdown, and extra points for landing on it |

## Controls

| | Keyboard | Touch | Controller |
|---|---|---|---|
| Steer, spin | A D, ← → | Left half, drag | Left stick |
| Flip | W S, ↑ ↓ | Left half, drag | Left stick |
| Jump | Hold and release Space | Right half, hold and release | A / ✕ |
| Grab | J K L U I O | Right half, swipe and hold | X Y B, with LB / L1 for more |
| Boost | E | Button | Right trigger |
| Brake | Shift | Two fingers on the right half | Left trigger |
| Look around | Drag with the mouse | Drag, top of screen | Right stick |
| Change view | V | View button | Click right stick |
| Restart | R | Pause menu | View / Create |
| Pause | Esc | Button | Menu / Options |

The camera keeps its height above the slope, so the way ahead stays in sight on steep ground. Looking around lasts while held, then the view returns by itself. The views are Standard, High and Close, and the choice is kept on the device.

The menus work with arrow keys and with a controller. The controls are listed on screen for the first three starts on a device, and in the pause menu.

## Sound

`drive.rs` adds drums, bass and a brighter pattern to Sound of Now's engine, along with ground, wind and rail sound. How much is heard follows speed, combos, boost and streaks of notes. The low end drops out in the air and returns on landing. Everything is synthesised.

Two small hooks were added to `now/core` for this: separate levels for each instrument, and a last step split from rendering. Sound of Now's own output is unchanged, byte for byte.

## Parts

| | |
|---|---|
| `core/src/mountain.rs` | Height, ground, trees and sunlight at any point |
| `core/src/course.rs` | The day's jumps, rails and notes |
| `core/src/ride.rs` | Riding, air, rails, crashes, scoring and the computer riders, 120 steps a second |
| `core/src/drive.rs` | Music layers and riding sounds |
| `core/src/ffi.rs` | C interface; also exports Sound of Now's |
| `core/src/bin/mix.rs` | Writes recordings of the mix at each level, with loudness |
| `web/src/ground.js` `plants.js` `built.js` `sky.js` `light.js` | Terrain, trees and shadows, ramps and rails, sky, shared light |
| `web/src/figure.js` `rider.js` | The rider's body, movement and gear |
| `web/src/effects.js` | Tracks, spray, falling weather, notes |
| `web/src/game.js` `input.js` `sound.js` `store.js` `here.js` | Modes, camera and display, controls, audio thread, bests and ghosts, place and readings |
| `web/public/worklet.js` | Audio thread |
| `artifact/build.sh` | Offline version for a Claude artifact |

Downhill faces the equator, as the listener does in Sound of Now, so the Sun, the Moon and each note sit where they are heard.

## Tests

`cd core && cargo test --release`. These ride 240 courses (60 places, four faces) to the finish, run a whole race on each face, and check turns, spins, flips and crashes.
