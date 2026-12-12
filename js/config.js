// All tunable game constants in one place.

// Background music: "Disco Funk Background" by VibeHorn (Pixabay Content License).
// Tempo and the time of its first beat were measured from the file.
export const MUSIC = { url: 'assets/music/disco-funk-background.mp3', bpm: 117, firstBeat: 0.045 };

// Beats per minute of the beat clock. The music has one tempo, so it is the
// same for every tempo setting; the setting changes the gaps instead.
export const BPM = { langsam: MUSIC.bpm, mittel: MUSIC.bpm, schnell: MUSIC.bpm };

// Beats between showing a task and its balls arriving: base per tempo
// plus extra beats per difficulty step above 1.
export const GAP_BASE = { langsam: 13, mittel: 9, schnell: 7 };
export const GAP_PER_DIFFICULTY = 4;

// Length of one round: one play-through of the song (2:00).
export const ROUND_SECONDS = 120;

// Gain per volume level (0 = off, 1 = soft, 2 = medium, 3 = loud).
export const VOLUME = [0, 0.25, 0.5, 0.9];
// The music is quieter than the sounds at every level, so the voice stays clear.
export const MUSIC_VOLUME = [0, 0.15, 0.3, 0.55];

// How long the balls fly before they reach the player.
export const FLIGHT_SECONDS = 3;

// Geometry in metres.
export const BALL_RADIUS = 0.12;
export const RACKET_RADIUS = 0.15;
export const LANE_X = [-0.6, 0, 0.6];
export const ARRIVE_Z = -0.5;
export const BALL_DROP_BELOW_HEAD = 0.35;
