// The delta course: thermal columns to thread, hawk territories, the
// meadow strip at the end, and the terrain height the renderer shares.
import { makeRng, rngRange, hash2, clamp } from './seeded-rng.js';

// World units are metres. x east, z north, altitude in feet on the HUD.
export function buildCourse(leg, seed) {
  const rng = makeRng(seed * 7919 + leg.rings * 131);
  const rings = [];
  let x = 0, z = 900;
  for (let i = 0; i < leg.rings; i++) {
    z += rngRange(rng, 950, 1250);
    x = clamp(x + rngRange(rng, -620, 620), -1500, 1500);
    rings.push({
      x, z, altFt: Math.round(rngRange(rng, 850, 1750)),
      radiusM: 150, taken: false, id: i,
    });
  }
  const hawks = [];
  for (let i = 0; i < leg.hawks; i++) {
    const near = rings[Math.min(rings.length - 1, 1 + i * 2)];
    hawks.push({
      x: near.x + rngRange(rng, -420, 420), z: near.z + rngRange(rng, -260, 260),
      altFt: near.altFt + rngRange(rng, 260, 520), phase: rng() * 6.28,
      state: 'circle', stoopT: 0, cooldown: rngRange(rng, 6, 14),
    });
  }
  const strip = {
    x: clamp(x + rngRange(rng, -300, 300), -1200, 1200),
    z: z + 1500, headingDeg: 0, lengthM: 620, widthM: 46,
  };
  return { rings, hawks, strip, windFromDeg: 250 + leg.windKt * 3, windKt: leg.windKt };
}

// Gentle delta: flat reed beds and fields near the course line, low hills
// rising to the east and west so the horizon always has a silhouette.
export function terrainHeightFt(x, z) {
  const side = Math.max(0, (Math.abs(x) - 2100) / 1400);
  const hills = side * side * 640 * (0.65 + 0.35 * Math.sin(z / 900 + x / 1700));
  const undulation = 26 * Math.sin(x / 640) * Math.cos(z / 780);
  return Math.max(0, hills + undulation);
}

// A winding river the course roughly follows; the renderer draws it and
// the cranes use it as their road south.
export function riverCentreX(z) {
  return 520 * Math.sin(z / 2100) + 240 * Math.sin(z / 760 + 1.7);
}

export function fieldTone(gx, gz) {
  // Patchwork of paddy, reed, pasture and ploughed earth, stable per cell.
  const h = hash2(gx, gz);
  if (h < 0.30) return '#7fa653';
  if (h < 0.52) return '#a9b95e';
  if (h < 0.70) return '#5d8a4c';
  if (h < 0.84) return '#c2a15c';
  if (h < 0.93) return '#8a6b45';
  return '#6f9a8a';
}
