// Prints "key<TAB>text" for every voice snippet the game needs.
import { SNIPPET_TEXTS } from '../js/numberwords.js';

for (const [key, text] of Object.entries(SNIPPET_TEXTS)) console.log(key + '\t' + text);
