// Hit geometry (pure): the racket head moves along a segment between two
// frames, so fast swings cannot pass through a ball unnoticed.

function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

// Parameter t (0..1) of the point on segment p0-p1 closest to c.
function closestT(p0, p1, c) {
  const d = sub(p1, p0);
  const len2 = dot(d, d);
  if (len2 === 0) return 0;
  return Math.max(0, Math.min(1, dot(sub(c, p0), d) / len2));
}

function distanceSq(p0, p1, c, t) {
  const p = { x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t, z: p0.z + (p1.z - p0.z) * t };
  const d = sub(c, p);
  return dot(d, d);
}

export function segmentSphereHit(p0, p1, center, radius) {
  return distanceSq(p0, p1, center, closestT(p0, p1, center)) <= radius * radius;
}

// Index of the ball touched first along the swing (nearest to prevHead), or -1.
export function pickHit(prevHead, head, balls) {
  let best = -1, bestT = Infinity;
  balls.forEach((b, i) => {
    if (!b) return;
    const t = closestT(prevHead, head, b.center);
    if (distanceSq(prevHead, head, b.center, t) <= b.radius * b.radius && t < bestT) {
      best = i;
      bestT = t;
    }
  });
  return best;
}
