// Chase-view renderer for the delta at dawn: patchwork fields, a winding
// river, reed beds, hill silhouettes, thermal columns, hawks and the
// meadow strip — one warm style, projected from the pilot's heading.
import { clamp, hash2, headingDelta } from './seeded-rng.js';
import { riverCentreX, fieldTone, terrainHeightFt } from './course-world.js';

export function makeProjector(f, W, H) {
  const rad = (f.headingDeg * Math.PI) / 180;
  const sin = Math.sin(rad), cos = Math.cos(rad);
  const horizon = H * 0.40 + f.pitch * 26 + clamp(f.vsiFpm / 60, -14, 14);
  const focal = W * 0.92;
  return function project(x, z, altFt) {
    const dx = x - f.x, dz = z - f.z;
    const forward = dx * sin + dz * cos;
    const right = dx * cos - dz * sin;
    const upM = ((altFt ?? 0) - f.altFt) * 0.3048;
    if (forward < 12) return null;
    const scale = focal / forward;
    return { x: W / 2 + right * scale, y: horizon - upM * scale, scale, forward };
  };
}

const SKIES = {
  dawn: ['#2e4a7a', '#7d7fb8', '#e8907c', '#ffd9a0'],
  morning: ['#3a6ea8', '#7fb2d9', '#cfe3d8', '#fff3cf'],
  golden: ['#4a4a86', '#b06a8a', '#f2996b', '#ffe3a3'],
};

export function drawWorld(ctx, f, W, H, time) {
  const project = makeProjector(f, W, H);
  const sky = SKIES[f.leg.sky] || SKIES.dawn;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.forEach((c, i) => grad.addColorStop(i / (sky.length - 1), c));
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  // Sun low in the east: it swings across the sky as you turn.
  const sunBearing = headingDelta(96, f.headingDeg);
  if (Math.abs(sunBearing) < 85) {
    const sx = W / 2 + (sunBearing / 60) * W * 0.5, sy = H * 0.34;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,196,120,0.55)');
    glow.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(sx, sy, 21, 0, 6.29); ctx.fill();
  }
  drawClouds(ctx, f, W, H, time);
  drawHills(ctx, f, W, H);
  drawGround(ctx, f, W, H, project);
  drawRiver(ctx, f, project);
  drawTrees(ctx, f, project);
  drawStrip(ctx, f, project, time);
  drawThermals(ctx, f, project, time);
  drawHawks(ctx, f, project, time);
  return project;
}

function drawClouds(ctx, f, W, H, time) {
  ctx.fillStyle = 'rgba(255,225,205,0.5)';
  for (let i = 0; i < 9; i++) {
    const drift = ((hash2(i, 41) * 1600 + time * 4 - f.headingDeg * 3) % (W + 420)) - 210;
    const y = 26 + hash2(i, 7) * H * 0.2, w = 130 + hash2(i, 13) * 220;
    ctx.beginPath();
    ctx.ellipse(drift, y, w, 13 + hash2(i, 3) * 10, 0, 0, 6.29);
    ctx.ellipse(drift + w * 0.4, y + 7, w * 0.6, 10, 0, 0, 6.29);
    ctx.fill();
  }
}

function drawHills(ctx, f, W, H) {
  for (const [amp, colour, base] of [[64, 'rgba(84,96,140,0.55)', 0.415], [40, 'rgba(64,92,86,0.75)', 0.435]]) {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, H * base + amp);
    for (let x = 0; x <= W; x += 32) {
      const world = x / W * 4 + f.headingDeg / 28;
      const y = H * base + amp * 0.4 - Math.abs(Math.sin(world * 1.7)) * amp - Math.sin(world * 4.3) * 9;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.5); ctx.lineTo(0, H * 0.5); ctx.closePath(); ctx.fill();
  }
}

function drawGround(ctx, f, W, H, project) {
  // Base wash first so no sky ever shows below the horizon.
  ctx.fillStyle = '#74975a'; ctx.fillRect(0, H * 0.40, W, H * 0.60);
  const cell = 340, polys = [];
  const gx0 = Math.floor((f.x - 2600) / cell), gx1 = Math.floor((f.x + 2600) / cell);
  const gz0 = Math.floor((f.z - 400) / cell), gz1 = Math.floor((f.z + 5200) / cell);
  for (let gz = gz0; gz <= gz1; gz++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const x0 = gx * cell, z0 = gz * cell;
      const pts = [[x0, z0], [x0 + cell, z0], [x0 + cell, z0 + cell], [x0, z0 + cell]]
        .map(([x, z]) => project(x, z, terrainHeightFt(x, z)));
      if (pts.some((p) => !p)) continue;
      const forward = pts.reduce((s, p) => s + p.forward, 0) / 4;
      if (forward > 5600) continue;
      polys.push({ pts, forward, tone: fieldTone(gx, gz) });
    }
  }
  polys.sort((a, b) => b.forward - a.forward);
  for (const p of polys) {
    ctx.fillStyle = p.tone;
    ctx.beginPath();
    p.pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(52,74,44,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  }
}

function drawRiver(ctx, f, project) {
  const left = [], right = [];
  for (let dz = 60; dz <= 5200; dz += 170) {
    const z = f.z + dz, cx = riverCentreX(z), w = 105;
    const a = project(cx - w, z, 0), b = project(cx + w, z, 0);
    if (a && b) { left.push(a); right.unshift(b); }
  }
  if (left.length < 2) return;
  ctx.fillStyle = 'rgba(96,164,196,0.92)';
  ctx.beginPath();
  left.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  right.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,180,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath();
  left.forEach((p, i) => { const q = right[right.length - 1 - i]; if (q) { const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2; i ? ctx.lineTo(mx, my) : ctx.moveTo(mx, my); } });
  ctx.stroke();
}

function drawTrees(ctx, f, project) {
  const step = 210;
  for (let gz = Math.floor(f.z / step); gz < Math.floor((f.z + 3600) / step); gz++) {
    for (let gx = Math.floor((f.x - 2200) / step); gx < Math.floor((f.x + 2200) / step); gx++) {
      if (hash2(gx, gz) < 0.62) continue;
      const x = gx * step + hash2(gx, gz + 9) * 120, z = gz * step + hash2(gx + 4, gz) * 120;
      if (Math.abs(x - riverCentreX(z)) < 150) continue;
      const base = project(x, z, terrainHeightFt(x, z));
      if (!base || base.forward > 3600) continue;
      const h = clamp(26 * base.scale, 2, 46);
      ctx.fillStyle = hash2(gx + 2, gz) > 0.5 ? '#3f6b3a' : '#4d7d42';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - h);
      ctx.lineTo(base.x - h * 0.32, base.y);
      ctx.lineTo(base.x + h * 0.32, base.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawStrip(ctx, f, project, time) {
  const s = f.course.strip;
  const corners = [[-s.widthM / 2, -s.lengthM / 2], [s.widthM / 2, -s.lengthM / 2],
    [s.widthM / 2, s.lengthM / 2], [-s.widthM / 2, s.lengthM / 2]]
    .map(([dx, dz]) => project(s.x + dx, s.z + dz, 0));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#b7a06b';
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 2; ctx.stroke();
  // Threshold bars and centreline dashes, the classic read from final.
  for (let i = 0; i < 9; i++) {
    const z = s.z - s.lengthM / 2 + 36 + i * 66;
    const a = project(s.x - (i === 0 ? s.widthM / 2 : 3), z, 0);
    const b = project(s.x + (i === 0 ? s.widthM / 2 : 3), z, 0);
    if (a && b) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = clamp(5 * a.scale, 1, 7); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  // Edge markers blink amber so the strip reads from a mile out.
  for (let i = 0; i <= 6; i++) {
    const z = s.z - s.lengthM / 2 + i * (s.lengthM / 6);
    for (const side of [-1, 1]) {
      const p = project(s.x + side * (s.widthM / 2 + 6), z, 12);
      if (!p) continue;
      ctx.fillStyle = Math.sin(time * 4 + i) > 0 ? '#ffb84d' : '#c46a1e';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(4.5 * p.scale, 1.4, 6), 0, 6.29); ctx.fill();
    }
  }
}

function drawThermals(ctx, f, project, time) {
  f.course.rings.forEach((ring, idx) => {
    const centre = project(ring.x, ring.z, ring.altFt);
    if (!centre || centre.forward > 6000) return;
    const next = idx === f.ringIndex;
    const rx = clamp(ring.radiusM * centre.scale, 5, 248);
    const ry = rx * 0.34;
    // The rising column itself: a translucent gold shaft to the ground.
    const foot = project(ring.x, ring.z, 0);
    if (foot && next) {
      const shaft = ctx.createLinearGradient(0, centre.y, 0, foot.y);
      shaft.addColorStop(0, 'rgba(255,205,92,0.34)');
      shaft.addColorStop(1, 'rgba(255,205,92,0.02)');
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(centre.x - rx * 0.8, centre.y); ctx.lineTo(centre.x + rx * 0.8, centre.y);
      ctx.lineTo(foot.x + rx * 0.25, foot.y); ctx.lineTo(foot.x - rx * 0.25, foot.y);
      ctx.closePath(); ctx.fill();
      // Motes spiralling up the column.
      ctx.fillStyle = 'rgba(255,236,170,0.9)';
      for (let i = 0; i < 14; i++) {
        const t = (time * 0.14 + i / 14) % 1;
        const mx = centre.x + Math.sin(t * 12 + i) * rx * 0.55;
        const my = foot.y + (centre.y - foot.y) * t;
        ctx.beginPath(); ctx.arc(mx, my, 1.6 + t * 2.2, 0, 6.29); ctx.fill();
      }
    }
    ctx.strokeStyle = ring.taken ? 'rgba(140,230,160,0.65)' : next ? '#ffd24d' : 'rgba(255,210,110,0.55)';
    ctx.lineWidth = next ? clamp(7 * centre.scale, 2.4, 9) : 2.4;
    ctx.beginPath(); ctx.ellipse(centre.x, centre.y, rx, ry, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,240,0.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(centre.x, centre.y, rx * 0.86, ry * 0.86, 0, 0, 6.29); ctx.stroke();
    if (next && centre.forward < 3400) {
      ctx.fillStyle = '#fff3cf'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`THERMAL ${idx + 1} · ${ring.altFt} FT`, centre.x, centre.y - ry - 12);
    }
  });
}

function drawHawks(ctx, f, project, time) {
  for (const h of f.course.hawks) {
    const p = project(h.x, h.z, h.altFt);
    if (!p || p.forward > 3200) continue;
    const s = clamp(16 * p.scale, 4, 42);
    const flap = Math.sin(time * 7 + h.phase) * 0.35;
    ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = clamp(s * 0.16, 1.4, 5); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap * s);
    ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.22, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.22, p.x + s, p.y - flap * s);
    ctx.stroke();
    if (h.state === 'stoop') {
      ctx.fillStyle = '#ff5a3c'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('HAWK!', p.x, p.y - s - 8);
    }
  }
}
