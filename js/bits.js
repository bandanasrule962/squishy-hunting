// Little floating things: hearts, sleepy Zs, sparkles and party confetti.

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export class Bits {
  constructor(look) {
    this.look = look;
    this.list = [];
  }

  float(kind, x, y, size) {
    this.list.push({ kind, x, y, vx: (Math.random() - 0.5) * 30, vy: -size * 0.55, g: 0, r: size * (0.13 + Math.random() * 0.06), turn: (Math.random() - 0.5) * 0.6, spin: 0, age: 0, life: 1.3, color: kind === 'heart' ? this.look.bits[0] : pick(this.look.bits) });
  }

  party(W, H) {
    for (let i = 0; i < 80; i++) {
      this.list.push({ kind: pick(['paper', 'paper', 'spark', 'heart']), x: Math.random() * W, y: -20 - Math.random() * H * 0.35, vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 170, g: 70, r: 8 + Math.random() * 8, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 8, age: 0, life: 3.6, color: pick(this.look.bits) });
    }
  }

  update(dt) {
    for (const b of this.list) {
      b.age += dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
    }
    this.list = this.list.filter((b) => b.age < b.life);
  }

  draw(ctx) {
    for (const b of this.list) {
      const t = b.age / b.life;
      const grow = Math.min(1, b.age * 6);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
      ctx.translate(b.x, b.y);
      ctx.rotate(b.turn);
      ctx.scale(b.r * grow, b.r * grow);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      if (b.kind === 'heart') {
        ctx.moveTo(0, 0.9);
        ctx.bezierCurveTo(-1.5, -0.2, -0.8, -1.2, 0, -0.45);
        ctx.bezierCurveTo(0.8, -1.2, 1.5, -0.2, 0, 0.9);
        ctx.fill();
      } else if (b.kind === 'zed') {
        ctx.font = `900 2.4px ${this.look.font}`;
        ctx.textAlign = 'center';
        ctx.fillText('z', 0, 0.7);
      } else if (b.kind === 'spark') {
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4, r = i % 2 ? 0.38 : 1.1;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.fill();
      } else {
        ctx.fillRect(-0.7, -0.4, 1.4, 0.8);
      }
      ctx.restore();
    }
  }
}
