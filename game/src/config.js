// Lumen Ring — tuning and palette. One place for every number the
// rest of the game reads, so balancing never means hunting through code.
export const VIEW = { width: 1280, height: 800 };

export const ARENA = {
  x: 640,
  y: 440,
  radius: 330,
  ringWidth: 6,
};

export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 430,
  drag: 4.2,
  lives: 3,
  invulnerableSeconds: 2,
  fireInterval: 0.32,
  boltSpeed: 720,
  boltRadius: 5,
  boltLife: 0.9,
};

export const PULSE = {
  radius: 150,
  maxCharges: 3,
  startCharges: 2,
  cooldownSeconds: 0.35,
};

export const ORB = {
  radius: 11,
  points: 50,
  spawnInterval: 1.6,
  maxOnField: 7,
  driftSpeed: 22,
};

export const COMBO = {
  nearMissRadius: 52,
  nearMissPoints: 25,
  step: 0.1,
  cap: 5,
  decaySeconds: 4,
};

// Points per enemy kind, before the combo multiplier applies.
export const KILL_POINTS = { dart: 100, weaver: 150, splitter: 150, mote: 50, spinner: 200 };
export const WAVE_CLEAR_POINTS = 200;

// Enemy kinds: speed, radius and hit points. Wave scaling multiplies speed.
export const ENEMY = {
  dart: { speed: 168, radius: 15, hp: 1 },
  weaver: { speed: 125, radius: 16, hp: 1 },
  splitter: { speed: 105, radius: 20, hp: 1 },
  mote: { speed: 210, radius: 9, hp: 1 },
  spinner: { speed: 95, radius: 18, hp: 2 },
};

export const COLORS = {
  bg: '#070b1e',
  bgDeep: '#04061a',
  grid: '#101a3d',
  ring: '#22e6ff',
  ringDim: '#155e75',
  player: '#7df9ff',
  playerCore: '#ffffff',
  bolt: '#ffe45e',
  orb: '#ffd23e',
  orbGlow: '#ff9d00',
  dart: '#ff4d6d',
  weaver: '#c084fc',
  splitter: '#fb923c',
  mote: '#f472b6',
  spinner: '#34d399',
  text: '#f2f7ff',
  textDim: '#8fa3c8',
  danger: '#ff3b30',
  gold: '#ffd23e',
};

export const ENEMY_LABEL = {
  dart: 'DART',
  weaver: 'WEAVER',
  splitter: 'SPLITTER',
  mote: 'MOTE',
  spinner: 'SPINNER',
};
