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
