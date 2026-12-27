# Ride

A snowboard and ski game driven by [Sound of Now](../now). The mountain belongs to a place, the light and weather are the place's own, and the music is Sound of Now's, building with the ride.

## Run

```
cd ride
npm install
./build.sh       # Rust to WebAssembly, needs wasm32-unknown-unknown
npm run dev      # http://localhost:5291
```

`?at=lat,lon&name=Name` starts at a set place. `&mode=free|trial|race|tricks` and `&face=0..11` choose what is selected. `&auto` lets the rider steer themself. `&still` stops the clock, for tests that step time with `ride.tick(ms)`.

### Full screen on iPhone

Served from its own address, Ride added to the Home Screen opens without browser bars and draws behind the clock and the home bar. iOS reads these settings when the icon is added, so an older icon has to be removed and added again. The address must be https, which the sound needs. In a Claude artifact the page is a frame inside claude.ai, so claude.ai decides the space around it.

## Modes

| | |
|---|---|
| Free ride | No clock. Music stays near Sound of Now's own level |
| Time trial | Splits, medals, and the ghost of the best run on this device |
| Race | Five computer riders |
| Tricks | Score, with medals set by what a simulated rider scores on the course |

## Locations

Each place has twelve locations. Their shape comes from the place and never changes. Jumps, rails, notes and everything standing on them are laid out again each local day. A simulated rider has to finish the main run and every other trail before a course is used.

| | Surroundings | Other trails |
|---|---|---|
| Summit | Ground falls away on both sides, then an open bowl | Cliff, bowl, glade, lodge |
| Ridge | Narrow crest between jagged peaks | Bowl, cliff, camp |
| Chute | Dark rock walls, opening onto a plain | Two gullies, cliff, lodge |
| Cliffs | A shelf: mesa wall on one side, drop on the other. Arches | Two cliffs, gully, lodge |
| Glacier | Ice spires, crevasses | Ice tunnel, ice towers, camp |
| Forest | Low wooded hills. Boulders where nothing grows | Three glades, cliff, lodge |
| Canyon | Layered rock walls, arches | Slot, rim, camp |
| Quarry | Cut benches, stone blocks, machines | Tunnel, rails, cliff, lodge |
| Park | Lifts, crowds, containers | Halfpipe, two rail lines, lodge |
| Village | Houses and lamps below one great peak | Alley, rooftops, square |
| Lake | Ring of mountains round a lake, frozen or open | Glade, lakeside, cliff |
| Bay | Town, lighthouse and sea | Bowl, cliff, glade, harbour |

Signs on the snow and on screen name each trail before it splits off. Trails rejoin the main run. The lodge, camp, square, lakeside and harbour are places to stop: the music settles and the view goes slowly round.

Along the way: houses, cabins, log piles, tents, fires, stalls, boats, machines, stands of trees and heaps of boulders in mid-trail, and up to about 600 people. Log piles, crates, stone blocks and the village roofs can be ridden over. Snowmen and hay bales can be knocked down.

| From now | In the game |
|---|---|
| Place | Mountain shape and tune |
| Local date | Jumps, rails and note positions |
| Climate, green cover, aridity, volcanic regions | Snow line, then grass, sand or volcanic ash |
| Sun, moon, cloud, haze, rain, snow, wind | Light, visibility, what falls, headlamp at night |
| Tune | Lights along the way down, one for each note |
| Beat | Countdown, and extra points for landing on it |

## Riding

- On grass, sand and ash the board and skis stand on wheels. They fold away on snow.
- Rails keep the speed they are entered with. The score is by the metre.
- After a fall the rider slides to a stop, sits, gets up and sets off again. Only a fast fall includes a roll, and never more than one.
- The boost meter shows the level as a percentage, what was just added, and what has just been used. On touch screens a ring round the button shows the same.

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
| `core/src/mountain.rs` | The twelve locations and their trails: height, ground, trees and sunlight at any point |
| `core/src/course.rs` | The day's jumps, rails, notes and scenery |
| `core/src/ride.rs` | Riding, air, rails, crashes, scoring and the computer riders, 120 steps a second |
| `core/src/drive.rs` | Music layers and riding sounds |
| `core/src/ffi.rs` | C interface; also exports Sound of Now's |
| `core/src/bin/mix.rs` | Writes recordings of the mix at each level, with loudness |
| `web/src/ground.js` `plants.js` `built.js` `sky.js` `light.js` | Terrain, trees and shadows, ramps and rails, sky, shared light |
| `web/src/scenery.js` | Buildings, people, signs, lifts, tunnels, water |
| `web/src/figure.js` `rider.js` | The rider's body, movement and gear |
| `web/src/effects.js` | Tracks, spray, falling weather, notes |
| `web/src/game.js` `input.js` `sound.js` `store.js` `here.js` | Modes, camera and display, controls, audio thread, bests and ghosts, place and readings |
| `web/public/worklet.js` | Audio thread |
| `artifact/build.sh` | Offline version for a Claude artifact |

Downhill faces the equator, as the listener does in Sound of Now, so the Sun, the Moon and each note sit where they are heard.

## Tests

`cd core && cargo test --release`. These ride every location and every trail to the finish at a set of places, run whole races, and check turns, spins, flips, falls and that rails keep speed. `PLACES=30` sets how many places, and `WHY=1` prints why a course was laid out again.
