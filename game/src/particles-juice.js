// Small juice layer: thermal motes spiralling up, feather puffs when the
// flock scatters, ring-burst sparkles, and trauma-based camera shake that
// decays in real time (game-feel skill: small/medium tiers only, so the
// camera never fights the pilot).
export function makeJuice() {
  const parts = [];
  let trauma = 0;
  return {
    burst(x, y, colour, count, speed) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        parts.push({ x, y, vx: Math.cos(a) * speed * (0.4 + Math.random()), vy: Math.sin(a) * speed * 0.6 - 30, life: 0.9, colour, size: 2 + Math.random() * 3 });
      }
    },
    feathers(x, y, count) {
      for (let i = 0; i < count; i++) {
        parts.push({ x: x + (Math.random() - 0.5) * 320, y: y + (Math.random() - 0.5) * 90, vx: (Math.random() - 0.5) * 60, vy: 18 + Math.random() * 30, life: 1.6, colour: '#ffffff', size: 3 + Math.random() * 4, feather: true });
      }
    },
    shake(amount) { trauma = Math.min(1, trauma + amount); },
    update(dt) {
      trauma = Math.max(0, trauma - dt * 1.4);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += (p.feather ? 26 : 60) * dt; p.vx *= 0.985;
        if (p.life <= 0) parts.splice(i, 1);
      }
    },
    offset(time) {
      const s = trauma * trauma * 9;
      return { x: Math.sin(time * 47) * s, y: Math.cos(time * 39) * s * 0.7 };
    },
    draw(ctx) {
      for (const p of parts) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.colour;
        if (p.feather) {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 2.4);
          ctx.beginPath(); ctx.ellipse(0, 0, p.size * 1.7, p.size * 0.55, 0, 0, 6.29); ctx.fill(); ctx.restore();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
