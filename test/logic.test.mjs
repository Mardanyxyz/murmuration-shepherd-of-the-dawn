// Logic tests for MURMURATION: flies the pure physics/flock modules in
// Node exactly as the browser does. Run: node test/logic.test.mjs
import { LEGS } from '../game/src/config-legs.js';
import { buildCourse } from '../game/src/course-world.js';
import { createFlight, stepFlight, gradeTouchdown, starsFor, currentTarget } from '../game/src/aircraft-physics.js';
import { whoopCall, birdsHome } from '../game/src/flock-sim.js';

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log(`ok   ${name}`); }
  else { failed++; console.log(`FAIL ${name}`); }
}
function fresh(legIdx = 0, seed = 7) {
  const leg = LEGS[legIdx];
  return createFlight(leg, buildCourse(leg, seed));
}
const calm = { bank: 0, pitch: 0, throttleDelta: 0 };

// Course shape per leg.
check('leg ring counts 4/5/6', LEGS.map((l) => buildCourse(l, 7).rings.length).join() === '4,5,6');
check('leg hawk counts 0/2/3', LEGS.map((l) => buildCourse(l, 7).hawks.length).join() === '0,2,3');
check('seeded course is deterministic',
  JSON.stringify(buildCourse(LEGS[2], 7).rings) === JSON.stringify(buildCourse(LEGS[2], 7).rings));
check('different seed, different course',
  JSON.stringify(buildCourse(LEGS[2], 7).rings) !== JSON.stringify(buildCourse(LEGS[2], 8).rings));

// Cruise settles near the flock comfort band.
{
  const f = fresh();
  for (let i = 0; i < 600; i++) stepFlight(f, calm, 1 / 30);
  check(`cruise speed sane (${f.speedKt.toFixed(0)}kt)`, f.speedKt > 48 && f.speedKt < 80);
  check('calm flying keeps cohesion high', f.flock.cohesion > 80);
  check('fuel burns slowly', f.fuel < 100 && f.fuel > 90);
}

// Hard bank scatters the flock; gentle flying restores it.
{
  const f = fresh();
  const start = f.flock.cohesion;
  for (let i = 0; i < 240; i++) stepFlight(f, { bank: 1, pitch: 0, throttleDelta: 0 }, 1 / 30);
  check(`hard bank drains cohesion (${start} -> ${f.flock.cohesion.toFixed(0)})`, f.flock.cohesion < start - 12);
  const low = f.flock.cohesion;
  f.bankDeg = 0;
  for (let i = 0; i < 300; i++) stepFlight(f, calm, 1 / 30);
  check('gentle flying restores cohesion', f.flock.cohesion > low + 8);
}

// Whoop regroups at a stamina cost, and refuses when the flock is spent.
{
  const f = fresh();
  f.flock.cohesion = 40;
  check('whoop regroups', whoopCall(f.flock) && f.flock.cohesion > 50);
  f.flock.stamina = 5;
  check('whoop refuses when tired', whoopCall(f.flock) === false);
}

// Thermal: inside the column you climb power-off; threading it scores.
{
  const f = fresh();
  const ring = f.course.rings[0];
  f.x = ring.x; f.z = ring.z - 130; f.altFt = ring.altFt; f.throttle = 0;
  let sawThermal = false, bestVsi = -9999;
  for (let i = 0; i < 90; i++) { stepFlight(f, calm, 1 / 30); sawThermal ||= f.inThermal; bestVsi = Math.max(bestVsi, f.vsiFpm); }
  check('thermal column gives free lift', sawThermal && bestVsi > 200);
  check('threading the thermal advances the course', f.ringIndex >= 1 && f.score > 0);
}

// Stall: slow and nose-high drops the wing.
{
  const f = fresh();
  f.speedKt = 30; f.throttle = 0;
  const events = stepFlight(f, { bank: 0, pitch: 1, throttleDelta: 0 }, 1 / 30);
  check('stall sinks hard', f.vsiFpm < -1000 && events.includes('stall'));
}

// Hawk stoop punishes a level pilot more than a climbing one.
function hawkOutcome(climbing) {
  const f = fresh(1);
  const h = f.course.hawks[0];
  h.x = f.x + 60; h.z = f.z + 200; h.altFt = f.altFt + 200; h.cooldown = 0;
  const before = f.flock.cohesion;
  for (let i = 0; i < 200; i++) {
    stepFlight(f, { bank: 0, pitch: climbing ? 0.85 : 0, throttleDelta: climbing ? 0.4 : 0 }, 1 / 30);
  }
  return before - f.flock.cohesion;
}
check('climbing through a stoop saves cohesion', hawkOutcome(true) < hawkOutcome(false));

// Touchdown grades.
function landing(setup) {
  const f = fresh();
  const s = f.course.strip;
  f.x = s.x; f.z = s.z; f.headingDeg = 0; f.gearDown = true;
  f.speedKt = 48; f.vsiFpm = -260;
  Object.assign(f, setup);
  return gradeTouchdown(f).grade;
}
check('feather landing graded', landing({}) === 'feather');
check('belly landing graded', landing({ gearDown: false }) === 'belly');
check('too-fast graded', landing({ speedKt: 78 }) === 'too-fast');
check('hard arrival graded', landing({ vsiFpm: -800 }) === 'hard');
check('off-strip graded', landing({ x: 4000 }) === 'off-strip');

// A full autopilot sortie: steer to each thermal, then land on the strip.
{
  const f = fresh(0, 7);
  let guard = 0;
  while (f.state === 'flying' && guard++ < 30000) {
    const t = currentTarget(f);
    const bearing = Math.atan2(t.x - f.x, t.z - f.z) * 180 / Math.PI;
    let rel = ((bearing - f.headingDeg) % 360 + 540) % 360 - 180;
    const wantAlt = t.kind === 'thermal' ? t.altFt : Math.max(120, (Math.hypot(t.x - f.x, t.z - f.z) - 300) * 0.55);
    const pitch = Math.max(-0.7, Math.min(0.7, (wantAlt - f.altFt) / 500));
    if (t.kind === 'strip') { f.gearDown = true; f.flaps = f.altFt < 700; }
    f.throttle = t.kind === 'strip' && f.altFt < 500 ? 0.34 : 0.6;
    stepFlight(f, { bank: Math.max(-0.55, Math.min(0.55, rel / 55)), pitch, throttleDelta: 0 }, 1 / 30);
  }
  check(`autopilot finishes the leg (${f.outcome.slice(0, 60)}...)`, f.state === 'done');
  check(`autopilot gathered thermals ${f.ringIndex}/4`, f.ringIndex === 4);
  check(`autopilot kept the flock ${birdsHome(f.flock)}/${f.leg.flock}`, birdsHome(f.flock) >= 12);
  check(`autopilot scored ${f.score}`, f.score > 1500);
  check(`stars awarded ${starsFor(f)}`, starsFor(f) >= 1);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
