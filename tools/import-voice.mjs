// Turns one recording of the whole word list into a game voice.
// Usage: node tools/import-voice.mjs <recording.mp3> <tanja|christoph|leni|jan> [joined]
// joined: key of a word that was spoken without a pause before the next one
// (both Swiss voices run "Sächs. Sibe." together: 6).
// Writes assets/voice/<name>.mp3 (the recording, unchanged) and <name>.json
// (where each word starts and ends, and a gain that evens out the volume).
import { copyFileSync, writeFileSync } from 'node:fs';
import { splitWords, splitJoined } from './split.mjs';
import { RATE, TEXTS, VOICE_DIR, loudness, readSamples, round, selectKeys } from './voice-files.mjs';

const TARGET_RMS = 0.11;
const [file, name, joined] = process.argv.slice(2);
if (!file || !Object.hasOwn(TEXTS, name ?? '')) {
  console.error('Usage: node tools/import-voice.mjs <recording.mp3> <' + Object.keys(TEXTS).join('|') + '> [joined]');
  process.exit(1);
}

const samples = readSamples(file);
const keys = selectKeys();
const words = splitWords(samples, RATE, keys.length - (joined ? 1 : 0));
if (joined) {
  const i = keys.indexOf(joined);
  const [start, end] = words[i];
  const cut = splitJoined(samples, RATE, [start + 0.4, end - 0.4]); // without the half pauses around
  words.splice(i, 1, [start, cut], [cut, end]);
}
const gain = Math.min(4, TARGET_RMS / loudness(samples));

copyFileSync(file, VOICE_DIR + name + '.mp3');
writeFileSync(VOICE_DIR + name + '.json', JSON.stringify({
  gain: round(gain),
  words: Object.fromEntries(keys.map((k, i) => [k, words[i].map(round)])),
}) + '\n');

const lengths = words.map(([a, b]) => b - a);
console.log(`${name}: ${words.length} words, ${(samples.length / RATE).toFixed(0)} s, gain ${gain.toFixed(2)}, ` +
  `word spacing ${Math.min(...lengths).toFixed(2)}–${Math.max(...lengths).toFixed(2)} s`);
