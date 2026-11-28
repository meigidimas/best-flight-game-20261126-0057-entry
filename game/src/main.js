// main.js — Merpati Express: boot, game loop and screens.
// One clear job: wire the world, the plane, the flight model, the HUD and
// the menus together, and run the frame loop. All gameplay rules live in
// the modules this file imports; this file only sequences them.
import * as THREE from '../vendor/three.module.min.js';
import { AIRFIELDS, CONFIG, MISSIONS } from './config.js';
import { createWorld } from './world.js';
import { createAircraft, updateAircraftVisuals } from './aircraft.js';
import { createFlightState, stepFlight, burnFuel, onRunway } from './flight.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMissionState } from './missions.js';
import { createRenderer, placeAircraft, updateChaseCamera, updateCockpitCamera, updateClouds, pulseRings } from './render.js';
import { createHud } from './hud.js';
import { readShotPreset, applyShotPreset } from './shots.js';

const glCanvas = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const overlay = document.getElementById('overlay');

const { renderer, scene, chaseCamera, cockpitCamera } = createRenderer(glCanvas);
const world = createWorld(CONFIG.seed);
scene.add(world.group);
const aircraft = createAircraft();
scene.add(aircraft.group);
const hud = createHud(hudCanvas);
const input = createInput();
const audio = createAudio();
const mission = createMissionState(world);

const game = {
  mode: 'title', // title | briefing | flying | paused | over
  view: 'chase', // chase | cockpit
  flight: createFlightState(AIRFIELDS.madiun.start),
  world, mission, audio,
  now: 0,
  storm: false,
};
let paused = false;

function showOverlay(html) {
  overlay.innerHTML = html;
  overlay.style.display = 'flex';
}
function hideOverlay() { overlay.style.display = 'none'; }

function titleScreen() {
  game.mode = 'title';
  showOverlay(`
    <div class="card">
      <h1>MERPATI EXPRESS</h1>
      <p class="tag">Sky courier of the Nusantara Isles</p>
      <p>Fly the little courier plane between the islands. Thread the glowing
      delivery rings, mind your fuel, and put her down gently on the runway.</p>
      <div class="controls">
        <b>W / S</b> throttle &nbsp;·&nbsp; <b>↑ ↓</b> pitch &nbsp;·&nbsp; <b>← →</b> bank &amp; turn<br>
        <b>C</b> cockpit / chase camera &nbsp;·&nbsp; <b>P</b> pause &nbsp;·&nbsp; <b>M</b> sound &nbsp;·&nbsp; <b>R</b> restart<br>
        Drag the mouse to look around. Click the buttons, or press Enter.
      </div>
      <button id="btn-fly" class="big">Start Sortie 1</button>
      <button id="btn-how" class="ghost">How to fly</button>
      <p class="fine">Three sorties. No two alike. The sea forgives nothing.</p>
    </div>`);
  document.getElementById('btn-fly').onclick = () => { audio.unlock(); audio.click(); startSortie(0); };
  document.getElementById('btn-how').onclick = () => { audio.unlock(); howToScreen(); };
}

function howToScreen() {
  showOverlay(`
    <div class="card">
      <h1>HOW TO FLY</h1>
      <p><b>Take off:</b> hold <b>W</b> until the throttle passes half, keep her
      straight down the runway, then pull <b>↑</b> gently once the speed tops 60 knots.</p>
      <p><b>Turn:</b> bank with <b>← →</b> — the nose follows the bank. Level the
      wings to fly straight again.</p>
      <p><b>Rings:</b> fly through the centre of each glowing ring. Green means delivered.</p>
      <p><b>Land:</b> slow below 65 knots, descend gently over the runway
      centreline, and touch down level. Too fast or too steep, and the Merpati
      will let you know.</p>
      <p><b>Fuel:</b> the gauge drains with throttle. Land anywhere to refuel.</p>
      <button id="btn-back" class="big">Back</button>
    </div>`);
  document.getElementById('btn-back').onclick = () => { audio.click(); titleScreen(); };
}

function briefingScreen(index) {
  const m = MISSIONS[index];
  game.mode = 'briefing';
  showOverlay(`
    <div class="card">
      <h1>${m.name}</h1>
      <p>${m.brief}</p>
      <p class="fine">Destination: ${AIRFIELDS[m.destination].name} · Fuel at start: ${m.fuelStart}% · Rings: ${m.rings.length}</p>
      <button id="btn-go" class="big">Take off</button>
      <button id="btn-title" class="ghost">Back to title</button>
    </div>`);
  document.getElementById('btn-go').onclick = () => { audio.unlock(); audio.click(); beginFlight(); };
  document.getElementById('btn-title').onclick = () => { audio.click(); titleScreen(); };
}

function startSortie(index) {
  mission.loadMission(index);
  resetPlaneToStart();
  briefingScreen(index);
}

function resetPlaneToStart() {
  // Sorties start from Madiun Field, except the island-hop return leg,
  // which starts from Pantai Airfield where Sortie 1 left the plane.
  const from = mission.state.missionIndex === 1 ? AIRFIELDS.pantai.start : AIRFIELDS.madiun.start;
  game.flight = createFlightState(from);
  game.flight.heading = 0;
  game.view = 'chase';
}

function beginFlight() {
  hideOverlay();
  game.mode = 'flying';
  mission.startFlying(game.now);
  audio.unlock();
}

function endScreen(title, lines, buttons) {
  game.mode = 'over';
  const btnHtml = buttons.map((b, i) => `<button id="end-btn-${i}" class="${b.primary ? 'big' : 'ghost'}">${b.label}</button>`).join('');
  showOverlay(`
    <div class="card">
      <h1>${title}</h1>
      ${lines.map((l) => `<p>${l}</p>`).join('')}
      <p class="fine">Score: ${mission.state.score} · Rings: ${mission.state.ringsPassed} · Landings: ${mission.state.landings}</p>
      ${btnHtml}
    </div>`);
  buttons.forEach((b, i) => {
    document.getElementById(`end-btn-${i}`).onclick = () => { audio.click(); b.action(); };
  });
}

function crashScreen() {
  audio.crash();
  mission.onCrashed(game.now);
  endScreen('THE MERPATI IS DOWN', [game.flight.crashReason, 'The parcel can wait. The pilot walks away — this time.'], [
    { label: 'Fly the sortie again', primary: true, action: () => startSortie(mission.state.missionIndex) },
    { label: 'Back to title', action: () => { mission.resetRun(); titleScreen(); } },
  ]);
}

function deliveryScreen() {
  const done = mission.allMissionsDone();
  const lines = done
    ? ['All three sorties delivered. The islands have their parcels, and the little Merpati earned her rest.']
    : ['Parcel delivered. The next sortie is waiting on the apron.'];
  endScreen(done ? 'ALL SORTIES COMPLETE' : 'PARCEL DELIVERED', lines, done ? [
    { label: 'Fly again from Sortie 1', primary: true, action: () => { mission.resetRun(); startSortie(0); } },
    { label: 'Back to title', action: () => titleScreen() },
  ] : [
    { label: 'Next sortie', primary: true, action: () => { mission.nextMission(); resetPlaneToStart(); briefingScreen(mission.state.missionIndex); } },
    { label: 'Replay this sortie', action: () => startSortie(mission.state.missionIndex) },
    { label: 'Back to title', action: () => titleScreen() },
  ]);
}

// --- Frame loop ------------------------------------------------------------
let last = performance.now();
let shotApplied = false;

function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  game.now = nowMs / 1000;
  const time = game.now;

  // Screenshot mode: apply the preset once, then fly hands-off.
  const preset = readShotPreset();
  if (preset && !shotApplied) {
    shotApplied = true;
    applyShotPreset(game, preset);
    hideOverlay();
  }

  // Edge-triggered keys.
  if (input.consume('cameraToggle')) game.view = game.view === 'chase' ? 'cockpit' : 'chase';
  if (input.consume('muteToggle')) audio.setMuted(!audio.isMuted());
  if (input.consume('pauseToggle') && game.mode === 'flying') {
    paused = !paused;
    if (paused) showOverlay('<div class="card"><h1>PAUSED</h1><p>Press P to keep flying.</p></div>');
    else hideOverlay();
  }
  if (input.consume('restart') && (game.mode === 'flying' || game.mode === 'over')) {
    paused = false;
    startSortie(mission.state.missionIndex);
  }
  if (input.anyKey) audio.unlock();
  if (input.consume('enterPressed') && preset === null) {
    if (game.mode === 'title') { audio.click(); startSortie(0); }
    else if (game.mode === 'briefing') { audio.click(); beginFlight(); }
  }

  if (game.mode === 'flying' && !paused) {
    const s = game.flight;
    stepFlight(s, input, dt, world.heightAt);
    mission.state.fuel = burnFuel(mission.state.fuel, s, dt);
    mission.update(s, game.now, audio);
    audio.update(s.throttle, s.speed, !s.onGround);

    if (s.crashed) { crashScreen(); }
    else if (s.landed && mission.state.status === 'complete') { deliveryScreen(); }
    else if (s.landed && (mission.state.status === 'landed' || mission.state.status === 'flying')) {
      mission.onLanded(s, game.now, audio);
      if (mission.state.status === 'landed') {
        // Landed but the sortie is not finished: let the pilot take off again.
        s.landed = false;
        s.onGround = true;
        s.speed = 0;
      }
    }
    // Out of fuel over the sea: the plane glides; a water touchdown crashes.
    if (mission.state.status === 'outoffuel') s.throttle = Math.max(0, s.throttle - dt * 0.2);
  }

  // Storm sortie: darker sky, thicker fog, faster clouds.
  const storm = MISSIONS[mission.state.missionIndex].storm && game.mode !== 'title';
  scene.fog.near = storm ? 500 : 900;
  scene.fog.far = storm ? 2600 : 5200;

  const s = game.flight;
  placeAircraft(aircraft, s);
  // From the pilot's seat the canopy glass and the propeller blades would
  // fill the frame; hide them in cockpit view (the nose stays visible).
  aircraft.canopy.visible = game.view !== 'cockpit';
  aircraft.propeller.visible = game.view !== 'cockpit';
  updateAircraftVisuals(aircraft, s.speed);
  updateClouds(world.clouds, dt, time);
  pulseRings(world.rings, time);

  const drag = input.consumeDrag();
  if (game.view === 'cockpit') updateCockpitCamera(cockpitCamera, s);
  else updateChaseCamera(chaseCamera, s, drag);

  const ground = world.heightAt(s.x, s.z);
  renderer.render(scene, game.view === 'cockpit' ? cockpitCamera : chaseCamera);
  if (game.mode === 'flying' || game.mode === 'paused' || game.mode === 'over') {
    hud.draw({ flight: s, mission, world, mode: game.mode, now: game.now, ground }, game.view);
  } else {
    hud.resize(); // clears the overlay canvas behind the menus
  }
  void onRunway;
}

titleScreen();
requestAnimationFrame(frame);
