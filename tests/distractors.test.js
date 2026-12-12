import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distractors, makeChoices } from '../js/distractors.js';
import { generateTask } from '../js/tasks.js';
import { EXAMPLES } from './examples.js';
import { mulberry32 } from '../js/rng.js';

const T = (op, a, b, answer) => ({ id: 0, op, a, b, answer, text: '', difficulty: 1 });

function assertValid(task, ds) {
  assert.equal(ds.length, 2, task.op + task.a + ',' + task.b);
  assert.notEqual(ds[0], ds[1]);
  for (const d of ds) {
    assert.ok(Number.isInteger(d) && d >= 0, String(d));
    assert.notEqual(d, task.answer);
  }
}

test('typical carry error', () => {
  const t = T('add', 47, 28, 75);
  let seen = false;
  for (let s = 1; s <= 20; s++) if (distractors(t, 100, mulberry32(s)).includes(65)) seen = true;
  assert.ok(seen);
});

test('typical borrow error', () => {
  const t = T('sub', 52, 27, 25);
  let seen = false;
  for (let s = 1; s <= 20; s++) if (distractors(t, 100, mulberry32(s)).includes(35)) seen = true;
  assert.ok(seen);
});

test('times table neighbour', () => {
  const t = T('mul', 7, 8, 56);
  let seen = false;
  for (let s = 1; s <= 20; s++) {
    const ds = distractors(t, 10, mulberry32(s));
    if (ds.some(d => [48, 63, 49, 64].includes(d))) seen = true;
  }
  assert.ok(seen);
});

test('distractors valid for small answers', () => {
  const cases = [T('mul', 0, 7, 0), T('add', 1, 0, 1), T('div', 5, 5, 1), T('add', 0, 0, 0),
    T('sub', 10, 10, 0), T('div', 0, 3, 0), T('mul', 1, 1, 1)];
  for (const t of cases) {
    for (let s = 1; s <= 50; s++) assertValid(t, distractors(t, 10, mulberry32(s)));
  }
});

test('random tasks from every preset', () => {
  for (const p of EXAMPLES) {
    const rng = mulberry32(7);
    let inRange = 0, total = 0;
    for (let i = 0; i < 2000; i++) {
      const t = generateTask(p.settings, rng, i);
      const ds = distractors(t, p.settings.range, rng);
      assertValid(t, ds);
      if (t.op === 'add' || t.op === 'sub') {
        total += 2;
        inRange += ds.filter(d => d <= p.settings.range).length;
      }
    }
    if (total) assert.ok(inRange / total >= 0.9, p.id + ' ' + inRange / total);
  }
});

test('makeChoices', () => {
  const t = T('add', 47, 28, 75);
  const seen = new Set();
  for (let s = 1; s <= 300; s++) {
    const { choices, correctIndex } = makeChoices(t, 100, mulberry32(s));
    assert.equal(choices.length, 3);
    assert.equal(choices[correctIndex], 75);
    assert.equal(new Set(choices).size, 3);
    seen.add(correctIndex);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2]);
});

test('answer is not guessable as the middle value', () => {
  for (const id of ['pm100', 'pm1000', 'einmaleins', 'pm20']) {
    const s = EXAMPLES.find(p => p.id === id).settings;
    const rng = mulberry32(11);
    let middle = 0, low = 0, high = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      const t = generateTask(s, rng, i);
      const [x, y] = distractors(t, s.range, rng);
      if (Math.min(x, y) < t.answer && t.answer < Math.max(x, y)) middle++;
      else if (t.answer < Math.min(x, y)) low++;
      else high++;
    }
    assert.ok(middle / n <= 0.5, id + ' middle ' + middle / n);
    assert.ok(low / n >= 0.15 && high / n >= 0.15, id + ' low ' + low / n + ' high ' + high / n);
  }
});

test('rank of the correct answer is spread per operation (review C1)', () => {
  const cases = [...EXAMPLES.map(p => [p.id, p.settings]),
    ['range5', { ...EXAMPLES[0].settings, ops: ['add', 'sub'], range: 5 }]];
  for (const [id, s] of cases) {
    const rng = mulberry32(21);
    const ranks = {};
    for (let i = 0; i < 3000; i++) {
      const t = generateTask(s, rng, i);
      const [x, y] = distractors(t, s.range, rng);
      const rank = [x, y].filter(d => d < t.answer).length; // 0 = smallest, 2 = largest
      (ranks[t.op] ??= [0, 0, 0])[rank]++;
    }
    for (const [op, r] of Object.entries(ranks)) {
      const n = r[0] + r[1] + r[2];
      for (let k = 0; k < 3; k++) {
        // Range 0-5 minus has many answers 0 and 1, which cannot be the largest value.
        const min = id === 'range5' && op === 'sub' ? 0.12 : 0.2;
        assert.ok(r[k] / n >= min, `${id} ${op} rank ${k}: ${(r[k] / n).toFixed(2)}`);
      }
    }
  }
});

test('small range prefers close values over out-of-range ones (review C1)', () => {
  const s = { ...EXAMPLES[0].settings, ops: ['add', 'sub'], range: 5 };
  const rng = mulberry32(5);
  let out = 0, total = 0;
  for (let i = 0; i < 2000; i++) {
    const t = generateTask(s, rng, i);
    for (const d of distractors(t, 5, rng)) { total++; if (d > 5) out++; }
  }
  assert.ok(out / total <= 0.05, String(out / total));
});
