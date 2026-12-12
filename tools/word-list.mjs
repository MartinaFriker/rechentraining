// Prints the words a voice has to say, one per line.
// Usage: node tools/word-list.mjs <voice> [words]
// words: keys to print instead of all, e.g. "7*,loesung" (see selectKeys).
import { TEXTS, selectKeys } from './voice-files.mjs';

const [name, list] = process.argv.slice(2);
console.log(selectKeys(list).map(k => TEXTS[name][k]).map(t => t[0].toUpperCase() + t.slice(1) + '.').join('\n'));
