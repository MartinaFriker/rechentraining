import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VOICES, voiceFor, DEFAULTS, PRESETS, parseSettings, serializeSettings, carryPlaces } from '../js/settings.js';

test('defaults', () => {
  assert.deepEqual(parseSettings(''), {
    ops: ['add'], range: 10,
    carry: { tens: false, hundreds: false, thousands: false },
    mixNoCarry: false, mulDigits: [1, 1], divDigits: [1, 1],
    tempo: 'langsam', hand: 'right', music: 2, sounds: 2, mulRows: [], voice: 'tanja',
  });
  assert.deepEqual(parseSettings(''), DEFAULTS);
});

test('round trip', () => {
  for (const p of PRESETS) {
    assert.deepEqual(parseSettings(serializeSettings(p.settings)), p.settings, p.id);
  }
});

test('url format', () => {
  const s = { ...DEFAULTS, ops: ['add', 'sub'], range: 1000,
    carry: { tens: true, hundreds: true, thousands: false }, mixNoCarry: true };
  assert.equal(serializeSettings(s),
    'ops=add,sub&range=1000&carry=t,h&mix=1&mul=1x1&div=1x1&tempo=langsam&hand=right&music=2&sounds=2&voice=tanja');
  assert.equal(serializeSettings({ ...DEFAULTS, ops: ['mul'], mulRows: [7, 3] }),
    'ops=mul&range=10&mul=1x1&rows=3,7&div=1x1&tempo=langsam&hand=right&music=2&sounds=2&voice=tanja');
});

test('leading question mark accepted', () => {
  assert.equal(parseSettings('?range=100').range, 100);
});

test('invalid params fall back to defaults', () => {
  assert.deepEqual(parseSettings('ops=foo&range=7&mul=9x0&tempo=turbo&hand=x&carry=z&music=7&sounds=-1&voice=thorsten'), DEFAULTS);
  const s = parseSettings('ops=,,&range=20');
  assert.deepEqual(s.ops, ['add']);
  assert.equal(s.range, 20);
});

test('carry places', () => {
  assert.deepEqual(carryPlaces(5), []);
  assert.deepEqual(carryPlaces(10), []);
  assert.deepEqual(carryPlaces(20), ['tens']);
  assert.deepEqual(carryPlaces(100), ['tens']);
  assert.deepEqual(carryPlaces(1000), ['tens', 'hundreds']);
  assert.deepEqual(carryPlaces(10000), ['tens', 'hundreds', 'thousands']);
});

test('carry outside range dropped', () => {
  assert.deepEqual(parseSettings('range=20&carry=t,h,k').carry,
    { tens: true, hundreds: false, thousands: false });
});

test('presets', () => {
  assert.deepEqual(PRESETS.map(p => p.id), ['plus10', 'pm20', 'einmaleins', 'geteilt', 'pm100', 'pm1000']);
  assert.deepEqual(PRESETS.map(p => p.label), ['Plus bis 10', 'Plus/Minus bis 20 mit Übergang',
    'Einmaleins', 'Geteilt (Einmaleins)', 'Plus/Minus bis 100', 'Plus/Minus bis 1000']);
  const by = Object.fromEntries(PRESETS.map(p => [p.id, p.settings]));
  assert.deepEqual(by.plus10.ops, ['add']); assert.equal(by.plus10.range, 10);
  assert.deepEqual(by.pm20.ops, ['add', 'sub']); assert.equal(by.pm20.range, 20);
  assert.deepEqual(by.pm20.carry, { tens: true, hundreds: false, thousands: false });
  assert.equal(by.pm20.mixNoCarry, false);
  assert.deepEqual(by.einmaleins.ops, ['mul']); assert.deepEqual(by.einmaleins.mulDigits, [1, 1]);
  assert.deepEqual(by.geteilt.ops, ['div']); assert.deepEqual(by.geteilt.divDigits, [1, 1]);
  assert.equal(by.pm100.range, 100); assert.equal(by.pm100.carry.tens, true); assert.equal(by.pm100.mixNoCarry, true);
  assert.equal(by.pm1000.range, 1000);
  assert.deepEqual(by.pm1000.carry, { tens: true, hundreds: true, thousands: false });
  assert.equal(by.pm1000.mixNoCarry, true);
});

test('music and sound volume', () => {
  const s = parseSettings('music=0&sounds=3');
  assert.equal(s.music, 0);
  assert.equal(s.sounds, 3);
  assert.deepEqual(parseSettings(serializeSettings(s)), s);
});

test('times table rows', () => {
  assert.deepEqual(parseSettings('rows=7').mulRows, [7]);
  assert.deepEqual(parseSettings('rows=10,3,3,x,0,11').mulRows, [3, 10]);
  assert.deepEqual(parseSettings('rows=').mulRows, []);
  const s = parseSettings('ops=mul&rows=4,6');
  assert.deepEqual(parseSettings(serializeSettings(s)), s);
});

test('voice: language and gender', () => {
  assert.equal(parseSettings('voice=leni').voice, 'leni');
  assert.deepEqual(Object.keys(VOICES), ['tanja', 'christoph', 'leni', 'jan']);
  assert.equal(voiceFor('hd', 'f'), 'tanja');
  assert.equal(voiceFor('hd', 'm'), 'christoph');
  assert.equal(voiceFor('ch', 'f'), 'leni');
  assert.equal(voiceFor('ch', 'm'), 'jan');
  const s = parseSettings('voice=jan');
  assert.deepEqual(parseSettings(serializeSettings(s)), s);
});
