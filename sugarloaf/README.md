# Sugarloaf

Sugarloaf Mountain in Maine, playable. Riding, people and music come from [SNOW](../ride), and the music engine from [Sound of Now](../now). The ground, trails, lifts and buildings are the real ones.

It is separate from SNOW: its own folder, engine and save. It reads `now/` when built and changes nothing there or in `ride/`. It is at https://snow-loaf.vercel.app, put there with `sh deploy.sh sugarloaf` from the top of the repository.

## Run

```
cd sugarloaf
npm install
./build.sh       # Rust to WebAssembly, needs wasm32-unknown-unknown
npm run dev      # http://localhost:5292
```

`?trail=Tote Road` starts at the top of a trail. `&mode=free|trial|race|tricks` chooses the mode. `&auto` lets the rider steer themself. `&still` stops the clock, for tests that step time with `ride.tick(ms)`.

## The mountain

| | | From |
|---|---|---|
| Ground | 5.3 × 5.3 km at 3 m, from the summit snowfields to below the village, with Burnt Mountain and Brackett Basin | USGS lidar |
| Distance | Bigelow Range, Mount Abraham and the valleys | USGS elevation |
| Trails | 159, with their names, ratings, widths and grooming | OpenStreetMap |
| Lifts | 15, with their towers, seats and ride times | OpenStreetMap |
| Buildings | 575 outlines | OpenStreetMap |
| Woods, cleared snow, rock | Where they are in photographs from the air | USDA NAIP |

Trail widths are measured from the photographs where the edges can be made out. Groomed trails are smoothed, mogul trails have bumps, and the woods thin out towards the snowfields. Building heights, colours and windows are estimates. Buildings can't be entered.

Kickers, rails, notes and people are added by the game and laid out again each local day. They are not the resort's own. The four terrain parks (Skybound, Spurline, Stomping Ground, Haywire) have the most.

## Open mountain

A free ride starts on foot at the base, facing the summit. Every trail and all the woods between them are open, and one ride goes on for as long as you like. The only limit is the edge of the measured ground, shown as `Edge of map` from 160 m away.

- **Lifts** (C) lists all 15, nearest first. Choosing one goes to its foot and onto the next chair. The ride takes as long as the real one. Holding Shift, the left trigger (ZL) or the button on screen speeds it up, and Skip goes straight to the top. On a lift, top right is its name, seats, heights and time left.
- **Trail map** (M) shows every trail, every lift, and where you are. Choosing a trail starts at its top.
- **The trail you are on** and its rating are always top right. Off the trails it is the nearest one, with how far away. Tapping it opens the trail map.
- Start, in the menu, can be Base or Top of a trail.

## Uphill

In free ride, coasting up takes speed. From 54 km/h a rider climbs 7 to 8 m, from 29 km/h about 2.5 m. Out of speed, the rider comes to a stop across the slope.

| Way up | Steepest | Speed on a 15% slope |
|---|---|---|
| Skating on skis | 30% | 3.4 m/s |
| Pushing a snowboard with one foot | 14% | Too steep |
| Walking, running | 115% | 3.1 m/s, 6 m/s |
| Skins, hurrying | 52% | 3.6 m/s, 6.5 m/s |

- **Skating**: keep the tuck control held as the speed runs out. From a stop, look up the slope first. Boost lengthens the stride.
- **Skins**: `Put on skins`, standing or stopped on snow. The skis stay on the snow and slide, the heels lift, and the poles are used in turn. A snowboard comes apart into two halves. Steeper slopes need crossing back and forth. Riding takes them off.

Timed runs start at the top and keep SNOW's handling.

## Summit

The radio towers stand where they do on the mountain. They have one surprise.

## Modes

Time trial, race and tricks run from the top of one trail to the bottom, by way of the trails it leads into.

## People

About 880 people stand and sit around the mountain, no two the same, and a different lot each day. Everyone has a name, clothes, skis or a snowboard, and things to say. 127 of them have lines of their own.

Anyone can be asked to ride with you: stand near them and choose Invite. About one in eight says no, and means it for ten minutes. Up to four come along. Each has their own way of riding, on skis or a snowboard: straight and fast, long carves, short turns, slow and careful, and so on. They follow where you go, wait when you stop, catch up when they are left behind, take the lift with you (one beside you, the rest on the next chairs) and sit down at a fire when you do. The menu lists the group and how each of them rides. To part, choose Say goodbye there or beside them. Going back to the title ends the group. Timed runs and races are ridden without them, and they never change your own run.

On a lift there is someone new beside you each time, with more than 40 conversations between them, taken in order so that none repeats until all have been heard. Some are parts of one story, told by different people.

## Amos

Amos the Moose says hello at the base and walks about there. He stops for anyone who comes near, waves at riders going past, and has something to say about the mountain and today's weather. The model is made for this game (`web/src/amos.js`).

## Conditions

Always Sugarloaf's, wherever the player is. The device's location is never asked for. Weather is requested for the summit itself (45.0318, −70.3131). Clock, Sun, Moon and stars are the mountain's own, and can't be changed.

## Controls

|  | Keyboard and trackpad | Touch | Xbox, PlayStation | Nintendo Switch |
|---|---|---|---|---|
| Steer | A D, ← → | Left thumb | Left stick | Left stick |
| Tuck for speed, skate uphill | W, ↑ | Left thumb up | Stick up | Stick up |
| Slow, stop | S, ↓ | Left thumb down | Stick down | Stick down |
| Jump | Hold and release Space | Right side, hold and release | A / ✕ | Hold and release B |
| Spin, flip | A D W S while holding Space, or in the air | Left thumb while holding | Left stick while holding | Left stick while holding |
| Grab | J K L U I O | Swipe while holding | X Y B, with LB / L1 for more | Y X A, with L for more |
| Boost | E | Button | RB / R1 | R |
| Stop on the left edge, the right edge |  |  | Left trigger, right trigger | ZL, ZR |
| Skins on, off | T, when stopped | Button | X / □, when stopped | Y, when stopped |
| Radio off | Q | Button | Menu | Menu |
| Speed up a lift | Hold Shift | Hold button | Either trigger | ZL or ZR |
| Get off | Stop, then hold S | Stop, then keep thumb down | Stop, then hold stick down | Stop, then hold stick down |
| Look around | Click and drag, or two fingers | Drag, top of screen | Right stick | Right stick |
| Change view | V | View button | Click right stick | Click right stick |
| Restart | R | Menu | View / Create in a timed run | − in a timed run |
| Lifts | C, when slow or stopped | Button | LB / L1 | L |
| Trail map | M, or click the trail name | Button, or the trail name | View / Create | − |
| Pause | Esc | Menu | Menu / Options | + |

The triggers go by how far they are pressed: a little holds a skid that takes off some speed, all the way is a hockey stop. From one to the other swings the board across to the other edge. The stick still steers. With the stick or keys, or both triggers, the board turns to whichever side the turn was already going.

| On foot | Keyboard and trackpad | Touch | Xbox, PlayStation | Nintendo Switch |
|---|---|---|---|---|
| Walk | W A S D | Left thumb | Left stick | Left stick |
| Run | Shift | Thumb further | Either trigger | ZL or ZR |
| Talk, use | E, F | Buttons | A / ✕, B / ○ | A, B |
| Invite | G | Button | RB / R1 | R |
| Skins on, off | T | Button | B / ○ | B |
| Throw a snowball | J | Button | X / □ | Y |
| Look around | Click and drag, or two fingers | Drag, right side | Right stick | Right stick |
| Ride, stand up | Space | Button | Y / △ | X |
| Length of a meditation | 1, 2, 3, 4 | Buttons | A, X, B, RB / ✕, □, ○, R1 | A, Y, B, R |

A small thumb movement is a slight lean. A still or shaky thumb is smoothed, a quick one is not, and coming back from a lean takes less travel than going into it. Turns are sharp when slow and longer at speed, for every kind of control.

The camera keeps its height above the slope, so the way ahead stays in sight on steep ground. The right stick sets how fast the view turns: a small push for a small look, a full push to go round in about two seconds. After letting go the view stays for a moment and then returns gently. `Camera speed` (Slow, Normal, Fast) and `Camera returns` (Soon, Later, Never) are in the menu. The views are Standard, High and Close. All three choices are saved.

Stopping throws the skis or board across on the side already being turned to, or on the side the rider is heading.

A controller is found once one of its buttons is pressed with the page in front. A Switch Pro Controller works by USB. Its buttons are shown by their own names, and in menus A chooses and B goes back. On the trail map a stick moves the ring, A rides or boards what is chosen, and B closes.

The menus work with arrow keys and with a controller. The controls are listed on screen for the first three starts on a device, and in the menu.

## Rebuilding the mountain

`web/public/mountain.bin.gz` and `mountain.json` are in the repository, so this is only for changing them.

```
python3 -m venv venv && venv/bin/pip install numpy scipy pillow tifffile
venv/bin/python data/fetch.py src        # Downloads elevation, photographs and map data
venv/bin/python data/bake.py src look    # Writes the two files, and pictures to check them by
```

## Parts

| | |
|---|---|
| `data/fetch.py` `bake.py` `geo.py` | Downloads the sources and makes the mountain |
| `core/src/mountain.rs` | The measured mountain: height, cover, trails and walls at any point |
| `core/src/mate.rs` | Those who ride with you |
| `web/src/people.js`, `chats.js`, `group.js` | Who there is, conversations on the lift, and the group |
| `core/src/course.rs` | The day's ramps, rails, notes and people |
| `core/src/ride.rs` | Riding, as in SNOW, with the whole mountain open |
| `web/src/ground.js` `plants.js` `village.js` | Snow and distance, trees, buildings |
| `web/src/lifts.js` `signs.js` `map.js` | Lifts, trail signs, trail map |
| `web/src/radio.js` | The radio at the summit |
| `web/src/amos.js` | Amos |
| `web/src/here.js` | Sugarloaf's conditions |
| `web/src/game.js` | Modes, camera and display |
| `web/public/preview.jpg` | The picture shown with a shared link, 1200 × 630. Its description is in `web/index.html` |

The rest is described in [SNOW's README](../ride/README.md).

## Tests

`npm test` checks that every script can be read, that conditions are only ever Sugarloaf's, touch and controller input, the camera, the radio and saves. `cd core && cargo test --release` rides the trails, and wanders far from them.

## Sources

Listed in `web/public/sources.html`, linked from the menu. Map data © OpenStreetMap contributors, ODbL. Not made by or connected with Sugarloaf Mountain Resort.
