// All tunable game constants in one place.

// Beats per minute of the generated music, per tempo setting.
export const BPM = { langsam: 90, mittel: 100, schnell: 110 };

// Beats between showing a task and its balls arriving: base per tempo
// plus extra beats per difficulty step above 1.
export const GAP_BASE = { langsam: 10, mittel: 8, schnell: 6 };
export const GAP_PER_DIFFICULTY = 3;

// Length of one round (about one song).
export const ROUND_SECONDS = 150;

// How long the balls fly before they reach the player.
export const FLIGHT_SECONDS = 3;

// Geometry in metres.
export const BALL_RADIUS = 0.12;
export const RACKET_RADIUS = 0.15;
export const LANE_X = [-0.6, 0, 0.6];
export const ARRIVE_Z = -0.5;
export const BALL_DROP_BELOW_HEAD = 0.35;
