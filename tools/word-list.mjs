// Prints the word list to be spoken, one word per line.
// Usage: node tools/word-list.mjs <hd|ch>
import { SNIPPET_TEXTS, SNIPPET_TEXTS_CH } from '../js/numberwords.js';

const texts = process.argv[2] === 'ch' ? SNIPPET_TEXTS_CH : SNIPPET_TEXTS;
console.log(Object.values(texts).map(t => t[0].toUpperCase() + t.slice(1) + '.').join('\n'));
