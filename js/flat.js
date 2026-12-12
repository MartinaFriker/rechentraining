// Helpers for playing without a headset (pure, no DOM): which ball was
// tapped, and how far back the camera must be on narrow screens.

// Index of the ball nearest to the tap within its reach, or -1.
// Targets: { x, y, r } in screen pixels, or null.
export function pickTap(x, y, targets) {
  let best = -1, bestDist = Infinity;
  targets.forEach((t, i) => {
    if (!t) return;
    const dist = Math.hypot(t.x - x, t.y - y);
    if (dist <= t.r && dist < bestDist) {
      best = i;
      bestDist = dist;
    }
  });
  return best;
}

// Distance at which `halfWidth` metres to each side are visible, at least `min`.
// fov: vertical field of view in degrees.
export function cameraDistance(aspect, fov, halfWidth, min) {
  return Math.max(min, halfWidth / (Math.tan((fov / 2) * Math.PI / 180) * aspect));
}
