// German number words, split into prerecorded voice snippets.
// Snippet keys map to files assets/voice/<key>.wav.

const UNITS = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun',
  'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const TENS = ['', '', 'zwanzig', 'dreissig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
// Prefix form used in compounds ("ein" not "eins").
const PREFIX = ['', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];

function below100(n) {
  if (n < 20) return UNITS[n];
  const t = Math.floor(n / 10), u = n % 10;
  return u ? PREFIX[u] + 'und' + TENS[t] : TENS[t];
}

export const SOLUTION_KEY = 'loesung';

export const SNIPPET_TEXTS = (() => {
  const texts = {};
  for (let n = 0; n < 100; n++) texts[String(n)] = below100(n);
  for (let h = 1; h <= 9; h++) texts['h' + h] = PREFIX[h] + 'hundert';
  for (let t = 1; t <= 10; t++) texts['t' + t] = PREFIX[t] + 'tausend';
  Object.assign(texts, {
    ein: 'ein',
    tausend: 'tausend',
    plus: 'plus',
    minus: 'minus',
    mal: 'mal',
    geteilt: 'geteilt durch',
    [SOLUTION_KEY]: 'Die Lösung ist',
  });
  return texts;
})();

// The same snippets in Swiss German (spelling close to how it is spoken).
// seven: how to write "sibe" so that a voice pronounces it well (Leni: "sebä").
export function swissGermanTexts(seven = 'sibe') {
  const units = ['null', 'eis', 'zwei', 'drü', 'vier', 'föif', 'sächs', seven, 'acht', 'nüün',
    'zäh', 'elf', 'zwölf', 'drizäh', 'vierzäh', 'föfzäh', 'sächzäh', seven + 'zäh', 'achtzäh', 'nüünzäh'];
  const tens = ['', '', 'zwänzg', 'drissg', 'vierzg', 'föfzg', 'sächzg', seven + 'zg', 'achtzg', 'nüünzg'];
  const joined = ['', 'eine', 'zweie', 'drüe', 'viere', 'föife', 'sächse', seven + 'ne', 'achte', 'nüüne'];
  const prefix = ['', 'ei', 'zwei', 'drü', 'vier', 'föif', 'sächs', seven, 'acht', 'nüün', 'zäh'];
  const texts = {};
  for (let n = 0; n < 100; n++) {
    const t = Math.floor(n / 10), u = n % 10;
    // A linking n before the vowel: "vierenachtzg".
    texts[String(n)] = n < 20 ? units[n] : joined[u] + (u && t === 8 ? 'n' : '') + tens[t];
  }
  for (let h = 1; h <= 9; h++) texts['h' + h] = prefix[h] + 'hundert';
  for (let t = 1; t <= 10; t++) texts['t' + t] = prefix[t] + 'tuusig';
  Object.assign(texts, {
    ein: 'ei',
    tausend: 'tuusig',
    plus: 'plus',
    minus: 'minus',
    mal: 'mal',
    geteilt: 'teilt dur',
    [SOLUTION_KEY]: 'Lösig isch',
  });
  return texts;
}
export const SNIPPET_TEXTS_CH = swissGermanTexts();

// Keys for 0..999 (empty for 0).
function partKeys(n) {
  const keys = [];
  const h = Math.floor(n / 100), r = n % 100;
  if (h) keys.push('h' + h);
  if (r) keys.push(String(r));
  return keys;
}

export function numberKeys(n) {
  if (n === 0) return ['0'];
  const k = Math.floor(n / 1000);
  const keys = [];
  if (k >= 1 && k <= 10) {
    keys.push('t' + k);
  } else if (k > 10) {
    const thousands = partKeys(k);
    // "einhunderteintausend": a trailing one before "tausend" is "ein".
    if (k % 100 === 1) thousands[thousands.length - 1] = 'ein';
    keys.push(...thousands, 'tausend');
  }
  keys.push(...partKeys(n % 1000));
  return keys;
}

const OP_KEY = { add: 'plus', sub: 'minus', mul: 'mal', div: 'geteilt' };

export function taskKeys(task) {
  return [...numberKeys(task.a), OP_KEY[task.op], ...numberKeys(task.b)];
}
