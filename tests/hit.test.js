import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segmentSphereHit, pickHit } from '../js/xr/hit.js';

const v = (x, y, z) => ({ x, y, z });

test('swept hit catches fast swing', () => {
  assert.equal(segmentSphereHit(v(-1, 0, 0), v(1, 0, 0), v(0, 0, 0), 0.1), true);
});

test('segment passing at a distance misses', () => {
  assert.equal(segmentSphereHit(v(-1, 0.2, 0), v(1, 0.2, 0), v(0, 0, 0), 0.1), false);
});

test('segment ending before the sphere misses', () => {
  assert.equal(segmentSphereHit(v(-1, 0, 0), v(-0.5, 0, 0), v(0, 0, 0), 0.1), false);
});

test('still racket inside the sphere hits', () => {
  assert.equal(segmentSphereHit(v(0.05, 0, 0), v(0.05, 0, 0), v(0, 0, 0), 0.1), true);
});

test('pickHit returns nearest', () => {
  const balls = [
    { center: v(0.6, 0, 0), radius: 0.2 },
    { center: v(-0.6, 0, 0), radius: 0.2 },
    { center: v(0, 5, 0), radius: 0.2 },
  ];
  assert.equal(pickHit(v(-1, 0, 0), v(1, 0, 0), balls), 1);
  assert.equal(pickHit(v(1, 0, 0), v(-1, 0, 0), balls), 0);
  assert.equal(pickHit(v(0, -1, 0), v(0, -2, 0), balls), -1);
});

test('resting racket inside a target does not count (review I1)', () => {
  assert.equal(pickHit(v(0.05, 0, 0), v(0.05, 0, 0), [{ center: v(0, 0, 0), radius: 0.1 }]), -1);
  assert.equal(pickHit(v(0.05, 0, 0), v(0.02, 0, 0), [{ center: v(0, 0, 0), radius: 0.1 }]), -1);
});

test('ball flying into a still racket counts', () => {
  const ball = { prevCenter: v(0, 0, -1), center: v(0, 0, 0), radius: 0.2 };
  assert.equal(pickHit(v(0, 0, 0.1), v(0, 0, 0.1), [ball]), 0);
});

test('pickHit skips missing balls', () => {
  assert.equal(pickHit(v(-1, 0, 0), v(1, 0, 0), [null, { center: v(0, 0, 0), radius: 0.1 }]), 1);
});

import { bounceVelocity } from '../js/xr/hit.js';

const len = a => Math.hypot(a.x, a.y, a.z);

test('still racket facing the ball sends it straight back', () => {
  const out = bounceVelocity(v(0, 0, 3), v(0, 0, 0), v(0, 0, 1));
  assert.ok(out.z < -1 && Math.abs(out.x) < 1e-9 && Math.abs(out.y) < 1e-9, JSON.stringify(out));
});

test('tilted racket face changes the direction', () => {
  const n = v(Math.SQRT1_2, 0, Math.SQRT1_2); // face turned 45° to the right
  const out = bounceVelocity(v(0, 0, 3), v(0, 0, 0), n);
  assert.ok(out.x < -1, 'ball leaves sideways: ' + JSON.stringify(out));
  const n2 = v(-Math.SQRT1_2, 0, Math.SQRT1_2);
  assert.ok(bounceVelocity(v(0, 0, 3), v(0, 0, 0), n2).x > 1);
});

test('normal pointing either way gives the same result', () => {
  const a = bounceVelocity(v(0, 0, 3), v(0, 0, 0), v(0.3, 0.2, 0.93));
  const b = bounceVelocity(v(0, 0, 3), v(0, 0, 0), v(-0.3, -0.2, -0.93));
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9);
});

test('swing speed adds to the ball', () => {
  const slow = bounceVelocity(v(0, 0, 3), v(0, 0, 0), v(0, 0, 1));
  const fast = bounceVelocity(v(0, 0, 3), v(0, 0, -4), v(0, 0, 1));
  assert.ok(len(fast) > len(slow));
});

test('speed stays between minimum and maximum', () => {
  const resting = bounceVelocity(v(0, 0, 0), v(0, 0, -0.1), v(0, 0, 1));
  assert.ok(len(resting) >= 4 - 1e-9, String(len(resting)));
  const wild = bounceVelocity(v(0, 0, 3), v(0, 0, -200), v(0, 0, 1));
  assert.ok(len(wild) <= 22 + 1e-9, String(len(wild)));
});
