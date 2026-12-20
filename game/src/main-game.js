// MURMURATION — Shepherd of the Dawn. Entry point: wires input, physics,
// flock, renderer, HUD, juice and synth audio into one flight loop, with
// deterministic ?shot= presets the screenshots are taken from.
import { LEGS } from './config-legs.js';
import { buildCourse } from './course-world.js';
import { createFlight, stepFlight, starsFor } from './aircraft-physics.js';
import { makeInput } from './input-controls.js';
import { makeAudio } from './audio-synth.js';
import { makeJuice } from './particles-juice.js';
import { drawWorld } from './render-world.js';
import { drawFlock, drawAircraft, aircraftScreenPos } from './render-aircraft.js';
import { drawHud } from './hud-instruments.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const audio = makeAudio();
const juice = makeJuice();

let legIndex = 0;
let flight = null;
let paused = false;
let title = !shot;
let simTime = shot ? 12.35 : 0;

function startLeg(index) {
  legIndex = Math.max(0, Math.min(LEGS.length - 1, index));
  const leg = LEGS[legIndex];
  flight = createFlight(leg, buildCourse(leg, seed));
  paused = false;
}

function headingToward(from, to) {
  return ((Math.atan2(to.x - from.x, to.z - from.z) * 180 / Math.PI) + 360) % 360;
}

// Screenshot presets: real game state, posed mid-sortie, seed-fixed.
function poseShot(name) {
  if (name === 'hawk') startLeg(1); else if (name === 'landing') startLeg(2); else startLeg(0);
  const ring = flight.course.rings[0];
  if (name === 'cover') {
    flight.x = ring.x - 60; flight.z = ring.z - 760; flight.altFt = ring.altFt + 40;
    flight.headingDeg = headingToward(flight, ring);
    flight.speedKt = 62; flight.throttle = 0.58; flight.messageT = 0;
    flight.flock.cohesion = 94;
  } else if (name === 'thermal') {
    flight.x = ring.x - 90; flight.z = ring.z - 120; flight.altFt = ring.altFt;
    flight.headingDeg = headingToward(flight, flight.course.rings[1]);
    flight.bankDeg = -17; flight.speedKt = 54; flight.throttle = 0.22;
    flight.inThermal = true; flight.vsiFpm = 940; flight.messageT = 0;
    flight.flock.cohesion = 97; flight.flock.stamina = 88;
  } else if (name === 'hawk') {
    flight.ringIndex = 2;
    flight.course.rings[0].taken = flight.course.rings[1].taken = true;
    const target = flight.course.rings[2];
    flight.x = target.x - 40; flight.z = target.z - 980; flight.altFt = target.altFt + 120;
    flight.headingDeg = headingToward(flight, target);
    flight.speedKt = 66; flight.throttle = 0.72; flight.vsiFpm = 520; flight.pitch = 0.5;
    const hawk = flight.course.hawks[0];
    hawk.x = flight.x + 270; hawk.z = flight.z + 540; hawk.altFt = flight.altFt + 170;
    hawk.state = 'stoop';
    flight.hawkWarning = 3; flight.messageT = 0; flight.flock.cohesion = 71;
  } else if (name === 'landing') {
    flight.ringIndex = flight.course.rings.length;
    flight.course.rings.forEach((r) => { r.taken = true; });
    const strip = flight.course.strip;
    flight.x = strip.x + 26; flight.z = strip.z - strip.lengthM / 2 - 760;
    flight.altFt = 300; flight.headingDeg = 4; flight.bankDeg = 6;
    flight.speedKt = 49; flight.throttle = 0.3; flight.vsiFpm = -310; flight.pitch = -0.18;
    flight.gearDown = true; flight.flaps = true; flight.messageT = 0;
    flight.flock.cohesion = 89; flight.fuel = 31;
  }
  // Settle the flock into formation for the portrait.
  for (let i = 0; i < 90; i++) stepFlight(flight, { bank: flight.bankDeg / 52, pitch: flight.pitch, throttleDelta: 0 }, 1 / 30);
  flight.messageT = 0;
  if (name === 'hawk') {
    flight.hawkWarning = 3;
    const hawk = flight.course.hawks[0];
    hawk.x = flight.x + 270; hawk.z = flight.z + 540; hawk.altFt = flight.altFt + 170;
    hawk.state = 'stoop'; flight.flock.cohesion = 71;
  }
  if (name === 'thermal') { flight.inThermal = true; flight.vsiFpm = 940; }
  if (name === 'landing') {
    const strip = flight.course.strip;
    flight.x = strip.x + 14; flight.z = strip.z - strip.lengthM / 2 - 430;
    flight.altFt = 215; flight.headingDeg = 3; flight.speedKt = 49;
    flight.vsiFpm = -300; flight.gearDown = true; flight.flaps = true;
  }
  if (name === 'cover') { flight.speedKt = 62; flight.vsiFpm = 120; }
}

const input = makeInput(canvas, {
  onGear() { if (flight.state === 'flying') flight.gearDown = !flight.gearDown; },
  onFlaps() { if (flight.state === 'flying') flight.flaps = !flight.flaps; },
  onPause() { paused = !paused; },
  onMute() { audio.toggleMute(); },
  onRestart() { title = false; startLeg(legIndex); },
  onLeg(i) { title = false; startLeg(i); },
  onConfirm() { if (title) { title = false; startLeg(legIndex); audio.ensure(); } },
  onThrottleStep(d) { flight.throttle = Math.max(0, Math.min(1, flight.throttle + d)); },
  onFirstGesture() {
    audio.ensure();
    if (title) { title = false; startLeg(legIndex); }
  },
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize);
resize();

if (shot) poseShot(shot); else startLeg(0);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const W = canvas.width, H = canvas.height;

  if (!shot && !paused && flight.state === 'flying') {
    simTime += dt;
    const controls = title
      ? { bank: Math.sin(simTime * 0.35) * 0.42, pitch: Math.sin(simTime * 0.5) * 0.3, throttleDelta: 0 }
      : input.poll();
    if (title) flight.throttle = 0.56;
    const events = stepFlight(flight, controls, dt);
    const c = aircraftScreenPos(flight, W, H);
    for (const e of events) {
      audio.event(e);
      if (e === 'thermal') { juice.burst(W / 2, H * 0.38, '#ffd24d', 34, 190); juice.shake(0.12); }
      if (e === 'hawk-hit' || e === 'flock-scattering') { juice.feathers(c.x, c.y - 40, 16); juice.shake(0.4); }
      if (e === 'hawk-evaded') juice.shake(0.18);
      if (e === 'touchdown') juice.shake(0.5);
      if (e === 'whoop') juice.burst(c.x, c.y - 60, '#ffffff', 18, 120);
    }
    audio.update(flight);
    juice.update(dt);
  }

  ctx.save();
  const off = juice.offset(simTime);
  ctx.translate(off.x, off.y);
  drawWorld(ctx, flight, W, H, simTime);
  drawFlock(ctx, flight, W, H, simTime);
  drawAircraft(ctx, flight, W, H, simTime);
  juice.draw(ctx);
  ctx.restore();
  drawHud(ctx, flight, W, H, { paused, title, stars: starsFor(flight) });
}
requestAnimationFrame(frame);
