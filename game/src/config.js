// config.js — tuning and world constants for Merpati Express.
// One clear job: every number the game balances on lives here, so the
// flight model, the missions and the world all read the same values.
export const CONFIG = {
  // World
  worldSize: 4200,          // terrain spans -2100..2100 on x and z
  seaLevel: 0,              // water plane height
  seed: 20261127,           // fixed seed: the same islands every run
  // Flight model (arcade, units are metres / seconds, knots for display)
  minSpeed: 16,             // below this the plane stalls and sinks
  maxSpeed: 62,             // full throttle, level flight
  cruiseSpeed: 45,
  throttleStep: 0.55,       // per second of holding W/S
  pitchRate: 0.85,          // rad/s at full stick
  rollRate: 1.9,            // rad/s at full stick
  maxRoll: 1.15,            // rad, bank limit
  maxPitch: 0.6,
  turnRate: 0.55,           // rad/s of heading change at full bank
  climbFactor: 0.9,
  gravitySink: 9.5,         // m/s^2 sink when stalled
  // Fuel and scoring
  fuelCapacity: 100,
  fuelBurn: 0.55,           // per second at full throttle
  fuelBurnIdle: 0.12,
  wheelOffset: 1.9,         // flight y is the fuselage centre; wheels hang this far below it
  ringScore: 100,
  landingScore: 500,
  perfectLandingBonus: 250, // touchdown under 28 m/s on the centreline
  // Chase camera: behind, above and slightly to the side of the plane, so
  // the aircraft reads as a built machine and not a flat silhouette.
  chaseDistance: 21,
  chaseHeight: 5.5,
  chaseSide: 7,
  // Runway landing window
  landingMaxSpeed: 34,
  landingMaxSink: 6,
};

// Missions: three sorties, each a chain of glowing delivery rings that
// ends with a landing at the named airfield.
export const MISSIONS = [
  {
    id: 1,
    name: 'Sortie 1 — First Parcel',
    brief: 'Carry the parcel from Madiun Field to Pantai Airfield. Thread the three sky rings, then land on the runway.',
    rings: [
      { x: 350, y: 150, z: -420 },
      { x: 780, y: 170, z: -900 },
      { x: 1150, y: 140, z: -1250 },
    ],
    destination: 'pantai',
    fuelStart: 100,
  },
  {
    id: 2,
    name: 'Sortie 2 — Island Hop',
    brief: 'Four rings over the open sea, then home to Madiun Field. Mind the fuel gauge — the sea gives no second chances.',
    rings: [
      { x: 1150, y: 160, z: -1250 },
      { x: 900, y: 190, z: -1750 },
      { x: 300, y: 170, z: -1650 },
      { x: -250, y: 150, z: -1100 },
    ],
    destination: 'madiun',
    fuelStart: 100,
  },
  {
    id: 3,
    name: 'Sortie 3 — Storm Run',
    brief: 'Low cloud, tight rings, half a tank. Thread all four rings and put her down at Pantai before the gauge hits empty.',
    rings: [
      { x: -250, y: 120, z: -1100 },
      { x: -700, y: 140, z: -1400 },
      { x: -1050, y: 130, z: -950 },
      { x: 500, y: 150, z: -1350 },
    ],
    destination: 'pantai',
    fuelStart: 62,
    storm: true,
  },
];

// Airfields: flat ground, a marked runway, lights and a windsock.
export const AIRFIELDS = {
  madiun: {
    name: 'Madiun Field',
    centre: { x: 0, z: 0 },
    heading: 0,            // runway points north (-z)
    length: 420,
    width: 26,
    start: { x: 0, y: 4.3, z: 190 }, // parked on the threshold, facing -z (wheels on the ground)
  },
  pantai: {
    name: 'Pantai Airfield',
    centre: { x: 1250, z: -1400 },
    heading: 0.5,          // runway angled ~29 degrees
    length: 380,
    width: 24,
    start: { x: 1250, y: 4.3, z: -1220 },
  },
};
