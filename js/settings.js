// Game settings: defaults, presets and the URL format that carries them.
// Settings are never stored; they only live in the link.

export const OPS = ['add', 'sub', 'mul', 'div'];
export const RANGES = [5, 10, 20, 100, 1000, 10000];
export const TEMPOS = ['langsam', 'mittel', 'schnell'];
export const HANDS = ['right', 'left'];
const PLACE_CODES = { tens: 't', hundreds: 'h', thousands: 'k' };

// Reading voices: language 'hd' (Hochdeutsch) or 'ch' (Schweizerdeutsch), gender 'f' or 'm'.
// Files: assets/voice/<name>.mp3 with the word positions in <name>.json.
export const VOICES = {
  tanja: { lang: 'hd', gender: 'f' },
  christoph: { lang: 'hd', gender: 'm' },
  leni: { lang: 'ch', gender: 'f' },
  jan: { lang: 'ch', gender: 'm' },
};
export function voiceFor(lang, gender) {
  return Object.keys(VOICES).find(v => VOICES[v].lang === lang && VOICES[v].gender === gender);
}

export const DEFAULTS = Object.freeze({
  ops: ['add'],
  range: 10,
  carry: { tens: false, hundreds: false, thousands: false },
  mixNoCarry: false,
  mulDigits: [1, 1],
  mulRows: [], // times table rows (1..10); empty = use mulDigits
  divDigits: [1, 1],
  tempo: 'langsam',
  hand: 'right',
  music: 2, // volume 0 = off, 1 = soft, 2 = medium, 3 = loud
  sounds: 2, // volume of the game sounds, same scale
  voice: 'tanja',
});

function make(overrides) {
  return {
    ...structuredClone({ ...DEFAULTS }),
    ...overrides,
    carry: { ...DEFAULTS.carry, ...(overrides.carry || {}) },
  };
}

export const PRESETS = [
  { id: 'plus10', label: 'Plus bis 10', settings: make({ ops: ['add'], range: 10 }) },
  { id: 'pm20', label: 'Plus/Minus bis 20 mit Übergang',
    settings: make({ ops: ['add', 'sub'], range: 20, carry: { tens: true } }) },
  { id: 'einmaleins', label: 'Einmaleins', settings: make({ ops: ['mul'], mulDigits: [1, 1] }) },
  { id: 'geteilt', label: 'Geteilt (Einmaleins)', settings: make({ ops: ['div'], divDigits: [1, 1] }) },
  { id: 'pm100', label: 'Plus/Minus bis 100',
    settings: make({ ops: ['add', 'sub'], range: 100, carry: { tens: true }, mixNoCarry: true }) },
  { id: 'pm1000', label: 'Plus/Minus bis 1000',
    settings: make({ ops: ['add', 'sub'], range: 1000, carry: { tens: true, hundreds: true }, mixNoCarry: true }) },
];

// Which carry places make sense for a number range.
export function carryPlaces(range) {
  if (range >= 10000) return ['tens', 'hundreds', 'thousands'];
  if (range >= 1000) return ['tens', 'hundreds'];
  if (range >= 20) return ['tens'];
  return [];
}

function parseDigits(value, fallback) {
  const m = /^([123])x([123])$/.exec(value || '');
  return m ? [Number(m[1]), Number(m[2])] : [...fallback];
}

// Parse a query string (with or without leading "?"). Every field falls
// back to its default on its own, so a broken link still works.
export function parseSettings(search) {
  const p = new URLSearchParams(search || '');
  const s = make({});

  const ops = (p.get('ops') || '').split(',').filter(o => OPS.includes(o));
  if (ops.length) s.ops = OPS.filter(o => ops.includes(o));

  const range = Number(p.get('range'));
  if (RANGES.includes(range)) s.range = range;

  const codes = (p.get('carry') || '').split(',');
  const allowed = carryPlaces(s.range);
  for (const place of allowed) s.carry[place] = codes.includes(PLACE_CODES[place]);

  s.mixNoCarry = p.get('mix') === '1';
  s.mulDigits = parseDigits(p.get('mul'), DEFAULTS.mulDigits);
  s.mulRows = [...new Set((p.get('rows') || '').split(',').map(Number))]
    .filter(n => Number.isInteger(n) && n >= 1 && n <= 10).sort((a, b) => a - b);
  s.divDigits = parseDigits(p.get('div'), DEFAULTS.divDigits);
  if (TEMPOS.includes(p.get('tempo'))) s.tempo = p.get('tempo');
  if (HANDS.includes(p.get('hand'))) s.hand = p.get('hand');
  if (Object.hasOwn(VOICES, p.get('voice') || '')) s.voice = p.get('voice');
  for (const key of ['music', 'sounds']) {
    const level = Number(p.get(key));
    if (p.has(key) && [0, 1, 2, 3].includes(level)) s[key] = level;
  }
  return s;
}

export function serializeSettings(s) {
  const carry = carryPlaces(s.range).filter(pl => s.carry[pl]).map(pl => PLACE_CODES[pl]);
  const parts = [
    'ops=' + s.ops.join(','),
    'range=' + s.range,
  ];
  if (carry.length) parts.push('carry=' + carry.join(','));
  if (s.mixNoCarry) parts.push('mix=1');
  parts.push('mul=' + s.mulDigits.join('x'));
  if (s.mulRows.length) parts.push('rows=' + [...s.mulRows].sort((a, b) => a - b).join(','));
  parts.push('div=' + s.divDigits.join('x'),
    'tempo=' + s.tempo, 'hand=' + s.hand, 'music=' + s.music, 'sounds=' + s.sounds, 'voice=' + s.voice);
  return parts.join('&');
}
