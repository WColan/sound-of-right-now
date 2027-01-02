# Sugarloaf

Sugarloaf Mountain in Maine, playable. Riding, people and music come from [SNOW](../ride), and the music engine from [Sound of Now](../now). The ground, trails, lifts and buildings are the real ones.

It is separate from SNOW: its own folder, engine and save. It reads `now/` when built and changes nothing in `ride/`. The one thing it asks of Sound of Now's engine that the others don't is `Engine::set_tune`, to give it the tune it tells. It is at https://snow-loaf.vercel.app, put there with `sh deploy.sh sugarloaf` from the top of the repository.

## Run

```
cd sugarloaf
npm install
./build.sh       # Rust to WebAssembly, needs wasm32-unknown-unknown
npm run dev      # http://localhost:5292
```

`?trail=Tote Road` starts at the top of a trail. `&mode=free|trial|race|tricks` chooses the mode. `&auto` lets the rider steer themself. `&still` stops the clock, for tests that step time with `ride.tick(ms)`. `?tunes` names the tune each time it changes.

## The mountain

| | | From |
|---|---|---|
| Ground | 6.6 × 6.6 km at 3 m, from the summit snowfields to the Outdoor Center, with Burnt Mountain and Brackett Basin | USGS lidar |
| Distance | Bigelow Range, Mount Abraham and the valleys | USGS elevation |
| Trails | 159, with their names, ratings, widths and grooming | OpenStreetMap |
| Nordic trails | 22 with names, and the links between them: 40 km | OpenStreetMap |
| Areas | Brackett Basin, Burnt Mountain and Eastern Territory, 283, 248 and 377 acres | OpenStreetMap |
| Lifts | 15, with their towers, seats and ride times | OpenStreetMap |
| Buildings | 673 outlines | OpenStreetMap |
| Woods, cleared snow, rock | Where they are in photographs from the air | USDA NAIP |

Trail widths are measured from the photographs where the edges can be made out. Groomed trails are smoothed, mogul trails have bumps, and the woods thin out towards the snowfields. Building heights, colours and windows are estimates. Buildings can't be entered, save one.

Kickers, rails, notes and people are added by the game and laid out again each local day. They are not the resort's own. The four terrain parks (Skybound, Spurline, Stomping Ground, Haywire) have the most.

## Open mountain

A free ride starts on foot at the base, facing the summit, with skis. A snowboard can be chosen under `Rider` in the menu or at any ski rack, and the choice is kept. Every trail and all the woods between them are open, and one ride goes on for as long as you like. The only limit is the edge of the measured ground, shown as `Edge of map` from 160 m away.

- **Lifts** (C) lists all 15, nearest first. Choosing one goes to its foot and onto the next chair. The ride takes as long as the real one. Holding Shift, the left trigger (ZL) or the button on screen speeds it up, and Skip goes straight to the top. Lifts are ridden with skis or board on: glide or stop within 24 m of the foot of one and choose it. The chair comes round behind the rider, who sits as it arrives. At the top the rider stands, glides clear facing away from the lift and stops, still wearing them. Nobody, guests and other riders included, passes through a lift house. On the T-bar, Bateau, riders stand: the bar comes down behind their hips on its cord, they lean back with a hand on the stick, and skis or board follow the slope. Let go at the top, it reels back up. On a lift, top right is its name, seats, heights and time left.
- **Trail map** (M) shows every trail, every lift, and where you are. Choosing a trail starts at its top. See [Runs, log and trail map](#runs-log-and-trail-map).
- **The trail you are on** and its rating are always top right. Off the trails it is the nearest one, with how far away. Tapping it opens the trail map.
- **Compass**, top middle: the points of the compass going by, and the bearing you are looking along, as `NW 326°`.
- **Mini map** (H, or click the left stick): the ground round you from above, with the way you look at the top and `N` on the rim. Trails are in their sign colours as wide as they are, glades dashed, Nordic trails teal, lifts red, and the Outdoor Center a square. The pink arrow is you, pointing the way you face. Names are written along the lines, up to ten, the one underfoot in bold and always there. It shows 150 m, 300 m or 600 m to the edge: H goes on through them to off, clicking it goes through the three, and Settings has all four. Each device keeps its own choice: it starts on at 150 m on a computer and off on a phone or tablet, where it is smaller, under Menu, lets touches through, and is hidden while the controls are listed.
- Start, in the menu, can be Base or Top of a trail.

## Snow today

Worked out from the last 72 hours of readings at the summit: snowfall, rain, temperature and wind. The menu names it (Powder, Packed powder, Windblown, Hard packed, Icy, Wet snow) with the new snow in centimetres.

- **Backwards**: half a turn in the air on skis lands facing back up the hill, and the ride goes on that way. Another half turn faces forward again. Braking, skating and slowing right down turn the skier round on the snow. On a snowboard it lands with the other foot in front, until another half turn or skating.
- **Powder** lies deepest in the woods and on trails that are not groomed. Groomed trails are cleared at 4:00, and what falls after that lies on them too. In deep snow a rider floats with speed, turns wider and lands softer.
- **Moguls**: turns that fall in with the bumps carry a rider through. Going straight at them loses speed. Six or more in a row are counted.
- **Hard snow** holds an edge less well, and **wet snow** is slower.

`?snow=fresh,since,hard,wet,blown` sets it, for tests.

## Runs, log and trail map

A run ends near the foot of a lift, or on boarding one. Its trails, vertical, distance, time, top speed, powder, moguls, best trick, falls and new trails are shown once the rider has stopped. Runs under 80 m of vertical are not shown.

`Log`, in the menu, has trails, areas and Nordic trails ridden, vertical, runs, days, things found and who you have ridden with. The log is saved with everything else, and two devices are added together.

An area counts as ridden after 150 m of vertical inside it in one run, on its trails or between them. Areas are counted apart from trails. `Ride` starts near the top of one. Off the trails, the name of the area is shown top right.

Nordic trails start at the Outdoor Center, north of the village. They are groomed and mostly level: keep the tuck control held to skate. Each is groomed as Nordic trails are: corduroy down a skate lane in the middle, a classic track of two grooves each side of it, and a low ridge where the groomer's edge stops, with untouched snow beyond. The tracks can be seen from about 75 m away, and fresh snow softens them without filling them. One counts once 60% of it has been skied, in any order and over as many outings as it takes until the page is closed. They are counted apart from the others. Choosing one on the map, or the Outdoor Center, puts skis on.

The trail map goes from the whole mountain to single trails. More names appear as it gets closer, and the ground is painted again as finely as it was measured.

| On the map | |
|---|---|
| Line full of colour, ✓ by the name | Ridden, in the save slot in use. Choosing it gives the date |
| Line with a white middle | Not ridden |
| Teal line | Nordic trail, with a white middle until it has been skied. The square is the Outdoor Center |
| Violet ground, ✓ by the name | An area. Its edge is dashed until it has been ridden |
| Dashes | Glade |
| Pink arrow, `You` | Where you are and which way you face, once out on the mountain |
| `All`, `Not ridden`, `Ridden` | Which trails stand out, and how many there are of each. The rest are faint and can't be chosen |
| `Find` | Every trail and lift by name. Choosing one brings it into view |

| | Keyboard and trackpad | Touch | Controller |
|---|---|---|---|
| Move | Drag, or W A S D | Drag | Stick |
| Closer, further | Scroll, pinch, + −, double-click | Pinch, double-tap | Right trigger, left trigger |
| Whole map | 0 | Button | Hold left trigger |
| Where you are | L | Button | X / □ (Y on Nintendo) |
| Trails shown | Buttons | Buttons | Y / △ (X on Nintendo) |
| Find | F | Button | |

## Wildlife

A few animals are always somewhere about: at most two groups on foot and three in the air, ahead of you and mostly at the edge of a trail. Those on foot appear 80 m or more away. Which ones depends on the height, the light, the weather and the month.

| | Where and when |
|---|---|
| White-tailed deer | Two to four together, below 900 m. Most at dawn and dusk |
| Moose | One, or a cow and calf. Antlers from September, on a few into January |
| Snowshoe hare, red fox | Anywhere below 1,250 m, more in the half light and at night |
| Coyote | One or two, away from the village. Seldom by day |
| Black bear | Asleep from December to March, as in Maine, so rare then. More likely in a thaw, and common from April |
| Raven, bald eagle | Circling, by day, when the wind is not too strong. Ravens come over for a look |
| Chickadees, blue jay, Canada jay | In the trees by day. Canada jays, above 700 m, come close to anyone standing still |
| Snow buntings | Flocks above the trees |
| Ruffed grouse | In the snow, and up with a burst when you are nearly on it |
| Barred owl | In the trees at night |

Animals look up when you come near, then run for the woods. A moose lets you come closest. At night their eyes shine in the headlamp. The first time each kind is seen well, it is kept in Moments. None can be collided with, and there are none on foot in timed runs. Hares, foxes and deer still come to someone meditating.

## Hidden things

Ten things stand off the trails. Coming close keeps each in Moments.

## The resort's day

By the clock there.

| | |
|---|---|
| 8:15 to 9:00 | First chair |
| 15:36 to 16:00 | Last chair. Lifts can still be ridden after it |
| 15:48 to 16:48 | Ski patrol comes down behind you, with a sled |
| From sunset | String lights, a big fire, people and a guitar in the village |
| Night | Ten groomers go up and down groomed trails, at least seven of them high on the face |

Lifts that reach high ground stop for wind when the summit gusts over 25 m/s (90 km/h), shown as `Wind hold`. Groomers' lights can be seen from anywhere with a view of the trail they are on: bright coming down, fainter going up, and dimmed by falling snow and haze. Groomers stop for anyone near. Neither they nor the hidden things can be collided with.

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

## Music

Sound of Now's, building with the ride, as in SNOW. Where SNOW has one tune for each mountain, Sugarloaf has one for each lift's area, and each trail plays its area's tune in its own way.

- **Areas.** Trails are grouped by the lift they are reached by: Skyline (with Bateau), SuperQuad, King Pine, Timberline, Bucksaw (with West Mountain), Whiffletree (with Skidway, Sawduster, Snubber and the Moosecalator) and Double Runner. Every area's tune opens the same way, with the mountain's own phrase, and goes on to its own middle and ending, borrowed from a nearby part of the map. Skyline keeps the tune Sugarloaf always had.
- **Difficulty.** A trail's rating colours its area's tune. Greens narrow the steps between notes, hold them and come home at the end. Blues are the tune as it is. Blacks widen the steps a little and cut the notes shorter. Double blacks widen them more, cut them shortest and turn the last line upside down. The rhythm and where each note falls stay the same, so the lights along every trail fit it.
- **When it changes.** On a lift, as soon as you sit down, to its area's tune as it is. On a trail, once you have been on it for 4 s, so crossing a corner of one changes nothing. And at once on catching a light on a trail with another tune, so a caught note is always in the tune being played. The new tune is heard from the next note.

## Summit

The radio towers stand where they do on the mountain. They have one surprise.

## Modes

Time trial, race and tricks run from the top of one trail to the bottom, by way of the trails it leads into.

In a time trial or race the way down is marked: blue dye on the snow along both sides, as at a real race, and orange poles every 24 m, each with a lamp after dark. The marks stay within 11 m of the day's line, closer among trees, and can be ridden through. The only notes are those along the way down; on other trails there are none to see or catch.

## People

About 880 people stand and sit around the mountain, no two the same, and a different lot each day. Everyone has a name, clothes, skis or a snowboard, and things to say. 127 of them have lines of their own.

Anyone can be asked to ride with you: stand near them and choose Invite. About one in eight says no, and means it for ten minutes. Up to four come along. Each has their own way of riding, on skis or a snowboard: straight and fast, long carves, short turns, slow and careful, and so on. They follow where you go, wait when you stop, catch up when they are left behind, take the lift with you (one beside you, the rest on the next chairs) and sit down at a fire when you do. The menu lists the group and how each of them rides. To part, choose Say goodbye there or beside them. Going back to the title ends the group. Timed runs and races are ridden without them, and they never change your own run.

Ten of them, the same ten as in SNOW, each have one thing they would like to do with you: Ines, Otto, Pip, Marguerite, Dev, Carol, Anselm, Juno, Bo and Wren. They wait near a lift, a telescope or a seat. What it is and how far along it is are shown top right. It can't be failed, and ends when you have both stopped. Some need the Sun or a planet to be up, and are only asked then. After that they come along whenever they are asked. All ten give a board pattern.

On a lift there is someone new beside you each time, with more than 40 conversations between them, taken in order so that none repeats until all have been heard. Some are parts of one story, told by different people.

People can be talked to on foot, stopped, or going by at under 14 km/h, with skis or board on.

Up to 190 others ski and ride too, most of them from late morning to early afternoon. They come down the trails, wait in line and take the lifts. They steer round you, and are not there in timed runs.

## Amos

Amos the Moose says hello at the base and walks about there. He stops for anyone who comes near, waves at riders going past, and has something to say about the mountain and today's weather. The model is made for this game (`web/src/amos.js`).

Each day he has three requests, chosen from the day, the weather and what has not been ridden yet. They are listed in the menu, under Log. All three on one day give a scarf pattern for the board, and three such days give antlers for the helmet.

## Rider

`Rider`, in the menu, has colours for the jacket, trousers, helmet and snowboard or skis, and patterns for the snowboard or skis.

## Picture

**Telescopes** list only what is in sight from where they stand: the Moon, planets after dark, peaks, Base Lodge and the Outdoor Center. Anything behind the mountain, trees, a building or a lift is left out, as is land in the dark or in thick air. With nothing to see it says "Nothing in view". While someone looks, the picture is drawn at full sharpness, and far ground in as much detail as near.

**The Cheese Grater**, a slatted timber wall on poles, shields the last towers of Skyline from the west wind. It is on the right going up, about 118 m in all, with a gap where Sluice Headwall passes under the lift. Its poles are solid. Placed from photographs and the mapped line of the lift.

Shadows from the Sun and Moon, light thrown up from snow, soft shade in corners, glow round bright things, and the Sun's rays. The lines in the day sky, the stars and the aurora follow the music.

Needs WebGL 2 with half-float render targets. On a slow device the resolution comes down by itself, then the rays and the shade in corners are left out. Phones and tablets start a little less sharp, with smaller shadow maps, a simpler filter on the snow, and plainer roofs, trees and people in the distance, and the level a device can keep up with is remembered on it. Chairs and people out of the picture are not drawn, apart from those near enough for their shadows to show.

## Conditions

Always Sugarloaf's, wherever the player is. The device's location is never asked for. Weather is requested for the summit itself (45.0318, −70.3131). Clock, Sun, Moon and stars are the mountain's own, and can't be changed.

## Menu

| Menu | Has |
|---|---|
| Resume, Restart |  |
| Trail map |  |
| Mode and trail | Mode, start and trail |
| Rider | Equipment, colours and patterns |
| Group | Who is riding with you. Only there when there is someone |
| Log | Amos's requests, and what has been ridden |
| Moments | Pictures kept |
| Settings | View, mini map, camera, the radio when it is on, controls, details and sources |
| Save | Whether it is being kept, three slots, and copies |
| Quit to title | Close, from the title |

Esc, or B on a controller, goes back one page, then closes the menu.

## Saving

It saves by itself on the device. "Save a copy" in the menu, under Save, writes everything but best runs to a file, and "Load a copy" adds what is missing.

Save, in the menu, says whether it is being kept, when it last was and where, and says `Not saving` if the browser is out of space or blocks it.
There are three slots, each a save of its own with its own Moments, settings and best runs. New game or Play changes to another, which opens the page again and ends a ride under way. Delete asks twice. What was saved before there were slots is slot 1. Slots stay on the device: in a Claude artifact only slot 1 is also kept in Claude, and it can't be deleted from the menu there. "Save a copy" and "Load a copy" are for the slot in use.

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
| Talk, board a lift, when slow or stopped | E, F | Buttons | A / ✕, B / ○ | A, B |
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

The camera keeps its height above the slope, so the way ahead stays in sight on steep ground. The right stick sets how fast the view turns: a small push for a small look, a full push to go round in about two seconds. A drag takes the view along with the finger, sideways and up and down: drag down to look up. A finger that leaves the screen still moving lets the view run on a little. After letting go the view stays for a moment and then returns gently. On foot it stays where it was put, trails slightly behind the walker, and comes closer where the snow is in the way. Walking goes by how far the stick is pushed, the same in every direction, and turns in an arc. `Camera speed` (Slow, Normal, Fast) and `Camera returns` (Soon, Later, Never) are in the menu. The views are Standard, High and Close. All three choices are saved.

Stopping throws the skis or board across on the side already being turned to, or on the side the rider is heading.

A controller is found once one of its buttons is pressed with the page in front. A Switch Pro Controller works by USB. Its buttons are shown by their own names, and in menus A chooses and B goes back. Safari counts them by letter and other browsers by position; both are put right. On the trail map a stick moves the ring, the triggers go closer and further, A rides or boards what is chosen, and B closes.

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
| `data/fetch.py` `bake.py` `geo.py` `areas.py` `paths.py` | Downloads the sources and makes the mountain. `areas.py <folder>` does the areas alone |
| `web/src/paths.js` | Nordic trails: the nearest, when one counts, where to set off |
| `web/src/areas.js` | Areas: being in one, when it counts, where a ride begins |
| `core/src/mountain.rs` | The measured mountain: height, cover, trails and walls at any point |
| `core/src/mate.rs` | Those who ride with you |
| `web/src/people.js`, `chats.js`, `group.js` | Who there is, conversations on the lift, and the group |
| `core/src/course.rs` | The day's ramps, rails, notes and people |
| `core/src/ride.rs` | Riding, as in SNOW, with the whole mountain open |
| `web/src/cards.js` | Pictures of the near trees, taken at the start from three heights, which stand in for the far ones and cast the near ones' shadows on phones. Also the drawing of bare twigs |
| `web/src/ground.js` `plants.js` `village.js` | Snow and distance, trees (chosen a few rows per frame; snow on them by height, `LADEN`, the same near and far), buildings |
| `web/src/wild.js` `animals.js` `birds.js` | Wildlife: who is about and what they do, and how animals and birds are made |
| `web/src/traffic.js` | The others on the trails, in line and on the lifts |
| `web/src/light.js` `sunmap.js` `picture.js` | Light and noise shared by everything, shadows, and the finished picture |
| `web/src/pace.js` `view.js` | How sharp to draw, and which chairs and people are worth drawing |
| `web/src/route.js` | What marks the way down in a timed run |
| `web/src/boarding.js` | Getting on and off a lift: the path each rider takes |
| `web/src/grater.js` | The Cheese Grater, the timber wind wall by the top of Skyline |
| `web/src/scope.js` | What can be seen through a telescope |
| `web/src/lifts.js` `signs.js` `map.js` `lens.js` | Lifts, trail signs, trail map and what part of it is in view |
| `web/src/snow.js` | Today's snow, from the readings |
| `web/src/pages.js` `save.js` `slots.js` | The menu's pages, the save, and its three slots |
| `web/src/log.js` `asks.js` | What has been ridden, and Amos's requests |
| `web/src/invite.js` `together.js` | What the ten ask, and riding it with them |
| `web/src/finds.js` `evening.js` `resort.js` | Hidden things, the village evening, the resort's day |
| `core/src/tunes.rs` `web/src/tunes.js` | A tune for each lift's area, coloured by a trail's rating, and which one is heard where |
| `core/src/drive.rs` | The sounds of riding, and handing the engine the tune |
| `web/src/radio.js` | The radio at the summit |
| `web/src/amos.js` | Amos |
| `web/src/here.js` | Sugarloaf's conditions |
| `web/src/game.js` | Modes, camera and display |
| `web/public/preview.jpg` | The picture shown with a shared link, 1200 × 630. Its description is in `web/index.html` |

The rest is described in [SNOW's README](../ride/README.md).

## Tests

`npm test` checks that every script can be read, that conditions are only ever Sugarloaf's, touch and controller input, the camera, how sharp to draw, the radio, which tune is heard where, saves, the snow, the log, requests, invitations, the resort's day, other skiers, and that the sky follows the music. `cd core && cargo test --release` rides the trails, and wanders far from them.

## Sources

Listed in `web/public/sources.html`, linked from the menu. Map data © OpenStreetMap contributors, ODbL. Not made by or connected with Sugarloaf Mountain Resort.
