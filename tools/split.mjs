// Splits a recording of a word list into its words (pure).
const FRAME = 0.01; // seconds
const QUIET = 0.05; // a frame is silent below this share of the loudest frame
const CLEARLY = 2; // pauses between words must be this much longer than pauses inside words

// Loudness per frame.
function levels(samples, rate, from = 0, to = samples.length) {
  const size = Math.round(rate * FRAME);
  const level = [];
  for (let i = from; i + size <= to; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += samples[j] * samples[j];
    level.push(Math.sqrt(sum / size));
  }
  return level;
}

// Two words spoken without a pause: the quietest point in the middle part
// of the stretch [start, end] (seconds), where one ends and the other begins.
export function splitJoined(samples, rate, [start, end]) {
  const from = start + (end - start) * 0.3, to = start + (end - start) * 0.7;
  const level = levels(samples, rate, Math.round(from * rate), Math.round(to * rate));
  const smooth = level.map((_, i) => (level[i - 1] ?? level[i]) + level[i] + (level[i + 1] ?? level[i]));
  return from + (smooth.indexOf(Math.min(...smooth)) + 0.5) * FRAME;
}

// samples: mono Float32Array. Returns [[start, end], ...] in seconds, with
// the cuts in the middle of the pauses. The `count - 1` longest pauses are
// the ones between words; they must be clearly longer than any other pause,
// otherwise words were skipped or run together and an error is thrown.
export function splitWords(samples, rate, count) {
  const level = levels(samples, rate);
  const limit = level.reduce((a, b) => Math.max(a, b), 0) * QUIET;
  const first = level.findIndex(l => l >= limit);
  const last = level.findLastIndex(l => l >= limit);
  const whole = [Math.max(0, first * FRAME - 0.1), Math.min(level.length * FRAME, (last + 1) * FRAME + 0.1)];
  if (count === 1) return [whole];
  const pauses = [];
  for (let i = first, start = -1; i <= last; i++) {
    if (level[i] < limit) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      pauses.push({ from: start, to: i, length: i - start });
      start = -1;
    }
  }
  const sorted = [...pauses].sort((a, b) => b.length - a.length);
  const shortest = sorted[count - 2]?.length ?? 0;
  const longestOther = sorted[count - 1]?.length ?? 0;
  // A pause far shorter than usual means: two words ran together and a pause inside a word was counted.
  const usual = sorted[(count - 2) >> 1]?.length ?? 0;
  if (sorted.length < count - 1 || shortest < longestOther * CLEARLY || shortest * CLEARLY < usual) {
    throw new Error(`cannot split into ${count} words: ${pauses.length} pauses, ` +
      `shortest used ${(shortest * FRAME).toFixed(2)} s, next ${(longestOther * FRAME).toFixed(2)} s`);
  }
  const cuts = sorted.slice(0, count - 1).map(p => (p.from + p.to) / 2 * FRAME).sort((a, b) => a - b);
  const edges = [whole[0], ...cuts, whole[1]];
  return edges.slice(1).map((end, i) => [edges[i], end]);
}
