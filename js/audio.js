// Web Audio engine: beat clock, generated music, sound effects and
// voice snippets. createAudio() must be called inside a user gesture.
import { SNIPPET_TEXTS } from './numberwords.js';

const LOOKAHEAD = 0.12; // seconds scheduled ahead
const TICK_MS = 25;
const SILENCE = 0.01; // amplitude below which voice audio counts as silence

// Bass line in semitones above A1, one note per beat, four bars.
const BASS = [0, 0, 7, 0, 5, 5, 3, 5, 0, 0, 7, 10, 8, 7, 5, 3];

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

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const voice = {};
  let music = null; // { bpm, start, nextBeat, timer }

  // --- instruments -------------------------------------------------------
  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(musicGain);
    o.start(t); o.stop(t + 0.3);
  }
  function hat(t, level) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    s.connect(f).connect(g).connect(musicGain);
    s.start(t, Math.random() * 0.5, 0.06);
  }
  function bass(t, semi, dur) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 55 * 2 ** (semi / 12);
    f.type = 'lowpass'; f.frequency.value = 600;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f).connect(g).connect(musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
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

  // --- music scheduler -----------------------------------------------------
  function schedule() {
    const spb = 60 / music.bpm;
    while (music.start + music.nextBeat * spb < ctx.currentTime + LOOKAHEAD) {
      const b = music.nextBeat;
      const t = music.start + b * spb;
      kick(t);
      hat(t + spb / 2, 0.15);
      if (b % 2 === 1) hat(t, 0.08);
      bass(t, BASS[b % BASS.length], spb * 0.9);
      music.nextBeat++;
    }
  }

  function startMusic(bpm) {
    stopMusic();
    music = { bpm, start: ctx.currentTime + 0.1, nextBeat: 0 };
    music.timer = setInterval(schedule, TICK_MS);
    schedule();
  }

  function stopMusic() {
    if (music) clearInterval(music.timer);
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
