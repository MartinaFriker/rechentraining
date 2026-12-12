// Splits a recording of a word list into its words (pure).
const FRAME = 0.01; // seconds
const QUIET = 0.02; // a frame is silent below this share of the loudest frame

// samples: mono Float32Array. Returns [[start, end], ...] in seconds, with
// the cuts in the middle of the pauses. The `count - 1` longest pauses are
// the ones between words; they must be clearly longer than any other pause,
// otherwise words were skipped or run together and an error is thrown.
export function splitWords(samples, rate, count) {
  const size = Math.round(rate * FRAME);
  const level = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let sum = 0;
    for (let j = i; j < i + size; j++) sum += samples[j] * samples[j];
    level.push(Math.sqrt(sum / size));
  }
  const limit = level.reduce((a, b) => Math.max(a, b), 0) * QUIET;
  const first = level.findIndex(l => l >= limit);
  const last = level.findLastIndex(l => l >= limit);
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
  if (sorted.length < count - 1 || shortest < longestOther * 1.2) {
    throw new Error(`cannot split into ${count} words: ${pauses.length} pauses, ` +
      `shortest used ${(shortest * FRAME).toFixed(2)} s, next ${(longestOther * FRAME).toFixed(2)} s`);
  }
  const cuts = sorted.slice(0, count - 1).map(p => (p.from + p.to) / 2 * FRAME).sort((a, b) => a - b);
  const edges = [Math.max(0, first * FRAME - 0.1), ...cuts, Math.min(level.length * FRAME, (last + 1) * FRAME + 0.1)];
  return edges.slice(1).map((end, i) => [edges[i], end]);
}
