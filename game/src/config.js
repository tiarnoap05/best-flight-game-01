// Canyon Ring Run — shared tuning and course layout.
// One clear job: every number the rest of the game reads.

export const GAME_NAME = 'Canyon Ring Run';
export const PLANE_NAME = 'Kestrel';

// World: the course runs north (-Z) down a valley from the runway.
export const COURSE = [
  { x: 0, z: 80 },
  { x: 0, z: -180 },
  { x: -70, z: -420 },
  { x: -140, z: -660 },
  { x: -60, z: -900 },
  { x: 60, z: -1140 },
  { x: 150, z: -1380 },
  { x: 120, z: -1620 },
  { x: 20, z: -1860 },
  { x: -60, z: -2100 },
];

// Rings sit above waypoints 1..8, 55-95 units over the valley floor.
export const RING_HEIGHTS = [70, 85, 60, 90, 65, 80, 70, 95];
export const RING_RADIUS = 16;
export const RING_POINTS = 100;

// Flight model (units are metres, speeds m/s).
export const PHYSICS = {
  minSpeed: 24,
  maxSpeed: 100,
  stallSpeed: 26,
  cruiseSpeed: 62,
  accelRate: 0.5,
  pitchRate: 0.85,
  rollRate: 1.9,
  maxPitch: 0.55,
  maxRoll: 1.1,
  turnRate: 0.55,
  stallSink: 0.9,
  groundLevel: 1.6,
  landingSpeed: 60,
  rolloutSpeed: 20,
};

export const RUN_TIME = 240; // seconds on the clock
export const LANDING_BONUS = 500;

// Runway: flat strip at the start of the course, heading north.
export const RUNWAY = {
  x: 0,
  zMin: -190,
  zMax: 70,
  halfWidth: 13,
  height: 2,
};

export const COLORS = {
  skyTop: 0x3f7fd0,
  skyHorizon: 0xcfe4f7,
  fog: 0xa8c8e8,
  grass: 0x5d8a46,
  dryGrass: 0x9a8a4e,
  rock: 0x6e6a66,
  snow: 0xe8eef2,
  sand: 0xc2a878,
  ringGold: 0xffb400,
  ringDone: 0x35d05a,
  planeRed: 0xc22e2e,
  planeWhite: 0xf2f2ee,
};
