// Lit instruments and HUD: compass ribbon, big ALT / SPD / HDG readouts,
// flock cohesion and stamina bars, fuel and wing-strain, the mission
// checklist, an objective arrow, and a three-dial panel that looks flown.
import { clamp, headingDelta } from './seeded-rng.js';
import { currentTarget, distanceTo } from './aircraft-physics.js';
import { birdsHome } from './flock-sim.js';
import { GAME_TITLE, GAME_SUBTITLE } from './config-legs.js';

export function drawHud(ctx, f, W, H, ui) {
  drawCompass(ctx, f, W);
  drawReadouts(ctx, f, W);
  drawChecklist(ctx, f, W, H);
  drawBars(ctx, f, W);
  drawObjective(ctx, f, W);
  drawPanel(ctx, f, W, H);
  if (f.messageT > 0 && f.state === 'flying') banner(ctx, f.message, W, H * 0.185, '#fff3cf');
  if (f.hawkWarning > 0) banner(ctx, 'HAWK STOOPING — CLIMB STRAIGHT!', W, 86, '#ff8a70');
  else if (f.speedKt < 36 && f.state === 'flying') banner(ctx, 'STALL — PULL IN, GAIN SPEED', W, 86, '#ff8a70');
  else if (f.fuel < 14 && f.state === 'flying') banner(ctx, 'FUEL LOW — THE STRIP IS YOUR FRIEND', W, 86, '#ffd24d');
  if (ui.paused) overlay(ctx, W, H, 'PAUSED', ['P to resume · R restart · 1/2/3 change leg']);
  if (ui.title) drawTitle(ctx, f, W, H);
  if (f.state === 'done') drawDone(ctx, f, W, H, ui);
}

function panelBox(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(16,26,38,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
}

function drawCompass(ctx, f, W) {
  const w = Math.min(520, W * 0.44), x = W / 2 - w / 2, y = 10;
  panelBox(ctx, x, y, w, 40);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 2, w - 8, 36); ctx.clip();
  ctx.textAlign = 'center';
  const base = Math.round(f.headingDeg / 10) * 10;
  for (let d = -70; d <= 70; d += 10) {
    const heading = ((base + d) % 360 + 360) % 360;
    const px = W / 2 + (base + d - f.headingDeg) * (w / 150);
    const cardinal = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading];
    ctx.fillStyle = cardinal ? '#ffd24d' : 'rgba(235,242,250,0.85)';
    ctx.font = cardinal ? 'bold 19px system-ui, sans-serif' : 'bold 13px system-ui, sans-serif';
    ctx.fillText(cardinal || String(heading / 10).padStart(2, '0'), px, y + 26);
    ctx.fillRect(px - 1, y + 31, 2, 6);
  }
  ctx.restore();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, y + 40); ctx.lineTo(W / 2 + 7, y + 40); ctx.lineTo(W / 2, y + 50); ctx.closePath(); ctx.fill();
}

function drawReadouts(ctx, f, W) {
  const items = [
    ['ALT', `${Math.round(f.altFt).toLocaleString('en-US')} FT`],
    ['SPD', `${Math.round(f.speedKt)} KT`],
    ['HDG', `${String(Math.round(f.headingDeg)).padStart(3, '0')}°`],
    ['V/S', `${f.vsiFpm >= 0 ? '+' : ''}${Math.round(f.vsiFpm / 10) * 10}`],
  ];
  items.forEach(([label, value], i) => {
    const x = 14 + i * 128, y = 10;
    if (i > 1) return; // ALT and SPD left, HDG and V/S right (below)
    panelBox(ctx, x, y, 118, 52);
    ctx.fillStyle = '#9fc6e8'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 10, y + 17);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(value, x + 10, y + 44);
  });
  items.slice(2).forEach(([label, value], i) => {
    const x = W - 14 - (2 - i) * 128 + 10, y = 10;
    panelBox(ctx, x, y, 118, 52);
    ctx.fillStyle = '#9fc6e8'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 10, y + 17);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(value, x + 10, y + 44);
  });
}

function drawChecklist(ctx, f, W, H) {
  const x = 14, y = H - 148;
  panelBox(ctx, x, y, 238, 134, 0.55);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd24d'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(f.leg.name.toUpperCase(), x + 12, y + 22);
  ctx.font = '13.5px system-ui, sans-serif';
  const rows = [
    [`Thermals gathered ${f.ringIndex}/${f.course.rings.length}`, f.ringIndex >= f.course.rings.length],
    [`Cranes with you ${birdsHome(f.flock)}/${f.leg.flock}`, birdsHome(f.flock) === f.leg.flock],
    [`Gear ${f.gearDown ? 'DOWN' : 'up'} · Flaps ${f.flaps ? 'OUT' : 'in'}`, f.gearDown],
    [`Score ${f.score.toLocaleString('en-US')}`, false],
  ];
  rows.forEach(([text, done], i) => {
    ctx.fillStyle = done ? '#9fe8a8' : '#e8f0f8';
    ctx.fillText(`${done ? '✓' : '·'} ${text}`, x + 12, y + 48 + i * 22);
  });
}

function drawBars(ctx, f, W) {
  const x = W - 252, y = 74;
  panelBox(ctx, x, y, 238, 118, 0.55);
  const bars = [
    ['FLOCK COHESION', f.flock.cohesion, f.flock.cohesion > 55 ? '#7fe08a' : f.flock.cohesion > 30 ? '#ffd24d' : '#ff6a4d'],
    ['FLOCK STAMINA', f.flock.stamina, '#8ad0e8'],
    ['FUEL', f.fuel, f.fuel > 25 ? '#ffb84d' : '#ff6a4d'],
    ['WING STRAIN', f.strain, f.strain > 65 ? '#ff6a4d' : '#c8b8e8'],
  ];
  ctx.textAlign = 'left';
  bars.forEach(([label, value, colour], i) => {
    const by = y + 12 + i * 27;
    ctx.fillStyle = '#dfeaf4'; ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, x + 12, by + 9);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x + 12, by + 13, 214, 8, 4); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(x + 12, by + 13, 214 * clamp(value, 0, 100) / 100, 8, 4); ctx.fill();
  });
}

function drawObjective(ctx, f, W) {
  if (f.state !== 'flying') return;
  const t = currentTarget(f);
  const dist = distanceTo(f, t);
  const bearing = Math.atan2(t.x - f.x, t.z - f.z) * 180 / Math.PI;
  const rel = headingDelta(bearing, f.headingDeg);
  const label = `${t.label} · ${dist >= 1000 ? (dist / 1000).toFixed(1) + ' KM' : Math.round(dist) + ' M'}${t.kind === 'thermal' ? ` · ${t.altFt} FT` : ''}`;
  ctx.font = 'bold 16px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 74;
  const x = W / 2 - w / 2, y = 58;
  panelBox(ctx, x, y, w, 34, 0.66);
  ctx.save(); ctx.translate(x + 24, y + 17); ctx.rotate(rel * Math.PI / 180);
  ctx.fillStyle = '#ffd24d';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 3); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 42, y + 22);
  if (f.inThermal) {
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('IN THE THERMAL — GLIDE, LET THEM REST', W / 2, y + 56);
  }
}

function drawPanel(ctx, f, W, H) {
  const w = 430, h = 58, x = W / 2 - w / 2, y = H - h - 8;
  panelBox(ctx, x, y, w, h, 0.78);
  const dials = [
    ['ALT', clamp(f.altFt / 3000, 0, 1), `${Math.round(f.altFt)}`],
    ['SPD', clamp(f.speedKt / 110, 0, 1), `${Math.round(f.speedKt)}`],
    ['THR', f.throttle, `${Math.round(f.throttle * 100)}%`],
  ];
  dials.forEach(([label, frac, value], i) => {
    const cx = x + 72 + i * 118, cy = y + h / 2;
    ctx.fillStyle = '#0d1622'; ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2; ctx.stroke();
    for (let tick = 0; tick <= 4; tick++) {
      const a = Math.PI * 0.75 + tick * Math.PI * 0.375;
      ctx.strokeStyle = 'rgba(255,240,210,0.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); ctx.stroke();
    ctx.fillStyle = '#fff3cf'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 15);
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(value, cx, cy - 9);
  });
  ctx.fillStyle = f.gearDown ? '#7fe08a' : 'rgba(255,255,255,0.35)';
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('GEAR', x + w - 34, y + 24);
  ctx.fillStyle = f.flaps ? '#7fe08a' : 'rgba(255,255,255,0.35)';
  ctx.fillText('FLAP', x + w - 34, y + 44);
}

function banner(ctx, text, W, y, colour) {
  ctx.font = 'bold 17px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 36;
  panelBox(ctx, W / 2 - w / 2, y - 22, w, 34, 0.6);
  ctx.fillStyle = colour; ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, y);
}

function overlay(ctx, W, H, title, lines) {
  ctx.fillStyle = 'rgba(10,18,30,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui, sans-serif'; ctx.fillText(title, W / 2, H * 0.42);
  ctx.font = '17px system-ui, sans-serif'; ctx.fillStyle = '#e8f0f8';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H * 0.42 + 38 + i * 26));
}

function drawTitle(ctx, f, W, H) {
  ctx.fillStyle = 'rgba(12,20,36,0.34)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6dc'; ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(GAME_TITLE, W / 2, H * 0.30);
  ctx.fillStyle = '#ffd9a0'; ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText(GAME_SUBTITLE, W / 2, H * 0.30 + 36);
  ctx.fillStyle = '#f2f6fa'; ctx.font = '16.5px system-ui, sans-serif';
  ctx.fillText('Lead the cranes through the dawn thermals. Fly smooth — they follow your wing, not your wishes.', W / 2, H * 0.30 + 70);
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = '#ffd24d';
  ctx.fillText('ENTER or click to fly · W/S climb & descend · A/D bank · Shift throttle · Space whoop · G gear', W / 2, H * 0.30 + 102);
}

function drawDone(ctx, f, W, H, ui) {
  overlay(ctx, W, H, ui.stars ? '★'.repeat(ui.stars) + '☆'.repeat(3 - ui.stars) : 'DOWN', []);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f2f6fa'; ctx.font = '17px system-ui, sans-serif';
  wrapText(ctx, f.outcome, W / 2, H * 0.42 + 44, W * 0.72, 24);
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = '#ffd24d';
  ctx.fillText(`Score ${f.score.toLocaleString('en-US')} · Cranes home ${birdsHome(f.flock)}/${f.leg.flock} · Cohesion ${Math.round(f.flock.cohesion)}%`, W / 2, H * 0.42 + 118);
  ctx.font = '15.5px system-ui, sans-serif'; ctx.fillStyle = '#dfeaf4';
  ctx.fillText('R fly this leg again · 1 / 2 / 3 choose a leg', W / 2, H * 0.42 + 148);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      ctx.fillText(line, x, yy); line = ''; yy += lineHeight;
    }
    line += word + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
}
