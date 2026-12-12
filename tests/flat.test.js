import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickTap, cameraDistance, laneSpread } from '../js/flat.js';

test('pickTap returns the nearest ball within reach', () => {
  const balls = [{ x: 100, y: 200, r: 60 }, { x: 180, y: 200, r: 60 }, { x: 260, y: 200, r: 60 }];
  assert.equal(pickTap(100, 200, balls), 0);
  assert.equal(pickTap(150, 210, balls), 1, 'overlapping reach: the nearer ball wins');
  assert.equal(pickTap(290, 190, balls), 2);
  assert.equal(pickTap(180, 320, balls), -1, 'a tap far away hits nothing');
});

test('pickTap skips balls that cannot be hit', () => {
  assert.equal(pickTap(100, 200, [null, { x: 110, y: 200, r: 30 }]), 1);
  assert.equal(pickTap(100, 200, [null, null, null]), -1);
});

test('camera moves back on narrow screens so all lanes fit', () => {
  const halfWidth = 0.9, fov = 60;
  for (const aspect of [375 / 812, 768 / 1024, 1, 1280 / 800, 812 / 375]) {
    const d = cameraDistance(aspect, fov, halfWidth, 2.6);
    const visible = d * Math.tan((fov / 2) * Math.PI / 180) * aspect;
    assert.ok(visible >= halfWidth - 1e-9, `aspect ${aspect}: ${visible}`);
    assert.ok(d >= 2.6);
  }
  assert.equal(cameraDistance(1.6, 60, 0.9, 2.6), 2.6);
});

test('wide screens spread the lanes and enlarge the balls, narrow ones do not', () => {
  const s = aspect => laneSpread(aspect, 52, 0.95, 2.6, 1.65);
  assert.equal(s(375 / 812), 1);
  assert.ok(s(768 / 1024) < 1.01);
  assert.equal(s(1280 / 720), 1.65);
  assert.ok(s(1) > 1 && s(1) < 1.65);
  for (const aspect of [0.46, 0.75, 1, 1.3, 1.78]) {
    const visible = cameraDistance(aspect, 52, 0.95, 2.6) * Math.tan(26 * Math.PI / 180) * aspect;
    assert.ok(0.95 * s(aspect) <= visible + 1e-9, 'still fits at ' + aspect);
  }
});
