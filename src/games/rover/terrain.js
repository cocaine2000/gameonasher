// Moon terrain shared by physics and graphics. It's built from a fixed seed,
// so every player's computer makes exactly the same landscape without sending it.

export const ARENA_R = 55;  // the fighting area; outside it the ground rises into a crater wall
export const WORLD_SIZE = 190;

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// smooth "value noise": random heights on a grid, blended smoothly between grid points
function hash(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

const rand = mulberry32(20261127);
export const CRATERS = [];
for (let i = 0; i < 26; i++) {
  const r = i < 6 ? 6 + rand() * 6 : 1.5 + rand() * 3.5;
  const dist = 8 + rand() * (ARENA_R + 15);
  const a = rand() * Math.PI * 2;
  CRATERS.push({ x: Math.cos(a) * dist, z: Math.sin(a) * dist, r, depth: r * (0.18 + rand() * 0.12) });
}

export function heightAt(x, z) {
  let h = 0;
  h += (noise(x * 0.025, z * 0.025) - 0.5) * 5;
  h += (noise(x * 0.08 + 31, z * 0.08 + 17) - 0.5) * 1.4;
  h += (noise(x * 0.3 + 5, z * 0.3 + 9) - 0.5) * 0.25;
  for (const c of CRATERS) {
    const dx = x - c.x, dz = z - c.z;
    const d = Math.sqrt(dx * dx + dz * dz) / c.r;
    if (d < 1) h -= c.depth * (1 - d * d);               // bowl
    else if (d < 1.5) h += c.depth * 0.35 * (1 - (d - 1) / 0.5) ** 2; // raised rim
  }
  // the big crater wall around the arena keeps rovers in
  const R = Math.sqrt(x * x + z * z);
  if (R > ARENA_R) h += (R - ARENA_R) ** 2 * 0.09;
  // flatten the very middle a little so the start is fair
  return h;
}

export function normalAt(x, z, out) {
  const e = 0.6;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  out.set(-hx, 2 * e, -hz).normalize();
  return out;
}
