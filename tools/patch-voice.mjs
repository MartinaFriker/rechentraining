// Replaces single words of a voice with a new short recording.
// Usage: node tools/patch-voice.mjs <recording.mp3> <voice> <words>
// words: keys as for word-list.mjs, e.g. "7*,loesung"; the recording must hold
// exactly these words in list order. It is appended to the voice's MP3 (same
// voice and format, so the MP3 frames can simply follow each other).
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { splitWords } from './split.mjs';
import { RATE, TEXTS, VOICE_DIR, loudness, readSamples, round, selectKeys } from './voice-files.mjs';

const [file, name, list] = process.argv.slice(2);
if (!file || !list || !Object.hasOwn(TEXTS, name ?? '')) {
  console.error('Usage: node tools/patch-voice.mjs <recording.mp3> <voice> <words>');
  process.exit(1);
}
const mp3 = VOICE_DIR + name + '.mp3', json = VOICE_DIR + name + '.json';
const format = f => /Data format:.*/.exec(execFileSync('afinfo', [f], { encoding: 'utf8' }))[0];
if (format(file) !== format(mp3)) throw new Error(`different formats: ${format(file)} / ${format(mp3)}`);

const keys = selectKeys(list);
const before = readSamples(mp3);
const patch = readSamples(file);
splitWords(patch, RATE, keys.length); // stops here if the words do not match

appendFileSync(mp3, readFileSync(file));
const after = readSamples(mp3);
const offset = after.length - patch.length;
const words = splitWords(after.subarray(offset), RATE, keys.length);
const index = JSON.parse(readFileSync(json));
keys.forEach((k, i) => { index.words[k] = words[i].map(t => round(t + offset / RATE)); });
writeFileSync(json, JSON.stringify(index) + '\n');

const db = 20 * Math.log10(loudness(patch) / loudness(before));
console.log(`${name}: ${keys.length} words replaced from ${(offset / RATE).toFixed(2)} s on ` +
  `(old length ${(before.length / RATE).toFixed(2)} s), loudness ${db.toFixed(1)} dB against the rest`);
