// Typical exercises used by several tests.
import { parseSettings } from '../js/settings.js';

export const EXAMPLES = Object.entries({
  plus10: 'ops=add&range=10',
  pm20: 'ops=add,sub&range=20&carry=t',
  einmaleins: 'ops=mul&mul=1x1',
  geteilt: 'ops=div&div=1x1',
  pm100: 'ops=add,sub&range=100&carry=t&mix=1',
  pm1000: 'ops=add,sub&range=1000&carry=t,h&mix=1',
}).map(([id, query]) => ({ id, settings: parseSettings(query) }));
