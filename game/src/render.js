// render.js — cameras, light and the frame.
// One clear job: own the WebGL renderer and both cameras (chase and
// cockpit), and place the aircraft mesh where the flight model says it is.
import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';
import { forwardVector } from './flight.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xbfd9ee, 900, 5200);

  const sunLight = new THREE.DirectionalLight(0xfff1cf, 1.6);
  sunLight.position.set(-1800, 1400, -2600);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x9db8d6, 0.85));
  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x3d5a34, 0.7);
  scene.add(hemi);

  const chaseCamera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 12000);
  const cockpitCamera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 12000);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    chaseCamera.aspect = w / h;
    cockpitCamera.aspect = w / h;
    chaseCamera.updateProjectionMatrix();
    cockpitCamera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, chaseCamera, cockpitCamera, resize };
}

// Place the plane mesh from the flight state; returns nothing.
export function placeAircraft(aircraft, s) {
  const g = aircraft.group;
  g.position.set(s.x, s.y, s.z);
  // three.js: rotation order YXZ so heading (yaw) applies first.
  g.rotation.order = 'YXZ';
  g.rotation.y = s.heading;
  g.rotation.x = -s.pitch;
  g.rotation.z = s.roll;
}

// Chase camera: behind and above the plane, looking at its nose.
export function updateChaseCamera(camera, s, drag) {
  const fwd = forwardVector(s);
  const back = { x: -fwd.x, y: -fwd.y, z: -fwd.z };
  const d = CONFIG.chaseDistance;
  const dragYaw = (drag.x || 0) * 0.0016;
  const dragPitch = (drag.y || 0) * 0.0012;
  const cosY = Math.cos(dragYaw), sinY = Math.sin(dragYaw);
  const bx = back.x * cosY - back.z * sinY;
  const bz = back.x * sinY + back.z * cosY;
  // A touch of side offset: the plane reads as a 3D machine, not a cut-out.
  const rightX = -fwd.z, rightZ = fwd.x;
  camera.position.set(
    s.x + bx * d + rightX * CONFIG.chaseSide,
    s.y + back.y * d + CONFIG.chaseHeight + dragPitch * 40,
    s.z + bz * d + rightZ * CONFIG.chaseSide,
  );
  camera.lookAt(s.x + fwd.x * 30, s.y + fwd.y * 30 + 1, s.z + fwd.z * 30);
}

// Cockpit camera: at the pilot's seat, high enough to see over the nose
// and the canopy frame, looking out over the nose at the ring ahead.
export function updateCockpitCamera(camera, s) {
  const fwd = forwardVector(s);
  camera.position.set(s.x + fwd.x * 1.8, s.y + 1.9, s.z + fwd.z * 1.8);
  // Slight roll with the plane, damped so the view stays readable.
  camera.up.set(Math.sin(s.roll * 0.5), Math.cos(s.roll * 0.5), 0);
  camera.lookAt(s.x + fwd.x * 60, s.y + fwd.y * 60 - 1, s.z + fwd.z * 60);
  camera.up.set(0, 1, 0);
}

// Drift the clouds slowly across the sky.
export function updateClouds(clouds, dt, time) {
  for (const c of clouds) {
    c.position.x += c.userData.drift * dt;
    if (c.position.x > 2400) c.position.x = -2400;
  }
  void time;
}

// Pulse the next ring so the pilot can find it at a glance.
export function pulseRings(rings, time) {
  rings.forEach((ring) => {
    if (ring.passed) return;
    const s = 1 + Math.sin(time * 3 + ring.index) * 0.06;
    ring.mesh.scale.setScalar(s);
  });
}
