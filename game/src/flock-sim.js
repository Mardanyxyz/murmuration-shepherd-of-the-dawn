// The crane flock: each bird holds a slot in a loose V behind your wing,
// lags through turns, flaps harder when it falls behind, and scatters when
// you fly roughly. Cohesion is the score the whole game turns on.
import { clamp, lerp } from './seeded-rng.js';
import { TUNING } from './config-legs.js';

export function makeFlock(count) {
  const birds = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const rank = Math.floor(i / 2) + 1;
    birds.push({
      slotX: side * rank * 9.5, slotBack: rank * 15, slotUp: rank * 2.6,
      x: side * rank * 9.5, y: rank * 2.6, back: rank * 15,
      flap: i * 0.7, scatter: 0, stamina: 100, lost: false,
    });
  }
  return { birds, cohesion: 92, stamina: 100, regroupCalls: 0 };
}

// Smooth flying feeds cohesion; hard bank, speed outside the comfort band
// and hawk stoops drain it. Returns events for sound and banners.
export function stepFlock(flock, flight, dt, events) {
  const [lo, hi] = TUNING.flockComfortKt;
  const speedStress = flight.speedKt < lo ? (lo - flight.speedKt) / lo
    : flight.speedKt > hi ? (flight.speedKt - hi) / hi : 0;
  const bankStress = Math.max(0, (Math.abs(flight.bankDeg) - 26) / 26);
  const pitchStress = Math.max(0, (Math.abs(flight.vsiFpm) - 1100) / 900);
  const stress = clamp(speedStress * 1.4 + bankStress + pitchStress * 0.6, 0, 1.6);
  const before = flock.cohesion;
  flock.cohesion = clamp(flock.cohesion + (stress < 0.08 ? 3.2 : -4.4 * stress) * dt, 0, 100);
  flock.stamina = clamp(flock.stamina - (flight.speedKt > hi ? 1.5 : -0.55) * dt, 0, 100);
  if (before >= 35 && flock.cohesion < 35) events.push('flock-scattering');
  if (before < 70 && flock.cohesion >= 70) events.push('flock-settled');

  for (const b of flock.birds) {
    if (b.lost) continue;
    // Birds cut corners: the slot swings wide in a bank and lags in a climb.
    const swing = -flight.bankDeg * 0.55 * (b.slotBack / 60);
    const targetX = b.slotX + swing + Math.sin(flight.time * 0.9 + b.flap) * 2.4;
    const targetY = b.slotUp - flight.vsiFpm / 420 + Math.cos(flight.time * 1.1 + b.flap) * 1.6;
    const ease = clamp(dt * (1.5 - stress * 0.55), 0, 1);
    b.x = lerp(b.x, targetX, ease);
    b.y = lerp(b.y, targetY, ease);
    b.back = lerp(b.back, b.slotBack + stress * 26, ease * 0.7);
    b.scatter = clamp(b.scatter + (stress > 0.55 ? dt * 0.5 : -dt * 0.35), 0, 1);
    b.flap += dt * (flight.inThermal ? 1.6 : 6.2 + stress * 5);
    b.stamina = flock.stamina;
    if (flock.cohesion <= 2 && b.slotBack > 90) { b.lost = true; events.push('bird-lost'); }
  }
  return stress;
}

export function scatterFlock(flock, amount) {
  flock.cohesion = clamp(flock.cohesion - amount, 0, 100);
  for (const b of flock.birds) b.scatter = clamp(b.scatter + amount / 60, 0, 1);
}

// The whoop call: cranes answer and close up, but each call tires them.
export function whoopCall(flock) {
  if (flock.stamina < 12) return false;
  flock.stamina -= 12;
  flock.regroupCalls += 1;
  flock.cohesion = clamp(flock.cohesion + 16, 0, 100);
  for (const b of flock.birds) b.scatter = clamp(b.scatter - 0.45, 0, 1);
  return true;
}

export function birdsHome(flock) {
  return flock.birds.filter((b) => !b.lost).length;
}
