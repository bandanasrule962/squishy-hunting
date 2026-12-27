// The Squish Room: take one of your squishies and squeeze it every way you can think of.
// Each way to squish is one entry in `ways`. Each one bends the squishy differently,
// and the dough inside (js/dough.js) does the rest.
import { designs } from '../data/squishies.js';
import { pressure } from '../data/squishing.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { designOf } from '../designs.js';
import { mix, shade } from '../colors.js';
import { clamp } from '../util.js';
import { Mending } from './mending.js';

const INK = '#2b2140';
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const soft = (n, most) => most * Math.tanh(n / most);

// `detail` can be { mend: id } to bring one that needs mending.
export function start(app, detail) {
  const { save } = app;
  // One of each kind, newest first, plus every popped one.
  const mine = [], seen = new Set();
  for (const owned of save.owned().filter((o) => !o.fake && designOf(o.design)).reverse()) {
    if (!save.isPopped(owned)) { if (seen.has(owned.design)) continue; seen.add(owned.design); }
    if (owned.id === detail?.mend) mine.unshift(owned); else mine.push(owned);
  }
  const practice = !mine.length;
  const list = practice ? designs.filter((d) => d.rarity === 'common').slice(0, 3) : mine.map((o) => designOf(o.design));
  const fromHome = Boolean(detail?.mend);
  const practicePops = new Set(); // practice ones aren't saved, so remember them here
  const hands = new Hands(app, () => [toy]);
  const plain = hands.events();
  let toy = null, at = 0;
  let mending = null, aside = 0; // while mending, the hand and press move aside
  let way = 'hand';
  let fingers = new Map();
  let t = 0; // how far the hand or press has closed (seconds of holding)
  let blobs = []; // squishy bulging out between the fingers of the hand
  let tired = false; // after a pop, lift your finger before squeezing again
  let turn = 0, turnV = 0; // for twisting
  let pulls = [], strain = 0; // for stretching. Hold a stretch or a twist and it slowly gives way
  let shelf = 0, held = 1; // the hand holds it above the shelf. If it pops, it drops down
  let clock = 0, squishes = 0;
  const skin = save.avatar().skin;

  const events = {
    ...plain,
    press: (s) => { plain.press(s); squishes++; },
    pop: (s) => {
      plain.pop(s);
      // Whatever was bulging between the fingers bursts too.
      for (const b of blobs) if (b.a > 0.3) for (let i = 0; i < 4; i++) app.bits.add('fluff', s.x + b.x * s.size, s.ground + (b.y - 1) * s.size, { vx: (Math.random() - 0.5) * s.size * 8, vy: -Math.random() * s.size * 6, g: s.size * 11, r: s.size * (0.06 + Math.random() * 0.1), spin: 5, life: 0.9, color: '#fffdf8' });
      tired = true;
      t = 0; turn = turnV = 0; pulls = []; strain = 0; blobs = [];
      if (practice) practicePops.add(at); else save.popped(mine[at].id);
      mend({ x: s.popped.x, y: s.popped.y - 1 });
      app.say('POP! Slide the filling back in!');
    },
    mended: (s) => { plain.mended(s); mending = null; tired = fingers.size > 0; },
  };

  function mend(from) {
    toy.popped.mending = true;
    mending = new Mending(app, toy, { from, done: () => {
      if (practice) practicePops.delete(at); else save.mended(mine[at].id);
      app.say('All better! Good as new!');
      nextButton(true);
    } });
  }

  // After mending one from home, the way back is right there.
  function nextButton(better) {
    if (fromHome && better) app.button('Back home', 'house', 'glow', () => app.go('home'));
    else app.button('Next squishy', 'forward', 'quiet', () => { bring(at + 1); nextButton(); layout(); if (!mending) app.say(practice ? 'Get your own from the store!' : `${list[at].name}! ${ways[way].hint}`); });
  }

  // How open or closed the hand and the press are, from 0 to 1.
  const closed = () => smooth(t / 1.7);
  const building = () => clamp(t / 2.7, 0, 1.4);

  // ---- the different ways to squish ----

  const rows = [0.13, 0.41, 0.69, 0.97]; // where the hand's four fingers go
  const top = () => Math.min(...toy.shapes.body.map((p) => p[1]));

  const ways = {
    fingers: { name: 'Fingers', icon: 'finger', hint: 'Squeeze! Try pinching with two or three fingers.' },

    // A big hand closes round the bottom. Everything has to go somewhere!
    hand: {
      name: 'Hand', icon: 'hand', hint: 'Hold to squeeze! Let go before it pops…', lift: 0.42,
      drive: () => {
        const k = closed();
        return {
          load: building(), floating: true, spots: () => [],
          bend: (x, y) => {
            const held = smooth((y - 0.03) / 0.3), ripple = 0.07 * Math.cos(((y - rows[0]) / 0.28) * Math.PI * 2);
            return [x * (1 - k * held * (0.44 + ripple) + k * (1 - held) * 0.3), y - k * (0.62 * (1 - smooth((y + 0.4) / 1.3)) - 0.16 * smooth((y - 0.7) / 0.4))];
          },
          collide: (px, py, i) => {
            if (py[i] < 0.17 || py[i] > 1.08) return;
            const most = 1.1 - k * 0.42;
            if (px[i] > most) px[i] = most;
            if (px[i] < -most) px[i] = -most;
          },
        };
      },
    },

    // A press comes down from above and it all oozes out of the sides.
    press: {
      name: 'Press', icon: 'press', hint: 'Hold to squash it flat!',
      drive: () => {
        const k = closed(), y0 = top(), plate = plateAt(), tall = (1 - plate) / (1 - y0);
        return {
          load: building(),
          bend: (x, y) => {
            const h = clamp((1 - y) / (1 - y0), 0, 1), K = Math.min(1, tall);
            return [x * (1 + (1 - K) * 0.8 * (0.5 + Math.sin(Math.PI * h) * 0.75)), 1 - (1 - y) * K];
          },
          collide: k > 0.02 ? (px, py, i) => { if (py[i] < plate) py[i] = plate; } : null,
          spots: () => sides().map((p) => ({ ...p, size: 0.55, r: 0.4 })),
        };
      },
    },

    // Grab it and pull. The other side is held by a peg, or by your other finger.
    stretch: {
      name: 'Stretch', icon: 'stretch', hint: 'Grab it and pull!',
      drive: () => {
        const far = Math.max(0, ...pulls.map((p) => Math.hypot(p.dx, p.dy)));
        const ends = pulls.length === 1 ? [...pulls, peg(pulls[0])] : pulls;
        if (ends.length < 2) return { load: 0, bend: (x, y) => [x, y] };
        const [a, b] = ends, ax = b.x - a.x, ay = b.y - a.y, long = Math.hypot(ax, ay) || 1, ux = ax / long, uy = ay / long;
        const more = Math.max(0, Math.hypot(ax + b.dx - a.dx, ay + b.dy - a.dy) / long - 1), less = Math.max(0, 1 - Math.hypot(ax + b.dx - a.dx, ay + b.dy - a.dy) / long);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        return {
          load: clamp((more * 0.78 + less * 0.95 + far * 0.1) / Math.sqrt(toy.feel.strong) + strain, 0, 1.4),
          pale: { ...mid, amount: smooth((more - 0.45) / 1.1) },
          // Stretched skin goes pale in the middle, and tears on the top edge there.
          spots: () => {
            const [nx, ny] = ux > 0 ? [uy, -ux] : [-uy, ux];
            const score = (p) => (p[0] - mid.x) * nx + (p[1] - mid.y) * ny - Math.abs((p[0] - mid.x) * ux + (p[1] - mid.y) * uy) * 1.5;
            const [x, y] = toy.shapes.body.reduce((q, p) => (score(p) > score(q) ? p : q));
            return [{ x, y, nx, ny, size: 0.16, r: 0.3 }];
          },
          bend: (x, y) => {
            const s = ((x - a.x) * ux + (y - a.y) * uy) / long, w = smooth(s * 0.8 + 0.1);
            const across = (x - mid.x) * -uy + (y - mid.y) * ux;
            const waist = Math.exp(-((s - 0.5) ** 2) / 0.16);
            const thin = 1 / (1 + more * (0.25 + 0.75 * waist)) + less * 0.7 * waist - 1;
            return [x + a.dx * (1 - w) + b.dx * w - uy * across * thin, y + a.dy * (1 - w) + b.dy * w + ux * across * thin];
          },
        };
      },
    },

    // Wring it out like a wet towel.
    twist: {
      name: 'Twist', icon: 'twist', hint: 'Slide sideways to wring it out!', lift: 0.12,
      drive: () => {
        const n = Math.min(1.25, Math.abs(turn));
        return {
          load: Math.min(1.4, Math.abs(turn) * 0.92 + strain), twist: turn, floating: true,
          spots: () => { const y0 = top(); return [{ x: 0.35, y: y0 * 0.7, nx: 0.75, ny: -0.65, size: 0.36 }, { x: -0.55, y: 0.72, nx: -0.85, ny: 0.5, size: 0.36 }]; },
          bend: (x, y) => {
            const h = clamp((y + 0.05) / 1.05, -1.2, 1.1), a = turn * h * 0.95;
            const waist = Math.exp(-h * h * 5);
            const wide = 1 - 0.52 * n * waist + 0.16 * n * (1 - waist);
            return [x * wide * (0.45 + 0.55 * Math.cos(a)), y * (1 - 0.06 * n) + x * Math.sin(a) * 0.3];
          },
        };
      },
    },
  };

  const plateAt = () => { const y0 = top(); return y0 - 0.3 + closed() * (0.3 + (1 - y0) * 0.74); };

  // The left and right edges, about halfway down.
  function sides() {
    const { body } = toy.shapes, out = [];
    for (const side of [-1, 1]) {
      const best = body.reduce((a, p) => (side * p[0] - Math.abs(p[1] - 0.3) * 0.8 > side * a[0] - Math.abs(a[1] - 0.3) * 0.8 ? p : a));
      out.push({ x: best[0], y: best[1], nx: side, ny: 0 });
    }
    return out;
  }

  // Where the peg goes: on the edge, across from your finger.
  function peg(p) {
    const long = Math.hypot(p.x, p.y - 0.1) || 1;
    const ux = long < 0.25 ? -1 : -p.x / long, uy = long < 0.25 ? 0 : -(p.y - 0.1) / long;
    return { x: ux * 0.75, y: clamp(0.1 + uy * 0.75, -0.7, 0.8), dx: 0, dy: 0, peg: true };
  }

  // ---- choosing ----

  function bring(n) {
    at = (n + list.length) % list.length;
    toy = new Squishy(list[at], { events });
    toy.canPop = true;
    mending = null;
    if (practice ? practicePops.has(at) : save.isPopped(mine[at])) { toy.goFlat(); held = 0; aside = 1; mend(); } else toy.dropIn(0);
    reset();
  }

  function reset() {
    hands.held.clear();
    mending?.letGo();
    toy.presses.clear();
    fingers = new Map();
    t = 0; turn = turnV = 0; pulls = []; strain = 0; blobs = []; tired = false;
    toy.drive = way === 'fingers' ? null : ways[way].drive();
  }

  function show() {
    if (!mending) app.say(practice ? `Practice squishy! ${ways[way].hint}` : ways[way].hint);
    app.tools(Object.entries(ways).map(([id, w]) => ({ id, label: w.name, icon: w.icon })), way, (id) => {
      app.markTool(way, false);
      way = id;
      app.markTool(way, true);
      reset();
      if (mending) mending.hint(); else app.say(ways[way].hint);
      layout();
    });
nextButton();
  }

  function layout() {
    const { area, W } = app;
    const size = Math.min(W / 4.5, area.h / 4.1, 210);
    shelf = area.y + area.h * 0.9;
    toy.place(W / 2, shelf - size * (ways[way].lift || 0) * held, size);
    app.paintWall([{ x: W / 2 - size * 2, y: shelf, w: size * 4, t: size * 0.15 }]);
  }

  // ---- moving ----

  function squeezeBetween(dt) {
    if (way !== 'hand') return;
    if (!blobs.length) {
      // One for each gap between the fingers, plus one that sneaks out past the fingertips.
      const color = toy.skinAt(0, 0.4);
      blobs = [[0.12, 0, 0.3], [-0.22, 1, 0.2], [0.3, 2, 0.42], [-0.86, 1, 0.34], [-0.8, 0, 0.5]].map(([x, gap, from], i) => ({ x: x + (Math.random() - 0.5) * 0.12, y: (rows[gap] + rows[gap + 1]) / 2, from, a: 0, v: 0, fill: 0, color: i > 2 ? color : toy.skinAt(x, 0.1 + gap * 0.3), tip: i > 2 }));
    }
    for (const [i, b] of blobs.entries()) {
      const to = smooth((toy.load - b.from) / 0.55) * (1 + 0.06 * Math.sin(clock * 10 + i * 2) * toy.load);
      for (let k = 0; k < 4; k++) { b.v += ((to - b.a) * 260 - b.v * 11) * (dt / 4); b.a += b.v * (dt / 4); }
      b.fill += (smooth((toy.load - pressure.filling - i * 0.05) / 0.3) - b.fill) * (1 - Math.exp(-dt * 9));
    }
  }

  // ---- drawing ----

  function inUnits(ctx, draw) {
    ctx.save();
    ctx.translate(toy.x, toy.ground - toy.size);
    ctx.scale(toy.size, toy.size);
    ctx.lineCap = ctx.lineJoin = 'round';
    draw();
    ctx.restore();
  }

  const shaking = () => (toy.load > pressure.worry ? Math.sin(clock * 60) * 0.02 : 0);

  // The hand waits at the side, reaching in, then slides round and grips.
  const reach = () => { const k = closed(); return [(1 - k) * 1.5 + shaking() + aside * 14, (1 - k) * 0.12 + 0.12]; };

  function handBehind(ctx) {
    inUnits(ctx, () => {
      ctx.translate(...reach());
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.055;
      ctx.fillStyle = shade(skin, -0.14);
      ctx.beginPath(); ctx.roundRect(-0.55, -0.34, 2.0, 1.5, 0.5); ctx.fill(); ctx.stroke();
    });
  }

  function handInFront(ctx) {
    const k = closed();
    inUnits(ctx, () => {
      ctx.translate(...reach());
      // The arm and the back of the hand.
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.055;
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(1.08, -0.17);
      ctx.bezierCurveTo(1.5, -0.3, 1.8, 0.02, 2.0, 0.28);
      ctx.lineTo(14, 6.4); ctx.lineTo(13.6, 7.1); ctx.lineTo(1.75, 1.3);
      ctx.bezierCurveTo(1.45, 1.2, 1.25, 1.12, 1.08, 1.02);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      rows.map((y) => y - 0.12).forEach((y, i) => {
        const tip = -[0.62, 0.78, 0.68, 0.48][i], lift = (1 - k) * (i - 1.5) * 0.09, curl = k * 0.05;
        const from = 1.2 - Math.abs(i - 1.5) * 0.05;
        // Each finger bends a little at the knuckle.
        for (const [color, w] of [[INK, 0.236 + 0.11], [skin, 0.236]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(from, y); ctx.quadraticCurveTo(0.35, y - curl + lift * 0.4, tip, y + lift); ctx.stroke();
        }
        ctx.fillStyle = mix(skin, '#ffffff', 0.55);
        ctx.strokeStyle = 'rgba(43,33,64,.45)';
        ctx.lineWidth = 0.025;
        ctx.beginPath(); ctx.ellipse(tip - 0.02, y + lift, 0.08, 0.066, 0, 0, 7); ctx.fill(); ctx.stroke();
        for (const x of [0.02, 0.5]) { ctx.beginPath(); ctx.moveTo(x + 0.02, y - 0.06); ctx.quadraticCurveTo(x - 0.02, y, x + 0.02, y + 0.06); ctx.stroke(); }
      });
      // Hides the line where the fingers join the hand.
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.roundRect(1.14, -0.1, 0.4, 1.04, 0.15); ctx.fill();
      ctx.strokeStyle = 'rgba(43,33,64,.45)';
      ctx.lineWidth = 0.035;
      for (const y of rows) { ctx.beginPath(); ctx.arc(1.2, y - 0.12, 0.09, -1.1, 1.1); ctx.stroke(); }
    });
  }

  // Squishy erupting through the gaps, over the top of the fingers.
  function between(ctx) {
    for (const b of blobs) {
      const a = Math.max(0, b.a);
      if (a < 0.04) continue;
      const pale = clamp(a * 1.1 - 0.25, 0, 0.92), wide = b.tip ? 0.3 : 0.4, tall = b.tip ? 0.24 : 0.23;
      const x = b.x - (b.tip ? a * 0.16 : 0);
      if (b.fill > 0.12) toy.drawFilling(ctx, toy.x + (x - (b.tip ? 0.2 : 0)) * toy.size, toy.ground + (b.y - (b.tip ? 0 : tall * 0.62) - 1) * toy.size, b.tip ? Math.PI : -Math.PI / 2, b.fill * 0.85, b.color);
      inUnits(ctx, () => {
        ctx.translate(x, b.y);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, wide * a);
        g.addColorStop(0, mix(b.color, '#fffdf8', pale));
        g.addColorStop(0.6, mix(b.color, '#fffdf8', pale * 0.75));
        g.addColorStop(1, mix(b.color, '#fffdf8', pale * 0.15));
        ctx.beginPath();
        ctx.ellipse(0, 0, wide * a + 0.03, tall * a + 0.02, 0, 0, 7);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.05;
        ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
        ctx.beginPath(); ctx.ellipse(-wide * a * 0.4, -tall * a * 0.42, 0.075 * a, 0.035 * a, -0.4, 0, 7); ctx.fill();
      });
    }
  }

  function drawPress(ctx) {
    inUnits(ctx, () => {
      const y = plateAt() + shaking() * 0.5 - aside * 4;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.055;
      ctx.fillStyle = '#b9b4c6';
      ctx.beginPath(); ctx.rect(-0.16, y - 6, 0.32, 5.75); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff5c93';
      ctx.beginPath(); ctx.roundRect(-1.75, y - 0.34, 3.5, 0.3, 0.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd02e';
      ctx.beginPath(); ctx.roundRect(-0.5, y - 0.62, 1, 0.3, 0.1); ctx.fill(); ctx.stroke();
    });
  }

  function drawPegs(ctx) {
    if (pulls.length !== 1) return;
    const p = peg(pulls[0]), [x, y] = toy.toScreen(p.x, p.y), S = toy.size;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(S, S);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.05;
    ctx.fillStyle = '#3f9bff';
    ctx.beginPath(); ctx.arc(0, 0, 0.17, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.arc(-0.05, -0.05, 0.045, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawTwistArrows(ctx) {
    if (fingers.size || Math.abs(turn) > 0.06) return;
    inUnits(ctx, () => {
      ctx.strokeStyle = app.look.css.button;
      ctx.lineWidth = 0.09;
      const nudge = Math.sin(clock * 3) * 0.1;
      for (const side of [-1, 1]) {
        const x = side * (1.55 + nudge * side);
        ctx.beginPath(); ctx.moveTo(x - side * 0.3, 0.1); ctx.lineTo(x, 0.1); ctx.moveTo(x - side * 0.15, -0.05); ctx.lineTo(x, 0.1); ctx.lineTo(x - side * 0.15, 0.25); ctx.stroke();
      }
    });
  }

  bring(0);
  show();

  return {
    layout,
    squishies: () => [toy],
    stop() { toy.voice = null; },
    update(dt) {
      clock += dt;
      held += ((toy.popped ? 0 : 1) - held) * (1 - Math.exp(-dt * (toy.popped ? 14 : 5)));
      aside += ((toy.popped ? 1 : 0) - aside) * (1 - Math.exp(-dt * 7));
      mending?.update(dt);
      toy.ground = shelf - toy.size * (ways[way].lift || 0) * held;
      if (way === 'fingers' || toy.dropY || toy.popped) return;
      const holding = fingers.size > 0 && !tired;
      if (way === 'hand' || way === 'press') t = holding ? Math.min(4, t + dt / toy.feel.strong) : Math.max(0, Math.min(t, 1.7) - dt * 4.5);
      strain = holding && toy.load > 0.6 ? strain + dt * 0.1 : 0;
      if (way === 'twist') {
        if (holding) {
          const f = [...fingers.values()][0];
          const to = soft((f.x - f.x0) / (toy.size * 1.05), 1.5);
          turn += (to - turn) * (1 - Math.exp(-dt * 13));
          turnV = 0;
        } else for (let i = 0; i < 4; i++) { // spins back, past the middle and back again
          const w = 2 * Math.PI * Math.max(1.2, toy.feel.hz * 0.7);
          turnV += (-w * w * turn - 2 * Math.max(0.14, toy.feel.damp * 0.8) * w * turnV) * (dt / 4);
          turn += turnV * (dt / 4);
        }
      }
      if (way === 'stretch') {
        for (const p of pulls) {
          const f = fingers.get(p.id);
          if (f && !tired) {
            const dx = (f.x - f.x0) / toy.size, dy = (f.y - f.y0) / toy.size, far = Math.hypot(dx, dy) || 1, k = soft(far, 3) / far;
            p.dx += (dx * k - p.dx) * (1 - Math.exp(-dt * 18));
            p.dy += (dy * k - p.dy) * (1 - Math.exp(-dt * 18));
          } else { const k = Math.exp(-dt * 26 * Math.min(1, 1.2 / toy.feel.rise)); p.dx *= k; p.dy *= k; }
        }
        pulls = pulls.filter((p) => fingers.has(p.id) || Math.hypot(p.dx, p.dy) > 0.01);
      }
      toy.drive = ways[way].drive();
      squeezeBetween(dt);
    },
    draw(ctx) {
      if (way === 'hand') handBehind(ctx);
      toy.draw(ctx, app.look);
      if (way === 'hand') { handInFront(ctx); between(ctx); }
      if (way === 'press') drawPress(ctx);
      if (way === 'stretch') drawPegs(ctx);
      if (way === 'twist' && !mending) drawTwistArrows(ctx);
      mending?.draw(ctx);
      if (!squishes && !mending && !fingers.size && way !== 'twist' && !toy.dropY) app.pointHere(ctx, toy.x, toy.ground - toy.size * 0.8, toy.size, clock);
    },
    down(id, x, y) {
      if (toy.dropY) return;
      if (mending) { mending.down(id, x, y); return; }
      if (way === 'fingers') { hands.down(id, x, y); return; }
      fingers.set(id, { x, y, x0: x, y0: y });
      if (fingers.size === 1) { tired = false; squishes++; app.sound.squish(toy.feel); toy.hush?.(); }
      if (way === 'stretch' && pulls.filter((p) => fingers.has(p.id)).length < 2) {
        toy.startFrame();
        const b = toy.toBody(toy.toUnit(x, y));
        pulls = pulls.filter((p) => fingers.has(p.id));
        pulls.push({ id, x: clamp(b.x, -0.95, 0.95), y: clamp(b.y, -1, 0.95), dx: 0, dy: 0 });
      }
    },
    move(id, x, y) {
      if (mending) { mending.move(id, x, y); return; }
      if (way === 'fingers') { hands.move(id, x, y); return; }
      const f = fingers.get(id);
      if (f) { f.x = x; f.y = y; }
    },
    up(id) {
      if (mending) mending.up(id);
      if (way === 'fingers') { hands.up(id); return; }
      if (!fingers.delete(id) || fingers.size) return;
      tired = false;
      if (toy.popped) return;
      toy.sinceRelease = 0;
      toy.kick(-0.22 * toy.feel.wobble * Math.min(1, toy.load + 0.2));
      toy.hush = app.sound.puffUp(toy.feel, Math.min(1, toy.load + 0.2));
    },
    test: { get mending() { return mending; }, ways, bring, get toy() { return toy; }, get blobs() { return blobs; }, get t() { return t; }, set t(v) { t = v; }, get way() { return way; }, list },
  };
}
