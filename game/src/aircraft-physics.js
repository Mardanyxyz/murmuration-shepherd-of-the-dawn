// Weight-shift microlight flight model: pure and deterministic, so the
// Node test suite flies the exact code the browser flies. Push the bar out
// to climb and slow, pull in to descend and speed up, shift sideways to bank.
import { clamp, wrapHeading, headingDelta } from './seeded-rng.js';
import { TUNING } from './config-legs.js';
import { terrainHeightFt } from './course-world.js';
import { makeFlock, stepFlock, scatterFlock, whoopCall, birdsHome } from './flock-sim.js';

export function createFlight(leg, course) {
  return {
    x: 0, z: 0, altFt: 950, headingDeg: 0, bankDeg: 0, pitch: 0,
    speedKt: 58, vsiFpm: 0, throttle: 0.55, fuel: leg.fuel,
    gearDown: false, flaps: false, strain: 0, time: 0,
    ringIndex: 0, score: 0, combo: 0, inThermal: false,
    state: 'flying', outcome: '', message: leg.brief, messageT: 6,
    flock: makeFlock(leg.flock), course, leg,
    touchdown: null, hawkWarning: 0,
  };
}

export function currentTarget(f) {
  if (f.ringIndex < f.course.rings.length) {
    const r = f.course.rings[f.ringIndex];
    return { kind: 'thermal', x: r.x, z: r.z, altFt: r.altFt, label: `THERMAL ${f.ringIndex + 1}/${f.course.rings.length}` };
  }
  const s = f.course.strip;
  return { kind: 'strip', x: s.x, z: s.z, altFt: 0, label: 'MEADOW STRIP — LAND' };
}

export function distanceTo(f, t) {
  return Math.hypot(t.x - f.x, t.z - f.z);
}

// input: {bank -1..1, pitch -1..1 (1 = push out / climb), throttleDelta, whoop}
export function stepFlight(f, input, dt) {
  const events = [];
  if (f.state !== 'flying') return events;
  f.time += dt;
  f.messageT = Math.max(0, f.messageT - dt);
  f.hawkWarning = Math.max(0, f.hawkWarning - dt);

  // Controls answer at every speed, but the bar gets heavy when slow.
  const authority = clamp(f.speedKt / TUNING.cruiseSpeedKt, 0.45, 1.15);
  const targetBank = clamp(input.bank, -1, 1) * TUNING.maxBankDeg * authority;
  f.bankDeg += clamp(targetBank - f.bankDeg, -70 * dt, 70 * dt);
  f.pitch += clamp(clamp(input.pitch, -1, 1) - f.pitch, -2.2 * dt, 2.2 * dt);
  f.throttle = clamp(f.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  if (input.whoop) {
    if (whoopCall(f.flock)) { events.push('whoop'); say(f, 'Whoop! The cranes close up behind your wing.'); }
    else say(f, 'The flock is too tired to answer. Let them glide.');
  }

  // Energy: throttle and pitch trade height for speed, drag and flaps bleed it.
  const thrust = f.throttle * 17 - 8.5;
  const gravity = -f.pitch * 4.5;
  const drag = (f.speedKt - 52) * 0.16 + (f.flaps ? 3.2 : 0) + (f.gearDown ? 1.1 : 0);
  f.speedKt = clamp(f.speedKt + (thrust + gravity - drag) * dt, 18, TUNING.maxSpeedKt + 14);
  const stalled = f.speedKt < TUNING.stallSpeedKt;
  const climb = f.pitch * TUNING.climbFpm + (f.throttle - 0.42) * 620
    - Math.abs(f.bankDeg) * 7.5 - (f.flaps ? 120 : 0);

  // Thermals: inside the column the air itself carries you and the flock up.
  const target = currentTarget(f);
  const ring = f.course.rings[f.ringIndex];
  f.inThermal = false;
  if (ring) {
    const d = Math.hypot(ring.x - f.x, ring.z - f.z);
    if (d < ring.radiusM && Math.abs(f.altFt - ring.altFt) < 620) f.inThermal = true;
    if (d < ring.radiusM * 0.72 && Math.abs(f.altFt - ring.altFt) < 330) {
      ring.taken = true; f.ringIndex += 1; f.combo += 1;
      const smooth = Math.round(f.flock.cohesion);
      const gained = 400 + smooth * 4 + f.combo * 60;
      f.score += gained;
      events.push('thermal');
      say(f, `Thermal threaded with the flock intact — +${gained}. ${f.ringIndex}/${f.course.rings.length} gathered.`);
    }
  }
  f.vsiFpm = stalled ? -1450 : climb + (f.inThermal ? TUNING.thermalLiftFpm : 0);
  if (stalled) events.push('stall');

  // Turn, wind drift and forward motion.
  const turn = (f.bankDeg / TUNING.maxBankDeg) * TUNING.turnRateAtFullBank * authority;
  f.headingDeg = wrapHeading(f.headingDeg + turn * dt);
  const rad = (f.headingDeg * Math.PI) / 180;
  const windRad = (f.course.windFromDeg * Math.PI) / 180;
  const speedMs = f.speedKt * 0.514;
  f.x += (Math.sin(rad) * speedMs - Math.sin(windRad) * f.course.windKt * 0.514) * dt;
  f.z += (Math.cos(rad) * speedMs - Math.cos(windRad) * f.course.windKt * 0.514) * dt;
  f.altFt += (f.vsiFpm / 60) * dt;

  // Fuel and wing strain turn the sortie into decisions.
  f.fuel = Math.max(0, f.fuel - (0.03 + f.throttle * TUNING.fuelBurnPerSec) * dt);
  if (f.fuel <= 0) { f.throttle = 0; events.push('fuel-empty'); }
  const load = Math.abs(f.bankDeg) / TUNING.maxBankDeg * (f.speedKt / 80);
  f.strain = clamp(f.strain + (load > 0.82 ? (load - 0.82) * 55 : -6) * dt, 0, TUNING.strainLimit);
  if (f.strain >= TUNING.strainLimit) return finish(f, events, 'The wing folded under the load. The cranes circle, leaderless.');

  stepHawks(f, dt, events);
  const stress = stepFlock(f.flock, f, dt, events);
  if (events.includes('flock-scattering')) say(f, 'The flock is scattering — ease the bank, settle the speed.');
  if (events.includes('bird-lost')) say(f, 'A crane has dropped away and turned for the reed beds.');
  if (f.flock.cohesion <= 0) return finish(f, events, 'The flock broke and scattered to the marsh. Nobody follows you now.');

  // Ground contact: the meadow strip, or anywhere else the hard way.
  const groundFt = terrainHeightFt(f.x, f.z);
  if (f.altFt <= groundFt + 6) {
    f.altFt = groundFt + 6;
    return touchdown(f, events, stress);
  }
  if (f.altFt > 5200) { f.altFt = 5200; say(f, 'Thin, cold air — the cranes labour. Come back down.'); }
  return events;
}

function stepHawks(f, dt, events) {
  for (const h of f.course.hawks) {
    h.phase += dt * 0.5;
    h.cooldown -= dt;
    const d = Math.hypot(h.x - f.x, h.z - f.z);
    if (h.state === 'circle') {
      h.x += Math.cos(h.phase) * 14 * dt;
      h.z += Math.sin(h.phase) * 14 * dt;
      if (d < 520 && h.cooldown <= 0 && f.flock.cohesion > 25) {
        h.state = 'stoop'; h.stoopT = 0; f.hawkWarning = 3;
        events.push('hawk-stoop');
        say(f, 'HAWK STOOPING at the flock — climb straight, do not wrench the bar!');
      }
    } else if (h.state === 'stoop') {
      h.stoopT += dt;
      h.x += clamp(f.x - h.x, -1, 1) * 46 * dt;
      h.z += clamp(f.z - h.z, -1, 1) * 46 * dt;
      h.altFt += clamp(f.altFt - h.altFt, -1, 1) * 300 * dt;
      if (h.stoopT > 2.6) {
        h.state = 'circle'; h.cooldown = 16; h.altFt += 420;
        const climbed = f.vsiFpm > 350;
        scatterFlock(f.flock, climbed ? 5 : 28);
        events.push(climbed ? 'hawk-evaded' : 'hawk-hit');
        say(f, climbed ? 'You climbed through it — the hawk breaks away, flock holding.'
          : 'The hawk cut through the formation. Cranes everywhere!');
      }
    }
  }
}

export function gradeTouchdown(f) {
  const s = f.course.strip;
  const along = f.z - (s.z - s.lengthM / 2);
  const across = Math.abs(f.x - s.x);
  const onStrip = along > -40 && along < s.lengthM && across < s.widthM / 2 + 14;
  const aligned = Math.abs(headingDelta(f.headingDeg, s.headingDeg)) < 26;
  if (!onStrip) return { grade: 'off-strip', label: 'Down in the marsh grass, away from the strip.' };
  if (!f.gearDown) return { grade: 'belly', label: 'Belly landing on the meadow — the trike slews to a stop.' };
  if (f.speedKt > 68) return { grade: 'too-fast', label: 'Too fast — you bounce the length of the strip and nose into the reeds.' };
  if (f.vsiFpm < -620) return { grade: 'hard', label: 'A heavy arrival. The gear groans, the cranes flare around you.' };
  if (!aligned) return { grade: 'crosswind', label: 'Down across the strip, crabbing hard. Ugly, but down.' };
  if (f.speedKt <= 52 && f.vsiFpm >= -330) return { grade: 'feather', label: 'Feather landing. The cranes settle in a white arc around you.' };
  return { grade: 'firm', label: 'Firm, honest landing on the meadow strip.' };
}

function touchdown(f, events, stress) {
  const t = gradeTouchdown(f);
  f.touchdown = t;
  const home = birdsHome(f.flock);
  const allThermals = f.ringIndex >= f.course.rings.length;
  const landingPoints = { feather: 900, firm: 650, crosswind: 420, hard: 300, belly: 180, 'too-fast': 120, 'off-strip': 60 }[t.grade];
  f.score += landingPoints + home * 45 + Math.round(f.flock.cohesion) * 3 + Math.round(f.fuel) * 2;
  if (f.time < f.leg.parSeconds) f.score += Math.round((f.leg.parSeconds - f.time) * 3);
  events.push('touchdown');
  const verdict = allThermals && home >= f.leg.flock - 2
    ? 'The migration holds. Every crane that matters is home.'
    : allThermals ? 'You gathered the thermals, but the flock paid for it.'
    : 'Down safe, but the thermals went ungathered and the flock drifts on.';
  return finish(f, events, `${t.label} ${verdict}`);
}

function finish(f, events, outcome) {
  f.state = 'done'; f.outcome = outcome;
  events.push('finished');
  return events;
}

function say(f, text) { f.message = text; f.messageT = 5; }

export function starsFor(f) {
  if (f.state !== 'done') return 0;
  const home = birdsHome(f.flock);
  let stars = 1;
  if (f.ringIndex >= f.course.rings.length && home >= f.leg.flock - 3) stars = 2;
  if (stars === 2 && f.flock.cohesion >= 62 && f.touchdown
    && (f.touchdown.grade === 'feather' || f.touchdown.grade === 'firm')) stars = 3;
  return stars;
}
