// Keyboard and mouse weight-shift controls. The pointer drags the control
// bar; keys nudge it. Both feed the same {bank, pitch} the physics reads.
export function makeInput(canvas, hooks) {
  const keys = new Set();
  const state = { bank: 0, pitch: 0, throttleDelta: 0, whoop: false, dragging: false, dragX: 0, dragY: 0 };

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ') state.whoop = true;
    if (k === 'g') hooks.onGear();
    if (k === 'f') hooks.onFlaps();
    if (k === 'p') hooks.onPause();
    if (k === 'm') hooks.onMute();
    if (k === 'r') hooks.onRestart();
    if (k === '1' || k === '2' || k === '3') hooks.onLeg(Number(k) - 1);
    if (k === 'enter') hooks.onConfirm();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  canvas.addEventListener('pointerdown', (e) => {
    state.dragging = true; state.dragX = e.clientX; state.dragY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    hooks.onFirstGesture();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.dragging) return;
    state.bank = clampUnit((e.clientX - state.dragX) / 190);
    state.pitch = clampUnit((state.dragY - e.clientY) / 160);
  });
  const release = () => { state.dragging = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    hooks.onThrottleStep(e.deltaY < 0 ? 0.07 : -0.07);
  }, { passive: false });

  function poll() {
    if (!state.dragging) {
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      const climb = keys.has('w') || keys.has('arrowup');
      const descend = keys.has('s') || keys.has('arrowdown');
      state.bank = approach(state.bank, (right ? 1 : 0) - (left ? 1 : 0), 0.09);
      state.pitch = approach(state.pitch, (climb ? 1 : 0) - (descend ? 1 : 0), 0.09);
    }
    state.throttleDelta = (keys.has('shift') ? 0.55 : 0) - (keys.has('control') ? 0.55 : 0);
    const out = { bank: state.bank, pitch: state.pitch, throttleDelta: state.throttleDelta, whoop: state.whoop };
    state.whoop = false;
    return out;
  }
  return { poll };
}

const clampUnit = (v) => Math.max(-1, Math.min(1, v));
function approach(v, target, step) {
  if (v < target) return Math.min(target, v + step);
  if (v > target) return Math.max(target, v - step);
  return v;
}
