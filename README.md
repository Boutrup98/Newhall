# Newhall

Open-city driving game for Android: explore Newhall (city, port, suburbs and farmland), race, do jobs, and collect and tune cars. There is no story in this version. The earlier story build is on the `story-version` branch.

## Get the app

**Android Studio:** open this folder, let it sync, plug in a phone and press Run.

**No computer:** put this folder in a GitHub repository. The "Build APK" action runs on every push. Open the finished run, download `newhall-apk`, unzip it and install `app-debug.apk`.

## Where things are

- `app/src/main/assets/` is the game. Open `index.html` through a local web server to test in a browser.
- `js/map.js` coast (with the quay and piers), river, areas and the road network; change roads here
- `js/gl.js` renderer (night lighting, wet roads; `style` holds the mood settings), `js/world.js` streets, buildings and scenery, `js/cars.js` the car list (prices, performance, dealers) and props
- `js/homes.js` the eight homes: price, place, parking spaces, what they look like outside and where to tap in the room. `S.homes` in a save are the homes you own. You buy them in the Homes app on the car screen
- Social, the app with your followers, is in `js/game.js` (`FANS`, `gain`, `post`, `takePhoto`) and `grid()` in `js/ui.js`. `S.fans` in a save is the number of followers and `S.posts` the 12 latest posts. The photos are kept beside the save as `newhall.pic.<id>`.
- Body kits are in `kit()` in `js/models.js`: they follow the outline of each car, and `pipes()` finds the exhausts so that the rear lip has openings for them. Neon is `neon()` in `js/cars.js`. In a save, a car has `kit` and `neon`.
- Races are in `RACES` in `js/game.js`. A route goes through the junctions in `way`, and a road straight to the next point wins over a shortcut. `cars` is what the rivals can turn up in; `rivals()` picks five at random with their colors and parts, and `CARS.dress()` builds each as one light mesh.
- In a `way` the name of a street takes that street to the next point, and `'north'` and `'south'` are the two ends of Weaver St. `prize` is about 500 for each km; second place pays half and third a quarter (`racePrize`). A new race also needs its followers in `LIKED`. `ease` was set by simulation, so that about half of the races are won on Hard.
- The city is built in pieces while you drive (`work()` in `js/world.js`), a few milliseconds per frame. The biggest steps are made on the loading screen (`put(..., true)`, `warm()`), and the countdown of a race gets its route ready (`prepare()`). A function given to `put()` shares its meshes with the neighbours: `from` tells where its own part starts.
- Speed: cars move in metres per second and `kmh()` in `js/game.js` turns that into the number on the speedometer, which fits how fast the road looks from above instead of the real speed. `real()` goes the other way, and the traffic uses it (`cruise()`). `pull()` is the acceleration, with extra at low speed. The ring, the bars in the shop (`BEST`) and the gears in the engine sound follow the top speed of the cars.
- The rivals follow `racingLine()` at the speeds of `lineSpeed()`. They drive as fast as you do: `learn()` measures how fast you take the corners and the save keeps it per race (`pace`), and their cars are about as fast as yours. Each one goes a little faster or slower to get to its own place around you (`lead`, `end`, `gap`, `up` and `down` in `LEVELS`, `ease` in `RACES`), and passes on the side with room (`drive()`). You start at the back. After the finish each one parks at its own place (`parkRival`). `driveTime()` uses the same line to work out how long a job may take. Drifting is `slide` in `stepCar`, with `tyreMarks()` behind the car. How fast the cars pull away is `acc` in `js/cars.js`, how hard they brake is `braking()`, and `kmh()` turns metres per second into the number on the speedometer, which climbs a little faster than the car above 100 km/h. `hurt()` is how much a crash costs, less in races. The arrows on the road turn red when it is time to brake (`brakeHere()`).
- Roads: how worn they are per district is `ROADQ` and `LOOK` in `js/world.js`, drawn by `patchy()` and `roadWear()` in `js/gl.js`. The five roadworks with a ramp and a hole are `SITES`. Pavements are `walk()`, `slab()` and the corners under "junctions": where the next road has none, they go straight on to its edge. `quiet()` draws something without moving the houses and trees that come after it. Traffic lights are `lit` and `signal()` in `js/world.js` (every crossing); the other cars follow them in `stepTraffic()` in `js/game.js`.
- Bridges are in `BRIDGE` in `js/world.js`: three of steel (`truss()`) and three with cables. `draw` builds one from beams.
- `js/items.js` holds the models of everything along the roads (trash cans, café tables, sheds and so on). `furnish()` in `js/world.js` decides what stands where, by district. `SOFT` and `BITS` in `js/game.js` say what happens when you hit one.
- `town()` in `js/world.js` places the buildings: a building on each street corner, rows between them with a passage here and there, lower ones and courtyards behind, containers in yards, and houses with varied size and distance to the road.
- The Beachfront in the east: `BEACH`, `PIER` and `inland()` in `js/map.js` hold the boulevard, the pier and the area, `beachfront()` in `js/world.js` places hotels, streets, promenade and yachts, and `js/resort.js` holds the models. New streets always come last in `M.edges`, because a save knows the streets by number.
- Drift Park, the race track in the north-west: `TRACK` in `js/map.js` holds its line, `lapPath()` makes the route of its lap race (`r6` in `RACES`), and `js/drift.js` draws it. The lake in the residential area: `LAKE` and `lakePaths` in `js/map.js`, `lake()` in `js/world.js`. Best laps are saved in `S.laps`.
- The airport island in the north-east: `AIR` and `ISLE` in `js/map.js` hold its shore, runway and taxiways, `js/airport.js` draws it, and its two bridges are in `BRIDGE` in `js/world.js`. `M.setPast(true)` shows the world without the island, so that older houses and hidden cars are placed exactly where they were.
- Rows of buildings, warehouses and car parks on the open ground of the city and the port: the list in `js/fill.js`, placed by `fillGround()` in `js/world.js`. `cont` and `contS` are container blocks for the port.
- Newhall Loop is a freeway: `js/freeway.js` draws the barrier, lamps, rails and signs, and `SIDE` in `js/map.js` is the width of one carriageway. The cranes in the port are `pierCranes()` and `yardCranes()` in `js/world.js`.
- The residential area: `js/gardens.js` gives each house a back garden with a fence (breaks) or a hedge (does not), and holds the park by the lake.
- Upstate: `js/fields.js` holds the crops, hay bales, trees along the lanes and the windmills (their blades are drawn in `js/game.js`), and `js/lighthouse.js` the lighthouse in the north-west.
- The city: `js/riverside.js` holds Weaver St, the shopping street, and the river walk. Weaver St is not a road in `js/map.js`, so traffic and GPS do not use it. `js/eastside.js` holds the car park and the lawn by the freeway. `demolish()` in `js/world.js` clears a place first.
- Water stops the car: `inWater()` in `js/world.js` and `keepDry()` in `js/game.js`. Tracks on grass, fields and sand are `softTracks()`.
- The camera leans over when a building hides the car: `hidden()` and `chase()` in `js/game.js`. The roofs over the pumps are in `W.wings`.
- `way()` in `js/world.js` registers a driveway, door or passage; lamps, trees, parked cars and side items ask `onWay()` and keep out of it.
- Kit writes about high stakes races (`KIT`, `offerBet`, `ROLLERS` in `js/game.js`): you pay a stake and the winner gets three times as much. The levels in Settings are in `LEVELS`.
- Zoey writes about challenges for followers (`js/dares.js`): `KINDS` holds the five kinds and their steps, `S.tip` is the one she asks about, `S.dare` the one you are doing. She also writes when your followers reach a new step in `FANS`.
- The game opens in the living room of the last save. The Files app (`FILES` in `js/game.js`, `files()` in `js/ui.js`) keeps 8 saves: `newhall.save.2` is file 1, `newhall.save.2.N` the others, and `newhall.file` says which one is open. You leave a race, a job or a challenge in the GPS.
- The loading screen is `#load`. Only a transform is animated there, because the page is busy building the city.
- Notifications: `js/notes.js` plans up to three messages when you leave the game, and `Notes.java` shows them on the phone (alarms, no server). `window.Phone` in `MainActivity.java` is the link between the two; a browser does not have it.

Gas: `gas` on each car in a save is how full its tank is (0 to 1). The stations are `W.loc.gas`, drawn by `gasStation()` in world.js; how fast a tank empties and what it costs is under "Gas" in game.js.

Nitrous: `nos` on each car in a save is its level (0 to 3); `NOS` in game.js says how long a bottle lasts and how strong it is. N on a keyboard.
- `tools/homes.js` draws the living rooms (`img/<home>-<light>.webp`), `tools/apartment.js` the first one, `tools/outside.js` the pictures from the outside (`img/out-<home>.webp`)
- `js/models.js` the 26 cars as 3D models in three levels of detail, and the spoilers from the workshop (`spoiler`). Liveries are drawn by the paint shader in `js/gl.js` (`livery`). The most detailed one is built in the background while you look at the car. In a car, `soft()` draws a patch with rounded top corners and `spare()` a spare wheel. Cars taken out of the game are listed in `OLD` in `js/game.js`, so that a save with one gets the car that replaced it
- `js/game.js` driving, traffic, races, jobs and the scenes at the garage at home and at the three dealers: City Motors (tuners, in the city), Hilltop Cars (SUVs, upstate) and Belmont Cars (luxury, in the residential area). Henry sends the jobs as messages (`HENRY`, `OFFER`); `JOBCARS` says which cars turn up in which kind of job. Balance lives in `RACES`, `JOBS` and `CARS.list`.
- `js/daytime.js` clock and light for each hour, `js/weather.js` sun and rain (how often and how long)
- `img/home-*.webp` the apartment in five kinds of light, drawn by `tools/apartment.js`
- `js/ui.js` driving view, the car screen with its apps (GPS, messages and settings), maps, the dealers (workshop with performance and appearance (respray, rims, livery and spoiler), and cars), the apartment and the car select turntable; `style.css` holds the look (1rem is a tenth of a 96 x 44.4 grid, so it scales with the screen), `js/audio.js` sound

The game has no external libraries and needs no internet connection. Fonts: Instrument Sans (menus and driving view), Sofia Sans Extra Condensed (speed) and Montserrat (shop signs), all under the SIL Open Font License; the licence texts are in `fonts/`.
