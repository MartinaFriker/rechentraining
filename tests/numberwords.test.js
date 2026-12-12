import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numberKeys, taskKeys, SNIPPET_TEXTS, SNIPPET_TEXTS_CH, swissGermanTexts, SOLUTION_KEY } from '../js/numberwords.js';

test('numberKeys', () => {
  assert.deepEqual(numberKeys(0), ['0']);
  assert.deepEqual(numberKeys(47), ['47']);
  assert.deepEqual(numberKeys(100), ['h1']);
  assert.deepEqual(numberKeys(101), ['h1', '1']);
  assert.deepEqual(numberKeys(7347), ['t7', 'h3', '47']);
  assert.deepEqual(numberKeys(10000), ['t10']);
  assert.deepEqual(numberKeys(1001), ['t1', '1']);
  assert.deepEqual(numberKeys(2050), ['t2', '50']);
  assert.deepEqual(numberKeys(12345), ['12', 'tausend', 'h3', '45']);
  assert.deepEqual(numberKeys(101000), ['h1', 'ein', 'tausend']);
  assert.deepEqual(numberKeys(998001), ['h9', '98', 'tausend', '1']);
});

test('snippet texts', () => {
  assert.equal(SNIPPET_TEXTS['47'], 'siebenundvierzig');
  assert.equal(SNIPPET_TEXTS['21'], 'einundzwanzig');
  assert.equal(SNIPPET_TEXTS['1'], 'eins');
  assert.equal(SNIPPET_TEXTS['0'], 'null');
  assert.equal(SNIPPET_TEXTS['30'], 'dreissig');
  assert.equal(SNIPPET_TEXTS['16'], 'sechzehn');
  assert.equal(SNIPPET_TEXTS['17'], 'siebzehn');
  assert.equal(SNIPPET_TEXTS['66'], 'sechsundsechzig');
  assert.equal(SNIPPET_TEXTS['77'], 'siebenundsiebzig');
  assert.equal(SNIPPET_TEXTS['h1'], 'einhundert');
  assert.equal(SNIPPET_TEXTS['t10'], 'zehntausend');
  assert.equal(SNIPPET_TEXTS['geteilt'], 'geteilt durch');
  assert.equal(SNIPPET_TEXTS[SOLUTION_KEY], 'Die Lösung ist');
});

test('taskKeys', () => {
  assert.deepEqual(taskKeys({ op: 'div', a: 56, b: 8 }), ['56', 'geteilt', '8']);
  assert.deepEqual(taskKeys({ op: 'sub', a: 1200, b: 5 }), ['t1', 'h2', 'minus', '5']);
  assert.deepEqual(taskKeys({ op: 'mul', a: 7, b: 0 }), ['7', 'mal', '0']);
  assert.deepEqual(taskKeys({ op: 'add', a: 3, b: 4 }), ['3', 'plus', '4']);
});

test('every key exists up to 998001', () => {
  for (let n = 0; n <= 10000; n++) {
    for (const k of numberKeys(n)) assert.ok(k in SNIPPET_TEXTS, n + ' ' + k);
  }
  // mul 3x3 can reach 998001: only supported up to 10'000 for speech;
  // larger numbers must still return keys that exist.
  for (const n of [12345, 998001, 99999]) {
    for (const k of numberKeys(n)) assert.ok(k in SNIPPET_TEXTS, n + ' ' + k);
  }
});

test('Swiss German texts cover the same snippets in the same order', () => {
  assert.deepEqual(Object.keys(SNIPPET_TEXTS_CH), Object.keys(SNIPPET_TEXTS));
  assert.equal(SNIPPET_TEXTS_CH['0'], 'null');
  assert.equal(SNIPPET_TEXTS_CH['3'], 'drü');
  assert.equal(SNIPPET_TEXTS_CH['25'], 'föifezwänzg');
  assert.equal(SNIPPET_TEXTS_CH['27'], 'sibenezwänzg');
  assert.equal(SNIPPET_TEXTS_CH['30'], 'drissg');
  assert.equal(SNIPPET_TEXTS_CH['5'], 'föif');
  assert.equal(SNIPPET_TEXTS_CH['15'], 'föfzäh');
  assert.equal(SNIPPET_TEXTS_CH['50'], 'föfzg');
  assert.equal(SNIPPET_TEXTS_CH['55'], 'föifeföfzg');
  assert.equal(SNIPPET_TEXTS_CH['84'], 'vierenachtzg');
  assert.equal(SNIPPET_TEXTS_CH['h1'], 'eihundert');
  assert.equal(SNIPPET_TEXTS_CH['t2'], 'zweituusig');
  assert.equal(SNIPPET_TEXTS_CH[SOLUTION_KEY], 'Lösig isch');
});

test('the spelling of seven can be adapted to a voice', () => {
  const t = swissGermanTexts('sebä');
  assert.equal(t['7'], 'sebä');
  assert.equal(t['17'], 'sebäzäh');
  assert.equal(t['27'], 'sebänezwänzg');
  assert.equal(t['70'], 'sebäzg');
  assert.equal(t['77'], 'sebänesebäzg');
  assert.equal(t['h7'], 'sebähundert');
  assert.equal(t['t7'], 'sebätuusig');
  // Only words with a seven change.
  for (const k of Object.keys(t)) assert.equal(t[k] !== SNIPPET_TEXTS_CH[k], k.includes('7'), k);
});
