# Rechentraining – Tennis: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A WebXR mental-arithmetic game for Meta Quest 3: a task is shown and spoken, three numbered balls arrive on the beat, the child returns the correct one with a tennis racket.

**Architecture:** Static site, no build step. Pure ES modules (settings, task generator, distractors, round logic, number words) with no DOM/Three.js dependency, tested with `node --test` — these are the parts to be ported to Unity later. Thin browser layers on top: Web Audio (procedural beat + voice snippets), a 2D start page, and a Three.js XR scene.

**Tech Stack:** HTML/CSS/JS (ES modules), Three.js 0.169.0 from jsDelivr (`https://cdn.jsdelivr.net/npm/three@0.169.0/...`, same as vocal-race), Web Audio API, WebXR `immersive-vr`, Node 23 `node:test`, Piper TTS (voice `de_DE-thorsten-medium`) as an offline build tool, IWER (Immersive Web Emulation Runtime) for testing on the Mac.

**Spec:** `docs/superpowers/specs/2026-11-29-rechentraining-design.md` (German). Read it before starting any task.

## Global Constraints

- Repo root: `/Users/martinafriker/checkouts/rechentraining`. All paths below are relative to it.
- No build step, no npm dependencies. `package.json` exists only for `"type": "module"` and `"test": "node --test tests/"`.
- Code comments in English. All UI text in German, Swiss spelling (ss, never ß).
- Numbers displayed with apostrophe thousands separator: `1'000`, `10'000`. Operators displayed as `+`, `−` (U+2212), `·`, `:`.
- Nothing is stored and nothing is sent anywhere: no localStorage, no cookies, no network calls except loading the app's own files and Three.js from jsDelivr. Settings live only in the URL.
- No copyrighted music: music is generated in code.
- Speech uses only the prerecorded snippets in `assets/voice/`, never `speechSynthesis`.
- No losing, no point deductions: correct = +1, anything else = 0.
- Working title of the page: «Rechentraining – Tennis».
- Installing Piper, downloading its voice model, creating a GitHub repo and pushing all need the user's explicit OK first — ask, then continue.

## Review Focus

1. **Rare or impossible setting combinations** (e.g. range 10'000 with only the thousands crossing ticked, or 3-digit · 3-digit): the generator must never hang; after 1000 rejected attempts it relaxes constraints and still returns a valid task. → Task 2 test `never hangs on strict combos`.
2. **Distractors for tiny answers** (0 · 7 = 0, 1 + 0 = 1, 5 : 5 = 1): always exactly two, distinct, ≥ 0, ≠ answer. → Task 3 test `distractors valid for small answers`.
3. **Fast swings and two balls in reach at once:** a fast swing must not pass through a ball between frames, and touching two balls in one frame counts only the nearer one. → Task 8 tests `swept hit catches fast swing` and `pickHit returns nearest`.
4. **Broken or hand-edited links:** unknown/missing/invalid URL params fall back to defaults per field, never crash, never give an empty ops list. → Task 1 test `invalid params fall back to defaults`.
5. **Round ending while balls are in flight / audio not unlocked:** no new task is started if it cannot arrive before the round ends; AudioContext is created/resumed inside the «Spielen» click. → Task 4 test `no task past round end`; Task 6 manual check.

---

## File Structure

| File | Responsibility |
|---|---|
| `package.json` | `type: module`, test script |
| `js/config.js` | All tunable constants (tempo, gaps, round length, ball geometry) |
| `js/rng.js` | Seeded RNG for tests |
| `js/settings.js` | Settings shape, defaults, presets, URL parse/serialize, visible carry places |
| `js/tasks.js` | Carry analysis, task generation, difficulty, number formatting |
| `js/distractors.js` | Plausible wrong answers |
| `js/round.js` | Main round and practice round state (pure) |
| `js/numberwords.js` | Number → voice snippet keys; snippet key → German text |
| `js/audio.js` | Web Audio: beat clock, procedural music, sfx, snippet playback |
| `js/start.js`, `index.html`, `css/style.css` | 2D start page |
| `js/xr/hit.js` | Pure hit geometry |
| `js/xr/game.js` | Three.js scene, racket, balls, board, game loop, practice, end screen |
| `js/xr/emulate.js` | Loads IWER when `?emulate=1` |
| `tools/list-voice.mjs`, `tools/make-voice.sh` | Generate `assets/voice/*.wav` with Piper |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline + installable |
| `README.md` | What it is, how to use, how to regenerate voice |
| `.claude/launch.json` | Static dev server for the preview |
| `tests/*.test.js` | Unit tests for pure modules |

## Shared Types (used across tasks)

```js
// Settings
{
  ops: Array<'add'|'sub'|'mul'|'div'>,        // non-empty
  range: 5|10|20|100|1000|10000,              // add/sub only
  carry: { tens: bool, hundreds: bool, thousands: bool },
  mixNoCarry: bool,
  mulDigits: [1|2|3, 1|2|3],                   // first, second factor
  divDigits: [1|2|3, 1|2|3],                   // divisor, result
  tempo: 'langsam'|'mittel'|'schnell',
  hand: 'right'|'left',
}
// Task
{ id: number, op, a: number, b: number, answer: number, text: string, difficulty: 1..5 }
// Challenge (one set of three balls)
{ task: Task, choices: [number, number, number], correctIndex: 0|1|2, showBeat: number, arriveBeat: number }
```

Digit-count meaning (for mul/div): 1 → 0–10, 2 → 11–99, 3 → 100–999. A divisor is never 0.

---

### Task 1: Project scaffold and settings

**Files:**
- Create: `package.json`, `js/config.js`, `js/rng.js`, `js/settings.js`, `.claude/launch.json`
- Test: `tests/settings.test.js`

**Interfaces:**
- Produces:
  - `config.js`: `BPM = {langsam: 90, mittel: 100, schnell: 110}`, `GAP_BASE = {langsam: 10, mittel: 8, schnell: 6}`, `GAP_PER_DIFFICULTY = 3`, `ROUND_SECONDS = 150`, `FLIGHT_SECONDS = 3`, `BALL_RADIUS = 0.12`, `RACKET_RADIUS = 0.15`, `LANE_X = [-0.6, 0, 0.6]`, `ARRIVE_Z = -0.5`, `BALL_DROP_BELOW_HEAD = 0.35`
  - `rng.js`: `mulberry32(seed: number) -> () => number`
  - `settings.js`: `DEFAULTS: Settings`, `PRESETS: Array<{id, label, settings: Settings}>`, `parseSettings(search: string) -> Settings`, `serializeSettings(s: Settings) -> string` (no leading `?`), `carryPlaces(range) -> Array<'tens'|'hundreds'|'thousands'>`

- [ ] **Step 1: Write the failing tests** in `tests/settings.test.js`:
  - `defaults`: `parseSettings('')` deep-equals `{ops:['add'], range:10, carry:{tens:false,hundreds:false,thousands:false}, mixNoCarry:false, mulDigits:[1,1], divDigits:[1,1], tempo:'langsam', hand:'right'}`.
  - `round trip`: for every preset, `parseSettings(serializeSettings(p.settings))` deep-equals `p.settings`.
  - `url format`: `serializeSettings({...DEFAULTS, ops:['add','sub'], range:1000, carry:{tens:true,hundreds:true,thousands:false}, mixNoCarry:true})` equals `'ops=add,sub&range=1000&carry=t,h&mix=1&mul=1x1&div=1x1&tempo=langsam&hand=right'`.
  - `invalid params fall back to defaults`: `parseSettings('ops=foo&range=7&mul=9x0&tempo=turbo&hand=x&carry=z')` deep-equals `DEFAULTS`; `parseSettings('ops=,,&range=20')` has `ops` `['add']` and `range` `20`.
  - `carry places`: `carryPlaces(5)` and `(10)` → `[]`; `(20)`, `(100)` → `['tens']`; `(1000)` → `['tens','hundreds']`; `(10000)` → all three.
  - `carry outside range dropped`: `parseSettings('range=20&carry=t,h,k').carry` → `{tens:true, hundreds:false, thousands:false}`.
  - `presets`: ids are exactly `plus10, pm20, einmaleins, geteilt, pm100, pm1000` with labels «Plus bis 10», «Plus/Minus bis 20 mit Übergang», «Einmaleins», «Geteilt (Einmaleins)», «Plus/Minus bis 100», «Plus/Minus bis 1000»; `pm20` = add,sub / 20 / tens / no mix (label says «mit Übergang»); `einmaleins` = mul 1x1; `geteilt` = div 1x1; `pm100` = add,sub / 100 / tens / mix; `pm1000` = add,sub / 1000 / tens+hundreds / mix.
- [ ] **Step 2:** Run `node --test tests/` → FAIL (module not found).
- [ ] **Step 3:** Implement the files. `package.json`: `{"name":"rechentraining","private":true,"type":"module","scripts":{"test":"node --test tests/"}}`. `.claude/launch.json`: one config `"name":"web"`, `python3 -m http.server 8123`, port 8123.
- [ ] **Step 4:** Run `node --test tests/` → all PASS.
- [ ] **Step 5:** Commit `Settings, presets and URL format`.

### Task 2: Carry analysis and task generator

**Files:**
- Create: `js/tasks.js`
- Test: `tests/tasks.test.js`

**Interfaces:**
- Consumes: `Settings`, `carryPlaces`, `mulberry32`
- Produces: `crossings(a, b, op: 'add'|'sub') -> Set<'tens'|'hundreds'|'thousands'>`, `formatNumber(n) -> string`, `taskText(op, a, b) -> string`, `difficulty(task-like {op,a,b,answer}, settings) -> 1..5`, `generateTask(settings, rng, id) -> Task`

Crossing definition: for `add`, `tens` = units digits (plus carry-in) sum ≥ 10, `hundreds` = tens digits plus carry-in ≥ 10, `thousands` = hundreds digits plus carry-in ≥ 10. For `sub` (a − b, a ≥ b), the same places with borrowing: `tens` = units of a (after borrow-in) < units of b, and so on.

Generation rules (rejection sampling, max 1000 tries, then drop the carry constraint and accept the next valid task):
- add: `a, b ≥ 0`, `a + b ≤ range`. sub: `0 ≤ b ≤ a ≤ range`.
- Ticked places = those in `carryPlaces(range)` set to true. Unticked places: never a crossing. If any ticked: at least one ticked crossing — except when `mixNoCarry` is true, then with probability 1/3 the target is "no crossing at all".
- mul: each factor drawn from its digit set (1: 0–10, 2: 11–99, 3: 100–999). div: divisor from its digit set excluding 0, result from its digit set, `a = divisor · result`, `b = divisor`.
- Op chosen uniformly from `settings.ops`. (Avoiding the same task twice in a row is done in `createRound`, Task 4.)

Difficulty: add/sub with range ≤ 10 → 1; otherwise `min(5, 1 + crossings.size + (range ≥ 100) + (range ≥ 1000))`. mul/div → `min(5, d1 + d2 − 1)` with the digit counts from settings.

- [ ] **Step 1: Write the failing tests:**
  - `crossings`: `(347, 28, 'add')` → {tens}; `(347, 160, 'add')` → {hundreds}; `(347, 268, 'add')` → {tens, hundreds}; `(52, 27, 'sub')` → {tens}; `(5005, 7, 'sub')` → {tens, hundreds, thousands}; `(152, 21, 'sub')` → {}.
  - `formatNumber`: `999`→`'999'`, `1000`→`"1'000"`, `10000`→`"10'000"`. `taskText('sub', 1200, 5)` → `"1'200 − 5"`; `taskText('mul', 7, 8)` → `'7 · 8'`; `taskText('div', 56, 8)` → `'56 : 8'`.
  - `respects settings` (1000 tasks each, seed 1): range 20 add/sub only tens ticked → every task has `crossings` = {tens}; range 1000 only hundreds ticked → never `tens`, always `hundreds`; nothing ticked range 100 → no crossings; all answers in `[0, range]` for add/sub; `mixNoCarry` with tens at range 100 → between 20 % and 45 % have no crossing.
  - `mul and div digits`: einmaleins → factors in 0–10 and 0 appears in some task; div 1x1 → divisor 1–10, result 0–10, `a % b === 0`; mul 2x1 → first in 11–99, second in 0–10.
  - `never hangs on strict combos`: range 10000 with only thousands ticked, and mul 3x3, 500 tasks each finish in < 2 s.
  - `difficulty`: `{op:'add',a:347,b:586}` with range 1000 → 5; `{op:'add',a:3,b:4}` with range 10 → 1; mul with `mulDigits` [1,1] → 1, [2,2] → 3.
- [ ] **Step 2:** Run `node --test tests/` → FAIL.
- [ ] **Step 3:** Implement `js/tasks.js`.
- [ ] **Step 4:** Run `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `Task generator with carry control`.

### Task 3: Plausible wrong answers

**Files:**
- Create: `js/distractors.js`
- Test: `tests/distractors.test.js`

**Interfaces:**
- Consumes: `Task`, `crossings`
- Produces: `distractors(task, range, rng) -> [number, number]`, `makeChoices(task, range, rng) -> {choices: [n,n,n], correctIndex}` (correct answer at a random lane)

Candidate errors, tried in this order of preference, then shuffled within the preferred pool:
- add: digit-wise sum without carrying (forgot the crossing, e.g. 47 + 28 → 65), answer ± 10, answer ± 1, answer ± 100 (range ≥ 1000).
- sub: digit-wise "smaller from larger" per place (e.g. 52 − 27 → 35), answer ± 10, answer ± 1.
- mul: `a·(b±1)`, `(a±1)·b`, answer ± 10.
- div: answer ± 1, answer ± 2.
- Filter: integer, ≥ 0, ≠ answer, distinct; for add/sub prefer ≤ range. Fallback when fewer than 2 remain: answer + 1, answer + 2, answer + 3, …

- [ ] **Step 1: Write the failing tests:**
  - `typical carry error`: for `47 + 28` the result of `distractors` contains `65` in at least 1 of 20 seeds.
  - `distractors valid for small answers`: for `0·7`, `1+0`, `5:5`, `0+0`, `10−10` across seeds 1–50: length 2, distinct, ≥ 0, not equal to answer.
  - `random 2000 tasks` from each preset: same validity; for add/sub at least 90 % of distractors ≤ range.
  - `makeChoices`: the correct value sits at `correctIndex`; over 300 seeds every index 0/1/2 appears.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `Plausible wrong answers`.

### Task 4: Round and practice logic

**Files:**
- Create: `js/round.js`
- Test: `tests/round.test.js`

**Interfaces:**
- Consumes: `generateTask`, `makeChoices`, `config.js`
- Produces:
  - `gapBeats(difficulty, tempo) -> number` = `GAP_BASE[tempo] + GAP_PER_DIFFICULTY · (difficulty − 1)`
  - `roundBeats(tempo) -> number` = `Math.round(ROUND_SECONDS · BPM[tempo] / 60)`
  - `createRound(settings, rng) -> { nextChallenge(currentBeat) -> Challenge|null, answer(taskId, value|null) -> boolean, score() -> number, wrong() -> Task[] }`. `showBeat = Math.ceil(currentBeat)`, `arriveBeat = showBeat + gapBeats(...)`; returns `null` when `arriveBeat > roundBeats(tempo)`. Each task id is answered at most once (later calls ignored, return the first result). `wrong()` in the order they occurred. Regenerates (up to 20 times) when the new task has the same `text` as the previous one.
  - `createPractice(tasks, settings, rng) -> { next() -> {task, choices, correctIndex}|null, answer(value) -> {correct: boolean, solution: number} }`. One attempt per task: correct or wrong, `next()` moves on. Practice does not change the round score.
- [ ] **Step 1: Write the failing tests:**
  - `gap`: `gapBeats(1,'mittel')` = 8, `gapBeats(5,'mittel')` = 20, `gapBeats(1,'schnell')` = 6; `roundBeats('mittel')` = 250.
  - `scoring`: right answer → `true`, score 1; wrong value → `false`; `null` (missed) → `false`; answering the same id twice changes nothing; `wrong()` lists the wrong and missed tasks.
  - `no task past round end`: calling `nextChallenge(b)` repeatedly with `b = previous arriveBeat` until `null`: every `arriveBeat ≤ 250` (mittel) and the result is `null` once `b` is close to the end.
  - `practice`: with 2 wrong tasks, `next()` yields both then `null`; `answer(wrong)` → `{correct:false, solution:<answer>}`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `Round and practice logic`.

### Task 5: Number words and voice snippets

**Files:**
- Create: `js/numberwords.js`, `tools/list-voice.mjs`, `tools/make-voice.sh`, `assets/voice/*.wav`
- Test: `tests/numberwords.test.js`

**Interfaces:**
- Produces: `numberKeys(n) -> string[]`, `taskKeys(task) -> string[]`, `SNIPPET_TEXTS: Record<string, string>`, `SOLUTION_KEY = 'loesung'`

Keys: `'0'`–`'99'` (German words; `'1'` = «eins», compounds like «siebenundvierzig»), `'h1'`–`'h9'` («einhundert» … «neunhundert»), `'t1'`–`'t10'` («eintausend» … «zehntausend»), `'plus'`, `'minus'`, `'mal'`, `'geteilt'` («geteilt durch»), `'loesung'` («Die Lösung ist»). `numberKeys(n)`: thousands part `t<k>` if any, hundreds part `h<k>` if any, remainder `0–99` if non-zero; `0` → `['0']`.

- [ ] **Step 1: Write the failing tests:** `numberKeys(0)` → `['0']`; `(47)` → `['47']`; `(100)` → `['h1']`; `(101)` → `['h1','1']`; `(7347)` → `['t7','h3','47']`; `(10000)` → `['t10']`; `(1001)` → `['t1','1']`. `SNIPPET_TEXTS['47']` = `'siebenundvierzig'`, `['21']` = `'einundzwanzig'`, `['1']` = `'eins'`, `['30']` = `'dreissig'` (Swiss spelling), `['16']` = `'sechzehn'`, `['17']` = `'siebzehn'`. `taskKeys({op:'div',a:56,b:8})` → `['56','geteilt','8']`. Every key `numberKeys` can return for 0–10'000 exists in `SNIPPET_TEXTS`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `js/numberwords.js`. **Step 4:** Run → PASS.
- [ ] **Step 5:** `tools/list-voice.mjs` prints `key<TAB>text` per snippet. `tools/make-voice.sh` reads that list and runs Piper per line into `assets/voice/<key>.wav` (mono, Piper's native 22.05 kHz), using a venv in `tools/.venv` (gitignored) and the model in `tools/models/` (gitignored). **Before installing `piper-tts` and downloading `de_DE-thorsten-medium` (≈ 60 MB, from the rhasspy/piper-voices repository on Hugging Face), ask the user.** If Piper does not install on Python 3.14, use `uv` or an older Python via a venv; report what worked.
- [ ] **Step 6:** Run `tools/make-voice.sh`; check: number of `.wav` files equals the number of keys; listen to `47.wav`, `t7.wav`, `geteilt.wav` (`afplay`).
- [ ] **Step 7:** Commit `Number words and voice snippets` (include the wav files).

### Task 6: Audio engine

**Files:**
- Create: `js/audio.js`, `audio-test.html` (dev page, not linked from the start page)

**Interfaces:**
- Consumes: `numberKeys`, `taskKeys`, `BPM`
- Produces: `createAudio() -> AudioEngine` (must be called inside a user gesture), with `ctx`, `loadVoice() -> Promise` (decodes all snippets), `startMusic(bpm)`, `stopMusic()`, `beatNow() -> number` (fractional beats since start), `timeOfBeat(beat) -> number` (AudioContext seconds), `say(keys: string[], when?: number) -> number` (schedules snippets back to back, returns end time), `sfx(name: 'hit'|'wrong'|'miss'|'arrive')`.

Music: scheduled with a lookahead timer (e.g. 100 ms ahead): kick on every beat, hi-hat on eighths, a simple four-bar bass line; music volume ducks to 40 % while speech plays. All synthesized with oscillators and noise buffers, no samples.

- [ ] **Step 1:** Implement `js/audio.js`; `audio-test.html` has buttons «Start» (createAudio + loadVoice + startMusic(100)), «Sag 7347 + 28», «Treffer», «Stopp».
- [ ] **Step 2:** Verify in the preview (`preview_start` name `web`, open `/audio-test.html`): no console errors, `beatNow()` advances ≈ 1.67 per second at 100 BPM (check via `javascript_tool`), snippets play in order (check network requests: all wav 200).
- [ ] **Step 3:** Commit `Audio engine with generated beat and voice`.

### Task 7: Start page

**Files:**
- Create: `index.html`, `css/style.css`, `js/start.js`

**Interfaces:**
- Consumes: `PRESETS`, `parseSettings`, `serializeSettings`, `carryPlaces`, `createAudio`; `startGame(settings, audio)` from Task 8 (import it; until Task 8 exists, a stub that logs).
- Produces: the page UI.

Layout (large touch targets, readable on Quest browser and on a computer):
- Title «Rechentraining – Tennis».
- Preset buttons from `PRESETS`.
- «Eigene Übung» section: checkboxes for the four ops; range select (0–5 … 0–10'000); carry checkboxes shown only for `carryPlaces(range)` plus «auch Rechnungen ohne Übergang mischen»; mul digit selects (1–3 × 1–3); div digit selects (Teiler, Resultat); tempo (langsam/mittel/schnell); hand (rechts/links). Sections for ops not ticked are hidden.
- «Link für diese Übung»: shows/copies `location.origin + location.pathname + '?' + serializeSettings(s)`; on load, the form is filled from `location.search`.
- Big «Spielen» button: creates the audio inside the click, then `startGame`. If `navigator.xr` lacks `immersive-vr`, show «Diese Seite muss in der VR-Brille geöffnet werden.» (and a hint for `?emulate=1` only when on localhost).
- Clicking a preset updates the form and the URL (`history.replaceState`).

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Verify in preview: choosing a preset fills the form; changing range to 1000 shows Zehner + Hunderter checkboxes only; link equals the expected string for `pm1000`; reloading with that link restores the form. Screenshot.
- [ ] **Step 3:** Commit `Start page with presets and custom settings`.

### Task 8: VR game: scene, racket, balls, hit

**Files:**
- Create: `js/xr/hit.js`, `js/xr/game.js`, `js/xr/emulate.js`
- Test: `tests/hit.test.js`

**Interfaces:**
- Consumes: `createRound`, `AudioEngine`, `config.js`, `taskKeys`, `formatNumber`
- Produces: `segmentSphereHit(p0, p1, center, radius) -> boolean` (points as `{x,y,z}`), `pickHit(prevHead, head, balls: Array<{center, radius}>) -> index|-1` (nearest hit ball to `prevHead`, or -1), `startGame(settings, audio) -> Promise<void>` (resolves when the session ends).

Behavior:
- Request `immersive-vr` with `local-floor`; on start record head height → ball height = head − `BALL_DROP_BELOW_HEAD` (works standing or seated).
- Racket: simple oval head + handle mesh on the grip of the `settings.hand` controller (fall back to the other if missing). Hit point = racket head centre, radius `RACKET_RADIUS`.
- Board: canvas-texture plane above the lanes showing `task.text`, large font.
- Balls: spheres (radius `BALL_RADIUS`) with the number as canvas texture, three lanes `LANE_X` at z = `ARRIVE_Z` at `timeOfBeat(arriveBeat)`, launched `FLIGHT_SECONDS` earlier from far away, continuing past the player afterwards and removed at z > 0.5.
- Loop: when no challenge is active, `round.nextChallenge(beatNow())`; at `showBeat` show the board and `say(taskKeys(task))`. Each frame `pickHit` against active balls; first hit decides via `round.answer`; correct ball flies back toward the board with a burst + `sfx('hit')`, wrong → `sfx('wrong')`; if all balls pass without a hit → `answer(id, null)`, `sfx('miss')`. Score shown small on the board.
- Simple friendly environment of your own design (ground, sky colour, low walls), no textures from other games.
- `emulate.js`: when `?emulate=1`, load IWER from jsDelivr and install a Quest 3 device before `startGame` checks `navigator.xr`.

- [ ] **Step 1: Write failing tests** in `tests/hit.test.js`: `segmentSphereHit` true when the segment passes through the sphere although both end points are outside (`swept hit catches fast swing`: p0 (−1,0,0), p1 (1,0,0), centre (0,0,0), r 0.1); false when the segment passes at distance 0.2 with r 0.1; true when p0 = p1 inside. `pickHit returns nearest`: two balls both hit by the segment → index of the one nearer to `prevHead`; none hit → −1.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `hit.js`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Implement `game.js` and `emulate.js`; wire into `start.js`.
- [ ] **Step 6:** Verify in preview with `/?emulate=1`: enter VR via emulator, a task appears and is spoken, three balls arrive together on a beat, moving the emulated controller through the correct ball raises the score; no console errors. Screenshot.
- [ ] **Step 7:** Commit `VR game round with racket and balls`.

### Task 9: Practice round and end screen

**Files:**
- Modify: `js/xr/game.js`

**Interfaces:**
- Consumes: `createPractice`, `round.wrong()`, `round.score()`

Behavior:
- When `nextChallenge` returns `null` and no balls are active: `stopMusic()`. If `round.wrong()` is empty skip practice. Otherwise the board shows «Übung» and each wrong task is shown and spoken; three balls float still at the lanes and wait. First hit decides: correct → `sfx('hit')`; wrong → board shows `task.text + ' = ' + formatNumber(solution)`, `say([SOLUTION_KEY, ...numberKeys(solution)])`, then after 3 s next task.
- End screen on the board: «Punkte: N» and the list of wrong tasks with correct results (from the main round, max 8 lines, then «… und X weitere»). Two big 3D buttons «Nochmals» (new round, same settings) and «Zurück zur Auswahl» (end XR session) — triggered by touching them with the racket (`pickHit`).
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Verify in emulator with a quick setting (temporarily `ROUND_SECONDS` override via `?debugRound=20` param read in `game.js`, dev only): miss two tasks, practice shows both, wrong hit shows the solution, end screen lists both, «Nochmals» restarts, «Zurück zur Auswahl» returns to the start page. Screenshot.
- [ ] **Step 3:** Commit `Practice round and end screen`.

### Task 10: Offline, install, README

**Files:**
- Create: `sw.js`, `manifest.webmanifest`, `icons/icon-192.png`, `icons/icon-512.png`, `README.md`, `.gitignore`
- Modify: `index.html` (manifest link, SW registration)

**Interfaces:**
- Consumes: `SNIPPET_TEXTS` (to precache all voice files)

- [ ] **Step 1:** `sw.js` as a module service worker (`register('sw.js', {type: 'module'})`) with `VERSION = 'v1'` and the same pattern as vocal-race (app cache per version, separate lib cache for jsDelivr, old caches deleted on activate). Precache all app files and `assets/voice/<key>.wav` for every key of `SNIPPET_TEXTS`. Comment at the top: bump VERSION on every change.
- [ ] **Step 2:** Manifest: name «Rechentraining», `display: fullscreen`, own simple icon (a tennis ball with «+»), drawn by a small script or SVG → PNG.
- [ ] **Step 3:** README (English, like vocal-race): what it is, settings, link format, how to test with `?emulate=1`, how to regenerate voice, how to install on Quest (check whether Quest browser offers installing the PWA and describe what you found), and that the pure modules are meant to be ported to Unity.
- [ ] **Step 4:** Verify in preview: SW active, reload with network offline (DevTools offline via `javascript_tool` is not possible → check `caches.keys()` and that every precached URL is in the cache).
- [ ] **Step 5:** Run `node --test tests/` → PASS. Commit `Offline support, icons and README`.
- [ ] **Step 6:** Ask the user whether to create a GitHub repo `rechentraining` and publish with GitHub Pages. Only on yes: create, push, enable Pages, report the URL.
