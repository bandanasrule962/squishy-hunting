// One squishy: how it squashes, puffs, wobbles, pulls faces and gets drawn.
//
// Everything is drawn through deform(), which bends any point of the squishy.
// That way the outline, the spots and the face all squash together.

import { emotes, families } from './data/squishies.js';
import { feelOf, fakesCopyFacesFromRound } from './data/textures.js';
import { drawEyes, drawMouth } from './faces.js';
import { shade, alpha, mix } from './colors.js';
import { shapesOf, skinBox } from './shapes.js';
import { drawBent, GRID } from './warp.js';
import { Dough, insideOf } from './dough.js';
import { pressure, afterPop } from './data/squishing.js';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const softLimit = (n, max) => max * Math.tanh(n / max);
const STEP = 1 / 120; // the dough inside moves in steady little steps
const between = ([a, b]) => a + Math.random() * (b - a);

const moved = [0, 0];

export class Squishy {
  constructor(design, { fakeness = 0, round = 1, events = {} } = {}) {
    // Every single squishy gets its own permanent id, separate from its design.
    this.id = crypto.randomUUID ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.design = design;
    this.shapes = shapesOf(design);
    this.fake = fakeness > 0;
    this.feel = feelOf(design.texture || families[design.family].texture, fakeness);
    this.frozenFace = this.fake && round < fakesCopyFacesFromRound;
    this.events = events;

    this.x = 0; this.ground = 0; this.size = 100;
    this.presses = new Map();
    this.dents = [];
    this.squash = 0;
    this.wob = 0; this.wobV = 0;
    this.lean = { x: 0, y: 0, vx: 0, vy: 0 };
    this.sinceRelease = 99;
    this.deepest = 0;
    this.squeezed = false;

    this.time = Math.random() * 10;
    this.blinkIn = 1 + Math.random() * 3;
    this.look = { x: 0, y: 0 };
    this.emote = null;
    this.emoteIndex = Math.floor(Math.random() * design.emotes.length);
    this.bitsIn = 0;
    this.content = 0; this.sad = 0; this.cheer = 0;
    this.droop = 0; this.droopTo = 0; // flat and sad because a fake is next door
    this.caught = 0;
    this.crinkle = null;
    this.still = false; // true = hold still while being painted
    this.now = { sx: 1, sy: 1 }; // how squashed it is, worked out each frame
    this.bumps = [];
    this.dough = null; // the stuff inside. It only wakes up when squeezed
    this.owed = 0;
    this.load = 0; // how much pressure is building up, from 0 to about 1
    this.bulges = [];
    this.canPop = false;
    this.popAt = between(pressure.pop);
    this.popped = null; // { t, x, y } just after a pop
    this.plaster = null; // where the sticking plaster goes afterwards
    // The Squish Room uses this to squash in other ways: { bend(x, y), load, collide, spots, twist, floating }
    this.drive = null;
    this.skin = design.picture ? [design.picture] : null; // painted layers, or a drawing, that replace the built-in colours
    this.secret = 0; // how much of a secret pattern is showing, from the right water
    this.tail = null; // painted tail colour
    this.grime = null; // mud and foam layers on top
    this.tint = null; // { color, amount } from hot or cold water
    this.dropY = 0; this.dropV = 0; this.dropWait = 0; this.landed = 99;
  }

  place(x, ground, size) { this.x = x; this.ground = ground; this.size = size; }

  dropIn(delay) { this.dropY = -9; this.dropV = 0; this.dropWait = delay; }

  // ---- fingers ----

  toUnit(px, py) { return { x: (px - this.x) / this.size, y: 1 + (py - this.ground) / this.size }; }

  hits(px, py) {
    const u = this.toUnit(px, py);
    const more = this.presses.size ? 0.45 : 0; // easier to add a second finger for a pinch
    return this.dropY === 0 && Math.abs(u.x) < 1.2 + more && u.y > -1.2 - more && u.y < 1.12 + more * 0.3;
  }

  // Which bit of the squishy is under the finger. Guesses, sees how far off it is, and guesses again.
  toBody(u) {
    let x = u.x, y = u.y;
    for (let i = 0; i < 6; i++) {
      const [X, Y] = this.deform(x, y);
      x = clamp(x + (u.x - X) * 0.8, -1.5, 1.5);
      y = clamp(y + (u.y - Y) * 0.8, -1.6, 1.2);
    }
    return { x, y };
  }

  // force below 1 is a gentle touch, like a brush.
  press(id, px, py, force = 1) {
    if (this.popped) return void this.events.poke?.(this);
    this.startFrame();
    const u = this.toUnit(px, py);
    const b = this.toBody(u);
    const outside = this.presses.size > 0 && !insideOf(this.shapes.body, b.x, b.y);
    this.presses.set(id, { x: u.x, y: u.y, x0: u.x, y0: u.y, h: clamp((1 - b.y) / 2, 0.3, 1), body: b, trail: b, t: 0, force, outside, grip: null });
    this.kick(0.12 * this.feel.wobble * force);
    this.deepest = 0;
    if (force > 0.5) this.load = Math.min(this.limit(), this.load + pressure.tap / this.feel.strong);
    if (this.presses.size === 1) {
      this.emote = null;
      this.hush?.();
      this.hush = null;
    }
    if (this.feel.fakeness) this.crinkle = { x: b.x, y: b.y, t: 0, seed: Math.random() * 6 };
    this.events.press?.(this);
  }

  move(id, px, py) {
    const p = this.presses.get(id);
    if (!p) return;
    const u = this.toUnit(px, py);
    p.x = u.x; p.y = u.y;
    if (p.outside) return;
    // It sticks to your finger and stretches. Pull too far and it slips, then catches again.
    const slip = p.force < 0.5 ? 0.3 : (this.presses.size > 1 ? 1.5 : 1.05) * (0.4 + 0.6 * Math.min(1, this.feel.give));
    if (Math.hypot(p.x - p.x0, p.y - p.y0) < slip) return;
    if (Math.hypot(p.body.x, p.body.y) < 1.3) this.dents.push({ ...p.body, depth: 0.55 * this.feel.give * p.force });
    if (this.dents.length > 14) this.dents.shift();
    p.body = this.toBody(u);
    p.x0 = u.x; p.y0 = u.y;
    p.grip = null;
    this.kick(0.08 * this.feel.wobble * p.force);
    this.events.smear?.(this);
  }

  release(id) {
    const p = this.presses.get(id);
    if (!p) return;
    this.presses.delete(id);
    if (!p.outside) this.dents.push({ ...p.body, depth: this.depthOf(p) });
    if (this.presses.size) return;
    this.sinceRelease = 0;
    this.kick(-0.24 * this.feel.wobble * (0.4 + this.squash + this.load * 0.5) - 0.12 * this.feel.fakeness);
    if (this.squash > 0.1) this.squeezed = true;
    this.events.release?.(this);
  }

  kick(amount) { this.wobV += amount * 2 * Math.PI * this.feel.hz; }

  // Sinks in quickly at first, then keeps slowly giving way.
  depthOf(p) { return p.force * this.feel.give * (0.5 + 0.5 * (1 - Math.exp(-p.t / this.feel.sink))) * (p.outside ? 0.35 : 1); }

  // ---- movement ----

  update(dt) {
    this.time += dt;
    this.updateDrop(dt);
    if (this.popped) this.updatePopped(dt);
    this.updatePressure(dt);
    const feel = this.feel;
    const held = this.presses.size > 0;

    let target = 0, leanX = 0, leanY = 0, first = true;
    for (const p of this.presses.values()) {
      p.t += dt;
      const dx = p.x - p.x0, dy = p.y - p.y0;
      target += (first ? 1 : 0.25) * this.depthOf(p) * (0.7 + 0.3 * p.h) + Math.max(0, dy) * 0.35 * feel.give;
      leanX += dx / Math.pow(p.h, 1.4) / this.presses.size;
      leanY += Math.min(0, dy) / p.h / this.presses.size;
      first = false;
    }

    if (held) {
      this.squash += (Math.min(1.2, target) - this.squash) * (1 - Math.exp(-dt * 4 / feel.sink));
      this.deepest = Math.max(this.deepest, this.squash);
      const follow = 1 - Math.exp(-dt * 16);
      const reach = Math.min(1, feel.give);
      this.lean.x += (softLimit(leanX * (this.presses.size > 1 ? 0.6 : 0.8), 0.6) * reach - this.lean.x) * follow;
      this.lean.y += (softLimit(leanY * 0.7, 0.5) * reach - this.lean.y) * follow;
      this.lean.vx = this.lean.vy = 0;
    } else {
      const was = this.squash;
      this.sinceRelease += dt;
      this.squash *= Math.exp(-dt * this.rising());
      if (was >= 0.05 && this.squash < 0.05 && this.deepest > 0.3 && !this.frozenFace) {
        this.content = 1;
        this.kick(-0.05 * feel.wobble);
        this.events.puffed?.(this);
      }
      const w = 2 * Math.PI * feel.hz, l = this.lean;
      l.vx += (-w * w * l.x - 2 * feel.damp * w * l.vx) * dt;
      l.vy += (-w * w * l.y - 2 * feel.damp * w * l.vy) * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
    }

    const w = 2 * Math.PI * feel.hz;
    this.wobV += (-w * w * this.wob - 2 * feel.damp * w * this.wobV) * dt;
    this.wob += this.wobV * dt;

    for (const d of this.dents) d.depth *= Math.exp(-dt * 2.2 / feel.dent);
    this.dents = this.dents.filter((d) => d.depth > 0.02);
    if (this.crinkle && (this.crinkle.t += dt) > 0.4 && !held) this.crinkle = null;

    this.updateDough(dt);
    this.updateFace(dt, held);
  }

  // How fast it's puffing back up. It waits a moment first, then goes slowly.
  rising() { return (3.4 / this.feel.rise) * (0.12 + 0.88 * smooth(this.sinceRelease / (this.feel.rise * 0.4))); }

  // The stuff inside: runs only while it's being squeezed or settling down.
  updateDough(dt) {
    if (this.still || this.popped) { if (this.dough) this.dough.awake = false; return; }
    const busy = this.presses.size > 0 || this.drive;
    if (!busy && !this.dough?.awake) return;
    this.dough ||= new Dough(this.shapes);
    this.now = this.scale();
    const goal = (x, y) => this.base(x, y);
    if (!this.dough.awake) this.dough.wake(goal);
    this.owed = Math.min(0.05, this.owed + dt);
    while (this.owed >= STEP) {
      this.owed -= STEP;
      const fingers = [], many = this.presses.size > 1;
      for (const p of this.presses.values()) {
        if (p.outside) { fingers.push({ outside: true, x: p.x, y: p.y, r: 0.3 }); continue; }
        p.grip ||= this.dough.gripAt(p.body.x, p.body.y);
        // Some of a drag leans the whole squishy (see base), and the rest stretches the bit you're holding.
        const reach = Math.min(1, this.feel.give) * Math.min(1, p.force * 1.4), share = many ? 1 : 0.62;
        fingers.push({ grip: p.grip, hold: 0.45 * Math.min(1, p.force), dx: (p.x - p.x0) * reach * share, dy: (p.y - p.y0) * reach * share, depth: this.depthOf(p) * (many ? 0.35 : 0.85), x: p.body.x, y: p.body.y });
      }
      // Pinching fingers can't quite meet: there's always some squishy left between them.
      for (const [i, a] of fingers.entries()) for (const b of fingers.slice(i + 1)) {
        if (a.outside || b.outside) continue;
        const ax = b.x + b.dx - a.x - a.dx, ay = b.y + b.dy - a.y - a.dy, far = Math.hypot(ax, ay), least = Math.min(0.78, Math.hypot(b.x - a.x, b.y - a.y));
        if (far >= least) continue;
        const k = (least - far) / 2 / (far || 1), [nx, ny] = far > 0.01 ? [ax * k, ay * k] : [least / 2, 0];
        a.dx -= nx; a.dy -= ny; b.dx += nx; b.dy += ny;
      }
      this.dough.step(STEP, { goal, feel: this.feel, fingers, relax: this.presses.size || this.drive?.load > 0.02 ? 0 : this.rising(), collide: this.drive?.collide, floor: !this.drive?.floating });
      this.events.squeezing?.(this, this.dough.speed);
    }
  }

  // ---- pressure, bulges and popping ----

  // How far the pressure can go. Only some places let squishies pop.
  limit() { return this.canPop && !this.fake ? 9 : pressure.safe * (1 - 0.35 * this.feel.fakeness); }

  updatePressure(dt) {
    let fingers = 0;
    for (const p of this.presses.values()) if (p.force > 0.5) fingers++;
    if (this.popped) this.load = 0;
    else if (this.drive) {
      // However fast you yank it, there's always time to see the warning signs.
      const more = (Math.min(this.limit(), this.drive.load) - this.load) * (1 - Math.exp(-dt * 12));
      this.load += Math.min(more, dt * (this.load > pressure.filling ? pressure.warning : 2));
    }
    else if (fingers) this.load = Math.min(this.limit(), this.load + (dt * pressure.fingers[Math.min(3, fingers)] * (1 + this.pinched() * 0.8)) / (pressure.hold * this.feel.strong));
    else this.load *= Math.exp((-dt * 2) / pressure.drain);

    if (this.load >= this.popAt && this.canPop && !this.fake) return this.burst();

    // The skin gives way wherever there's room, away from your fingers.
    const spots = this.drive?.spots;
    const wanted = this.load > pressure.secondBulge ? 2 : this.load > pressure.bulge ? 1 : 0;
    if (spots) { if (!this.bulges.length && wanted) this.bulges = spots().map((b) => this.newBulge(b)); } else if (!this.drive && this.bulges.length < wanted) { const b = this.weakSpot(); if (b) this.bulges.push(this.newBulge(b)); }
    for (const [i, b] of this.bulges.entries()) {
      const from = i && !spots ? pressure.secondBulge : pressure.bulge;
      const to = b.size * smooth((this.load - from) / 0.42) * (1 + 0.05 * Math.sin(this.time * 9 + i * 2) * this.load);
      b.v += ((to - b.a) * 420 - b.v * 13) * dt; // a wobbly little balloon
      b.a += b.v * dt;
      b.fill += (smooth((this.load - pressure.filling - i * 0.08) / 0.32) - b.fill) * (1 - Math.exp(-dt * 9));
    }
    if (this.load < pressure.bulge) this.bulges = this.bulges.filter((b) => Math.abs(b.a) > 0.012 || Math.abs(b.v) > 0.05);
    return undefined;
  }

  // How close together two or more fingers have been pinched (0 to 1).
  pinched() {
    const all = [...this.presses.values()];
    if (all.length < 2) return 0;
    const wide = (x, y) => Math.max(...all.map((a) => Math.max(...all.map((b) => Math.hypot(a[x] - b[x], a[y] - b[y])))));
    return clamp(1 - wide('x', 'y') / Math.max(0.3, wide('x0', 'y0')), 0, 1);
  }

  newBulge(b) { return { size: 0.5, r: 0.36, ...b, a: 0, v: 0, fill: 0, skin: this.skinAt(b.x - b.nx * 0.12, b.y - b.ny * 0.12) }; }

  // The best place on the edge for a bulge: clear of fingers, of other bulges and of the shelf.
  weakSpot() {
    const { body } = this.shapes, n = body.length;
    let turn = 0;
    for (let i = 0; i < n; i++) { const [ax, ay] = body[i], [bx, by] = body[(i + 1) % n]; turn += ax * by - bx * ay; }
    let best = null, top = -Infinity;
    for (let i = 0; i < n; i += 2) {
      const [x, y] = body[i];
      if (y > 0.62) continue;
      const [ax, ay] = body[(i + n - 4) % n], [bx, by] = body[(i + 4) % n];
      const long = Math.hypot(bx - ax, by - ay) || 1, way = turn > 0 ? 1 : -1;
      const nx = (way * (by - ay)) / long, ny = (-way * (bx - ax)) / long;
      let clear = 1.3;
      for (const p of this.presses.values()) clear = Math.min(clear, Math.hypot(p.body.x - x, p.body.y - y));
      for (const b of this.bulges) clear = Math.min(clear, Math.hypot(b.x - x, b.y - y) * 0.9);
      // Corners make poor bulges, so look for a gentle stretch of edge.
      const [cx, cy] = body[(i + n - 9) % n], [dx, dy] = body[(i + 9) % n];
      const u = [x - cx, y - cy], v = [dx - x, dy - y], bend = 1 - (u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1);
      const score = clear + Math.random() * 0.3 - Math.max(0, ny) * 0.4 - Math.min(1.5, bend) * 1.1;
      if (score > top) { top = score; best = { x, y, nx, ny }; }
    }
    return best;
  }

  // The colour of the skin at a spot, for painted squishies and drawings too.
  skinAt(x, y) {
    if (!this.skin) return this.color('base');
    let best = null;
    try {
      const g = this.skin[0].getContext('2d'), k = this.skin[0].width / skinBox.size;
      const near = [[0, 0]];
      for (const far of [0.08, 0.25, 0.5, 0.8]) for (let a = 0; a < 8; a++) near.push([far * Math.cos(a * 0.785), far * Math.sin(a * 0.785)]);
      for (const [i, [ox, oy]] of near.entries()) {
        if (best && i > 8 && best[0] > 330) break; // near enough, and not just a pencil line
        const [r, gr, b, a] = g.getImageData(Math.round((x + ox - skinBox.x) * k), Math.round((y + oy - skinBox.y) * k), 1, 1).data;
        if (a > 200 && r + gr + b < 755 && (!best || r + gr + b > best[0])) best = [r + gr + b, `#${[r, gr, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`];
      }
    } catch { /* white will do */ }
    return best ? best[1] : '#ffffff';
  }

  burst() {
    const spot = [...this.bulges].sort((a, b) => b.a - a.a)[0] || { x: 0, y: -0.4, nx: 0, ny: -1 };
    this.popped = { t: 0, x: spot.x * 0.6, y: spot.y * 0.6, skin: spot.skin || this.skinAt(0, 0.3), filled: 0, plump: 0, v: 0 };
    this.presses.clear();
    this.bulges = [];
    this.dents = [];
    this.load = 0;
    this.squash = 0;
    this.lean = { x: 0, y: 0, vx: 0, vy: 0 };
    this.emote = null;
    this.plaster = null;
    this.popAt = between(pressure.pop);
    if (this.dough) this.dough.awake = false;
    this.events.pop?.(this);
  }

  // Already popped, like when you come home to one that still needs mending.
  goFlat() {
    this.popped = { t: 9, x: 0.15, y: -0.25, skin: '#ffffff', filled: 0, plump: 0, v: 0 };
    this.dropY = 0;
  }

  // Some filling goes back in (see js/games/mending.js).
  refill(amount) {
    if (!this.popped) return;
    this.popped.filled = Math.min(1, this.popped.filled + amount);
    this.popped.v += 2.2;
  }

  // The patch goes on, and it puffs right back up.
  stickPatch() {
    const p = this.popped;
    if (!p || p.patched) return;
    p.patched = true;
    this.plaster = { x: p.x, y: p.y, t: 0 };
    this.events.mending?.(this);
  }

  updatePopped(dt) {
    const p = this.popped;
    p.t += dt;
    // Plumps up with a wobble each time.
    const to = p.patched ? 1 : p.filled * afterPop.plump;
    p.v += ((to - p.plump) * 190 - p.v * 11) * dt;
    p.plump += p.v * dt;
    if (!p.patched || p.plump < 0.995) return;
    this.popped = null;
    this.cheer = 1.2;
    this.kick(0.5);
    this.events.mended?.(this);
  }

  // How flat a popped squishy is (1 = a pancake).
  flatness() {
    const { t, plump } = this.popped;
    if (t < 0.09) return t / 0.09;
    return 1 - plump + 0.05 * Math.exp(-(t - 0.09) * 5) * Math.sin((t - 0.09) * 40);
  }

  updateDrop(dt) {
    this.landed += dt;
    if (this.dropY === 0) return;
    if (this.dropWait > 0) { this.dropWait -= dt; return; }
    this.dropV += 38 * dt;
    this.dropY += this.dropV * dt;
    if (this.dropY >= 0) {
      this.dropY = 0;
      this.landed = 0;
      this.events.land?.(this);
    }
  }

  updateFace(dt, held) {
    this.content = Math.max(0, this.content - dt);
    this.sad = Math.max(0, this.sad - dt);
    this.droop += (this.droopTo - this.droop) * (1 - Math.exp(-dt * 1.6));
    this.cheer = Math.max(0, this.cheer - dt);
    if (this.caught) this.caught += dt;
    if (this.plaster && (this.plaster.t += dt) > afterPop.patch) this.plaster = null;
    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = 1.6 + Math.random() * 3.4;

    if (this.frozenFace || this.caught || this.popped) return;
    const heldFor = held ? Math.max(...[...this.presses.values()].map((p) => p.t)) : 0;
    if (held && !this.emote && heldFor > 0.16) {
      this.emoteIndex = (this.emoteIndex + 1) % this.design.emotes.length;
      this.emote = emotes[this.design.emotes[this.emoteIndex]];
      this.bitsIn = 0.1;
      this.events.emote?.(this, this.emote);
    }
    if (!held && this.emote && this.squash < 0.05) this.emote = null;
    if (this.emote && held) {
      this.bitsIn -= dt;
      if (this.bitsIn < 0) {
        this.bitsIn = 0.45;
        this.events.bits?.(this, this.emote.bits);
      }
    }
  }

  // ---- bending ----

  scale() {
    if (this.still) return { sx: 1, sy: 1 };
    const breathe = this.presses.size ? 0 : Math.sin(this.time * 1.7) * 0.012;
    const land = this.landed < 1.5 ? 0.24 * Math.exp(-4.5 * this.landed) * Math.cos(15 * this.landed) : 0;
    const fall = this.dropY ? -0.12 : 0;
    const hop = this.cheer ? Math.sin(this.cheer * 12) * 0.09 * Math.min(1, this.cheer) : 0;
    if (this.popped) {
      const f = this.flatness();
      return { sx: 1 + 0.42 * f, sy: 1 - 0.8 * f };
    }
    const s = this.squash + this.wob * 0.9 + (land + fall + hop + this.sad * 0.12) * 2 + this.droop * 0.75 * Math.max(0, 1 - this.squash);
    return {
      sx: clamp(1 + 0.3 * s + this.lean.y * 0.32 - breathe * 0.5, 0.6, 1.6),
      sy: clamp(1 - 0.5 * s + breathe, 0.34, 1.6),
    };
  }

  startFrame() {
    this.now = this.scale();
    const live = [...this.presses.values()].filter((p) => !p.outside).map((p) => ({ ...p.body, depth: this.depthOf(p) }));
    this.bumps = [...this.dents, ...live];
  }

  // The big, simple squash: flatter and wider, and leaning with your finger.
  base(x, y) {
    const { sx, sy } = this.now;
    let X = x, Y = y;
    if (this.drive?.bend && !this.popped) [X, Y] = this.drive.bend(x, y);
    const h = clamp((1 - Y) / 2, 0, 1.15);
    const belly = 0.72 + 0.5 * Math.sin(Math.PI * clamp(h, 0, 1));
    X *= 1 + (sx - 1) * belly;
    Y = 1 - (1 - Y) * sy;
    X += this.lean.x * Math.pow(h, 1.4);
    Y += this.lean.y * h;
    return [X, Y];
  }

  // Then the dough inside moves about, and bulges push the skin out.
  deform(x, y) {
    let [X, Y] = this.base(x, y);
    if (this.dough?.awake) {
      const m = this.dough.moved(x, y, moved);
      X += m[0];
      Y += m[1];
    }
    for (const b of this.bulges) {
      const ax = x - b.x, ay = y - b.y;
      const r2 = (ax * ax + ay * ay) / (b.r * b.r);
      if (r2 > 4) continue;
      // Flat in the middle and steep at the sides, with a narrow neck, so it swells like a bubble.
      const w = Math.exp(-r2 * r2 * 0.9) * b.a, side = ax * -b.ny + ay * b.nx;
      const out = w * (1 - 0.55 * Math.min(1, (side * side) / (b.r * b.r))), wide = side * w * 1.7;
      X += b.nx * out - b.ny * wide;
      Y += b.ny * out + b.nx * wide;
    }
    return [X, this.drive?.floating ? Y : Math.min(Y, 1.02)];
  }

  toScreen(x, y) {
    const [X, Y] = this.deform(x, y);
    return [this.x + X * this.size, this.ground + (Y - 1 + this.dropY) * this.size];
  }

  // Lets us draw a small thing (an eye, a spot) so it bends with the squishy.
  within(ctx, x, y, draw) {
    const e = 0.05;
    const [ox, oy] = this.toScreen(x, y);
    const [ax, ay] = this.toScreen(x + e, y);
    const [bx, by] = this.toScreen(x, y + e);
    ctx.save();
    ctx.transform((ax - ox) / e, (ay - oy) / e, (bx - ox) / e, (by - oy) / e, ox, oy);
    draw(ctx);
    ctx.restore();
  }

  trace(ctx, pts, closed = true) {
    pts.forEach(([x, y], i) => {
      const [X, Y] = this.toScreen(x, y);
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    });
    if (closed) ctx.closePath();
  }

  // ---- drawing ----

  draw(ctx, look, glow = 0) {
    this.startFrame();
    const style = look.squishy;
    const S = this.size;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    if (this.emote?.shake && this.presses.size) ctx.translate(Math.sin(this.time * 42) * this.emote.shake * S, 0);
    if (this.sad) ctx.translate(Math.sin(this.sad * 26) * 0.03 * S * this.sad, 0);
    if (this.load > pressure.worry) { const k = (this.load - pressure.worry) * 0.075 * S; ctx.translate(Math.sin(this.time * 71) * k, Math.cos(this.time * 83) * k * 0.6); }
    if (this.cheer) ctx.translate(0, -Math.abs(Math.sin(this.cheer * 6)) * 0.16 * S * Math.min(1, this.cheer));

    this.drawShadow(ctx, style);
    if (glow) this.drawGlow(ctx, look, glow);
    if (style.kind === 'neon') this.drawNeon(ctx);
    if (style.kind === 'sticker') this.drawStickerEdge(ctx);
    if (this.popped) this.drawSplat(ctx, style);

    this.drawParts(ctx, 'back', style);
    ctx.beginPath();
    this.trace(ctx, this.shapes.body);
    ctx.fillStyle = this.skin ? '#ffffff' : this.bodyFill(ctx, style);
    ctx.fill();

    ctx.save();
    ctx.clip();
    if (this.skin) this.skin.forEach((layer) => this.warp(ctx, layer));
    else this.drawParts(ctx, 'in', style);
    if (this.secret) this.drawSecret(ctx);
    if (!this.still) this.drawShading(ctx, style);
    this.drawDents(ctx);
    this.drawPale(ctx);
    if (this.drive?.twist) this.drawTwist(ctx, style);
    this.drawCrinkle(ctx, style);
    ctx.restore();

    this.drawOutline(ctx, style);
    this.drawParts(ctx, 'front', style);
    if (style.kind !== 'sticker' && !this.still) this.drawShine(ctx, style);
    if (this.grime) this.drawGrime(ctx);
    this.drawFace(ctx, look);
    for (const b of this.bulges) this.drawFillingFrom(ctx, b, style);
    if (this.popped && !this.popped.patched) this.drawHole(ctx, style);
    if (this.plaster) this.drawPlaster(ctx, style);
    if (this.caught) this.drawStamp(ctx, look);
    ctx.restore();
  }

  // Stretched skin goes thin and pale, with a shiny spot, like a balloon about to go.
  drawPale(ctx) {
    const S = this.size;
    for (const b of this.bulges) {
      const amount = clamp(b.a / 0.4, 0, 1);
      if (amount < 0.03) continue;
      const [x, y] = this.toScreen(b.x - b.nx * 0.08, b.y - b.ny * 0.08);
      const g = ctx.createRadialGradient(x, y, 0, x, y, S * (0.34 + 0.4 * amount));
      g.addColorStop(0, `rgba(255,253,248,${0.94 * amount})`);
      g.addColorStop(0.55, `rgba(255,253,248,${0.78 * amount})`);
      g.addColorStop(1, 'rgba(255,253,248,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - S, y - S, S * 2, S * 2);
      this.within(ctx, b.x - b.nx * 0.17 - 0.07, b.y - b.ny * 0.17 - 0.05, () => {
        ctx.fillStyle = `rgba(255,255,255,${amount})`;
        ctx.beginPath(); ctx.ellipse(0, 0, 0.075, 0.035, -0.6, 0, 7); ctx.fill();
      });
    }
    const p = this.drive?.pale;
    if (!p) return;
    const [x, y] = this.toScreen(p.x, p.y);
    const g = ctx.createRadialGradient(x, y, 0, x, y, S * 0.95);
    g.addColorStop(0, `rgba(255,253,248,${0.85 * p.amount})`);
    g.addColorStop(1, 'rgba(255,253,248,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - S * 3, y - S * 3, S * 6, S * 6);
  }

  drawFillingFrom(ctx, b, style) {
    if (b.fill < 0.12) return;
    const [x, y] = this.toScreen(b.x, b.y), [ix, iy] = this.toScreen(b.x - b.nx * 0.2, b.y - b.ny * 0.2);
    this.drawFilling(ctx, x, y, Math.atan2(y - iy, x - ix), 0.3 + 0.7 * b.fill, b.skin, style);
  }

  // White filling squeezing out through a split in the skin.
  drawFilling(ctx, x, y, angle, amount, skin, style = { edge: 0.055, ink: '#2b2140', kind: 'sticker' }) {
    const wob = Math.sin(this.time * 11 + x) * 0.02;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(this.size * amount, this.size * amount);
    // Sideways is out of the skin.
    const lumps = [[0.1, 0, 0.24], [0.06, -0.19, 0.16], [0.07, 0.19, 0.15], [0.25, -0.08 + wob, 0.17], [0.27, 0.1 - wob, 0.14], [0.37 + wob, 0, 0.11]];
    const edge = (style.edge / amount) * 0.9, ink = this.edgeColor(style);
    const paint = (color, extra) => { ctx.fillStyle = color; for (const [lx, ly, r] of lumps) { ctx.beginPath(); ctx.arc(lx, ly, r + extra, 0, 7); ctx.fill(); } };
    paint(ink, edge);
    paint('#fffdf8', 0);
    ctx.fillStyle = 'rgba(150,120,190,.2)';
    for (const [lx, ly, r] of [[0.13, 0.21, 0.09], [0.22, 0.06, 0.07], [0.05, -0.1, 0.07]]) { ctx.beginPath(); ctx.ellipse(lx, ly, r * 1.3, r * 0.6, 0.5, 0, 7); ctx.fill(); }
    // The stretched lip of skin it's squeezing out of.
    ctx.beginPath();
    ctx.roundRect(-0.13, -0.27, 0.2, 0.54, 0.1);
    ctx.fillStyle = mix(skin, '#fffdf8', 0.55);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = edge;
    ctx.stroke();
    ctx.restore();
  }

  // The filling spread out on the shelf after a pop.
  drawSplat(ctx, style) {
    // While it's being mended, all the filling is up on the wall instead.
    const k = smooth(this.popped.t / 0.14) * (this.popped.mending ? 1 - smooth((this.popped.t - 0.1) / 0.25) : 1);
    if (k <= 0) return;
    ctx.save();
    ctx.translate(this.x, this.ground);
    ctx.scale(this.size, this.size);
    const lumps = [[-1.55, 0.09], [-1.32, 0.2], [-0.98, 0.38], [-0.5, 0.52], [0.05, 0.46], [0.54, 0.54], [0.98, 0.36], [1.3, 0.21], [1.53, 0.1]];
    for (const [color, extra] of [[this.edgeColor(style), style.edge * 0.9], ['#fffdf8', 0]]) {
      ctx.fillStyle = color;
      for (const [x, r] of lumps) { ctx.beginPath(); ctx.ellipse(x * k, 0.01, (r + 0.08) * k + extra, r * k + extra, 0, Math.PI, 0); ctx.fill(); }
    }
    ctx.restore();
  }

  // Where it popped, with a bit of filling showing.
  drawHole(ctx, style) {
    this.within(ctx, this.popped.x, this.popped.y, () => {
      ctx.beginPath();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = i % 2 ? 0.1 : 0.2; ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r); }
      ctx.closePath();
      ctx.fillStyle = '#fffdf8';
      ctx.fill();
      ctx.strokeStyle = this.edgeColor(style);
      ctx.lineWidth = 0.045;
      ctx.stroke();
    });
  }

  drawPlaster(ctx, style) {
    const { x, y, t } = this.plaster;
    this.within(ctx, x, y, () => {
      ctx.globalAlpha = smooth(t / 0.12) * (1 - smooth((t - afterPop.patch + 1) / 1));
      const k = 1 + 0.5 * Math.exp(-t * 9);
      ctx.scale(k, k);
      this.drawPatchShape(ctx, this.edgeColor(style));
    });
  }

  drawPatchShape(ctx, ink) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 0.035;
    for (const turn of [0.7, -0.7]) {
      ctx.save();
      ctx.rotate(turn);
      ctx.fillStyle = '#ffd9b5';
      ctx.beginPath(); ctx.roundRect(-0.27, -0.085, 0.54, 0.17, 0.08); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#ffeedd';
    ctx.fillRect(-0.07, -0.07, 0.14, 0.14);
  }

  // Creases across the middle when it's being wrung out like a towel.
  drawTwist(ctx, style) {
    const turn = clamp(this.drive.twist, -1.4, 1.4), amount = Math.min(1, Math.abs(turn));
    ctx.strokeStyle = alpha(style.ink || shade(this.color('detail'), -0.4), 0.32 * amount);
    ctx.lineWidth = this.size * 0.045;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) {
        const v = k / 10 - 0.5;
        const [x, y] = this.toScreen(i * 0.36 + v * turn * 1.5, v * 0.95);
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }

  color(name) {
    const c = this.design.colors[name] || this.design.colors.base;
    return this.tint ? mix(c, this.tint.color, this.tint.amount) : c;
  }

  // Bends a flat picture to match the squash.
  warp(ctx, picture) {
    const { x, y, size } = skinBox;
    if (this.still) {
      ctx.drawImage(picture, this.x + x * this.size, this.ground + (y - 1) * this.size, size * this.size, size * this.size);
      return;
    }
    const grid = [];
    for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) grid.push(this.toScreen(x + (i / GRID) * size, y + (j / GRID) * size));
    drawBent(ctx, picture, grid);
  }

  drawGrime(ctx) {
    ctx.save();
    ctx.beginPath();
    this.trace(ctx, this.shapes.body);
    for (const p of this.shapes.parts) if (p.layer === 'front') this.trace(ctx, p.pts);
    ctx.clip();
    for (const layer of this.grime) this.warp(ctx, layer);
    ctx.restore();
  }

  bodyFill(ctx, style) {
    const S = this.size, base = this.color('base');
    if (style.kind === 'sticker') return base;
    const [tx, ty] = this.toScreen(-0.3, -0.5);
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, S * 2);
    const [light, dark] = style.kind === 'neon' ? [0.35, -0.42] : [0.42, -0.16];
    g.addColorStop(0, shade(base, light));
    g.addColorStop(0.45, base);
    g.addColorStop(1, shade(base, dark));
    return g;
  }

  drawShadow(ctx, style) {
    const near = clamp(1 + this.dropY / 9, 0.2, 1);
    ctx.fillStyle = style.shadow;
    ctx.globalAlpha = near;
    ctx.beginPath();
    ctx.ellipse(this.x + this.lean.x * 0.1 * this.size, this.ground + this.size * 0.02, this.size * 1.06 * this.now.sx * near, this.size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawGlow(ctx, look, glow) {
    ctx.strokeStyle = alpha(look.glow, 0.35 + 0.3 * glow);
    for (const w of [0.42, 0.28]) {
      ctx.lineWidth = this.size * w;
      ctx.beginPath();
      this.trace(ctx, this.shapes.body);
      ctx.stroke();
    }
  }

  drawNeon(ctx) {
    const [x, y] = this.toScreen(0, 0.1);
    const g = ctx.createRadialGradient(x, y, this.size * 0.5, x, y, this.size * 1.7);
    g.addColorStop(0, alpha(this.color('base'), 0.5));
    g.addColorStop(1, alpha(this.color('base'), 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - this.size * 1.8, y - this.size * 1.8, this.size * 3.6, this.size * 3.6);
  }

  drawStickerEdge(ctx) {
    const edges = [this.shapes.body, ...this.shapes.parts.filter((p) => p.layer === 'front' || (p.layer === 'back' && p.kind === 'shape')).map((p) => p.pts)];
    const tails = this.shapes.parts.filter((p) => p.layer === 'back' && p.kind === 'line');
    for (const [color, width, dy] of [['rgba(60,40,90,.16)', 0.24, 0.05], ['#ffffff', 0.24, 0]]) {
      ctx.save();
      ctx.translate(0, dy * this.size);
      ctx.strokeStyle = color;
      ctx.lineWidth = width * this.size;
      ctx.beginPath();
      edges.forEach((pts) => this.trace(ctx, pts));
      ctx.stroke();
      for (const t of tails) {
        ctx.lineWidth = (width + t.width) * this.size;
        ctx.beginPath();
        this.trace(ctx, t.pts, false);
        ctx.stroke();
      }
      ctx.fillStyle = color;
      for (const b of this.bulges) if (b.fill > 0.12) {
        const [x, y] = this.toScreen(b.x + b.nx * 0.18 * b.fill, b.y + b.ny * 0.18 * b.fill);
        ctx.beginPath(); ctx.arc(x, y, this.size * (0.36 * b.fill + 0.13), 0, 7); ctx.fill();
      }
      ctx.restore();
    }
  }

  drawOutline(ctx, style) {
    ctx.beginPath();
    this.trace(ctx, this.shapes.body);
    ctx.strokeStyle = this.edgeColor(style);
    ctx.lineWidth = style.edge * this.size;
    ctx.stroke();
  }

  edgeColor(style) {
    if (style.kind === 'sticker') return style.ink;
    return style.kind === 'neon' ? shade(this.color('base'), 0.55) : alpha(this.color('detail'), 0.55);
  }

  drawParts(ctx, layer, style) {
    const S = this.size;
    for (const p of this.shapes.parts) {
      if (p.layer !== layer) continue;
      if (p.kind === 'dot') {
        this.within(ctx, p.x, p.y, () => {
          ctx.fillStyle = this.color(p.fill);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        continue;
      }
      ctx.beginPath();
      this.trace(ctx, p.pts, p.kind === 'shape');
      if (p.kind === 'line') {
        if (layer === 'back') {
          ctx.strokeStyle = this.edgeColor(style);
          ctx.lineWidth = (p.width + style.edge * 2) * S;
          ctx.stroke();
        }
        ctx.strokeStyle = this.skin ? this.tail || '#ffffff' : this.color(p.stroke);
        ctx.lineWidth = p.width * S;
        ctx.stroke();
      } else {
        ctx.fillStyle = this.skin ? '#ffffff' : this.color(p.fill);
        ctx.fill();
        if (this.skin) {
          ctx.save();
          ctx.clip();
          this.skin.forEach((layer) => this.warp(ctx, layer));
          ctx.restore();
          ctx.beginPath();
          this.trace(ctx, p.pts);
        }
        if (style.kind === 'sticker' && !p.plain) {
          ctx.strokeStyle = layer !== 'in' ? style.ink : alpha(style.ink, 0.28);
          ctx.lineWidth = style.edge * S * 0.8;
          ctx.stroke();
        }
      }
    }
  }

  drawShading(ctx, style) {
    const S = this.size;
    if (style.kind === 'sticker') {
      // A crisp comic-book shadow down one side.
      ctx.beginPath();
      ctx.rect(this.x - S * 3, this.ground - S * 5, S * 6, S * 6);
      this.shapes.body.forEach(([x, y], i) => {
        const [X, Y] = this.toScreen(x, y);
        if (i) ctx.lineTo(X - S * 0.12, Y - S * 0.1); else ctx.moveTo(X - S * 0.12, Y - S * 0.1);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(80,30,110,.17)';
      ctx.fill('evenodd');
      return;
    }
    const top = this.ground - S * 1.1 * this.now.sy;
    const g = ctx.createLinearGradient(0, top, 0, this.ground);
    g.addColorStop(0, alpha(this.color('detail'), 0));
    g.addColorStop(1, alpha(this.color('detail'), style.kind === 'neon' ? 0.7 : 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(this.x - S * 2.4, top, S * 4.8, S * 2.4);
  }

  drawDents(ctx) {
    const S = this.size;
    const hard = this.feel.fakeness;
    for (const d of this.bumps) {
      const [x, y] = this.toScreen(d.x, d.y);
      const r = S * (0.44 - 0.2 * hard) * (0.7 + 0.3 * Math.min(1, d.depth));
      const strength = Math.min(1, d.depth);
      const dark = shade(this.color('detail'), -0.35);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, alpha(dark, 0.55 * strength));
      g.addColorStop(0.55, alpha(dark, 0.3 * strength));
      g.addColorStop(1, alpha(dark, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.42 * strength})`;
      ctx.lineWidth = S * 0.055;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.95, 0.5, 2.3);
      ctx.stroke();
    }
  }

  drawShine(ctx, style) {
    const spot = this.design.family === 'cakes' ? [-0.62, -0.3] : [-0.56, -0.36];
    this.within(ctx, spot[0], spot[1], () => {
      ctx.fillStyle = `rgba(255,255,255,${style.shine})`;
      ctx.rotate(-0.7);
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.19, 0.085, 0, 0, Math.PI * 2);
      ctx.ellipse(-0.29, 0.03, 0.05, 0.045, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  face() {
    const rest = { eyes: this.blinkIn < 0 ? 'blink' : 'open', mouth: this.design.face?.mouth };
    if (this.popped?.patched) return { eyes: 'arc', mouth: 'smile' };
    if (this.popped?.filled > 0.5) return { eyes: 'worried', mouth: 'wavy' };
    if (this.caught || this.popped) return { eyes: 'dizzy', mouth: 'wavy' };
    if (this.cheer) return { eyes: 'arc', mouth: 'laugh' };
    if (this.sad) return { eyes: 'worried', mouth: 'frown' };
    if (this.droop > 0.4 && !this.presses.size) return { eyes: 'worried', mouth: 'frown' };
    if (this.frozenFace) return rest;
    if (this.load > pressure.worry) return { eyes: 'worried', mouth: 'wavy' };
    if (this.emote) return this.emote;
    if (this.presses.size || this.load > pressure.bulge) return { eyes: 'wide', mouth: 'oh' };
    if (this.content) return { eyes: 'arc', mouth: this.design.face?.mouth };
    return rest;
  }

  drawFace(ctx, look) {
    if (this.design.eyes) return this.drawOwnFace(ctx, look);
    const f = this.design.face;
    if (!f) return;
    const mid = f.x || 0;
    const { eyes, mouth } = this.face();
    const ink = look.faceInk;
    const k = f.size;
    for (const side of [-1, 1]) {
      this.within(ctx, mid + side * (f.gap + 0.22), f.y + 0.2, () => {
        ctx.fillStyle = 'rgba(255,122,152,.6)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 0.12 * k, 0.075 * k, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      this.within(ctx, mid + side * f.gap, f.y, () => {
        ctx.scale(k, k);
        drawEyes(ctx, eyes, side, ink, this.look);
      });
    }
    this.within(ctx, mid, f.y + 0.21, () => {
      ctx.scale(k, k);
      drawMouth(ctx, mouth, ink, this.time);
    });
  }

  // Drawings keep the eyes they were drawn with. Blinks and squish faces go over the top.
  drawOwnFace(ctx, look) {
    const { eyes } = this.face();
    if (eyes === 'open' || (eyes === 'wide' && !this.emote)) return;
    this.design.eyes.forEach((e, i) => this.within(ctx, e.x, e.y, () => {
      ctx.fillStyle = e.lid;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.rx * 1.15, e.ry * 1.15, 0, 0, 7);
      ctx.fill();
      const k = clamp(Math.max(e.rx, e.ry) / 0.11, 0.5, 2.2);
      ctx.scale(k, k);
      drawEyes(ctx, eyes, i ? 1 : -1, look.faceInk, this.look);
    }));
  }

  // Gold stars that only the right water brings out.
  drawSecret(ctx) {
    ctx.save();
    ctx.globalAlpha = this.secret;
    for (const [x, y, r] of [[-0.6, -0.3, 0.13], [0.62, -0.1, 0.11], [-0.72, 0.5, 0.1], [0.5, 0.72, 0.14], [-0.2, 0.84, 0.1], [0.24, -0.52, 0.12], [-0.24, -0.62, 0.08]]) {
      this.within(ctx, x, y, () => {
        ctx.rotate(this.time * 0.6 + x * 5);
        ctx.fillStyle = '#ffe23d';
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.lineWidth = 0.03;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, q = i % 2 ? r * 0.5 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
      });
    }
    ctx.restore();
  }

  // Fakes crease like plastic where you press them. Sneakier fakes crease much less.
  drawCrinkle(ctx, style) {
    const c = this.crinkle;
    if (!c) return;
    const fade = clamp(this.presses.size ? 1 : 1 - c.t / 0.4, 0, 1) * Math.pow(this.feel.fakeness, 3);
    this.within(ctx, c.x, c.y, () => {
      for (const [color, width, off] of [['#ffffff', 0.035, 0.018], [style.kind === 'sticker' ? style.ink : shade(this.color('detail'), -0.45), 0.028, 0]]) {
        ctx.strokeStyle = alpha(color, 0.8 * fade);
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = c.seed + i * 0.9;
          const long = 0.36 + 0.14 * Math.sin(i * 5 + c.seed);
          ctx.moveTo(Math.cos(a) * 0.17 + off, Math.sin(a) * 0.17 + off);
          ctx.lineTo(Math.cos(a + 0.22) * long * 0.68 + off, Math.sin(a + 0.22) * long * 0.68 + off);
          ctx.lineTo(Math.cos(a) * long + off, Math.sin(a) * long + off);
        }
        ctx.stroke();
      }
    });
  }

  drawStamp(ctx, look) {
    const pop = 1 + 1.6 * Math.pow(1 - smooth(this.caught / 0.22), 2);
    ctx.save();
    ctx.translate(this.x, this.ground - this.size * 1.72);
    ctx.rotate(-0.14);
    ctx.scale(pop * this.size, pop * this.size);
    ctx.globalAlpha = smooth(this.caught / 0.15);
    ctx.fillStyle = '#e8304f';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.roundRect(-0.72, -0.27, 1.44, 0.54, 0.14);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 0.42px ${look.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FAKE!', 0, 0.02);
    ctx.restore();
  }
}
