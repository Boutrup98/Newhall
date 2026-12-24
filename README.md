# Newhall

Open-world driving game for Android. The first build covers Old Town and Act 1.

## Get the app

**Android Studio:** open this folder, let it sync, plug in a phone and press Run.

**No computer:** put this folder in a GitHub repository. The "Build APK" action runs on every push. Open the finished run, download `newhall-apk`, unzip it and install `app-debug.apk`.

## Where things are

- `app/src/main/assets/` is the game. Open `index.html` through a local web server to test in a browser.
- `js/gl.js` renderer (night lighting, wet roads; `style` holds the mood settings), `js/world.js` city, `js/cars.js` cars and props
- `js/game.js` driving, traffic, races and jobs. Balance lives in `RACES`, `JOBS` and `CARS.list`.
- `js/story.js` characters and every line of dialogue
- `js/ui.js` controls and menus, `js/audio.js` sound

The game has no external libraries and needs no internet connection. The font is Montserrat, under the SIL Open Font License.
