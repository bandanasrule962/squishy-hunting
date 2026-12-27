// Mending a popped squishy: slide each blob of filling back in, then stick on a plaster.
// Everything is measured from the squishy's feet, in squishy sizes, so (0, 0) is where it sits.
import { afterPop } from '../data/squishing.js';
import { clamp } from '../util.js';

const INK = '#2b2140';
// Where the filling lands on the wall, and where the patch waits.
const splats = [[-1.55, -1.75], [1.5, -2.0], [-0.55, -2.55], [1.7, -0.75], [-1.75, -0.65], [0.55, -2.7]];
const patchSpot = [0, -2.2];

export class Mending {
  // done() is called when the patch goes on.
  constructor(app, toy, { from = null, done = () => {} } = {}) {
    this.app = app;
    this.toy = toy;
    this.done = done;
    this.clock = 0;
    this.idle = 0; // how long since anything was touched, for the pointing rings
    this.held = new Map(); // finger -> the thing it's holding
    this.patch = null;
    const start = from || { x: 0, y: -0.6 };
    this.blobs = splats.slice(0, afterPop.blobs).map(([x, y], i) => ({
      x: start.x, y: start.y, vx: 0, vy: 0, homeX: x, homeY: y, r: 0.3 + (i % 3) * 0.035, turn: i * 1.3, state: 'wall', wait: from ? i * 0.03 : 0, squash: 0,
    }));
    if (!from) for (const b of this.blobs) { b.x = b.homeX; b.y = b.homeY; }
    this.hint();
  }

  hint() { this.app.say(this.patch ? 'Now stick on the plaster!' : 'Slide the filling back in!'); }

  // The hole it popped from, as it is right now.
  hole() {
    const { toy } = this, [x, y] = toy.toScreen(toy.popped?.x || 0, toy.popped?.y || 0);
    return [(x - toy.x) / toy.size, (y - toy.ground) / toy.size];
  }

  units(x, y) { return [(x - this.toy.x) / this.toy.size, (y - this.toy.ground) / this.toy.size]; }

  // Anywhere on the squishy counts. No need to be exact!
  over(x, y) { return Math.abs(x) < 1.35 && y > -1.7 && y < 0.35; }

  down(id, px, py) {
    const [x, y] = this.units(px, py);
    this.idle = 0;
    const loose = (this.patch ? [this.patch] : this.blobs).filter((b) => b.state === 'wall');
    const near = loose.map((b) => [Math.hypot(b.x - x, b.y - y), b]).sort((a, b) => a[0] - b[0])[0];
    if (!near || near[0] > 0.62) { this.app.sound.tap(); return; }
    const b = near[1];
    b.state = 'held';
    b.toX = x; b.toY = y;
    this.held.set(id, b);
    if (b !== this.patch) this.app.sound.smear(this.toy.feel);
    else this.app.sound.tap();
  }

  move(id, px, py) {
    const b = this.held.get(id);
    if (!b) return;
    [b.toX, b.toY] = this.units(px, py);
    this.idle = 0;
  }

  up(id) {
    const b = this.held.get(id);
    if (!b) return;
    this.held.delete(id);
    if (!this.over(b.toX, b.toY)) { // slides back to where it was
      b.state = 'wall';
      this.hint();
      return;
    }
    if (b === this.patch) {
      b.state = 'gone';
      this.toy.stickPatch();
      this.done();
    } else { b.state = 'in'; b.t = 0; }
  }

  letGo() { for (const id of [...this.held.keys()]) { this.held.get(id).state = 'wall'; this.held.delete(id); } }

  update(dt) {
    const { toy, app } = this;
    this.clock += dt;
    this.idle += dt;
    for (const b of this.patch ? [this.patch] : this.blobs) {
      if (b.wait > 0) { b.wait -= dt; continue; }
      if (b.state === 'in') {
        const [hx, hy] = this.hole(), k = 1 - Math.exp(-dt * 16);
        b.x += (hx - b.x) * k;
        b.y += (hy - b.y) * k;
        b.t += dt;
        if (b.t > 0.24) {
          b.state = 'gone';
          toy.refill(1 / this.blobs.length);
          app.sound.squish(toy.feel);
        }
        continue;
      }
      // A soft spring, so it wobbles along behind your finger.
      const [x, y, pull, drag] = b.state === 'held' ? [b.toX, b.toY, 620, 34] : [b.homeX, b.homeY, 170, 15];
      const steps = Math.ceil(dt * 240), h = dt / steps;
      for (let i = 0; i < steps; i++) {
        b.vx += ((x - b.x) * pull - b.vx * drag) * h;
        b.vy += ((y - b.y) * pull - b.vy * drag) * h;
        b.x += b.vx * h;
        b.y += b.vy * h;
      }
    }
    if (!this.patch && this.blobs.every((b) => b.state === 'gone')) {
      this.patch = { x: patchSpot[0], y: patchSpot[1] - 1.6, vx: 0, vy: 0, homeX: patchSpot[0], homeY: patchSpot[1], state: 'wall' };
      this.idle = 0;
      app.sound.plop();
      this.hint();
    }
  }

  draw(ctx) {
    const { toy, app } = this, S = toy.size;
    ctx.save();
    ctx.translate(toy.x, toy.ground);
    ctx.scale(S, S);
    ctx.lineJoin = 'round';
    for (const b of this.blobs) if (b.state !== 'gone' && !(b.wait > 0)) this.drawBlob(ctx, b);
    if (this.patch && this.patch.state !== 'gone') {
      ctx.save();
      ctx.translate(this.patch.x, this.patch.y + (this.patch.state === 'wall' ? Math.sin(this.clock * 3) * 0.05 : 0));
      ctx.scale(1.5, 1.5);
      toy.drawPatchShape(ctx, INK);
      ctx.restore();
    }
    ctx.restore();
    // Show what to pick up next, if nobody's touched anything for a moment.
    const next = this.patch || this.blobs.find((b) => b.state === 'wall');
    if (next && next.state === 'wall' && !this.held.size && this.idle > 1.2) app.pointHere(ctx, toy.x + next.x * S, toy.ground + next.y * S, S * 0.6, this.clock);
  }

  drawBlob(ctx, b) {
    const speed = Math.hypot(b.vx, b.vy), long = 1 + clamp(speed * 0.05, 0, 0.45);
    const small = b.state === 'in' ? 1 - clamp(b.t / 0.24, 0, 1) * 0.75 : 1;
    const lumps = [[0, 0, 0.8], [0.62, 0.12, 0.5], [-0.55, 0.28, 0.55], [0.12, -0.55, 0.52], [-0.42, -0.42, 0.45], [0.25, 0.55, 0.45]];
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx) * (speed > 0.5 ? 1 : 0));
    ctx.scale(b.r * small * long, (b.r * small) / long);
    ctx.rotate(b.turn);
    const breathe = 1 + Math.sin(this.clock * 2.4 + b.turn) * 0.03;
    for (const [color, extra] of [[INK, 0.055 / b.r], ['#fffdf8', 0]]) {
      ctx.fillStyle = color;
      for (const [x, y, r] of lumps) { ctx.beginPath(); ctx.arc(x * breathe, y * breathe, r + extra, 0, 7); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(150,120,190,.2)';
    for (const [x, y, r] of [[0.35, 0.3, 0.22], [-0.25, 0.05, 0.16], [0.2, -0.35, 0.14]]) { ctx.beginPath(); ctx.ellipse(x, y, r * 1.3, r * 0.6, 0.5, 0, 7); ctx.fill(); }
    ctx.restore();
  }
}
