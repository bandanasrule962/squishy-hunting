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

  // One bit of anything: a drop, a bubble, a coin...
  add(kind, x, y, extra = {}) {
    this.list.push({ kind, x, y, vx: 0, vy: 0, g: 0, r: 8, turn: 0, spin: 0, age: 0, life: 0.8, color: pick(this.look.bits), ...extra });
  }

  coins(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 240;
      this.add('coin', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, g: 620, r: 15, life: 1.3 });
    }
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
      } else if (b.kind === 'coin') {
        ctx.fillStyle = '#d99a00';
        ctx.arc(0, 0.12, 1, 0, 7);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = '#ffcf33';
        ctx.arc(0, 0, 1, 0, 7);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = '#fff2b0';
        ctx.arc(-0.25, -0.25, 0.3, 0, 7);
        ctx.fill();
      } else if (b.kind === 'drop') {
        ctx.arc(0, 0, 1, 0, 7);
        ctx.fill();
      } else if (b.kind === 'fluff') {
        const lumps = [[0, 0, 0.8], [0.6, 0.15, 0.5], [-0.5, 0.3, 0.55], [0.1, -0.55, 0.5]];
        for (const [color, extra] of [['#2b2140', 0.22], [b.color, 0]]) { ctx.fillStyle = color; for (const [x, y, r] of lumps) { ctx.beginPath(); ctx.arc(x, y, r + extra, 0, 7); ctx.fill(); } }
      } else if (b.kind === 'bubble') {
        ctx.arc(0, 0, 1, 0, 7);
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(110,170,230,.8)';
        ctx.lineWidth = 0.16;
        ctx.stroke();
      } else {
        ctx.fillRect(-0.7, -0.4, 1.4, 0.8);
      }
      ctx.restore();
    }
  }
}
