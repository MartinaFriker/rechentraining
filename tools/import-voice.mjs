// Turns one recording of the whole word list into a game voice.
// Usage: node tools/import-voice.mjs <recording.mp3> <tanja|christoph|leni|jan> [joined]
// joined: key of a word that was spoken without a pause before the next one
// (both Swiss voices run "Sächs. Sibe." together: 6).
// Writes assets/voice/<name>.mp3 (the recording, unchanged) and <name>.json
// (where each word starts and ends, and a gain that evens out the volume).
// Uses macOS afconvert to read the recording.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SNIPPET_TEXTS } from '../js/numberwords.js';
import { VOICES } from '../js/settings.js';
import { splitWords, splitJoined } from './split.mjs';

const TARGET_RMS = 0.11;
const [file, name, joined] = process.argv.slice(2);
if (!file || !Object.hasOwn(VOICES, name ?? '')) {
  console.error('Usage: node tools/import-voice.mjs <recording.mp3> <' + Object.keys(VOICES).join('|') + '>');
  process.exit(1);
}

const RATE = 24000;
const tmp = mkdtempSync(join(tmpdir(), 'voice-'));
const raw = join(tmp, 'voice.wav');
let samples;
try {
  execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', file, raw]);
  const wav = readFileSync(raw);
  const data = wav.indexOf('data') + 8; // after the chunk id and its length
  samples = Float32Array.from({ length: (wav.length - data) >> 1 }, (_, i) => wav.readInt16LE(data + i * 2) / 32768);
} finally {
  rmSync(tmp, { recursive: true });
}

const keys = Object.keys(SNIPPET_TEXTS);
const words = splitWords(samples, RATE, keys.length - (joined ? 1 : 0));
if (joined) {
  const i = keys.indexOf(joined);
  const [start, end] = words[i];
  const cut = splitJoined(samples, RATE, [start + 0.4, end - 0.4]); // without the half pauses around
  words.splice(i, 1, [start, cut], [cut, end]);
}

let sum = 0, n = 0;
for (const s of samples) if (Math.abs(s) > 0.02) { sum += s * s; n++; }
const gain = Math.min(4, TARGET_RMS / Math.sqrt(sum / n));

const out = new URL('../assets/voice/', import.meta.url).pathname;
copyFileSync(file, join(out, name + '.mp3'));
const round = x => Math.round(x * 1000) / 1000;
writeFileSync(join(out, name + '.json'), JSON.stringify({
  gain: round(gain),
  words: Object.fromEntries(keys.map((k, i) => [k, words[i].map(round)])),
}) + '\n');

const lengths = words.map(([a, b]) => b - a);
console.log(`${name}: ${words.length} words, ${(samples.length / RATE).toFixed(0)} s, gain ${gain.toFixed(2)}, ` +
  `word spacing ${Math.min(...lengths).toFixed(2)}–${Math.max(...lengths).toFixed(2)} s`);
