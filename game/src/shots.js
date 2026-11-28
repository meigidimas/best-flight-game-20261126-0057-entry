// shots.js — deterministic screenshot scenes for Merpati Express.
// One clear job: read ?shot=<name>&seed=<n> from the URL and place the
// plane, camera and mission state so chrome-headless-shell captures the
// game at its best, the same way on every run. No gameplay logic lives here.
import { AIRFIELDS } from './config.js';

// Each preset is a full flight state plus the camera and mission framing.
// The plane flies itself forward from these states; the screenshot is
// taken a few seconds in, so the propeller spins and the rings glow.
export const SHOT_PRESETS = {
  // Cover: chase view, island + sea + runway ahead, next ring glowing.
  cover: {
    view: 'chase',
    mission: 0, ringIndex: 0,
    flight: { x: 0, y: 165, z: 420, heading: 0, pitch: -0.02, roll: 0.06, speed: 48, throttle: 0.72 },
  },
  // Cockpit: from the pilot's seat, instruments lit, ring dead ahead.
  cockpit: {
    view: 'cockpit',
    mission: 0, ringIndex: 0,
    flight: { x: 180, y: 155, z: -120, heading: -0.45, pitch: 0.0, roll: -0.05, speed: 46, throttle: 0.66 },
  },
  // Landing: short final over Madiun Field, runway lights ahead, gear down.
  landing: {
    view: 'chase',
    mission: 1, ringIndex: 4, // all rings done: HUD says "land at the destination"
    flight: { x: 26, y: 42, z: 420, heading: 0, pitch: -0.06, roll: 0, speed: 30, throttle: 0.28 },
  },
  // Mission: threading a ring low over the sea at golden hour light.
  mission: {
    view: 'chase',
    mission: 2, ringIndex: 1,
    flight: { x: -430, y: 128, z: -1180, heading: 0.89, pitch: 0.02, roll: 0.25, speed: 55, throttle: 0.8 },
  },
};

export function readShotPreset() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  if (!name || !SHOT_PRESETS[name]) return null;
  const seed = Number(params.get('seed') || '1');
  return { name, seed, ...SHOT_PRESETS[name] };
}

// Apply a preset to the live game objects. The plane is placed mid-flight
// with its nose on the next ring, so the first rendered frames already
// show the aircraft, the terrain, the runway and the HUD together.
export function applyShotPreset(game, preset) {
  const { flight, mission, ringIndex, view } = preset;
  game.mission.loadMission(mission);
  game.mission.state.ringIndex = ringIndex;
  game.mission.state.ringsPassed = ringIndex;
  // Mark earlier rings as passed so only the next one glows amber.
  game.world.rings.forEach((ring, i) => {
    if (i < ringIndex) {
      ring.passed = true;
      ring.mesh.material.color.setHex(0x2aff66);
      ring.disc.material.opacity = 0.05;
    }
  });
  Object.assign(game.flight, flight, { onGround: false, stalled: false });
  game.flight.verticalSpeed = 0;
  game.view = view;
  game.mission.state.status = 'flying';
  game.mission.state.startTime = 0;
  game.mission.state.fuel = mission === 2 ? 62 : 100;
  game.mission.state.score = mission === 0 ? 0 : mission === 1 ? 400 : 200;
  game.mission.showMessage(
    mission === 0
      ? 'Sortie 1 — First Parcel: thread the rings, then land at Pantai Airfield.'
      : mission === 1
        ? 'All rings cleared! Land at Madiun Field to deliver the parcel.'
        : 'Sortie 3 — Storm Run: low cloud, tight rings, half a tank.',
    9999, 0,
  );
  // Keep the banner on screen for the screenshot.
  game.mission.state.messageUntil = 99999;
  game.mode = 'flying';
  void AIRFIELDS;
}
