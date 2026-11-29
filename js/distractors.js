// Plausible wrong answers: typical mistakes, so children cannot just guess.
// Pure module without DOM.

function digitwise(a, b, fn) {
  let result = 0;
  for (let i = 0, f = 1; f <= Math.max(a, b); i++, f *= 10) {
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

// Candidate errors per operation: [preferred, secondary].
function candidates(task, range) {
  const { op, a, b, answer: r } = task;
  switch (op) {
    case 'add':
      return [[digitwise(a, b, (x, y) => (x + y) % 10), r - 10, r + 10],
        [r - 1, r + 1, ...(range >= 1000 ? [r - 100, r + 100] : [])]];
    case 'sub':
      return [[digitwise(a, b, (x, y) => Math.abs(x - y)), r - 10, r + 10], [r - 1, r + 1]];
    case 'mul':
      return [[a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b], [r - 10, r + 10]];
    default:
      return [[r - 1, r + 1], [r - 2, r + 2]];
  }
}

export function distractors(task, range, rng) {
  const limitRange = task.op === 'add' || task.op === 'sub';
  const ok = d => Number.isInteger(d) && d >= 0 && d !== task.answer;
  const inRange = d => !limitRange || d <= range;

  const [preferred, secondary] = candidates(task, range);
  const ordered = [
    ...shuffle(preferred.filter(d => ok(d) && inRange(d)), rng),
    ...shuffle(secondary.filter(d => ok(d) && inRange(d)), rng),
    ...shuffle([...preferred, ...secondary].filter(d => ok(d) && !inRange(d)), rng),
  ];
  const picked = [];
  if (ordered.length) {
    const first = ordered[0];
    const rest = ordered.filter(d => d !== first);
    // Two times out of three, take the second wrong answer from the same side
    // as the first, so the correct answer is not always the middle value.
    const side = d => Math.sign(d - task.answer);
    const sameSide = rest.find(d => side(d) === side(first) && inRange(d));
    const second = rng() < 2 / 3 && sameSide !== undefined ? sameSide : rest[0];
    picked.push(first);
    if (second !== undefined) picked.push(second);
    if (picked.length === 2) return picked;
  }
  for (let d = task.answer + 1; picked.length < 2; d++) {
    if (!picked.includes(d)) picked.push(d);
  }
  return picked;
}

// Three choices with the correct answer at a random lane.
export function makeChoices(task, range, rng) {
  const [x, y] = distractors(task, range, rng);
  const correctIndex = Math.floor(rng() * 3);
  const choices = [x, y];
  choices.splice(correctIndex, 0, task.answer);
  return { choices, correctIndex };
}
