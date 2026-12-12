import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitWords } from '../tools/split.mjs';

const RATE = 8000;
// Builds a signal from [seconds, loud?] parts, with a little noise in the silence.
function signal(parts) {
  const out = [];
  for (const [sec, loud] of parts) {
    for (let i = 0; i < sec * RATE; i++) out.push(loud ? 0.4 * Math.sin(i * 0.4) : 0.001 * Math.sin(i * 1.7));
  }
  return Float32Array.from(out);
}

test('finds the expected number of words, ignoring short pauses inside a word', () => {
  // word, word with a short inner pause ("geteilt durch"), word
  const s = signal([[0.2, 0], [0.5, 1], [0.6, 0], [0.4, 1], [0.12, 0], [0.4, 1], [0.6, 0], [0.5, 1], [0.3, 0]]);
  const words = splitWords(s, RATE, 3);
  assert.equal(words.length, 3);
  const inside = (t, w) => t > w[0] && t < w[1];
  assert.ok(inside(0.45, words[0]) && inside(1.8, words[1]) && inside(3.1, words[2]), JSON.stringify(words));
  // Cuts lie in the middle of the pauses; words do not overlap.
  assert.ok(Math.abs(words[0][1] - 1.0) < 0.05 && words[0][1] === words[1][0]);
});

test('refuses when the number of words cannot be told apart', () => {
  const s = signal([[0.2, 0], [0.5, 1], [0.5, 0], [0.5, 1], [0.5, 0], [0.5, 1], [0.2, 0]]);
  assert.throws(() => splitWords(s, RATE, 2), /2 words/);
  assert.throws(() => splitWords(s, RATE, 5), /5 words/);
});
