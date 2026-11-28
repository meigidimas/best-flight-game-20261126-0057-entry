// aircraft.js — the Merpati Express courier plane, built from primitives.
// One clear job: assemble the aircraft mesh (fuselage, wings, tail,
// propeller, landing gear) and spin the propeller with airspeed.
import * as THREE from '../vendor/three.module.min.js';

export function createAircraft() {
  const plane = new THREE.Group();
  plane.name = 'merpati-express';

  const cream = new THREE.MeshLambertMaterial({ color: 0xf2e8d5 });
  const teal = new THREE.MeshLambertMaterial({ color: 0x0e7c7b });
  const orange = new THREE.MeshLambertMaterial({ color: 0xff7a1a });
  const dark = new THREE.MeshLambertMaterial({ color: 0x22242a });
  const glass = new THREE.MeshPhongMaterial({ color: 0x9fd8ef, shininess: 120, specular: 0xffffff });

  // Fuselage: a tapered body pointing along -z (the flight direction).
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 7.2, 12), cream);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.4;
  plane.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.2, 12), teal);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.8;
  plane.add(nose);

  // Canopy: the pilot's glasshouse, so the cockpit reads from outside.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), glass);
  canopy.scale.set(0.85, 0.75, 1.9);
  canopy.position.set(0, 0.95, -1.2);
  plane.add(canopy);

  // Main wing: long, slightly swept, teal with orange tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.28, 2.1), teal);
  wing.position.set(0, 0.05, -0.4);
  plane.add(wing);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 2.1), orange);
    tip.position.set(s * 6.4, 0.05, -0.4);
    plane.add(tip);
  }

  // Tail: horizontal stabiliser plus a tall fin with the Merpati mark.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.4), teal);
  tailplane.position.set(0, 0.25, 3.6);
  plane.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.4, 1.8), orange);
  fin.position.set(0, 1.25, 3.5);
  plane.add(fin);

  // Propeller: hub + two blades + a faint disc, so the spinning prop reads
  // as an arc from behind instead of a pole through the fuselage.
  const prop = new THREE.Group();
  prop.position.set(0, 0, -5.0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 10), dark);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.42, 3.0, 0.14);
  for (const angle of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(bladeGeo, dark);
    blade.rotation.z = angle;
    prop.add(blade);
  }
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 24),
    new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.13, side: THREE.DoubleSide }),
  );
  prop.add(disc);
  plane.add(prop);

  // Fixed landing gear: two wheels and a tail wheel.
  const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 6), dark);
    leg.position.set(s * 1.5, -1.1, -0.6);
    plane.add(leg);
    const wheel = new THREE.Mesh(wheelGeo, dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 1.5, -1.9, -0.6);
    plane.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 8), dark);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.9, 3.4);
  plane.add(tailWheel);

  // Navigation lights: red left, green right, white tail.
  const navLights = [];
  const lightDefs = [
    { color: 0xff2a2a, pos: [-6.9, 0.1, -0.4] },
    { color: 0x2aff66, pos: [6.9, 0.1, -0.4] },
    { color: 0xffffff, pos: [0, 0.4, 4.3] },
  ];
  for (const def of lightDefs) {
    const l = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshBasicMaterial({ color: def.color }),
    );
    l.position.set(...def.pos);
    plane.add(l);
    navLights.push(l);
  }

  return { group: plane, propeller: prop, navLights, canopy };
}

// Spin the propeller faster with airspeed.
export function updateAircraftVisuals(aircraft, speed) {
  aircraft.propeller.rotation.z += (4 + speed * 0.55) * 0.016;
}
