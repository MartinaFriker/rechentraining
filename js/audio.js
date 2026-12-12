// Web Audio engine: beat clock, background music, sound effects and voice
// snippets. createAudio() must be called inside a user gesture.
import { MUSIC, MUSIC_VOLUME, VOLUME } from './config.js';

const SILENCE = 0.01; // amplitude below which voice audio counts as silence
const DUCK = 0.45; // music level while the voice speaks (factor)

// Download a reading voice (no audio context needed yet): one recording of
// all words plus the position of each word. Null if it cannot be loaded.
export async function fetchVoice(name) {
  try {
    const [audio, index] = await Promise.all(['mp3', 'json'].map(ext => fetch(`assets/voice/${name}.${ext}`)));
    if (!audio.ok || !index.ok) throw new Error('HTTP ' + audio.status + '/' + index.status);
    return { bytes: await audio.arrayBuffer(), ...(await index.json()) };
  } catch (e) {
    console.warn('voice missing', name, e);
    return null;
  }
}

// Download the background music (null if it cannot be loaded).
export async function fetchMusic() {
  try {
    const res = await fetch(MUSIC.url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch (e) {
    console.warn('music missing', e);
    return null;
  }
}

// levels: { music: 0..3, sounds: 0..3 } (0 = off). The voice is always on.
export function createAudio(levels = { music: 2, sounds: 2 }) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();

  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  const musicLevel = MUSIC_VOLUME[levels.music] ?? MUSIC_VOLUME[2];
  const musicGain = ctx.createGain();
  musicGain.gain.value = musicLevel;
  musicGain.connect(master);
  const soundGain = ctx.createGain();
  soundGain.gain.value = (VOLUME[levels.sounds] ?? VOLUME[2]) * 2; // effects are quiet by design
  soundGain.connect(master);
  const voiceGain = ctx.createGain();
  voiceGain.gain.value = 1;
  voiceGain.connect(master);

  const voice = {};
  let musicBuffer = null;
  let musicSource = null;
  let clock = null; // { bpm, start }

  function tone(freq, t, dur, type = 'sine', level = 0.3, freqEnd) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(soundGain);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // --- music and beat clock -----------------------------------------------------
  async function loadMusic(bytes) {
    if (!bytes || musicLevel === 0) return;
    try {
      musicBuffer = await ctx.decodeAudioData(bytes.slice(0));
    } catch (e) {
      console.warn('music not decodable', e);
    }
  }

  // Starts the beat clock and, if loaded and not switched off, the music.
  // Beat 0 is the music's first beat, so balls arrive on the music's beat.
  function startMusic(bpm) {
    stopMusic();
    const t = ctx.currentTime + 0.1;
    clock = { bpm, start: t + (musicBuffer ? MUSIC.firstBeat : 0) };
    if (musicBuffer) {
      musicGain.gain.cancelScheduledValues(0);
      musicGain.gain.setValueAtTime(musicLevel, t);
      musicSource = ctx.createBufferSource();
      musicSource.buffer = musicBuffer;
      musicSource.loop = true;
      musicSource.connect(musicGain);
      musicSource.start(t);
    }
  }

  function stopMusic() {
    if (musicSource) {
      // Short fade-out instead of a hard cut.
      const t = ctx.currentTime;
      musicGain.gain.cancelScheduledValues(t);
      musicGain.gain.setTargetAtTime(0, t, 0.15);
      musicSource.stop(t + 0.8);
      musicSource = null;
    }
    clock = null;
  }

  function beatNow() {
    if (!clock) return 0;
    return (ctx.currentTime - clock.start) * clock.bpm / 60;
  }

  function timeOfBeat(beat) {
    return clock ? clock.start + beat * 60 / clock.bpm : ctx.currentTime;
  }

  // --- voice ------------------------------------------------------------------
  // Cut out one word without the silence around it, so words join without gaps.
  function cutWord(buffer, [from, to]) {
    const rate = buffer.sampleRate;
    const d = buffer.getChannelData(0).subarray(Math.floor(from * rate), Math.ceil(to * rate));
    let s = 0, e = d.length - 1;
    while (s < e && Math.abs(d[s]) < SILENCE) s++;
    while (e > s && Math.abs(d[e]) < SILENCE) e--;
    const pad = Math.floor(rate * 0.02);
    s = Math.max(0, s - pad); e = Math.min(d.length - 1, e + pad);
    const out = ctx.createBuffer(1, e - s + 1, rate);
    out.copyToChannel(d.subarray(s, e + 1), 0);
    // Tiny fades, so a cut inside a sound does not click.
    const o = out.getChannelData(0), fade = Math.min(Math.floor(rate * 0.008), o.length >> 1);
    for (let i = 0; i < fade; i++) {
      o[i] *= i / fade;
      o[o.length - 1 - i] *= i / fade;
    }
    return out;
  }

  // Decode a prefetched voice (see fetchVoice).
  async function loadVoice(data) {
    if (!data) return;
    try {
      // decodeAudioData detaches its input, so decode a copy (data is reused per game).
      const all = await ctx.decodeAudioData(data.bytes.slice(0));
      for (const [key, range] of Object.entries(data.words)) voice[key] = cutWord(all, range);
      voiceGain.gain.value = data.gain;
    } catch (e) {
      console.warn('voice not decodable', e);
    }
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
    if (musicSource) {
      musicGain.gain.setTargetAtTime(musicLevel * DUCK, start, 0.05);
      musicGain.gain.setTargetAtTime(musicLevel, t, 0.2);
    }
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
    } else if (name === 'burst') {
      tone(180, t, 0.18, 'triangle', 0.25, 90);
      tone(900, t, 0.06, 'square', 0.06, 300);
    } else if (name === 'pop') {
      tone(500, t, 0.08, 'sine', 0.3, 900);
    }
  }

  return { ctx, loadVoice, loadMusic, startMusic, stopMusic, beatNow, timeOfBeat, say, sfx };
}
