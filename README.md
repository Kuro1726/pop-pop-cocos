# Pop Pop! (Cocos Creator)

A block puzzle for children aged 4 to 6, made with **Cocos Creator 3.8.8** and **TypeScript**.
Drag blocks onto the board, fill a row or a column, and it blows up. Every line gives a star, enough stars hatch an egg, and a new animal moves into the garden.

**[Play it in the browser](https://kuro1726.github.io/pop-pop-cocos/)**

![Pop Pop! on a phone](docs/screens.png)

There are no ads and no accounts, and two ways to play:

- **6x6, for small children.** No reading and no losing. When nothing fits any more, the board blows itself up and play goes on.
- **8x8, for everyone else.** Every move scores, several lines at once and combos multiply it, and the best score is kept. When nothing fits, the round is over, with one free continue. The board glows red when it is getting full, and three lights on its frame count the moves left to keep a combo.

Both are picked on the title screen, and each keeps its own game in progress.

![Score, new best and the end of a round](docs/score.png)

## What is inside

- **Fair random pieces.** Every deal of three is checked first: all three can be placed, and most deals allow a blast. A test plays 240 games on each run to prove it.
- **A blast in stages.** The line wakes up, swells and glows for 0.38 seconds, then bursts outwards from the last piece with a short freeze, screen shake, a shock wave through the remaining tiles, follow-up explosions and fireworks. Combos make it stronger.
- **Particles from a pool.** Up to 700 sprites, all from one atlas. If the frame rate drops, small particles go first.
- **Help without words.** Tiles wake up when a line needs one more block, the missing cell glows, and a hand shows a good move after a few seconds.
- **Settings for parents** behind a one-second hold: board size, sound, voice, music, vibration, a gentle mode without flashes, and a break reminder. Vietnamese and English.
- **Any window size**, from a 360x640 phone to a 1920x1080 desktop.

## Code

| Folder | What it does |
| --- | --- |
| `assets/scripts/core` | Rules, save data, layout, sound, text. `Rules.ts` and `Save.ts` do not touch the engine, so they are tested in Node. |
| `assets/scripts/game` | The board, pieces, drag and drop, effects, and the row of stars and the egg. |
| `assets/scripts/screens` | Title, hatching, garden, end of a round, parents' panel, break time. |
| `assets/scripts/Main.ts` | Loads everything and decides which screen is on top. |
| `tools` | Build from the command line, automatic play, screenshots of every screen, and export of art and sound. |

## Run it

1. Open the folder in Cocos Creator 3.8.8 and open `assets/scenes/Game.scene`.
2. Press Play.

From the command line (Node 24, and Git Bash on Windows):

```sh
node tests/rules.test.mjs      # rules and save data
sh tools/build.sh              # web build into build/web-mobile
node tools/serve.mjs           # http://localhost:5198
node tools/autoplay.mjs 6 40   # plays for 40 seconds with real touches and checks every move
node tools/checks.mjs          # parents' gate, two fingers, sound off, stuck board, break time, rotation
node tools/score.mjs 390 844 temp/score   # score, record, continue and new game on the 8x8 board
node tools/screens.mjs 390 844 temp/screens
sh tools/publish.sh            # puts the build on GitHub Pages
```

## Android app

`android/build.ps1` packs the web build into an APK with the Android SDK tools only, no Gradle. The app works offline and asks for no internet permission. Set `KEYSTORE` and `KEYSTORE_PASS_FILE` to your own signing key first.

## Credits

The game was first made as a plain web page, which is not in this repository. Art and sound come from there and were exported by `tools/export-art.mjs` and `tools/export-audio.mjs`.
Design direction and testing by Pham Anh Tu. Most of the code was written with an AI assistant (Claude).
Font: [Nunito](NUNITO-OFL.txt), SIL Open Font License.
