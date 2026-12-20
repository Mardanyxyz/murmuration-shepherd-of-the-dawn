// The microlight and its cranes, drawn large in chase view: a two-tone
// weight-shift wing with battens and cables, the trike and pilot beneath,
// prop blur behind, and the flock holding its V around the wing.
import { clamp } from './seeded-rng.js';

export function aircraftScreenPos(f, W, H) {
  return {
    x: W / 2 - f.bankDeg * 1.15,
    y: H * 0.615 - f.pitch * 17 - clamp(f.vsiFpm / 90, -9, 9),
  };
}

export function drawFlock(ctx, f, W, H, time) {
  const c = aircraftScreenPos(f, W, H);
  const birds = [...f.flock.birds].filter((b) => !b.lost).sort((a, b) => b.back - a.back);
  for (const b of birds) {
    const scatterX = Math.sin(time * 2.1 + b.flap * 3) * b.scatter * 90;
    const scatterY = Math.cos(time * 1.7 + b.flap * 2) * b.scatter * 46;
    const x = c.x + b.x * 5.4 + scatterX;
    const y = c.y - 66 - b.y * 4.6 + b.back * 0.16 + scatterY;
    const size = clamp(56 - b.back * 0.24, 19, 50);
    drawCrane(ctx, x, y, size, b.flap, f.inThermal);
  }
}

function drawCrane(ctx, x, y, s, flapPhase, gliding) {
  const flap = gliding ? Math.sin(flapPhase) * 0.10 : Math.sin(flapPhase) * 0.52;
  ctx.save(); ctx.translate(x, y);
  // Wings: long white planes with black flight feathers at the tips.
  for (const side of [-1, 1]) {
    const tipX = side * s * 1.55, tipY = -flap * s * 0.95 - s * 0.08;
    ctx.fillStyle = '#f7f4ec';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * s * 0.8, tipY * 0.55 - s * 0.16, tipX, tipY);
    ctx.quadraticCurveTo(side * s * 0.75, tipY * 0.4 + s * 0.20, 0, s * 0.20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c2c34';
    ctx.beginPath();
    ctx.moveTo(side * s * 1.08, tipY * 0.78 - s * 0.05);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(side * s * 1.02, tipY * 0.72 + s * 0.17);
    ctx.closePath(); ctx.fill();
  }
  // Body, trailing legs, long neck and red-crowned head.
  ctx.fillStyle = '#fdfbf6';
  ctx.beginPath(); ctx.ellipse(0, s * 0.08, s * 0.30, s * 0.17, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#4a4238'; ctx.lineWidth = Math.max(1.2, s * 0.045); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.07, s * 0.20); ctx.lineTo(-s * 0.09, s * 0.44);
  ctx.moveTo(s * 0.07, s * 0.20); ctx.lineTo(s * 0.09, s * 0.44);
  ctx.stroke();
  ctx.strokeStyle = '#f2eee2'; ctx.lineWidth = Math.max(2, s * 0.11);
  ctx.beginPath(); ctx.moveTo(0, -s * 0.02); ctx.quadraticCurveTo(s * 0.05, -s * 0.34, s * 0.10, -s * 0.46); ctx.stroke();
  ctx.fillStyle = '#fdfbf6';
  ctx.beginPath(); ctx.arc(s * 0.11, -s * 0.48, s * 0.115, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#d63a2e';
  ctx.beginPath(); ctx.arc(s * 0.11, -s * 0.55, s * 0.06, 0, 6.29); ctx.fill();
  ctx.restore();
}

export function drawAircraft(ctx, f, W, H, time) {
  const c = aircraftScreenPos(f, W, H);
  const bankRad = (f.bankDeg * Math.PI) / 180 * 0.82;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(bankRad);
  const span = Math.min(W * 0.46, 600);

  // Propeller blur disc behind the trike, spinning with throttle.
  ctx.save(); ctx.translate(0, 26);
  ctx.fillStyle = 'rgba(30,30,36,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 52, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,235,0.35)'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = time * (14 + f.throttle * 46) + i * 2.09;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 50); ctx.stroke();
  }
  ctx.restore();

  // The wing: swept sail, sunset orange leading edge, cream panels, battens.
  const tipY = -58, noseY = -96;
  for (const side of [-1, 1]) {
    const tipX = side * span / 2;
    ctx.fillStyle = side < 0 ? '#f6ead2' : '#fbf3df';
    ctx.beginPath();
    ctx.moveTo(0, noseY);
    ctx.quadraticCurveTo(side * span * 0.30, noseY + 16, tipX, tipY);
    ctx.quadraticCurveTo(side * span * 0.30, -18, 0, -26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e86a2a';
    ctx.beginPath();
    ctx.moveTo(0, noseY);
    ctx.quadraticCurveTo(side * span * 0.30, noseY + 16, tipX, tipY);
    ctx.quadraticCurveTo(side * span * 0.30, noseY + 34, 0, noseY + 20);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,84,50,0.55)'; ctx.lineWidth = 1.6;
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      ctx.beginPath();
      ctx.moveTo(side * span * 0.5 * t, noseY + (tipY - noseY) * t + 8);
      ctx.lineTo(side * span * 0.30 * t, -24);
      ctx.stroke();
    }
    // Wingtip wand and nav light.
    ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(tipX - side * 4, tipY + 30); ctx.stroke();
    ctx.fillStyle = side < 0 ? '#ff4040' : '#35e065';
    ctx.beginPath(); ctx.arc(tipX, tipY + 2, 4.6, 0, 6.29); ctx.fill();
  }
  // Keel, kingpost and rigging cables down to the control bar.
  ctx.strokeStyle = '#3c3630'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, noseY); ctx.lineTo(0, -22); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(40,36,32,0.8)';
  for (const [x1, y1, x2, y2] of [[0, -88, -span / 2 + 8, tipY + 4], [0, -88, span / 2 - 8, tipY + 4],
    [-span / 2 + 8, tipY + 4, -34, 44], [span / 2 - 8, tipY + 4, 34, 44], [0, -26, -34, 44], [0, -26, 34, 44]]) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  // Control bar the pilot holds — it shifts with your input.
  const barX = f.bankDeg * 0.5, barY = 44 - f.pitch * 7;
  ctx.strokeStyle = '#2e2a26'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(barX - 38, barY); ctx.lineTo(barX + 38, barY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(barX - 38, barY); ctx.lineTo(0, -20); ctx.moveTo(barX + 38, barY); ctx.lineTo(0, -20); ctx.stroke();

  // Trike body, seat and pilot in a dawn-orange jacket and white helmet.
  ctx.fillStyle = '#274b63';
  ctx.beginPath();
  ctx.moveTo(-30, 58); ctx.quadraticCurveTo(-34, 8, -15, -6);
  ctx.lineTo(15, -6); ctx.quadraticCurveTo(34, 8, 30, 58);
  ctx.quadraticCurveTo(0, 72, -30, 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e86a2a';
  ctx.beginPath(); ctx.ellipse(0, 22, 21, 27, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#c6531d'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-15, 12); ctx.lineTo(barX - 30, barY - 2);
  ctx.moveTo(15, 12); ctx.lineTo(barX + 30, barY - 2); ctx.stroke();
  ctx.fillStyle = '#f4f1e8';
  ctx.beginPath(); ctx.arc(0, -16, 15.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e86a2a';
  ctx.beginPath(); ctx.arc(0, -19, 15.5, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(0, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(30,44,58,0.9)';
  ctx.beginPath(); ctx.ellipse(0, -12, 11, 6, 0, 0, 6.29); ctx.fill();

  // Gear legs and wheels (tucked fairings when up), flap hint on the sail.
  if (f.gearDown) {
    ctx.strokeStyle = '#33302c'; ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 16, 56); ctx.lineTo(side * 30, 84); ctx.stroke();
      ctx.fillStyle = '#1e1c1a';
      ctx.beginPath(); ctx.ellipse(side * 31, 90, 8, 12, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#cfd4d8';
      ctx.beginPath(); ctx.arc(side * 31, 90, 3.4, 0, 6.29); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 60); ctx.lineTo(0, 82); ctx.stroke();
    ctx.fillStyle = '#1e1c1a';
    ctx.beginPath(); ctx.ellipse(0, 87, 6, 10, 0, 0, 6.29); ctx.fill();
  } else {
    ctx.fillStyle = '#1d3a4e';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(side * 24, 62, 13, 7, side * 0.3, 0, 6.29); ctx.fill();
    }
  }
  if (f.flaps) {
    ctx.fillStyle = 'rgba(232,106,42,0.85)';
    ctx.beginPath(); ctx.moveTo(-span * 0.22, -30); ctx.lineTo(span * 0.22, -30);
    ctx.lineTo(span * 0.18, -8); ctx.lineTo(-span * 0.18, -8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
