import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gapBeats, roundBeats, createRound, createPractice } from '../js/round.js';
import { PRESETS } from '../js/settings.js';
import { mulberry32 } from '../js/rng.js';

const settings = { ...PRESETS.find(p => p.id === 'pm100').settings, tempo: 'mittel' };

test('gap and round length', () => {
  // The music runs at 117 BPM for every tempo; tempo only changes the gaps.
  assert.equal(gapBeats(1, 'mittel'), 9);
  assert.equal(gapBeats(5, 'mittel'), 25);
  assert.equal(gapBeats(1, 'schnell'), 7);
  assert.equal(gapBeats(1, 'langsam'), 13);
  assert.equal(roundBeats('mittel'), 234);
});

test('challenge shape and timing', () => {
  const r = createRound(settings, mulberry32(1));
  const c = r.nextChallenge(3.4);
  assert.equal(c.showBeat, 4);
  assert.equal(c.arriveBeat, 4 + gapBeats(c.task.difficulty, 'mittel'));
  assert.equal(c.choices[c.correctIndex], c.task.answer);
  assert.equal(c.choices.length, 3);
});

test('scoring', () => {
  const r = createRound(settings, mulberry32(2));
  const c1 = r.nextChallenge(0);
  assert.equal(r.answer(c1.task.id, c1.task.answer), true);
  assert.equal(r.score(), 1);
  assert.equal(r.answer(c1.task.id, -5), true, 'second answer ignored, first result returned');
  assert.equal(r.score(), 1);

  const c2 = r.nextChallenge(c1.arriveBeat);
  const wrongValue = c2.choices[(c2.correctIndex + 1) % 3];
  assert.equal(r.answer(c2.task.id, wrongValue), false);
  const c3 = r.nextChallenge(c2.arriveBeat);
  assert.equal(r.answer(c3.task.id, null), false);
  assert.equal(r.score(), 1);
  assert.deepEqual(r.wrong().map(t => t.id), [c2.task.id, c3.task.id]);
});

test('no task past round end', () => {
  const r = createRound(settings, mulberry32(3));
  let beat = 0, count = 0, c;
  while ((c = r.nextChallenge(beat))) {
    assert.ok(c.arriveBeat <= 234, String(c.arriveBeat));
    r.answer(c.task.id, c.task.answer);
    beat = c.arriveBeat;
    count++;
  }
  assert.ok(count > 5);
  assert.equal(r.nextChallenge(233), null);
});

test('no identical task twice in a row', () => {
  const tiny = { ...PRESETS.find(p => p.id === 'plus10').settings, range: 5 };
  const r = createRound(tiny, mulberry32(4));
  let prev = null, beat = 0, c;
  while ((c = r.nextChallenge(beat))) {
    assert.notEqual(c.task.text, prev);
    prev = c.task.text;
    beat = c.arriveBeat;
  }
});

test('practice', () => {
  const r = createRound(settings, mulberry32(5));
  const a = r.nextChallenge(0); r.answer(a.task.id, null);
  const b = r.nextChallenge(a.arriveBeat); r.answer(b.task.id, null);
  const p = createPractice(r.wrong(), settings, mulberry32(6));
  const first = p.next();
  assert.equal(first.task.id, a.task.id);
  assert.equal(first.choices[first.correctIndex], a.task.answer);
  const wrongValue = first.choices[(first.correctIndex + 1) % 3];
  assert.deepEqual(p.answer(wrongValue), { correct: false, solution: a.task.answer });
  const second = p.next();
  assert.equal(second.task.id, b.task.id);
  assert.deepEqual(p.answer(b.task.answer), { correct: true, solution: b.task.answer });
  assert.equal(p.next(), null);
  assert.equal(r.score(), 0, 'practice does not change the round score');
});
