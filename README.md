# Pop Pop! (Cocos Creator)

A block puzzle for children aged 4 to 6, made with **Cocos Creator 3.8.8** and **TypeScript**.
Drag blocks onto the board, fill a row or a column, and it blows up. Every line gives a star, enough stars hatch an egg, and a new animal moves into the garden.

**[Play it in the browser](https://kuro1726.github.io/pop-pop-cocos/)**

![Pop Pop! on a phone](docs/screens.png)

There are no ads and no accounts, and three ways to play:

- **6x6, for small children.** No reading and no losing. When nothing fits any more, the board blows itself up and play goes on.
- **Adventure.** 24 levels, each starting from a small picture made of tiles. They take turns: one asks for a score, the next for gems hidden in the lines. A stuck board can be continued once, for one star less; the next time the level starts again. Stars hatch the eggs.
- **8x8, for everyone else.** Every move scores, several lines at once and combos multiply it, and the best score is kept. When nothing fits, the round is over, with one free continue. The board glows red when it is getting full, and three lights on its frame count the moves left to keep a combo.

All are picked on the title screen, and each keeps its own game in progress.

![Score, new best and the end of a round](docs/score.png)

## What is inside

- **A dealer on the player's side.** Every deal of three can be placed. The dealer looks at up to 90 random trays, plays each one through, and usually hands out one that keeps the combo going, makes room on a crowded board or empties it. It tries hardest at the start of a round and after a dry spell, so that combos come early. On the scored board it lets go slowly as the score rises. Tests play hundreds of games on each run to check this.
- **Music that climbs with the combo.** Each step from combo 1 to 9 lifts the music by one semitone and adds a bit of rhythm. From 10 on it stays there. Blasts, chords and bells are transposed with it, so everything stays in tune. Losing the combo brings the music home.
- **A blast in stages.** The line wakes up, swells and glows, then bursts outwards from the last piece with a short freeze, screen shake and a shock wave through the remaining tiles. A plain line is a crisp little pop that stays on the board. Flash, shouts, follow-up explosions and fireworks join in step by step for several lines at once and for combos, and the biggest show is kept for an empty board.
- **Sleepy tiles.** The tiles doze until something happens: neighbours open their eyes when a piece hovers beside them and jump when it lands, tiles in the way shake their heads, everybody left cheers when a level is won, and a lost board falls asleep. The line that decides a level gets its own build-up, with the music held back and the camera leaning in.
- **Particles from a pool.** Up to 700 sprites, all from one atlas. If the frame rate drops, small particles go first.
- **Help without words.** Tiles wake up when a line needs one more block, the missing cell glows, and a hand shows a good move after a few seconds.
- **Settings for parents** behind a one-second hold: board size, sound, voice, music, vibration, a gentle mode without flashes, and a break reminder. Vietnamese and English.
- **Any window size**, from a 360x640 phone to a 1920x1080 desktop.

## Code

| Folder | What it does |
| --- | --- |
| `assets/scripts/core` | Rules, save data, layout, sound, text. `Rules.ts`, `Levels.ts` and `Save.ts` do not touch the engine, so they are tested in Node. |
| `assets/scripts/game` | The board, pieces, drag and drop, effects, and the row of stars and the egg. |
| `assets/scripts/screens` | Title, hatching, garden, levels, end of a level or a round, parents' panel, break time. |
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
node tools/adventure.mjs 390 844 temp/adventure   # gems, winning, list of levels, saves from 1.2
node tools/screens.mjs 390 844 temp/screens
node tools/moments.mjs temp/moments   # film strips of entering, clearing, winning and losing
sh tools/publish.sh            # puts the build on GitHub Pages
```

## Android app

`android/build.ps1` packs the web build into an APK with the Android SDK tools only, no Gradle. The app works offline and asks for no internet permission. Set `KEYSTORE` and `KEYSTORE_PASS_FILE` to your own signing key first.

## Credits

The game was first made as a plain web page, which is not in this repository. Most of the art comes from there and was exported by `tools/export-art.mjs`. The gems are drawn by `tools/export-gems.mjs`, and `tools/synth.js` makes all sounds and music except the voices.

Baby laughter: Joseph Sardin, [BigSoundBank.com](https://bigsoundbank.com), CC0. `tools/cut-laughs.sh` lists the recordings and cuts them.
Design direction and testing by Pham Anh Tu. Most of the code was written with an AI assistant (Claude).
Font: [Nunito](NUNITO-OFL.txt), SIL Open Font License.
