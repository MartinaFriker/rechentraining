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

// Index of the target the racket head enters first during this frame, or -1.
// Motion is taken relative to the target (a ball flying into a still racket
// counts), and only entering counts: a racket that already rests inside a
// target, for example when the target appears, does not trigger it.
// Targets: { center, prevCenter?, radius } or null.
export function pickHit(prevHead, head, targets) {
  let best = -1, bestT = Infinity;
  targets.forEach((target, i) => {
    if (!target) return;
    const from = sub(prevHead, target.prevCenter || target.center);
    const to = sub(head, target.center);
    const r2 = target.radius * target.radius;
    if (dot(from, from) <= r2) return; // was already inside
    // Solve |from + t (to - from)| = r for the first t in 0..1.
    const d = sub(to, from);
    const a = dot(d, d);
    if (a === 0) return;
    const b = 2 * dot(from, d);
    const c = dot(from, from) - r2;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t >= 0 && t <= 1 && t < bestT) {
      best = i;
      bestT = t;
    }
  });
  return best;
}

const RESTITUTION = 0.8;
const MIN_SPEED = 4; // m/s, so a gentle touch still sends the ball away
const MAX_SPEED = 22;

// Velocity of a ball after hitting the racket face: the ball bounces off the
// face (reflected relative to the moving racket), so the direction follows
// how the racket is held and swung. Vectors as {x, y, z}; the face normal
// may point either way.
export function bounceVelocity(ballVel, racketVel, normal) {
  const n = normal;
  const u = sub(ballVel, racketVel);
  const k = (1 + RESTITUTION) * dot(u, n);
  let out = { x: u.x - k * n.x + racketVel.x, y: u.y - k * n.y + racketVel.y, z: u.z - k * n.z + racketVel.z };
  let speed = Math.hypot(out.x, out.y, out.z);
  if (speed < 1e-6) {
    // No movement at all: send the ball along the face normal, away from the player.
    out = n.z <= 0 ? { ...n } : { x: -n.x, y: -n.y, z: -n.z };
    speed = 1;
  }
  const target = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed));
  const f = target / speed;
  return { x: out.x * f, y: out.y * f, z: out.z * f };
}
