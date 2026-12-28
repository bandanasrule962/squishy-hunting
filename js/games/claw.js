// Claw machine: slide to steer, grab a squishy, carry it to the chute.
import { playDesigns } from '../designs.js';
import { Squishy } from '../squishy.js';
import { shuffle, clamp, pick } from '../util.js';
import { designOf } from '../designs.js';
import { clawKeeper } from '../data/cast.js';
import { Hands } from '../hands.js';
import { drawBubble } from '../worker.js';

const TRIES = 4;
const SQUISHIES = 5;

export function start(app) {
  const { sound, look } = app;
  let box = null; // sizes of the machine on screen
  let toys = []; // { s, x (0..1 across), y (squishies above the floor), v, state }
  let prizes = [];
  let tries = TRIES;
  let phase = 'steer'; // steer -> down -> grip -> up -> carry -> (let go) -> steer
  let clock = 0;
  let over = false;
  let motorIn = 0;
  let wait = 0;
  const claw = { x: 0.6, to: 0.6, y: 0, swing: 0, swingV: 0, closed: 0, held: null, grip: 0, slipAt: 0 };

  // The duck who looks after the machine. It cheers you on, and you can squeeze it.
  const hands = new Hands(app, () => [keeper]);
  const keeper = new Squishy(designOf(clawKeeper.design), { events: hands.events() });
  let speech = '', speechFor = 0, bubble = null;
  function quack(text) {
    speech = text;
    speechFor = 2.6;
    keeper.kick(0.4);
    sound.chatter(8);
  }

  function newGame() {
    toys = shuffle(playDesigns()).slice(0, SQUISHIES).map((d, i) => ({
      s: new Squishy(d), x: 0.36 + i * 0.137 + (Math.random() - 0.5) * 0.03, y: 0, v: 0, state: 'floor',
    }));
    prizes = [];
    tries = TRIES;
    over = false;
    Object.assign(claw, { x: 0.6, to: 0.6, y: 0, closed: 0, held: null });
    phase = 'steer';
    hint();
    layout();
  }

  function layout() {
    const { area } = app;
    let w = Math.min(area.w - 28, area.h * 0.92, 720), h = Math.min(area.h - 8, w * 1.22);
    let y = area.y + (area.h - h) / 2;
    const side = (area.w - w) / 2;
    const beside = side > 130;
    if (!beside) { // no room at the side, so the duck stands on top
      const tall = clamp(area.h * 0.15, 62, 120);
      h = Math.min(h, area.h - tall - 6);
      w = Math.min(w, h * 1.1);
      y = area.y + tall + (area.h - tall - h) / 2;
      const size = tall / 2.45, kx = (area.w - w) / 2 + w * 0.13;
      keeper.place(kx, y + 3, size);
      bubble = { x: kx + size * 1.25, y: y - tall * 0.95, w: area.w - kx - size * 1.25 - 14, h: tall * 0.8 };
    } else {
      const size = Math.min(side * 0.36, area.h * 0.17), ground = area.y + area.h * 0.94;
      keeper.place(side * 0.5, ground, size);
      bubble = { x: 14, y: ground - size * 2.5 - area.h * 0.3, w: side - 24, h: area.h * 0.27, down: true };
    }
    const x = (area.w - w) / 2;
    box = { x, y, w, h, top: y + h * 0.13, floor: y + h * 0.8, chute: 0.23, toy: Math.min(w * 0.07, h * 0.085) };
    app.paintWall(beside ? [{ x: keeper.x - keeper.size * 1.15, y: keeper.ground, w: keeper.size * 2.3, t: keeper.size * 0.16 }] : []);
    placeToys();
  }

  const toX = (u) => box.x + u * box.w;
  const drop = () => box.floor - box.toy * 1.95 - box.top - box.h * 0.05; // how far the claw goes down
  const clawTip = () => ({ x: toX(claw.x) + Math.sin(claw.swing) * box.h * 0.12, y: box.top + box.h * 0.05 + claw.y * drop() });

  function hint() {
    const left = `${tries} ${tries === 1 ? 'try' : 'tries'} left`;
    if (over) return;
    if (phase === 'steer') {
      app.say(`Slide to steer. ${left}`);
      app.button('Grab!', 'down', 'glow', grab);
    } else if (phase === 'carry') {
      app.say('Got one! Slide it over the chute.');
      app.button('Let go!', 'open', claw.x < box.chute - 0.04 ? 'glow' : 'quiet', letGo);
    } else app.button('Grab!', 'down', 'quiet', () => {});
  }

  function grab() {
    if (phase !== 'steer' || over) return;
    tries--;
    phase = 'down';
    claw.to = claw.x;
    app.say('Here it goes...');
    hint();
  }

  function letGo() {
    if (phase !== 'carry') return;
    release();
    phase = 'steer';
    wait = 0.9; // let it land before the next go
    hint();
  }

  function release() {
    const toy = claw.held;
    claw.held = null;
    if (!toy) return;
    sound.clunk();
    toy.x = (clawTip().x - box.x) / box.w;
    toy.v = 0;
    toy.state = toy.x < box.chute - 0.01 ? 'chute' : 'fall';
    if (toy.state === 'chute') toy.x = clamp(toy.x, 0.1, box.chute - 0.1);
  }

  function pickUp() {
    const reach = box.toy * 1.05 / box.w;
    const near = toys.filter((t) => t.state === 'floor').sort((a, b) => Math.abs(a.x - claw.x) - Math.abs(b.x - claw.x))[0];
    const off = near ? Math.abs(near.x - claw.x) / reach : 9;
    if (off > 1) return;
    near.state = 'held';
    near.s.kick(0.4);
    claw.held = near;
    claw.grip = 1 - off;
    // A grab right at the edge slips on the way up. Closer to the middle always holds.
    claw.slipAt = claw.grip < 0.3 ? 0.45 : -1;
    sound.squish(near.s.feel);
  }

  function endOfTry() {
    if (over || toys.some((t) => t.state === 'fall' || t.state === 'chute')) return;
    if (tries > 0 && toys.length) return;
    if (phase !== 'steer') return;
    over = true;
    const earned = app.pay('claw', prizes.length / 3);
    if (prizes.length) app.party();
    quack(clawKeeper.end);
    app.say(prizes.length ? `You won ${prizes.length}! ${earned} coins!` : `So close! ${earned} coins for trying!`);
    app.button('Play again', 'again', 'glow', newGame);
  }

  function moveClaw(dt) {
    const old = claw.x;
    if (phase === 'steer' || phase === 'carry') {
      const top = 0.75 * dt;
      claw.x += clamp((claw.to - claw.x) * Math.min(1, dt * 7), -top, top);
      if (Math.abs(claw.x - old) > dt * 0.05 && (motorIn -= dt) < 0) { motorIn = 0.12; sound.motor(); }
      if (phase === 'carry') hint();
    }
    const pull = (claw.x - old) / dt || 0;
    claw.swingV += (-46 * claw.swing - 3.4 * claw.swingV - pull * 11) * dt;
    claw.swing = clamp(claw.swing + claw.swingV * dt, -0.6, 0.6);

    if (phase === 'down') {
      claw.y = Math.min(1, claw.y + dt * 0.95);
      if ((motorIn -= dt) < 0) { motorIn = 0.1; sound.motor(); }
      if (claw.y >= 1) { phase = 'grip'; wait = 0.35; pickUp(); sound.clunk(); }
    } else if (phase === 'grip') {
      claw.closed = Math.min(1, claw.closed + dt * 5);
      if ((wait -= dt) <= 0) phase = 'up';
    } else if (phase === 'up') {
      claw.y = Math.max(0, claw.y - dt * 0.7);
      if ((motorIn -= dt) < 0) { motorIn = 0.12; sound.motor(); }
      if (claw.held && claw.y < claw.slipAt) { release(); app.say('Oh, it slipped! Aim for the middle.'); }
      if (claw.y <= 0) {
        phase = claw.held ? 'carry' : 'steer';
        claw.to = claw.x;
        if (!claw.held && !over) {
          const slipped = claw.slipAt > 0;
          claw.slipAt = -1;
          hint();
          if (tries) app.say(slipped ? 'It slipped! Aim for the middle.' : 'Missed! Line it up with the dots.');
          quack(pick(clawKeeper.miss));
        } else hint();
      }
    }
    if (phase === 'steer') claw.closed = Math.max(0, claw.closed - dt * 5);
  }

  function moveToys(dt) {
    const high = box.toy;
    for (const t of toys) {
      if (t.state === 'fall' || t.state === 'chute') {
        t.v += 24 * dt;
        t.y -= t.v * dt;
        if (t.state === 'fall' && t.y <= 0) {
          t.y = 0;
          t.state = 'floor';
          t.s.landed = 0;
          sound.plop();
        } else if (t.state === 'chute' && t.y < -(box.h * 0.2) / high) {
          t.state = 'won';
          t.s.landed = 0;
          t.s.cheer = 2;
          prizes.push(t.s);
          sound.win();
          app.bits.coins(toX(0.12), box.floor, 5);
          app.say('You got one!');
          keeper.cheer = 1.4;
          quack(pick(clawKeeper.win));
        }
      }
    }
    toys = toys.filter((t) => t.state !== 'won');
    // Squishies on the floor nudge each other apart and stay out of the chute.
    const floor = toys.filter((t) => t.state === 'floor').sort((a, b) => a.x - b.x);
    const gap = (box.toy * 1.9) / box.w;
    for (let i = 1; i < floor.length; i++) {
      const over = gap - (floor[i].x - floor[i - 1].x);
      if (over > 0) { floor[i].x += over * 0.5 * Math.min(1, dt * 12); floor[i - 1].x -= over * 0.5 * Math.min(1, dt * 12); }
    }
    const edge = (box.toy * 1.05) / box.w;
    for (const t of floor) t.x = clamp(t.x, box.chute + edge + 0.01, 0.97 - edge);
  }

  function placeToys() {
    for (const t of toys) {
      if (t.state === 'held') {
        const tip = clawTip();
        t.s.place(tip.x, tip.y + box.toy * 1.95, box.toy);
        t.y = (box.floor - t.s.ground) / box.toy;
      } else t.s.place(toX(t.x), box.floor - t.y * box.toy, box.toy);
    }
    prizes.forEach((s, i) => s.place(toX(0.34 + i * 0.15), box.y + box.h * 0.965, box.toy * 0.72));
  }

  // ---- drawing ----

  function round(ctx, x, y, w, h, r, fill, line) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line) { ctx.strokeStyle = '#2b2140'; ctx.lineWidth = line; ctx.stroke(); }
  }

  function drawClaw(ctx) {
    const tip = clawTip();
    const k = box.toy;
    const rail = box.top + box.h * 0.012;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2b2140';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(toX(claw.x), rail); ctx.lineTo(tip.x, tip.y - k * 0.3); ctx.stroke();
    round(ctx, toX(claw.x) - k * 0.7, rail - k * 0.3, k * 1.4, k * 0.5, 8, look.css.button, 4);
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(-claw.swing * 0.6);
    const spread = 1.12 - claw.closed * (claw.held ? 0.22 : 0.62);
    for (const [line, width] of [['#2b2140', k * 0.3], ['#c9d3e6', k * 0.15]]) {
      ctx.strokeStyle = line;
      ctx.lineWidth = width;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * k * 0.2, 0);
        ctx.lineTo(side * k * spread, k * 0.62);
        ctx.lineTo(side * k * spread * 0.72, k * 1.28);
        ctx.stroke();
      }
    }
    round(ctx, -k * 0.42, -k * 0.38, k * 0.84, k * 0.56, 8, '#ff6b81', 4);
    ctx.restore();
  }

  function draw(ctx) {
    const { x, y, w, h, top, floor } = box;
    const line = Math.max(4, w * 0.011);
    const chuteX = toX(box.chute);
    round(ctx, x, y + 8, w, h, 30, 'rgba(40,20,70,.2)');
    round(ctx, x, y, w, h, 30, '#ff8fa9', line);
    // The window.
    round(ctx, x + w * 0.03, top - h * 0.03, w * 0.94, floor - top + h * 0.03, 14, '#d6f1ff', line * 0.8);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    for (const [a, b] of [[0.62, 0.1], [0.76, 0.04]]) {
      ctx.beginPath();
      ctx.moveTo(toX(a), top - h * 0.04); ctx.lineTo(toX(a + b), top - h * 0.04); ctx.lineTo(toX(a + b - 0.3), floor); ctx.lineTo(toX(a - 0.3), floor);
      ctx.fill();
    }
    // The chute.
    ctx.fillStyle = '#7a5bc7';
    ctx.fillRect(x, floor - h * 0.1, chuteX - x, h * 0.12);
    ctx.fillStyle = '#4b3389';
    ctx.beginPath(); ctx.ellipse((x + w * 0.03 + chuteX) / 2, floor - h * 0.1, (chuteX - x) * 0.4, h * 0.018, 0, 0, 7); ctx.fill();
    ctx.restore();

    if (phase === 'steer' && !over) {
      ctx.setLineDash([3, 13]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(43,33,64,.5)';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(toX(claw.x), clawTip().y + box.toy * 1.6); ctx.lineTo(toX(claw.x), floor - 6); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, floor - y + 6); ctx.clip();
    for (const t of toys) if (t.state !== 'chute' && t.state !== 'held') t.s.draw(ctx, look);
    if (claw.held) claw.held.s.draw(ctx, look);
    drawClaw(ctx);
    ctx.restore();
    // Falling into the chute: hidden once it drops below the rim.
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, floor - h * 0.095 - y); ctx.clip();
    for (const t of toys) if (t.state === 'chute') t.s.draw(ctx, look);
    ctx.restore();
    // The chute's front, with an arrow to aim for.
    round(ctx, x + w * 0.03, floor - h * 0.095, chuteX - x - w * 0.03, h * 0.095, 6, '#9a7be6', line * 0.8);
    const bob = Math.sin(clock * 5) * 4 * (phase === 'carry' ? 1 : 0);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = line;
    ctx.lineCap = ctx.lineJoin = 'round';
    const ax = (x + w * 0.03 + chuteX) / 2, ay = floor - h * 0.047 + bob, a = h * 0.024;
    ctx.beginPath(); ctx.moveTo(ax, ay - a); ctx.lineTo(ax, ay + a); ctx.moveTo(ax - a * 0.8, ay + a * 0.2); ctx.lineTo(ax, ay + a); ctx.lineTo(ax + a * 0.8, ay + a * 0.2); ctx.stroke();
    // The prize shelf.
    round(ctx, x + w * 0.03, floor + h * 0.03, w * 0.94, h * 0.145, 14, '#fff3d6', line * 0.8);
    ctx.fillStyle = '#2b2140';
    ctx.font = `800 ${Math.round(h * 0.032)}px ${look.font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Prizes', x + w * 0.065, floor + h * 0.102);
    prizes.forEach((s) => s.draw(ctx, look));
    // One light for each try.
    for (let i = 0; i < TRIES; i++) {
      ctx.beginPath();
      ctx.arc(x + w / 2 + (i - (TRIES - 1) / 2) * w * 0.075, y + h * 0.05, w * 0.022, 0, 7);
      ctx.fillStyle = i < tries ? '#ffe45c' : '#b9506a';
      ctx.fill();
      ctx.strokeStyle = '#2b2140';
      ctx.lineWidth = line * 0.7;
      ctx.stroke();
    }
  }

  const steer = (x) => { if (phase === 'steer' || phase === 'carry') claw.to = clamp((x - box.x) / box.w, 0.12, 0.93); };
  newGame();
  quack(clawKeeper.hello);

  return {
    layout,
    squishies: () => [keeper, ...toys.map((t) => t.s), ...prizes],
    update(dt) {
      clock += dt;
      if (!dt) return;
      speechFor -= dt;
      if (wait > 0 && phase === 'steer') wait -= dt;
      moveClaw(dt);
      moveToys(dt);
      placeToys();
      if (wait <= 0) endOfTry();
    },
    draw(ctx) {
      draw(ctx);
      keeper.draw(ctx, look);
      if (speechFor > 0) drawBubble(ctx, speech, bubble.x, bubble.y, bubble.w, bubble.h, look, bubble.down);
    },
    down(id, x, y) {
      if (hands.down(id, x, y)) return quack(pick(clawKeeper.poke));
      return steer(x);
    },
    move: (id, x, y) => (hands.held.has(id) ? hands.move(id, x, y) : steer(x)),
    up: (id) => hands.up(id),
    test: { keeper, grab, letGo, claw, get toys() { return toys; }, get prizes() { return prizes; }, get phase() { return phase; }, get over() { return over; }, get tries() { return tries; }, get box() { return box; } },
  };
}
