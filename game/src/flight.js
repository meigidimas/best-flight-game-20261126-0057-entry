// flight.js — the arcade flight model for Merpati Express.
// One clear job: turn stick + throttle input into position, attitude and
// speed, and report what happened (stalled, landed, crashed, ring passed).
import { AIRFIELDS, CONFIG } from './config.js';

export function createFlightState(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: 0,          // radians, 0 = facing -z (north)
    pitch: 0,            // radians, positive = nose up
    roll: 0,             // radians, positive = bank right
    speed: 0,            // m/s along the nose
    throttle: 0,         // 0..1
    verticalSpeed: 0,
    onGround: true,
    stalled: false,
    crashed: false,
    crashReason: '',
    landed: false,
    landedField: '',
    perfectLanding: false,
  };
}

// Forward vector from heading/pitch (y-up, -z is north).
export function forwardVector(s) {
  const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
  return {
    x: -Math.sin(s.heading) * cp,
    y: sp,
    z: -Math.cos(s.heading) * cp,
  };
}

// Is (x, z) inside the named airfield's runway rectangle?
export function onRunway(x, z, field) {
  const dx = x - field.centre.x, dz = z - field.centre.z;
  const c = Math.cos(-field.heading), s = Math.sin(-field.heading);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) <= field.width / 2 + 2 && Math.abs(lz) <= field.length / 2;
}

export function stepFlight(s, input, dt, heightAt) {
  if (s.crashed || s.landed) return s;

  // Throttle: W/S (or ArrowUp/Down when no pitch key is bound to them).
  if (input.throttleUp) s.throttle = Math.min(1, s.throttle + CONFIG.throttleStep * dt);
  if (input.throttleDown) s.throttle = Math.max(0, s.throttle - CONFIG.throttleStep * dt);

  // Pitch and roll from the stick.
  const pitchTarget = (input.pitchDown ? -1 : 0) + (input.pitchUp ? 1 : 0);
  const rollTarget = (input.rollRight ? 1 : 0) + (input.rollLeft ? -1 : 0);
  const pitchRate = CONFIG.pitchRate * (s.onGround ? 0.25 : 1);
  s.pitch += pitchTarget * pitchRate * dt;
  s.roll += rollTarget * CONFIG.rollRate * dt;
  // The plane self-levels gently when the stick is centred.
  if (rollTarget === 0) s.roll *= Math.max(0, 1 - 1.4 * dt);
  if (pitchTarget === 0) s.pitch *= Math.max(0, 1 - 0.8 * dt);
  s.pitch = Math.max(-CONFIG.maxPitch, Math.min(CONFIG.maxPitch, s.pitch));
  s.roll = Math.max(-CONFIG.maxRoll, Math.min(CONFIG.maxRoll, s.roll));

  // Banking turns the nose.
  s.heading += -s.roll * CONFIG.turnRate * dt * Math.min(1, s.speed / 30);

  // Speed: throttle pulls toward its target, drag pulls back.
  const targetSpeed = CONFIG.minSpeed + s.throttle * (CONFIG.maxSpeed - CONFIG.minSpeed);
  const accel = s.onGround ? 14 : 9;
  s.speed += Math.max(-18 * dt, Math.min(accel * dt, targetSpeed - s.speed));
  if (s.speed < 0) s.speed = 0;

  // Stall: too slow in the air means the nose drops and the plane sinks.
  s.stalled = !s.onGround && s.speed < CONFIG.minSpeed + 4;
  const fwd = forwardVector(s);
  let vy = fwd.y * s.speed;
  if (s.stalled) vy -= CONFIG.gravitySink * dt * 8;
  if (s.onGround && s.speed < 32) vy = 0; // needs takeoff speed to lift
  s.verticalSpeed = vy;

  s.x += fwd.x * s.speed * dt;
  s.z += fwd.z * s.speed * dt;
  s.y += vy * dt;

  // Stay inside the map; the sea is wide, but the world is not infinite.
  const half = CONFIG.worldSize / 2 - 60;
  s.x = Math.max(-half, Math.min(half, s.x));
  s.z = Math.max(-half, Math.min(half, s.z));

  // Ground and water contact. Flight y is the fuselage centre; the wheels
  // hang wheelOffset below it, so contact is when the wheels reach the ground.
  const ground = heightAt(s.x, s.z);
  const groundClearance = s.y - Math.max(ground, CONFIG.seaLevel) - CONFIG.wheelOffset;
  const wasAirborne = !s.onGround;
  if (groundClearance <= 0.4) {
    // Touching down: decide landing vs crash.
    const fieldKey = Object.keys(AIRFIELDS).find((k) => onRunway(s.x, s.z, AIRFIELDS[k]));
    const gentle = Math.abs(s.verticalSpeed) <= CONFIG.landingMaxSink
      && s.speed <= CONFIG.landingMaxSpeed + 18
      && Math.abs(s.pitch) < 0.25;
    if (fieldKey && gentle && wasAirborne && s.speed <= CONFIG.landingMaxSpeed + 18) {
      s.landed = true;
      s.landedField = fieldKey;
      s.perfectLanding = s.speed <= 28 && Math.abs(s.verticalSpeed) <= 3;
      s.y = Math.max(ground, CONFIG.seaLevel) + CONFIG.wheelOffset + 0.4;
      s.onGround = true;
      s.speed = Math.min(s.speed, 24);
    } else if (wasAirborne && fieldKey && s.speed > CONFIG.landingMaxSpeed + 18) {
      s.crashed = true;
      s.crashReason = 'Too fast for the runway — the Merpati ran off the strip.';
    } else if (wasAirborne) {
      s.crashed = true;
      s.crashReason = ground <= CONFIG.seaLevel
        ? 'Ditched in the sea. The parcel is soaked, the pilot is fine.'
        : 'Clipped the terrain. The Merpati needs a mechanic, not a pilot.';
    } else {
      s.onGround = true;
      s.y = Math.max(ground, CONFIG.seaLevel) + CONFIG.wheelOffset + 0.4;
      if (s.speed < 2 && s.throttle < 0.05) s.speed = 0;
    }
  } else {
    s.onGround = false;
  }
  return s;
}

// Fuel burn for one step; returns the fuel left (0..100).
export function burnFuel(fuel, s, dt) {
  if (s.crashed || s.landed || s.onGround) return fuel;
  const burn = CONFIG.fuelBurnIdle + s.throttle * CONFIG.fuelBurn;
  return Math.max(0, fuel - burn * dt);
}

// Distance from the plane to a ring centre (metres).
export function ringDistance(s, ring) {
  const dx = s.x - ring.x, dy = s.y - ring.y, dz = s.z - ring.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
