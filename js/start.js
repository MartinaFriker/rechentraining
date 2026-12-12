// Start page: presets, custom settings form, shareable link, play button.
import { PRESETS, VOICES, voiceFor, parseSettings, serializeSettings, carryPlaces } from './settings.js';
import { createAudio, fetchVoice, fetchMusic } from './audio.js';
import { formatNumber } from './tasks.js';

const form = document.getElementById('form');
const presetBox = document.getElementById('presets');
const playButton = document.getElementById('play');
const musicToggle = document.getElementById('music-toggle');
const modeButtons = { flat: document.getElementById('mode-flat'), vr: document.getElementById('mode-vr') };
const message = document.getElementById('message');
const params = new URLSearchParams(location.search);
const emulate = params.get('emulate') === '1';

let settings = parseSettings(location.search);

// The chosen voice is downloaded in the background, each one only once.
const voiceData = {};
function loadVoiceData(name) {
  voiceData[name] ??= fetchVoice(name).then(data => {
    if (!data) delete voiceData[name]; // try again next time
    return data;
  });
  return voiceData[name];
}

// --- form <-> settings ---------------------------------------------------------
function fillForm(s) {
  for (const el of form.elements.ops) el.checked = s.ops.includes(el.value);
  form.elements.range.value = String(s.range);
  for (const el of form.elements.carry) el.checked = !!s.carry[el.value];
  form.elements.mix.checked = s.mixNoCarry;
  form.elements.mul1.value = String(s.mulDigits[0]);
  form.elements.mul2.value = String(s.mulDigits[1]);
  for (const el of form.elements.rows) el.checked = s.mulRows.includes(Number(el.value));
  form.elements.div1.value = String(s.divDigits[0]);
  form.elements.div2.value = String(s.divDigits[1]);
  form.elements.tempo.value = s.tempo;
  form.elements.hand.value = s.hand;
  form.elements.lang.value = VOICES[s.voice].lang;
  form.elements.gender.value = VOICES[s.voice].gender;
  form.elements.music.value = String(s.music);
  form.elements.sounds.value = String(s.sounds);
}

function readForm() {
  const p = new URLSearchParams();
  const ops = [...form.elements.ops].filter(e => e.checked).map(e => e.value);
  p.set('ops', ops.join(','));
  p.set('range', form.elements.range.value);
  const codes = { tens: 't', hundreds: 'h', thousands: 'k' };
  p.set('carry', [...form.elements.carry].filter(e => e.checked).map(e => codes[e.value]).join(','));
  if (form.elements.mix.checked) p.set('mix', '1');
  p.set('mul', form.elements.mul1.value + 'x' + form.elements.mul2.value);
  p.set('rows', [...form.elements.rows].filter(e => e.checked).map(e => e.value).join(','));
  p.set('div', form.elements.div1.value + 'x' + form.elements.div2.value);
  p.set('tempo', form.elements.tempo.value);
  p.set('hand', form.elements.hand.value);
  p.set('voice', voiceFor(form.elements.lang.value, form.elements.gender.value));
  p.set('music', form.elements.music.value);
  p.set('sounds', form.elements.sounds.value);
  // parseSettings validates and drops carry places outside the range.
  return parseSettings(p.toString());
}

// Show only what matters for the chosen operations and range.
function updateVisibility(s) {
  document.getElementById('sec-addsub').hidden = !(s.ops.includes('add') || s.ops.includes('sub'));
  document.getElementById('sec-mul').hidden = !s.ops.includes('mul');
  document.getElementById('mul-digits').hidden = s.mulRows.length > 0;
  document.getElementById('sec-div').hidden = !s.ops.includes('div');
  const places = carryPlaces(s.range);
  document.getElementById('carry-box').hidden = places.length === 0;
  for (const label of form.querySelectorAll('[data-place]')) {
    label.hidden = !places.includes(label.dataset.place);
  }
}

const OP_NAMES = { add: 'Plus', sub: 'Minus', mul: 'Mal', div: 'Geteilt' };
const PLACE_NAMES = { tens: 'Zehner', hundreds: 'Hunderter', thousands: 'Tausender' };
const DIGITS = d => (d === 1 ? '1 Stelle' : d + ' Stellen');

function describe(s) {
  const parts = [];
  const addSub = ['add', 'sub'].filter(o => s.ops.includes(o)).map(o => OP_NAMES[o]).join(' und ');
  if (addSub) {
    let t = addSub + ' bis ' + formatNumber(s.range);
    const places = carryPlaces(s.range).filter(p => s.carry[p]);
    if (places.length) t += ', Übergang: ' + places.map(p => PLACE_NAMES[p]).join(', ') + (s.mixNoCarry ? ' (gemischt)' : '');
    else if (carryPlaces(s.range).length) t += ', ohne Übergang';
    parts.push(t);
  }
  if (s.ops.includes('mul')) {
    parts.push(s.mulRows.length ? 'Mal: ' + s.mulRows.join('er-, ') + 'er-Reihe'
      : 'Mal: ' + DIGITS(s.mulDigits[0]) + ' · ' + DIGITS(s.mulDigits[1]));
  }
  if (s.ops.includes('div')) parts.push('Geteilt: Teiler ' + DIGITS(s.divDigits[0]) + ', Resultat ' + DIGITS(s.divDigits[1]));
  parts.push('Tempo ' + s.tempo);
  if (VOICES[s.voice].lang === 'ch') parts.push('Schweizerdeutsch');
  if (s.music === 0) parts.push('ohne Musik');
  return parts.join(' · ');
}

function apply(s, { fill = true } = {}) {
  settings = s;
  loadVoiceData(s.voice);
  if (fill) fillForm(s);
  updateVisibility(s);
  const query = serializeSettings(s);
  // Keep developer-only parameters in the address bar (not in the shared link).
  const extra = ['emulate', 'debugRound'].filter(k => params.has(k)).map(k => `&${k}=${params.get(k)}`).join('');
  history.replaceState(null, '', '?' + query + extra);
  document.getElementById('link').value = location.origin + location.pathname + '?' + query;
  document.getElementById('summary').textContent = describe(s);
  musicToggle.setAttribute('aria-pressed', String(s.music > 0));
  musicToggle.querySelector('span').textContent = s.music > 0 ? 'Musik an' : 'Musik aus';
  for (const b of presetBox.children) {
    b.classList.toggle('active', serializeSettings(withPersonal(structuredClone(PRESETS[b.dataset.index].settings))) === query);
  }
}

// --- presets ------------------------------------------------------------------
// A preset sets the exercise; hand, tempo, volumes and voice stay as chosen.
const PERSONAL = ['hand', 'tempo', 'music', 'sounds', 'voice'];
function withPersonal(s) {
  for (const key of PERSONAL) s[key] = settings[key];
  return s;
}

// Symbol and colour of each ready-made level on the start page.
const PRESET_LOOK = {
  plus10: ['+', '#ff7a3d'],
  pm20: ['±', '#2f9bff'],
  einmaleins: ['·', '#9b5cff'],
  geteilt: [':', '#ff4f8b'],
  pm100: ['±', '#18b98a'],
  pm1000: ['±', '#f2a20c'],
};

PRESETS.forEach((p, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  const [symbol, color] = PRESET_LOOK[p.id] || ['?', '#2f9bff'];
  b.style.setProperty('--tone', color);
  const icon = document.createElement('span');
  icon.className = 'icon';
  icon.textContent = symbol;
  if (symbol === '·') icon.classList.add('dot');
  icon.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = p.label;
  b.append(icon, label);
  b.dataset.index = i;
  b.addEventListener('click', () => apply(withPersonal(structuredClone(p.settings))));
  presetBox.appendChild(b);
});

form.addEventListener('change', () => {
  // If every operation was unticked, parseSettings falls back to Plus: show that.
  const noneTicked = ![...form.elements.ops].some(e => e.checked);
  apply(readForm(), { fill: noneTicked });
});
// Music on/off: switching on again restores the last volume.
let lastMusic = settings.music || 2;
musicToggle.addEventListener('click', () => {
  if (settings.music > 0) lastMusic = settings.music;
  apply({ ...settings, music: settings.music > 0 ? 0 : lastMusic });
});
document.getElementById('copy').addEventListener('click', async () => {
  const link = document.getElementById('link');
  link.select();
  try { await navigator.clipboard.writeText(link.value); } catch { document.execCommand('copy'); }
});

// --- play ---------------------------------------------------------------------------
let busy = false;
const emulation = emulate ? import('./xr/emulate.js').then(m => m.installEmulator()) : Promise.resolve();
const XR_OPTIONS = { optionalFeatures: ['local-floor', 'bounded-floor'] };

function showMessage(text) {
  message.textContent = text;
  message.hidden = !text;
}

// Checked once on load, so the click can request the VR session right away:
// the browser only allows that within a few seconds of the tap.
let xrOk = null;
// How to play: 'flat' (tap the balls on this page) or 'vr'. VR is preselected
// on a headset, unless something was chosen before the check finished.
let mode = 'flat';
let modeChosen = false;
function setMode(m) {
  mode = m;
  for (const [key, b] of Object.entries(modeButtons)) b.setAttribute('aria-pressed', String(key === m));
}
modeButtons.flat.addEventListener('click', () => {
  modeChosen = true;
  setMode('flat');
  showMessage('');
});
modeButtons.vr.addEventListener('click', () => {
  if (xrOk) {
    modeChosen = true;
    setMode('vr');
    showMessage('');
  } else {
    showMessage('Für VR öffne diese Seite im Browser deiner VR-Brille: ' + location.host + location.pathname);
  }
});
emulation
  .then(() => (navigator.xr ? navigator.xr.isSessionSupported('immersive-vr') : false))
  .catch(() => false)
  .then(ok => {
    xrOk = !!ok;
    if (xrOk && !modeChosen) setMode('vr');
  });

// Load the game code, the 3D library and the voice in the background.
const gameModule = import('./xr/game.js');
gameModule.catch(() => {});
const musicData = fetchMusic();

function resetButton() {
  busy = false;
  playButton.disabled = false;
  playButton.textContent = 'Spielen';
}

async function play(inVr) {
  if (busy) return;
  busy = true;
  playButton.disabled = true;
  showMessage('');
  // Audio and VR session must both be started directly from the tap.
  const audio = createAudio({ music: settings.music, sounds: settings.sounds });
  let session = null;
  if (inVr) {
    try {
      session = await navigator.xr.requestSession('immersive-vr', XR_OPTIONS);
    } catch (e) {
      console.error(e);
      audio.ctx.close();
      showMessage('VR konnte nicht gestartet werden. Bitte nochmals tippen.');
      resetButton();
      return;
    }
  }
  playButton.textContent = inVr ? 'Läuft …' : 'Lädt …';
  try {
    const [{ startGame }] = await Promise.all([gameModule, audio.loadVoice(await loadVoiceData(settings.voice)),
      audio.loadMusic(await musicData)]);
    await startGame(settings, audio, session);
  } catch (e) {
    console.error(e);
    session?.end().catch(() => {});
    showMessage('Das Spiel konnte nicht gestartet werden: ' + e.message);
  } finally {
    if (audio.ctx.state !== 'closed') audio.ctx.close();
    resetButton();
  }
}

playButton.addEventListener('click', () => play(mode === 'vr'));

apply(settings);

// Offline support (not on localhost, so development always loads fresh files).
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  navigator.serviceWorker.register('sw.js', { type: 'module' }).catch(() => {});
}
