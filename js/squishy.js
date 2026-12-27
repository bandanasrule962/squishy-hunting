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

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const softLimit = (n, max) => max * Math.tanh(n / max);
const DENT_SIZE = 0.42;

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
    return this.dropY === 0 && Math.abs(u.x) < 1.2 && u.y > -1.2 && u.y < 1.12;
  }

  // Which bit of the squishy is under the finger (roughly undoes the squash).
  toBody(u) {
    const { sx, sy } = this.scale();
    const h = clamp((1 - u.y) / 2 / sy, 0, 1.1);
    return { x: (u.x - this.lean.x * Math.pow(h, 1.4)) / sx, y: 1 - (1 - u.y + this.lean.y * h) / sy };
  }

  // force below 1 is a gentle touch, like a brush.
  press(id, px, py, force = 1) {
    const u = this.toUnit(px, py);
    const b = this.toBody(u);
    this.presses.set(id, { x: u.x, y: u.y, x0: u.x, y0: u.y, h: clamp((1 - b.y) / 2, 0.3, 1), body: b, trail: b, t: 0, force });
    this.kick(0.12 * this.feel.wobble * force);
    this.deepest = 0;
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
    p.body = this.toBody(u);
    const gone = Math.hypot(p.body.x - p.trail.x, p.body.y - p.trail.y);
    if (gone > 0.2) {
      if (Math.hypot(p.trail.x, p.trail.y) < 1.2) this.dents.push({ ...p.trail, depth: 0.55 * this.feel.give * p.force });
      if (this.dents.length > 14) this.dents.shift();
      p.trail = p.body;
      this.events.smear?.(this);
    }
  }

  release(id) {
    const p = this.presses.get(id);
    if (!p) return;
    this.presses.delete(id);
    this.dents.push({ ...p.body, depth: this.depthOf(p) });
    if (this.presses.size) return;
    this.sinceRelease = 0;
    this.kick(-0.2 * this.feel.wobble * (0.4 + this.squash) - 0.12 * this.feel.fakeness);
    if (this.squash > 0.1) this.squeezed = true;
    this.events.release?.(this);
  }

  kick(amount) { this.wobV += amount * 2 * Math.PI * this.feel.hz; }

  depthOf(p) { return p.force * this.feel.give * (0.55 + 0.45 * (1 - Math.exp(-p.t / this.feel.sink))); }

  // ---- movement ----

  update(dt) {
    this.time += dt;
    this.updateDrop(dt);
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
      this.lean.x += (softLimit(leanX, 0.7) * reach - this.lean.x) * follow;
      this.lean.y += (softLimit(leanY, 0.6) * reach - this.lean.y) * follow;
      this.lean.vx = this.lean.vy = 0;
    } else {
      const was = this.squash;
      this.sinceRelease += dt;
      // Waits a moment, then slowly puffs up.
      const rate = (3.4 / feel.rise) * (0.12 + 0.88 * smooth(this.sinceRelease / (feel.rise * 0.4)));
      this.squash *= Math.exp(-dt * rate);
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

    this.updateFace(dt, held);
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
    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = 1.6 + Math.random() * 3.4;

    if (this.frozenFace || this.caught) return;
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
    const s = this.squash + this.wob * 0.9 + (land + fall + hop + this.sad * 0.12) * 2 + this.droop * 0.75 * Math.max(0, 1 - this.squash);
    return {
      sx: clamp(1 + 0.3 * s + this.lean.y * 0.32 - breathe * 0.5, 0.6, 1.6),
      sy: clamp(1 - 0.5 * s + breathe, 0.34, 1.6),
    };
  }

  startFrame() {
    this.now = this.scale();
    const live = [...this.presses.values()].map((p) => ({ ...p.body, depth: this.depthOf(p) }));
    this.bumps = [...this.dents, ...live];
  }

  deform(x, y) {
    const { sx, sy } = this.now;
    let X = x, Y = y;
    for (const d of this.bumps) {
      const vx = x - d.x, vy = y - d.y;
      const r2 = (vx * vx + vy * vy) / (DENT_SIZE * DENT_SIZE);
      if (r2 > 7) continue;
      // Squish spreads out around the finger, and the top sags under it.
      const w = Math.exp(-r2) * d.depth;
      X += vx * w * 0.42;
      Y += vy * w * 0.42 + (vy < 0 ? w * 0.2 : 0);
    }
    const h = clamp((1 - Y) / 2, 0, 1.15);
    const belly = 0.72 + 0.5 * Math.sin(Math.PI * clamp(h, 0, 1));
    X *= 1 + (sx - 1) * belly;
    Y = 1 - (1 - Y) * sy;
    X += this.lean.x * Math.pow(h, 1.4);
    Y += this.lean.y * h;
    return [X, Math.min(Y, 1.02)];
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
    if (this.cheer) ctx.translate(0, -Math.abs(Math.sin(this.cheer * 6)) * 0.16 * S * Math.min(1, this.cheer));

    this.drawShadow(ctx, style);
    if (glow) this.drawGlow(ctx, look, glow);
    if (style.kind === 'neon') this.drawNeon(ctx);
    if (style.kind === 'sticker') this.drawStickerEdge(ctx);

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
    this.drawCrinkle(ctx, style);
    ctx.restore();

    this.drawOutline(ctx, style);
    this.drawParts(ctx, 'front', style);
    if (style.kind !== 'sticker' && !this.still) this.drawShine(ctx, style);
    if (this.grime) this.drawGrime(ctx);
    this.drawFace(ctx, look);
    if (this.caught) this.drawStamp(ctx, look);
    ctx.restore();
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
    if (this.caught) return { eyes: 'dizzy', mouth: 'wavy' };
    if (this.cheer) return { eyes: 'arc', mouth: 'laugh' };
    if (this.sad) return { eyes: 'worried', mouth: 'frown' };
    if (this.droop > 0.4 && !this.presses.size) return { eyes: 'worried', mouth: 'frown' };
    if (this.frozenFace) return rest;
    if (this.emote) return this.emote;
    if (this.presses.size) return { eyes: 'wide', mouth: 'oh' };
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
