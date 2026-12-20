// Synthesised sound only — no audio files, no network. A two-stroke putter
// whose pitch follows the throttle, wind over the wing, crane bugle calls
// when the flock answers, and a soft chime inside a thermal.
export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    update(flight) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(48 + flight.throttle * 74, t, 0.08);
      engineGain.gain.setTargetAtTime(muted ? 0 : 0.028 + flight.throttle * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(muted ? 0 : Math.max(0, (flight.speedKt - 40)) * 0.0011, t, 0.15);
    },
    event(name) {
      if (!ctx || muted) return;
      if (name === 'thermal') { tone(660, 0.5, 'sine', 0.09, 990); tone(990, 0.7, 'sine', 0.06, 1320); }
      if (name === 'whoop') { tone(880, 0.32, 'triangle', 0.12, 1240); setTimeout(() => tone(1174, 0.4, 'triangle', 0.1, 880), 130); }
      if (name === 'hawk-stoop') tone(1560, 0.55, 'sawtooth', 0.05, 700);
      if (name === 'stall') tone(220, 0.3, 'square', 0.045, 180);
      if (name === 'touchdown') tone(140, 0.4, 'sine', 0.14, 70);
      if (name === 'bird-lost') tone(740, 0.6, 'triangle', 0.08, 420);
    },
  };
}
