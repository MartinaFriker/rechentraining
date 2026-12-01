// Task generation: carry analysis, difficulty and display text.
// Pure module without DOM, so it can be tested and later ported to Unity.
import { carryPlaces } from './settings.js';

const PLACES = ['tens', 'hundreds', 'thousands'];
const SYMBOL = { add: '+', sub: '−', mul: '·', div: ':' };
const MAX_TRIES = 1000;

function digit(n, i) {
  return Math.floor(n / 10 ** i) % 10;
}

// Places where adding (carry) or subtracting (borrow) crosses into the
// next place. "tens" = crossing from units into tens, and so on.
export function crossings(a, b, op) {
  const result = new Set();
  let carry = 0;
  for (let i = 0; i < PLACES.length; i++) {
    if (op === 'add') {
      carry = digit(a, i) + digit(b, i) + carry >= 10 ? 1 : 0;
    } else {
      carry = digit(a, i) - carry < digit(b, i) ? 1 : 0;
    }
    if (carry) result.add(PLACES[i]);
  }
  return result;
}

// Swiss format: apostrophe as thousands separator.
export function formatNumber(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
}

export function taskText(op, a, b) {
  return `${formatNumber(a)} ${SYMBOL[op]} ${formatNumber(b)}`;
}

// Rough difficulty 1..5, used to give harder tasks more thinking time.
export function difficulty(task, settings) {
  const { op, a, b } = task;
  if (op === 'add' || op === 'sub') {
    const range = settings.range;
    if (range <= 10) return 1;
    return Math.min(5, 1 + crossings(a, b, op).size + (range >= 100 ? 1 : 0) + (range >= 1000 ? 1 : 0));
  }
  if (op === 'mul' && settings.mulRows?.length) return 1; // single times table rows
  const [d1, d2] = op === 'mul' ? settings.mulDigits : settings.divDigits;
  return Math.min(5, d1 + d2 - 1);
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Number sets by digit count: 1 = 0..10 (small times table incl. 10), 2 = 11..99, 3 = 100..999.
function fromDigits(rng, digits, min = 0) {
  if (digits === 1) return randInt(rng, Math.max(min, 0), 10);
  if (digits === 2) return randInt(rng, 11, 99);
  return randInt(rng, 100, 999);
}

function sampleAddSub(op, range, rng) {
  if (op === 'add') {
    const sum = randInt(rng, 0, range);
    const a = randInt(rng, 0, sum);
    return [a, sum - a];
  }
  const a = randInt(rng, 0, range);
  return [a, randInt(rng, 0, a)];
}

function fitsCarry(c, ticked, wantNone) {
  if (wantNone) return c.size === 0;
  for (const p of c) if (!ticked.includes(p)) return false;
  return ticked.some(p => c.has(p));
}

function makeTask(id, op, a, b, settings) {
  const answer = { add: a + b, sub: a - b, mul: a * b, div: a / b }[op];
  const task = { id, op, a, b, answer, text: taskText(op, a, b) };
  task.difficulty = difficulty(task, settings);
  return task;
}

export function generateTask(settings, rng, id) {
  const op = settings.ops[Math.floor(rng() * settings.ops.length)];

  if (op === 'mul' && settings.mulRows?.length) {
    // Times table rows: one factor is a chosen row, the other 0..10, in either order.
    const row = settings.mulRows[Math.floor(rng() * settings.mulRows.length)];
    const other = randInt(rng, 0, 10);
    return rng() < 0.5 ? makeTask(id, op, other, row, settings) : makeTask(id, op, row, other, settings);
  }
  if (op === 'mul') {
    const [d1, d2] = settings.mulDigits;
    return makeTask(id, op, fromDigits(rng, d1), fromDigits(rng, d2), settings);
  }
  if (op === 'div') {
    const [dd, dr] = settings.divDigits;
    const divisor = fromDigits(rng, dd, 1);
    const result = fromDigits(rng, dr);
    return makeTask(id, op, divisor * result, divisor, settings);
  }

  const ticked = carryPlaces(settings.range).filter(p => settings.carry[p]);
  const wantNone = ticked.length === 0 || (settings.mixNoCarry && rng() < 1 / 3);
  for (let i = 0; i < MAX_TRIES; i++) {
    const [a, b] = sampleAddSub(op, settings.range, rng);
    // Crossings into places the range does not offer (e.g. 5 + 5 at range 10) are allowed.
    const offered = carryPlaces(settings.range);
    const c = new Set([...crossings(a, b, op)].filter(p => offered.includes(p)));
    if (fitsCarry(c, ticked, wantNone)) return makeTask(id, op, a, b, settings);
  }
  // Constraint too strict for this range: accept any valid task.
  const [a, b] = sampleAddSub(op, settings.range, rng);
  return makeTask(id, op, a, b, settings);
}
