# Rechentraining – Tennis

Live: https://diklusion-werkzeugbox.ch/rechentraining/ (copy inside the repository digitaler-werkzeugkasten; after a release run its `tools/update-apps.sh`) and https://martinafriker.github.io/rechentraining/

A mental-arithmetic game for the Meta Quest 3 (WebXR, runs in the Quest browser). The task appears on a board and is read aloud. Three balls with numbers arrive on a steady beat, and the child hits the correct one back with a tennis racket.

It also runs **without a headset** in any recent browser (computer, tablet, phone): the balls are tapped or clicked instead of hit.

- Correct = 1 point: the ball turns green and flies off the racket. A wrong ball turns red, drops straight down and bursts. A miss = no point; there are no deductions, you cannot lose.
- Harder tasks get more beats of thinking time. The base tempo is *langsam / mittel / schnell*.
- After the song (2 minutes) comes a practice round with the wrong tasks. There is no music and no time pressure, and the balls wait. A second mistake shows and says the solution.
- At the end: points, plus a list of the wrong tasks with their results. Buttons *Nochmals* and *Zurück zur Auswahl* (touch them with the racket).
- Nothing is stored or sent anywhere. The settings live only in the link.

Design: `docs/superpowers/specs/2026-11-29-rechentraining-design.md`. Implementation plan: `docs/superpowers/plans/2026-11-29-rechentraining-tennis.md`.

## Using it

1. Open the page in the Quest browser.
2. Choose the exercise on the start page:
   - **Rechenarten:** Plus, Minus, Mal, Geteilt (mixed when several are ticked).
   - **Plus/Minus:** number range 0–5 … 0–10'000, and carrying/borrowing per place (Zehner, Hunderter, Tausender). Unticked places never carry. With ticked places, every task carries in at least one of them. *auch Rechnungen ohne Übergang mischen* adds about a third of tasks without any carrying.
   - **Mal:** single times table rows (the row is always the second factor: 2 · 5, 7 · 5 … in the 5er-Reihe; the first is 0–10), or the digits of both factors (1 digit = 0–10, as in the small times table).
   - **Geteilt:** digits of the divisor (1 digit = 1–10) and of the result (1 digit = 0–10). The division always comes out even.
   - **Tempo** (more or less thinking time) and the **hand** that holds the racket.
   - **Musik** and **Spielgeräusche**: volume aus / leise / mittel / laut.
   - **Stimme zum Vorlesen:** Hochdeutsch or Schweizerdeutsch, female or male (`voice=tanja`, `christoph`, `leni` or `jan`).
3. *Link für diese Übung* gives a link for exactly this exercise. Save it as a bookmark in the Quest browser, or create it on a computer and open it on the headset.
4. *Spielen* starts the game on the page. The buttons at the top left choose how to play (*Im Browser*, *VR-Brille* – preselected on a headset – or *VR im Raum*) and switch the music on or off.

### In the real room (passthrough)

*VR im Raum* shows the game on top of the headset's camera image (`immersive-ar`): racket, balls, task board, net and a grey court with a white border. The court is slightly see-through so that things on the floor stay visible. The virtual court is always drawn over the real room, also through walls and furniture.

### Without a headset

- Same tasks, music, scoring and practice round as in VR. Tap the ball with the right number; a tap near a ball counts, and the nearest ball wins (`js/flat.js`).
- A ball can be tapped as soon as it is visible, not only when it arrives. The other balls then disappear.
- ✕ (or Esc) leaves the game. Switching to another app or tab pauses it.
- Needs Safari 16.4+ or a current Chrome, Edge or Firefox.

### Link format

`?ops=add,sub&range=1000&carry=t,h&mix=1&mul=1x1&div=1x1&tempo=langsam&hand=right&music=2&sounds=2&voice=tanja`

`carry`: `t` tens, `h` hundreds, `k` thousands. `mul`/`div`: digits as `AxB`. `rows=3,7`: times table rows (overrides `mul`). Invalid values fall back to the defaults.

### As an app on the Quest

As far as I could find, the Quest browser has no "install app" button for web apps. The simple way is a **bookmark**. A real app in the Quest menu is possible later: package the page with Meta's Bubblewrap tool and sideload it (needs developer mode). See Meta's [PWA packaging docs](https://developers.meta.com/horizon/documentation/web/pwa-packaging/).

After the first visit the page also works offline (service worker; bump `VERSION` in `sw.js` on every change).

## Development

No build step. Serve the folder with any static server, for example `python3 -m http.server 8645`.

- **Tests:** `npm test` runs the unit tests (Node ≥ 20, no dependencies).
- **Without a headset:** add `&emulate=1` to the address. This loads [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime), which emulates a Quest 3. `window.xrDevice.controllers.right.position.set(x, y, z)` moves the racket from the console.
- **Short round for testing:** `&debugRound=20` makes a round last 20 seconds.
- **Audio check:** `audio-test.html` plays samples of all voices, the music and the sounds.
- The service worker is not registered on `localhost`, so development always loads fresh files.

### Files

| Path | What |
|---|---|
| `js/settings.js` | Settings, link format |
| `js/tasks.js` | Task generator with carry control, difficulty, number format |
| `js/distractors.js` | Plausible wrong answers (typical mistakes) |
| `js/round.js` | Round timing, scoring, practice |
| `js/numberwords.js` | Number words (Hochdeutsch, Schweizerdeutsch) → voice snippet keys |
| `js/flat.js` | Playing without a headset: which ball was tapped, camera distance |
| `js/config.js` | Tunable constants (tempo, gaps, round length, sizes) |
| `js/audio.js` | Generated music, sound effects, voice playback |
| `js/start.js`, `index.html`, `css/style.css` | Start page |
| `js/xr/game.js`, `js/xr/hit.js`, `js/xr/emulate.js` | VR scene, hit detection, emulator |
| `js/xr/racket.js`, `js/xr/hand.js` | Racket and the hand holding it (fist posed from the joints) |
| `hand-test.html` | Development page: the posed hand from several sides (`?hand=left`) |
| `assets/voice/` | Four voices: recording and word positions |

The pure modules (`settings`, `tasks`, `distractors`, `round`, `numberwords`, `xr/hit`) have no browser dependencies and are meant to be ported to a later Unity version.

### Voices

Four AI voices, created with [Luvvoice](https://luvvoice.com/de) (the generated audio may be used freely, see its terms): Tanja and Christoph (Hochdeutsch), Leni and Jan (Schweizerdeutsch). Each is one recording of all 126 words (`<name>.mp3`) plus the position of every word (`<name>.json`); the game joins the words to tasks.

To replace a voice: have the word list spoken (`node tools/word-list.mjs <name>`, one word per line, with pauses) and import the recording:

```bash
node tools/import-voice.mjs recording.mp3 tanja
```

The import stops if it does not find exactly 126 words. Leni and Jan run "Sächs. Sibe." together; add `6` at the end to split these two.

Single words can be replaced with a short extra recording, for example everything with a 7:

```bash
node tools/word-list.mjs leni '7*,loesung'
node tools/patch-voice.mjs recording.mp3 leni '7*,loesung'
```

Leni says "sibe" best when it is written "sebä"; `tools/voice-files.mjs` holds such spellings per voice.

## Music and sounds

- **Music:** «Disco Funk Background» by VibeHorn ([Pixabay](https://pixabay.com/de/music/funk-disco-funk-background-507219/), Pixabay Content License: free to use in apps, no attribution required; marked as AI-generated on Pixabay). File: `assets/music/disco-funk-background.mp3`. Measured tempo 117 BPM, first beat at 0.045 s (`MUSIC` in `js/config.js`). The balls arrive on its beat; a round lasts one play-through (2:00). No music in the practice round.
- **Volumes:** music and game sounds separately: aus / leise / mittel / laut (link parameters `music` and `sounds`, 0–3). The reading voice is always on.
- **Sound effects** are generated in code (Web Audio).

A hit ball bounces off the racket face, so its direction follows how the racket is held and swung (`bounceVelocity` in `js/xr/hit.js`).

## Hand model

The hand is the *generic-hand* model of the [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT License, © 2019 Amazon), loaded from jsDelivr. Its joints are separate bones, so `js/xr/hand.js` places them along a curl around the handle. If it cannot be loaded, a simple glove is shown instead.
