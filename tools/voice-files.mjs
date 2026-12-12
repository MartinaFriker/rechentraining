// Shared by the voice tools (reads recordings with macOS afconvert).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SNIPPET_TEXTS, SNIPPET_TEXTS_CH, swissGermanTexts } from '../js/numberwords.js';

export const RATE = 24000;
export const VOICE_DIR = new URL('../assets/voice/', import.meta.url).pathname;
export const round = x => Math.round(x * 1000) / 1000;

// What each voice is given to say: Leni says "sibe" best when it is written "sebä".
export const TEXTS = {
  tanja: SNIPPET_TEXTS, christoph: SNIPPET_TEXTS, jan: SNIPPET_TEXTS_CH, leni: swissGermanTexts('sebä'),
};

// "7*,loesung" -> all keys containing a 7, plus "loesung"; nothing -> all keys.
export function selectKeys(list) {
  const all = Object.keys(SNIPPET_TEXTS);
  if (!list) return all;
  const parts = list.split(',');
  const keys = all.filter(k => parts.some(p => (p.endsWith('*') ? k.includes(p.slice(0, -1)) : k === p)));
  if (!keys.length) throw new Error('no such words: ' + list);
  return keys;
}

// Mono samples of a recording.
export function readSamples(file) {
  const tmp = mkdtempSync(join(tmpdir(), 'voice-'));
  try {
    const raw = join(tmp, 'voice.wav');
    execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', file, raw]);
    const wav = readFileSync(raw);
    const data = wav.indexOf('data') + 8; // after the chunk id and its length
    return Float32Array.from({ length: (wav.length - data) >> 1 }, (_, i) => wav.readInt16LE(data + i * 2) / 32768);
  } finally {
    rmSync(tmp, { recursive: true });
  }
}

// Average loudness of the spoken parts.
export function loudness(samples) {
  let sum = 0, n = 0;
  for (const s of samples) if (Math.abs(s) > 0.02) { sum += s * s; n++; }
  return Math.sqrt(sum / n);
}
