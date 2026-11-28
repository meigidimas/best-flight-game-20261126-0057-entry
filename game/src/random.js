// random.js — deterministic randomness for Merpati Express.
// One clear job: a seeded generator and smooth value noise, so the
// islands, trees and clouds are identical on every machine and every run.

// mulberry32: small, fast, good enough for terrain decoration.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 2D value noise on a fixed grid, with a couple of octaves.
export function makeNoise2D(seed) {
  const rand = mulberry32(seed);
  const size = 256;
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  const at = (ix, iz) => grid[((iz % size) + size) % size * size + ((ix % size) + size) % size];
  const smooth = (t) => t * t * (3 - 2 * t);
  function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const a = at(ix, iz), b = at(ix + 1, iz), c = at(ix, iz + 1), d = at(ix + 1, iz + 1);
    const u = smooth(fx), v = smooth(fz);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  return function fbm(x, z) {
    // Two octaves: broad hills plus finer detail.
    return noise(x, z) * 0.65 + noise(x * 2.7 + 13.1, z * 2.7 + 7.7) * 0.35;
  };
}

// Pick n items from an array without replacement, using the given rng.
export function pickSome(rng, arr, n) {
  const copy = arr.slice();
  const out = [];
  while (copy.length && out.length < n) {
    out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  }
  return out;
}
