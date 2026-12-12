import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crossings, formatNumber, taskText, difficulty, generateTask } from '../js/tasks.js';
import { DEFAULTS } from '../js/settings.js';
import { EXAMPLES } from './examples.js';
import { mulberry32 } from '../js/rng.js';

const set = (...xs) => new Set(xs);
const withS = o => ({ ...structuredClone({ ...DEFAULTS }), ...o,
  carry: { tens: false, hundreds: false, thousands: false, ...(o.carry || {}) } });
const many = (s, n, seed = 1) => {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, (_, i) => generateTask(s, rng, i));
};

test('crossings', () => {
  assert.deepEqual(crossings(347, 28, 'add'), set('tens'));
  assert.deepEqual(crossings(347, 160, 'add'), set('hundreds'));
  assert.deepEqual(crossings(347, 268, 'add'), set('tens', 'hundreds'));
  assert.deepEqual(crossings(52, 27, 'sub'), set('tens'));
  assert.deepEqual(crossings(5005, 7, 'sub'), set('tens', 'hundreds', 'thousands'));
  assert.deepEqual(crossings(152, 21, 'sub'), set());
  assert.deepEqual(crossings(5, 5, 'add'), set('tens'));
  assert.deepEqual(crossings(0, 0, 'add'), set());
});

test('formatNumber and taskText', () => {
  assert.equal(formatNumber(999), '999');
  assert.equal(formatNumber(1000), "1'000");
  assert.equal(formatNumber(10000), "10'000");
  assert.equal(taskText('sub', 1200, 5), "1'200 − 5");
  assert.equal(taskText('mul', 7, 8), '7 · 8');
  assert.equal(taskText('div', 56, 8), '56 : 8');
  assert.equal(taskText('add', 3, 4), '3 + 4');
});

test('task shape', () => {
  const t = generateTask(withS({ ops: ['add'], range: 100 }), mulberry32(3), 42);
  assert.equal(t.id, 42);
  assert.equal(t.op, 'add');
  assert.equal(t.answer, t.a + t.b);
  assert.equal(t.text, taskText('add', t.a, t.b));
  assert.ok(t.difficulty >= 1 && t.difficulty <= 5);
});

test('only tens ticked at range 20', () => {
  for (const t of many(withS({ ops: ['add', 'sub'], range: 20, carry: { tens: true } }), 1000)) {
    assert.deepEqual(crossings(t.a, t.b, t.op), set('tens'), t.text);
  }
});

test('only hundreds ticked at range 1000', () => {
  for (const t of many(withS({ ops: ['add', 'sub'], range: 1000, carry: { hundreds: true } }), 1000)) {
    const c = crossings(t.a, t.b, t.op);
    assert.ok(c.has('hundreds') && !c.has('tens'), t.text);
  }
});

test('nothing ticked means no crossings', () => {
  for (const t of many(withS({ ops: ['add', 'sub'], range: 100 }), 1000)) {
    assert.equal(crossings(t.a, t.b, t.op).size, 0, t.text);
  }
});

test('add and sub answers stay in range', () => {
  for (const range of [5, 10, 20, 100, 1000, 10000]) {
    for (const t of many(withS({ ops: ['add', 'sub'], range }), 300)) {
      assert.ok(t.answer >= 0 && t.answer <= range && t.a <= range && t.b <= range, t.text);
    }
  }
});

test('mixNoCarry gives some tasks without crossing', () => {
  const ts = many(withS({ ops: ['add', 'sub'], range: 100, carry: { tens: true }, mixNoCarry: true }), 1000);
  const none = ts.filter(t => crossings(t.a, t.b, t.op).size === 0).length / ts.length;
  assert.ok(none >= 0.2 && none <= 0.45, String(none));
});

test('mul and div digits', () => {
  const ein = EXAMPLES.find(p => p.id === 'einmaleins').settings;
  const ts = many(ein, 500);
  assert.ok(ts.every(t => t.a >= 0 && t.a <= 10 && t.b >= 0 && t.b <= 10 && t.answer === t.a * t.b));
  assert.ok(ts.some(t => t.a === 0 || t.b === 0));
  assert.ok(ts.some(t => t.a === 10 || t.b === 10));

  const div = EXAMPLES.find(p => p.id === 'geteilt').settings;
  const ds = many(div, 500);
  assert.ok(ds.every(t => t.b >= 1 && t.b <= 10 && t.answer >= 0 && t.answer <= 10 && t.a === t.b * t.answer));
  assert.ok(ds.some(t => t.answer === 0));

  for (const t of many(withS({ ops: ['mul'], mulDigits: [2, 1] }), 300)) {
    assert.ok(t.a >= 11 && t.a <= 99 && t.b >= 0 && t.b <= 10, t.text);
  }
  for (const t of many(withS({ ops: ['div'], divDigits: [2, 3] }), 300)) {
    assert.ok(t.b >= 11 && t.b <= 99 && t.answer >= 100 && t.answer <= 999 && t.a === t.b * t.answer, t.text);
  }
});

test('ops are mixed', () => {
  const ops = new Set(many(withS({ ops: ['add', 'sub', 'mul', 'div'], range: 100 }), 200).map(t => t.op));
  assert.equal(ops.size, 4);
});

test('never hangs on strict combos', () => {
  const start = Date.now();
  const ts = many(withS({ ops: ['add', 'sub'], range: 10000, carry: { thousands: true } }), 500);
  many(withS({ ops: ['mul', 'div'], mulDigits: [3, 3], divDigits: [3, 3] }), 500);
  many(withS({ ops: ['sub'], range: 20, carry: { tens: true } }), 500);
  assert.ok(Date.now() - start < 2000);
  assert.ok(ts.every(t => crossings(t.a, t.b, t.op).has('thousands')));
});

test('difficulty', () => {
  assert.equal(difficulty({ op: 'add', a: 347, b: 586, answer: 933 }, withS({ range: 1000 })), 5);
  assert.equal(difficulty({ op: 'add', a: 3, b: 4, answer: 7 }, withS({ range: 10 })), 1);
  assert.equal(difficulty({ op: 'add', a: 12, b: 5, answer: 17 }, withS({ range: 20 })), 1);
  assert.equal(difficulty({ op: 'add', a: 8, b: 5, answer: 13 }, withS({ range: 20 })), 2);
  assert.equal(difficulty({ op: 'mul', a: 7, b: 8, answer: 56 }, withS({ mulDigits: [1, 1] })), 1);
  assert.equal(difficulty({ op: 'mul', a: 23, b: 45, answer: 1035 }, withS({ mulDigits: [2, 2] })), 3);
  assert.equal(difficulty({ op: 'div', a: 56, b: 8, answer: 7 }, withS({ divDigits: [1, 1] })), 1);
});

test('tasks touching the range limit occur (review I2)', () => {
  const texts = new Set(many(withS({ ops: ['add', 'sub'], range: 10 }), 4000, 9).map(t => t.text));
  assert.ok(texts.has('3 + 7') && texts.has('5 + 5') && texts.has('10 − 4'), 'Zehnerfreunde missing');
  const t100 = new Set(many(withS({ ops: ['add', 'sub'], range: 100 }), 20000, 9).map(t => t.text));
  assert.ok(t100.has('50 + 50') || t100.has('30 + 70') || t100.has('100 − 30'), 'tasks reaching 100 missing');
});

test('times table rows: one factor is a chosen row, the other 0 to 10', () => {
  const ts = many(withS({ ops: ['mul'], mulRows: [7], mulDigits: [3, 3] }), 500);
  for (const t of ts) {
    assert.ok((t.a === 7 && t.b >= 0 && t.b <= 10) || (t.b === 7 && t.a >= 0 && t.a <= 10), t.text);
    assert.equal(t.answer, t.a * t.b);
    assert.equal(t.difficulty, 1);
  }
  assert.ok(ts.some(t => t.a === 7) && ts.some(t => t.b === 7 && t.a !== 7), 'both orders occur');
  const two = new Set(many(withS({ ops: ['mul'], mulRows: [3, 4] }), 500).map(t => (t.a === 3 || t.b === 3 ? 3 : 4)));
  assert.deepEqual([...two].sort(), [3, 4]);
});
