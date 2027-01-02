# SNOW

Sound of **NOW**, on **S**now. The folder, branch and address keep the working name `ride`.

A snowboard and ski game driven by [Sound of Now](../now). Each place on Earth gives one mountain, and that mountain's time, light, weather and tune are the place's own right now. The music is Sound of Now's, building with the ride.

## Run

```
cd ride
npm install
./build.sh       # Rust to WebAssembly, needs wasm32-unknown-unknown
npm run dev      # http://localhost:5291
```

`?at=lat,lon&name=Name` starts at a set place. `&mode=free|trial|race|tricks` and `&face=0..11` choose what is selected. `&auto` lets the rider steer themself. `&still` stops the clock, for tests that step time with `ride.tick(ms)`.

### Hosted on a Mac

```
npm run release  # Builds into live/, which is what the host serves
npm run host     # Starts it, now and at every login, on a private Tailscale address
sh host/setup.sh off
```

The host serves `live/`, so a build being worked on is never on show. It listens on this computer only (port 5290). Tailscale puts `https://<this Mac>:8444` in front, for devices on the same Tailscale network and nobody else. The Mac has to be awake and logged in. Log: `~/Library/Logs/snow-host.log`.

A save belongs to its address. "Save a copy" in one place and "Load a copy" in another moves it.

### On Vercel

https://snow-now.vercel.app. `sh deploy.sh snow` from the top of the repository builds and updates it. The bundled map and its credits come from `now/`.

### Full screen on iPhone

Served from its own address, SNOW added to the Home Screen opens without browser bars and draws behind the clock and the home bar. iOS reads these settings when the icon is added, so an older icon has to be removed and added again. The address must be https, which the sound needs. In a Claude artifact the page is a frame inside claude.ai, so claude.ai decides the space around it.

## Title and menu

The title shows a mountain with a rider on it, its name, time and weather, and two choices: Ride, and Another mountain. The mountain has a name of its own, chosen by the same coordinates that shape it, since most places have no mountain. The place itself is in the menu, as where the conditions come from. Each start is at a different location. Menu holds everything else.

| Menu | Has |
|---|---|
| Resume, Restart |  |
| Mode and location | Mode, location, and finding a place |
| Rider | Equipment |
| People | Who is riding with you, and everyone you have finished with. Only there when there is someone |
| Moments | Pictures kept |
| Settings | View, controls, details and sources |
| Save | Whether it is being kept, three slots, and copies |
| Quit to title | Close, from the title |

Esc, or B on a controller, goes back one page, then closes the menu.

Snow, wind and weather can be heard on the title. Music fades in over about seven seconds when a ride starts. Browsers that hold sound back until a page is touched, as on iPhone, start at the first touch.

### Watching

After 15 seconds untouched, the title clears, the music comes in, and a computer rider takes the mountain from the top: every jump, rail and trick, and most of the lights. The view changes every few seconds. At the finish it moves on to the next location.

A tap, key or controller button brings the title back. Where the browser is still holding sound back, the first tap turns it on instead. The screen is kept awake for the first half hour.

The same steering always gives the same run, so up to twelve runs are tried out unseen before each one, and the one with no falls and the most lights is shown. Over 432 runs that left four falls.

## Modes

| | |
|---|---|
| Free ride | No clock. Music stays near Sound of Now's own level |
| Time trial | Splits, medals, and the ghost of your best run |
| Race | Five computer riders. Riding cleanly without boost comes about 3rd or 4th. How far each will get ahead of a slower rider differs, so the last of them stay near |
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
| Tune | Lights along the way down, one for each note. Passing within about 3 m catches one, 4.4 m at speed |
| Beat | Countdown, and extra points for landing on it |

## Riding

- Up is a tuck: lower, faster, slower to turn. Down slows to a full stop.
- Holding jump crouches and locks the steering. The stick or keys then wind up a spin, a flip or both, a grab can be chosen, and letting go releases all of it. Longer holds jump higher.
- Open ground gives a small hop. Height comes from ramps, drops and lips, and the way down is heavier than the way up.
- A ramp in front of a rail carries the rider onto it. Rails keep the speed they are entered with. The score is by the metre.
- On grass, sand and ash the board and skis stand on wheels. They fold away on snow.
- After a fall the rider slides to a stop, sits, gets up and sets off again. Only a fast fall includes a roll, and never more than one.
- The boost meter shows the level as a percentage, what was just added, and what has just been used. On touch screens a ring round the button shows the same.

## Off the board

Stop, then keep holding down to get off. Walk anywhere, uphill too, and ride again from there.

| Near | |
|---|---|
| People | Talk. Some lines are about the place as it is now: its weather, hour, Moon, air, the tune's key |
| Fire, table | Sit |
| Stall | Drink |
| Lift | Up to the top in 50 seconds, with someone to talk to. Skip goes straight there |
| Telescope | Moon and planets that are up now, and the start or finish |
| Rack | Swap skis and snowboard |
| Flat stone | Meditate |
| House, cabin, tent | Knock |
| Bell, machine | Ring, horn |
| Anywhere | Throw a snowball |

On the lift the conversation goes both ways: two replies to each thing said, and what comes next depends on the one chosen. Each of the ten people below has two conversations of their own. Everyone else has one of more than 40 that go round in order, so none comes twice until all have been heard. Not answering is fine: the words fade, and Talk brings them back.

Everyone on a mountain is somebody different, with a name, clothes and a manner of their own. Anywhere but the lift each has up to six things to say, then repeats the last. Doors, stalls and bells get two answers. People nearby speak up unasked once each, about every 40 seconds.

Riders hear a remark about once a minute, sooner after a trick or a fall. It appears as small text under Menu, one at a time, so nothing covers the slope. Computer riders speak once each at most. Riding close to someone standing is a high five and adds boost.

## Riding together

Anyone can be asked to ride with you: stand near them and choose Invite. About one in eight says no, and means it for ten minutes. Up to four come along. Each has their own way of riding, on skis or a snowboard: straight and fast, long carves, short turns, slow and careful, and so on. They follow where you go, wait when you stop, catch up when they are left behind, take the lift with you (one beside you, the rest on the next chairs) and sit down at a fire when you do. The menu lists the group and how each of them rides. To part, choose Say goodbye there or beside them. Going back to the title ends the group. Time trials, races and tricks are ridden without them, and they never change your own run. The group stays together from one location to the next. One of the ten who has something they would like to do asks that instead, and takes one of the four places.

## Invitations

Each of the ten people has one thing they would like to do. In a free ride they ask on the second Talk, or on the lift once a conversation is over. Say yes and they come too.

| Who | What | When it counts |
|---|---|---|
| Bo | Ride slowly to the finish | 500 m or more under 40 km/h, over the line together |
| Wren | Meditate until an animal comes | Or three minutes |
| Dev | Ride without music | 800 m, or the finish. The music comes back by itself |
| Ines | Walk uphill | 40 m of climb |
| Anselm | Find a planet | Four seconds in view or in a telescope. Asked on clear nights with one up |
| Marguerite | Stop just before the finish | Stopped together, within 250 m of the line |
| Juno | Ride without braking | 700 m. Starts over after a brake or a fall |
| Otto | Watch the Sun | Two minutes standing still, not all at once. Asked when it is out |
| Carol | Stay where you fall or go off the trail | Twenty seconds |
| Pip | Do a flip later | Any flip landed 20 seconds or more after being asked |

What was agreed stays top right with where it stands: `140 m to the finish`, `430 of 800 m`, `1:30, Sun not in view`. It fades while nothing is changing and comes back when you stop. Nothing can be failed. Over the line without it, Marguerite and Bo suggest going back up, and it starts again from the top.

### Endings

Once it has happened the corner reads `Stop anywhere`, and the ending begins when you both have: after the lift, once you stand up from meditating, or a moment after you sit down or look away from a telescope. You stand side by side facing what it was about (the finish, the Sun, the planet, the way down or back up) while the place's own tune plays through once with the rest of the music making way. They say something, you can answer in one of two ways or not at all, and a picture is taken. It takes 15 to 30 seconds. Any move ends it early and it counts the same.

The spot is chosen, not fixed: the most open view near straight down, level enough for two, nothing between you and the camera, and nobody else standing in it (`web/src/ending.js`).

### Progress

- The picture is kept in Moments and shown with `People 3 of 10`.
- That person's flag flies at the start of every location, each always in its own place on the line.
- The menu lists everyone you have finished with. Pick one and they join any free ride, and stay with you from one location to the next.

It counts as soon as it has happened, seen to its end or not. Two devices put their lists together, so neither can lose anyone. Each person asks again another day. Someone who is told no asks again the next time the game is opened.

### Everyone at the fire

After an ending with all ten, they are at the fire past the finish of every location, in what they had on when you last saw them, with one log left free. The corner reads `Everyone is at the fire` until you have been.

Sit, and they talk to each other. There is one place for you to say something, or not. It ends with a picture of all eleven, kept in Moments once a day in each place, and you are still sitting there: Talk to anyone, or Stand. Any move ends it early, and the same conversation comes round again. The first time is a conversation of its own. After that there are four that take turns. Anyone who came down with you sits on their own log (`web/src/gather.js`).

Companions ride a little ahead and to one side, wait when you stop, walk when you walk, and sit when you sit, at a fire, on the lift or meditating. They stay from run to run in the same location until you say goodbye: Talk, then "I'll go on alone", or "Go on alone" on the menu. Changing location or mode calls off an invitation still under way.

A companion takes no part in anything: a run comes out the same to the last figure with one and without.

## Meditation

Each location has one or two groups sitting in a curve with a place left free, and up to three single stones off the trails, each beside a pile of stones. They sit where the ground is level and the view is widest, so they stay put from day to day. Nothing on screen points to them.

Sitting down offers 3, 10 or 20 minutes, or no set length. A bowl is struck once at the start and three times at the end. The time shows left to run, or gone by when there is no set length. It stops while the game is paused.

| While sitting | |
|---|---|
| Display | All but the time fades after 4 seconds, and comes back at a touch, key or stick |
| Music | Down to about a twentieth over half a minute. Wind and weather come up |
| Sky | Fainter stars show over about four minutes, and the headlamp dims |
| Animals | A hare, a deer and a fox, one at a time from about 1, 3½ and 7 minutes. High, icy and volcanic places have no deer |

Getting up is always possible, and nothing is counted. The animals look, then go. One that has been in view is kept in [Moments](#moments). After the last bell the music returns.

## Moments

Menu, Moments. Pictures of what was there to be met while riding, walking, sitting or on the lift, newest first. Each has its date, time, mountain, location, weather, Moon, key and tempo. "Ride here" goes to that mountain as it is now. "Keep this moment" in the menu's page keeps any other by hand.

| Kept by itself | When |
|---|---|
| First light, Sunrise, Sunset, Last light | The Sun is there |
| Midnight Sun, Noon without the Sun | Near the poles |
| Longest day, Shortest day, Equinox | That date |
| Moonrise, Moonset, Full Moon, Thin Moon | In view, sky clear enough, nothing in front |
| Moon and a planet within 4°, two planets within 3°, Mercury | In view, after dark |
| Five planets | All above the horizon at once, after dark |
| Aurora | Readings say so. The nights the game puts it on by itself don't count |
| Snow starting, Snow stopping, Rain stopping, Fog coming in | It changes while you are there. Live version only |
| Hare, Deer, Fox | In view beside someone meditating |

Each is kept once a day for each mountain, and the telescope counts as being in view. There is no list of what has not been met. Time can't be changed, so these can't be either.

## Saving

It saves by itself: rider, equipment, view, conversations heard, best runs and ghosts, Moments and their pictures. The Claude artifact also saves the last place chosen; elsewhere the device's location is asked for each time.

| Version | Where |
|---|---|
| Any | On the device |
| Claude artifact | Also in the artifact's own database, in a part only that person can read, so it follows them from phone to computer. Coordinates are rounded to 0.1° |

Two devices are put together, not chosen between: settings go by which is newer, bests by which is better, and Moments are joined. A Moment deleted on one goes from the other. "Save a copy" in the menu, under Save, writes everything but bests to a file, and "Load a copy" adds what is missing, including Moments deleted since. A browser may clear a site's data after some time without a visit, so outside Claude a copy is worth keeping.

Save, in the menu, says whether it is being kept, when it last was and where, and says `Not saving` if the browser is out of space or blocks it.
There are three slots, each a save of its own with its own Moments, settings and best runs. New game or Play changes to another, which opens the page again and ends a ride under way. Delete asks twice. What was saved before there were slots is slot 1. Slots stay on the device: in a Claude artifact only slot 1 is also kept in Claude, and it can't be deleted from the menu there. "Save a copy" and "Load a copy" are for the slot in use.

A ride itself is not saved part way. The game starts at the top.

## Night

Stars, planets and the Moon are where they are now. Aurora comes from real readings near the poles, and turns up on some nights elsewhere, more often nearer the magnetic poles.

Each star belongs to one of the twelve notes and flares when it plays. Aurora grows with the bass and chords, turns magenta with the melody, and lights the snow. Both are gentler when the device asks for reduced motion.

## Controls

| | Keyboard and trackpad | Touch | Xbox, PlayStation | Nintendo Switch |
|---|---|---|---|---|
| Steer | A D, ← → | Left thumb | Left stick | Left stick |
| Tuck for speed | W, ↑ | Left thumb up | Stick up | Stick up |
| Slow, stop | S, ↓ | Left thumb down | Stick down | Stick down |
| Jump | Hold and release Space | Right side, hold and release | A / ✕ | Hold and release B |
| Spin, flip | A D W S while holding Space, or in the air | Left thumb while holding | Left stick while holding | Left stick while holding |
| Grab | J K L U I O | Swipe while holding | X Y B, with LB / L1 for more | Y X A, with L for more |
| Boost | E | Button | RB / R1 | R |
| Stop on the left edge, the right edge |  |  | Left trigger, right trigger | ZL, ZR |
| Get off | Stop, then hold S | Stop, then keep thumb down | Stop, then hold stick down | Stop, then hold stick down |
| Look around | Click and drag, or two fingers | Drag, top of screen | Right stick | Right stick |
| Change view | V | View button | Click right stick | Click right stick |
| Restart | R | Menu | View / Create | − |
| Pause | Esc | Menu | Menu / Options | + |

| On foot | Keyboard and trackpad | Touch | Xbox, PlayStation | Nintendo Switch |
|---|---|---|---|---|
| Walk | W A S D | Left thumb | Left stick | Left stick |
| Run | Shift | Thumb further | Either trigger | ZL or ZR |
| Talk, use | E, F | Buttons | A / ✕, B / ○ | A, B |
| Invite | G | Button | RB / R1 | R |
| Throw a snowball | J | Button | X / □ | Y |
| Look around | Click and drag, or two fingers | Drag, right side | Right stick | Right stick |
| Ride, stand up | Space | Button | Y / △ | X |
| Length of a meditation | 1, 2, 3, 4 | Buttons | A, X, B, RB / ✕, □, ○, R1 | A, Y, B, R |

The triggers go by how far they are pressed: a little holds a skid that takes off some speed, all the way is a hockey stop. From one to the other swings the board across to the other edge. The stick still steers. With the stick or keys, or both triggers, the board turns to whichever side the turn was already going.

A small thumb movement is a slight lean. A still or shaky thumb is smoothed, a quick one is not, and coming back from a lean takes less travel than going into it. Turns are sharp when slow and longer at speed, for every kind of control.

The camera keeps its height above the slope, so the way ahead stays in sight on steep ground. Looking around lasts while held, then the view returns by itself. The views are Standard, High and Close, and the choice is saved.

A Nintendo controller's buttons are shown by their own names, and in menus A chooses and B goes back. Safari counts them by letter and other browsers by position; both are put right.

The menus work with arrow keys and with a controller. The controls are listed on screen for the first three starts on a device, and in the menu.

## Sound

`drive.rs` adds drums, bass and a brighter pattern to Sound of Now's engine, along with ground, wind and rail sound. How much is heard follows speed, combos, boost and streaks of notes. The low end drops out in the air and returns on landing. Everything is synthesised.

Small hooks were added to `now/core` for this: separate levels for each instrument and for the weather, and a last step split from rendering. Sound of Now's own output is unchanged, byte for byte.

## Parts

| | |
|---|---|
| `core/src/mountain.rs` | The twelve locations and their trails: height, ground, trees and sunlight at any point |
| `core/src/course.rs` | The day's jumps, rails, notes and scenery |
| `core/src/ride.rs` | Riding, air, rails, crashes, scoring, the computer riders and the one to watch, 120 steps a second |
| `core/src/mate.rs` | How someone who comes along rides, waits and walks |
| `core/src/drive.rs` | Music layers and riding sounds |
| `core/src/ffi.rs` | C interface; also exports Sound of Now's |
| `core/src/bin/mix.rs` | Writes recordings of the mix at each level, with loudness |
| `web/src/ground.js` `plants.js` `built.js` `sky.js` `light.js` | Terrain, trees and shadows, ramps and rails, sky, shared light |
| `web/src/scenery.js` | Buildings, people, signs, lifts, tunnels, water |
| `web/src/figure.js` `rider.js` | The rider's body, movement and gear |
| `web/src/names.js` | What each mountain is called |
| `web/src/life.js` `talk.js` `tales.js` | People, things to do, snowballs, the lift; what everyone says; conversations on the lift |
| `web/src/people.js` `chats.js` `group.js` | Everyone there is, conversations on the lift that anyone may have, and the group riding with you |
| `web/src/invite.js` `company.js` `ending.js` `gather.js` | What each person would like to do, when it has happened and where it stands; whoever has come along; how it ends; everyone at the fire |
| `web/src/moments.js` `album.js` | What there is to meet and when it counts; the page of Moments |
| `web/src/save.js` | The save: device, database, copies, and putting them together |
| `web/src/slots.js` | What the Save page says, and the three slots |
| `web/src/pages.js` | The menu's pages |
| `web/src/animals.js` | Hare, fox and deer |
| `web/src/effects.js` | Tracks, spray, falling weather, notes |
| `web/src/film.js` | Where to watch from, and when to look from somewhere else |
| `web/src/game.js` `input.js` `sound.js` `store.js` `here.js` | Modes, camera and display, controls, audio thread, bests and ghosts, place and readings |
| `web/public/preview.jpg` | The picture shown with a shared link, 1200 × 630. Its description is in `web/index.html` |
| `web/public/worklet.js` | Audio thread |
| `artifact/build.sh` | Offline version for a Claude artifact |
| `host/serve.mjs` `host/setup.sh` | Serves `live/`, and keeps it running |

Downhill faces the equator, as the listener does in Sound of Now, so the Sun, the Moon and each note sit where they are heard.

## Tests

`npm test` plays back orders of touches, cancels and lost fingers that have gone wrong on a phone, puts saves together from two devices with a database that is slow, stale or away, looks for fields that would silently replace a method, checks Moments against known dates and positions, runs each invitation both ways, plays the first time at the fire answered both ways and not at all, makes sure no view is held long or cuts away in mid-air, and asks the host for files it must not give out. `cd core && cargo test --release`. These ride every location and every trail to the finish at a set of places, run whole races, and check turns, spins, flips, falls, that rails keep speed, that every rail ramp leads onto its rail, and that a companion stays close without changing the run. `PLACES=30` sets how many places, and `WHY=1` prints why a course was laid out again.
