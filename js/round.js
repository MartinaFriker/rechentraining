// Round logic (pure): timing of challenges on the beat, scoring, practice.
import { BPM, GAP_BASE, GAP_PER_DIFFICULTY, ROUND_SECONDS } from './config.js';
import { generateTask } from './tasks.js';
import { makeChoices } from './distractors.js';

export function gapBeats(difficulty, tempo) {
  return GAP_BASE[tempo] + GAP_PER_DIFFICULTY * (difficulty - 1);
}

export function roundBeats(tempo) {
  return Math.round(ROUND_SECONDS * BPM[tempo] / 60);
}

export function createRound(settings, rng, { lengthBeats } = {}) {
  const total = lengthBeats ?? roundBeats(settings.tempo);
  const results = new Map(); // task id -> boolean
  const wrong = [];
  const tasks = new Map(); // task id -> task
  let nextId = 1;
  let prevText = null;

  function nextChallenge(currentBeat) {
    let task = generateTask(settings, rng, nextId);
    for (let i = 0; i < 20 && task.text === prevText; i++) task = generateTask(settings, rng, nextId);
    const showBeat = Math.ceil(currentBeat);
    const arriveBeat = showBeat + gapBeats(task.difficulty, settings.tempo);
    if (arriveBeat > total) return null;
    nextId++;
    prevText = task.text;
    tasks.set(task.id, task);
    return { task, ...makeChoices(task, settings.range, rng), showBeat, arriveBeat };
  }

  function answer(taskId, value) {
    if (results.has(taskId)) return results.get(taskId);
    const task = tasks.get(taskId);
    const correct = task !== undefined && value === task.answer;
    results.set(taskId, correct);
    if (!correct && task) wrong.push(task);
    return correct;
  }

  return {
    nextChallenge,
    answer,
    score: () => [...results.values()].filter(Boolean).length,
    wrong: () => [...wrong],
    lengthBeats: total,
  };
}

// Practice of wrong tasks without time pressure: one attempt each.
export function createPractice(tasks, settings, rng) {
  let index = -1;
  return {
    next() {
      index++;
      if (index >= tasks.length) return null;
      const task = tasks[index];
      return { task, ...makeChoices(task, settings.range, rng) };
    },
    answer(value) {
      const task = tasks[index];
      return { correct: value === task.answer, solution: task.answer };
    },
  };
}
