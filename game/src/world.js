// world.js — the Nusantara Isles: terrain, sea, sky, airfields and rings.
// One clear job: build the whole visible world from the fixed seed and
// answer heightAt(x, z) with the exact same function the mesh uses, so
// collisions and landings agree with what the pilot sees.
import * as THREE from '../vendor/three.module.min.js';
import { AIRFIELDS, CONFIG } from './config.js';
import { makeNoise2D, mulberry32 } from './random.js';

// Island bumps: gaussian hills placed by hand so the map reads as an
// archipelago with two flat airfields and open sea between them.
const ISLANDS = [
  { x: 0, z: 0, r: 620, h: 46 },       // home island, Madiun Field
  { x: 1250, z: -1400, r: 520, h: 52 }, // Pantai island
  { x: -1050, z: -900, r: 480, h: 120 }, // tall volcanic island
  { x: 900, z: -1850, r: 380, h: 70 },
  { x: -1600, z: 500, r: 420, h: 60 },
  { x: 1500, z: 700, r: 360, h: 44 },
  { x: -600, z: 1400, r: 400, h: 55 },
  { x: 1900, z: -600, r: 300, h: 80 },
];

function flattenNearAirfield(x, z, h) {
  // Blend the terrain to a flat pad around each runway so landings work.
  for (const key of Object.keys(AIRFIELDS)) {
    const f = AIRFIELDS[key];
    const dx = x - f.centre.x, dz = z - f.centre.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    const flatR = 300, blendR = 480;
    if (d < blendR) {
      const t = d < flatR ? 0 : (d - flatR) / (blendR - flatR);
      const s = t * t * (3 - 2 * t);
      h = 2 + (h - 2) * s;
    }
  }
  return h;
}

export function makeHeightFunction(seed) {
  const noise = makeNoise2D(seed);
  return function heightAt(x, z) {
    let h = -14; // sea floor baseline; sea plane sits at y = 0
    for (const isl of ISLANDS) {
      const dx = (x - isl.x) / isl.r, dz = (z - isl.z) / isl.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < 4) h += isl.h * Math.exp(-d2 * 1.6);
    }
    const n = noise(x * 0.004 + 40, z * 0.004 + 40);
    h += n * 16 * Math.max(0, Math.min(1, (h + 14) / 30));
    return flattenNearAirfield(x, z, h);
  };
}

function terrainColor(h, noiseVal) {
  // Sand hugs the waterline, grass covers the islands, rock caps the peaks.
  if (h < 1.2) return [0.76, 0.70, 0.48];    // beach sand
  if (h < 55) {
    const g = 0.32 + noiseVal * 0.08;
    return [0.16 + noiseVal * 0.05, g, 0.14]; // jungle green
  }
  return [0.42, 0.38, 0.34];                  // volcanic rock
}

export function createWorld(seed) {
  const heightAt = makeHeightFunction(seed);
  const noise = makeNoise2D(seed + 7);
  const rng = mulberry32(seed + 99);
  const group = new THREE.Group();
  const size = CONFIG.worldSize;
  const half = size / 2;

  // --- Terrain mesh -------------------------------------------------------
  const SEG = 180;
  const geo = new THREE.PlaneGeometry(size, size, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    const nv = (noise(x * 0.01, z * 0.01) + 1) / 2;
    const [r, g, b] = terrainColor(h, nv);
    colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrain.name = 'terrain';
  group.add(terrain);

  // --- Sea ----------------------------------------------------------------
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 1.6, size * 1.6),
    new THREE.MeshPhongMaterial({ color: 0x1a6f8e, shininess: 90, transparent: true, opacity: 0.92 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CONFIG.seaLevel;
  sea.name = 'sea';
  group.add(sea);

  // --- Sky: gradient dome + sun + drifting clouds -------------------------
  const skyGeo = new THREE.SphereGeometry(6000, 24, 12);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x2f6fd0) },
      mid: { value: new THREE.Color(0x8ec4ee) },
      low: { value: new THREE.Color(0xf6e3c0) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 low;
      void main(){ float h = normalize(vP).y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.65, h)) : mix(low, mid, smoothstep(-0.08, 0.12, h));
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.name = 'sky';
  group.add(sky);

  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(180, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }),
  );
  sun.position.set(-2600, 1500, -4200);
  sun.lookAt(0, 0, 0);
  group.add(sun);

  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a8a8a, transparent: true, opacity: 0.85 });
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(28 + rng() * 30, 10, 8), cloudMat);
      s.position.set((rng() - 0.5) * 140, (rng() - 0.5) * 14, (rng() - 0.5) * 60);
      s.scale.y = 0.45;
      cloud.add(s);
    }
    cloud.position.set((rng() - 0.5) * 4200, 320 + rng() * 180, (rng() - 0.5) * 4200);
    cloud.userData.drift = 2 + rng() * 3;
    clouds.push(cloud);
    group.add(cloud);
  }

  // --- Trees and houses ----------------------------------------------------
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a3d24 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x1e6b2a });
  const trees = new THREE.Group();
  const treeGeo = new THREE.ConeGeometry(7, 22, 6);
  const trunkGeo = new THREE.CylinderGeometry(1.2, 1.8, 8, 6);
  const treeMesh = new THREE.InstancedMesh(treeGeo, leafMat, 320);
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, 320);
  const dummy = new THREE.Object3D();
  let placed = 0, tries = 0;
  while (placed < 320 && tries < 4000) {
    tries++;
    const x = (rng() - 0.5) * size, z = (rng() - 0.5) * size;
    const h = heightAt(x, z);
    if (h < 6 || h > 60) continue;
    // keep runways and ring corridors clear
    let nearField = false;
    for (const key of Object.keys(AIRFIELDS)) {
      const f = AIRFIELDS[key];
      if (Math.hypot(x - f.centre.x, z - f.centre.z) < 330) { nearField = true; break; }
    }
    if (nearField) continue;
    dummy.position.set(x, h + 14, z);
    dummy.scale.setScalar(0.8 + rng() * 0.9);
    dummy.updateMatrix();
    treeMesh.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(x, h + 4, z);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  treeMesh.count = placed; trunkMesh.count = placed;
  trees.add(treeMesh); trees.add(trunkMesh);
  group.add(trees);

  // Little stilt houses near the beaches, with warm roofs.
  const houseGroup = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xe8dcc0 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xb34a2e });
  for (let i = 0; i < 26; i++) {
    const x = (rng() - 0.5) * size, z = (rng() - 0.5) * size;
    const h = heightAt(x, z);
    if (h < 4 || h > 26) continue;
    const house = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 12), wallMat);
    walls.position.y = 4.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(11, 7, 4), roofMat);
    roof.position.y = 12.5; roof.rotation.y = Math.PI / 4;
    house.add(walls); house.add(roof);
    house.position.set(x, h, z);
    house.rotation.y = rng() * Math.PI;
    houseGroup.add(house);
  }
  group.add(houseGroup);

  // --- Airfields: runway, markings, lights, windsock ----------------------
  const runways = {};
  for (const key of Object.keys(AIRFIELDS)) {
    const f = AIRFIELDS[key];
    const field = new THREE.Group();
    const asphalt = new THREE.Mesh(
      new THREE.BoxGeometry(f.width, 0.6, f.length),
      new THREE.MeshLambertMaterial({ color: 0x2e2e33 }),
    );
    asphalt.position.set(f.centre.x, 2.2, f.centre.z);
    field.add(asphalt);
    // centreline dashes
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f5e0 });
    for (let d = -f.length / 2 + 20; d < f.length / 2 - 10; d += 32) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 16), dashMat);
      dash.position.set(f.centre.x, 2.6, f.centre.z + d);
      field.add(dash);
    }
    // threshold bars
    for (const s of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(f.width - 4, 0.2, 4), dashMat);
      bar.position.set(f.centre.x, 2.6, f.centre.z + s * (f.length / 2 - 12));
      field.add(bar);
    }
    // edge lights: warm dots along both sides
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffc861 });
    const lightGeo = new THREE.SphereGeometry(1.1, 8, 6);
    for (let d = -f.length / 2 + 8; d <= f.length / 2 - 8; d += 28) {
      for (const side of [-1, 1]) {
        const l = new THREE.Mesh(lightGeo, lightMat);
        l.position.set(f.centre.x + side * (f.width / 2 + 2), 3.2, f.centre.z + d);
        field.add(l);
      }
    }
    // windsock on a pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 18, 6), new THREE.MeshLambertMaterial({ color: 0xdddddd }));
    pole.position.set(f.centre.x + f.width / 2 + 14, 11, f.centre.z - f.length / 2 + 30);
    const sock = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 8), new THREE.MeshLambertMaterial({ color: 0xff7a1a }));
    sock.rotation.z = Math.PI / 2;
    sock.position.set(f.centre.x + f.width / 2 + 19, 19, f.centre.z - f.length / 2 + 30);
    field.add(pole); field.add(sock);
    field.rotation.y = f.heading;
    group.add(field);
    runways[key] = { ...f, group: field };
  }

  // --- Delivery rings -------------------------------------------------------
  const ringGroup = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(22, 1.6, 10, 40);
  const rings = [];
  group.add(ringGroup);

  return { group, heightAt, runways, clouds, ringGroup, ringGeo, rings };
}

// Build (or rebuild) the glowing ring meshes for one mission's waypoints.
export function buildRings(world, waypoints) {
  for (const old of world.rings) world.ringGroup.remove(old.mesh);
  world.rings.length = 0;
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb020 });
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.25 });
  waypoints.forEach((wp, i) => {
    const mesh = new THREE.Mesh(world.ringGeo, mat.clone());
    mesh.material.color.setHSL(0.09 + i * 0.02, 1, 0.55);
    mesh.position.set(wp.x, wp.y, wp.z);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(20, 32), innerMat);
    disc.position.copy(mesh.position);
    world.ringGroup.add(mesh);
    world.ringGroup.add(disc);
    world.rings.push({ ...wp, mesh, disc, passed: false, index: i });
  });
}
