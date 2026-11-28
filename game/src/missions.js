// missions.js — sorties, scoring and the delivery loop.
// One clear job: own the mission state (which sortie, which ring, the
// score, the fuel) and tell the game when a ring is passed, a landing
// counts, or the sortie is over.
import { AIRFIELDS, MISSIONS } from './config.js';
import { buildRings } from './world.js';
import { ringDistance } from './flight.js';

export function createMissionState(world) {
  const state = {
    missionIndex: 0,
    ringIndex: 0,
    score: 0,
    fuel: 100,
    status: 'briefing',   // briefing | flying | landed | crashed | complete | outoffuel
    message: '',
    messageUntil: 0,
    ringsPassed: 0,
    landings: 0,
    startTime: 0,
    elapsed: 0,
  };

  function currentMission() { return MISSIONS[state.missionIndex]; }

  function loadMission(index) {
    state.missionIndex = index;
    state.ringIndex = 0;
    state.ringsPassed = 0;
    state.fuel = MISSIONS[index].fuelStart;
    state.status = 'briefing';
    state.message = '';
    buildRings(world, MISSIONS[index].rings);
  }

  function showMessage(text, seconds, now) {
    state.message = text;
    state.messageUntil = now + seconds;
  }

  loadMission(0);

  return {
    state,
    currentMission,
    loadMission,
    showMessage,
    // Begin flying the current sortie (from the briefing screen).
    startFlying(now) {
      state.status = 'flying';
      state.startTime = now;
      showMessage(`${currentMission().name} — fly through the glowing rings, then land at ${AIRFIELDS[currentMission().destination].name}.`, 6, now);
    },
    // Per-frame: ring passes, fuel-out, landing scoring.
    update(flight, now, audio) {
      if (state.status !== 'flying') return;
      state.elapsed = now - state.startTime;
      const mission = currentMission();
      const ring = world.rings[state.ringIndex];
      if (ring && !ring.passed && ringDistance(flight, ring) < 24) {
        ring.passed = true;
        ring.mesh.material.color.setHex(0x2aff66);
        ring.disc.material.opacity = 0.05;
        state.ringsPassed++;
        state.ringIndex++;
        state.score += 100;
        if (audio) audio.ring();
        if (state.ringIndex < mission.rings.length) {
          showMessage(`Ring ${state.ringsPassed} of ${mission.rings.length} — next ring ${Math.round(ringDistance(flight, world.rings[state.ringIndex]))} m ahead.`, 4, now);
        } else {
          showMessage(`All rings cleared! Land at ${AIRFIELDS[mission.destination].name} to deliver the parcel.`, 6, now);
        }
      }
      if (state.fuel <= 0) {
        state.status = 'outoffuel';
        showMessage('Out of fuel! Glide her down — any flat ground will do.', 6, now);
      }
    },
    // Called by the flight model the moment a landing is detected.
    onLanded(flight, now, audio) {
      const mission = currentMission();
      state.landings++;
      let gained = 500;
      let text = `Landed at ${AIRFIELDS[flight.landedField].name}! +500`;
      if (flight.perfectLanding) {
        gained += 250;
        text += ' — perfect touchdown, +250 bonus!';
      }
      if (flight.landedField === mission.destination && state.ringIndex >= mission.rings.length) {
        state.score += gained;
        state.status = 'complete';
        if (audio) { audio.touchdown(); audio.missionComplete(); }
        const timeBonus = Math.max(0, 600 - Math.floor(state.elapsed));
        state.score += timeBonus;
        showMessage(`${text} Parcel delivered! Time bonus +${timeBonus}.`, 8, now);
      } else if (flight.landedField === mission.destination) {
        state.score += gained;
        state.status = 'landed';
        if (audio) audio.touchdown();
        showMessage(`${text} — but the rings are not all cleared yet. Take off and finish the route.`, 7, now);
      } else {
        state.score += gained;
        state.status = 'landed';
        if (audio) audio.touchdown();
        showMessage(`${text} — wrong airfield. Refuelled; take off and head for ${AIRFIELDS[mission.destination].name}.`, 7, now);
      }
      state.fuel = 100;
    },
    onCrashed(now) {
      state.status = 'crashed';
      showMessage('The Merpati is down. Press R to fly the sortie again.', 8, now);
    },
    // Next sortie after a delivery, or replay the same one after a crash.
    nextMission() {
      loadMission(Math.min(state.missionIndex + 1, MISSIONS.length - 1));
    },
    resetRun() {
      state.score = 0;
      state.landings = 0;
      loadMission(0);
    },
    allMissionsDone() {
      return state.missionIndex >= MISSIONS.length - 1 && state.status === 'complete';
    },
  };
}
