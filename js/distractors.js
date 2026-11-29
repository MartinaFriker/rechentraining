// Plausible wrong answers: typical mistakes, so children cannot just guess.
// The position of the correct value among the three (smallest, middle,
// largest) is chosen at random first, so it gives nothing away.
// Pure module without DOM.

function digitwise(a, b, fn) {
  let result = 0;
  for (let f = 1; f <= Math.max(a, b); f *= 10) {
    const da = Math.floor(a / f) % 10;
    const db = Math.floor(b / f) % 10;
    result += fn(da, db) * f;
  }
  return result;
}

function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Candidate errors per operation: [typical mistakes, other close values].
function candidates(task, range) {
  const { op, a, b, answer: r } = task;
  const near = [r - 1, r + 1, r - 2, r + 2, r - 3, r + 3];
  switch (op) {
    case 'add':
      return [[digitwise(a, b, (x, y) => (x + y) % 10), r - 10, r + 10],
        [...near, r - 20, r + 20, ...(range >= 1000 ? [r - 100, r + 100] : [])]];
    case 'sub':
      return [[digitwise(a, b, (x, y) => Math.abs(x - y)), r - 10, r + 10],
        [...near, r - 20, r + 20, ...(range >= 1000 ? [r - 100, r + 100] : [])]];
    case 'mul':
      return [[a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b], [r - 10, r + 10, ...near]];
    default:
      return [[r - 1, r + 1], [r - 2, r + 2, r - 3, r + 3]];
  }
}

export function distractors(task, range, rng) {
  const r = task.answer;
  const limitRange = task.op === 'add' || task.op === 'sub';
  const valid = d => Number.isInteger(d) && d >= 0 && d !== r;
  const inRange = d => !limitRange || d <= range;
  const [typical, other] = candidates(task, range);

  // Per side: typical mistakes first, then close values, then out-of-range ones.
  function side(test) {
    const pick = (list, extra) => shuffle([...new Set(list.filter(d => valid(d) && test(d) && extra(d)))], rng);
    const ordered = [...pick(typical, inRange), ...pick(other, inRange),
      ...pick([...typical, ...other], d => !inRange(d))];
    return [...new Set(ordered)];
  }
  const below = side(d => d < r);
  const above = side(d => d > r);
  // Fill-ins so there are always enough values (above is never empty).
  for (let d = r + 1; above.length < 2; d++) if (!above.includes(d)) above.push(d);

  // Rank of the correct value: 0 = smallest, 1 = middle, 2 = largest.
  const possible = [0, 1, 2].filter(k => below.length >= k && above.length >= 2 - k);
  const wanted = Math.floor(rng() * 3);
  // Prefer the wanted rank when it does not need out-of-range values.
  const clean = possible.filter(k => below.slice(0, k).every(inRange) && above.slice(0, 2 - k).every(inRange));
  const pool = clean.length ? clean : possible;
  const rank = pool.includes(wanted) ? wanted : pool[Math.floor(rng() * pool.length)];
  return [...below.slice(0, rank), ...above.slice(0, 2 - rank)];
}

// Three choices with the correct answer at a random lane.
export function makeChoices(task, range, rng) {
  const [x, y] = distractors(task, range, rng);
  const correctIndex = Math.floor(rng() * 3);
  const choices = [x, y];
  choices.splice(correctIndex, 0, task.answer);
  return { choices, correctIndex };
}
