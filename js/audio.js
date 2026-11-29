// Web Audio engine: beat clock, generated music, sound effects and
// voice snippets. createAudio() must be called inside a user gesture.
import { SNIPPET_TEXTS } from './numberwords.js';

const SILENCE = 0.01; // amplitude below which voice audio counts as silence

// Download all voice snippets (no audio context needed yet).
export async function fetchVoice() {
  const data = {};
  await Promise.all(Object.keys(SNIPPET_TEXTS).map(async key => {
    try {
      const res = await fetch(`assets/voice/${key}.wav`);
      if (res.ok) data[key] = await res.arrayBuffer();
    } catch (e) {
      console.warn('voice snippet missing', key, e);
    }
  }));
  return data;
}

export function createAudio() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();

  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  const musicGain = ctx.createGain();
  musicGain.gain.value = 0.5;
  musicGain.connect(master);
  const voiceGain = ctx.createGain();
  voiceGain.gain.value = 1;
  voiceGain.connect(master);

  const voice = {};
  let music = null; // { bpm, start }

  function tone(freq, t, dur, type = 'sine', level = 0.3, freqEnd) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // --- beat clock ------------------------------------------------------------
  // Silent: it only times when balls arrive. (Generated music was removed.)
  function startMusic(bpm) {
    music = { bpm, start: ctx.currentTime + 0.1 };
  }

  function stopMusic() {
    music = null;
  }

  function beatNow() {
    if (!music) return 0;
    return (ctx.currentTime - music.start) * music.bpm / 60;
  }

  function timeOfBeat(beat) {
    return music ? music.start + beat * 60 / music.bpm : ctx.currentTime;
  }

  // --- voice ------------------------------------------------------------------
  // Cut leading and trailing silence so snippets join without gaps.
  function trim(buffer) {
    const d = buffer.getChannelData(0);
    let s = 0, e = d.length - 1;
    while (s < e && Math.abs(d[s]) < SILENCE) s++;
    while (e > s && Math.abs(d[e]) < SILENCE) e--;
    const pad = Math.floor(buffer.sampleRate * 0.02);
    s = Math.max(0, s - pad); e = Math.min(d.length - 1, e + pad);
    const out = ctx.createBuffer(1, e - s + 1, buffer.sampleRate);
    out.copyToChannel(d.subarray(s, e + 1), 0);
    return out;
  }

  // Decode prefetched voice data (see fetchVoice).
  async function loadVoice(data) {
    await Promise.all(Object.entries(data).map(async ([key, bytes]) => {
      try {
        // decodeAudioData detaches its input, so decode a copy (data is reused per game).
        voice[key] = trim(await ctx.decodeAudioData(bytes.slice(0)));
      } catch (e) {
        console.warn('voice snippet not decodable', key, e);
      }
    }));
  }

  // Plays snippets back to back; returns the end time (AudioContext seconds).
  function say(keys, when = ctx.currentTime) {
    let t = Math.max(when, ctx.currentTime);
    const start = t;
    for (const key of keys) {
      const buf = voice[key];
      if (!buf) continue;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.connect(voiceGain);
      s.start(t);
      t += buf.duration + 0.03;
    }
    // Duck the music while speaking.
    musicGain.gain.setTargetAtTime(0.2, start, 0.05);
    musicGain.gain.setTargetAtTime(0.5, t, 0.2);
    return t;
  }

  function sfx(name) {
    const t = ctx.currentTime;
    if (name === 'hit') {
      tone(660, t, 0.12, 'triangle', 0.35);
      tone(990, t + 0.08, 0.2, 'triangle', 0.3);
    } else if (name === 'wrong') {
      tone(220, t, 0.25, 'square', 0.12, 160);
    } else if (name === 'miss') {
      tone(330, t, 0.2, 'sine', 0.15, 250);
    } else if (name === 'pop') {
      tone(500, t, 0.08, 'sine', 0.3, 900);
    }
  }

  return { ctx, loadVoice, startMusic, stopMusic, beatNow, timeOfBeat, say, sfx };
}
