// Painting: copy the squishy's colours, then your painting comes alive.
import { designs } from '../data/squishies.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { flatPicture, colouringPage, newLayer, shapesOf } from '../shapes.js';
import { shuffle, clamp } from '../util.js';

const paints = ['#f2425f', '#ff8a3c', '#ffd02e', '#54b95c', '#3f9bff', '#8a5cf0', '#8a5a3c', '#ffffff'];
const brushes = { thick: 0.17, thin: 0.07 };

// How close two colours look, from 0 (nothing like it) to 1 (the same).
function closeness(r1, g1, b1, r2, g2, b2) {
  const r = (r1 + r2) / 2;
  const far = Math.sqrt((2 + r / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - r) / 256) * (b1 - b2) ** 2);
  return clamp(1 - (far - 45) / 270, 0, 1);
}

export function scorePainting(design, painting) {
  const small = (source) => {
    const { ctx } = newLayer(72);
    ctx.drawImage(source, 0, 0, 72, 72);
    return ctx.getImageData(0, 0, 72, 72).data;
  };
  const want = small(flatPicture(design).canvas);
  const got = small(painting);
  let total = 0, good = 0;
  for (let i = 0; i < want.length; i += 4) {
    if (want[i + 3] < 200) continue;
    total++;
    if (got[i + 3] > 100) good += closeness(want[i], want[i + 1], want[i + 2], got[i], got[i + 1], got[i + 2]);
  }
  return clamp((good / total) * 1.15 - 0.05, 0, 1); // scored generously
}

export function start(app) {
  let design = null;
  let model = null; // the one to copy
  let mine = null; // the one you paint
  let paint = null;
  let color = '';
  let brush = 'thick';
  let done = false;
  let rubIn = 0;
  const strokes = new Map();
  const hands = new Hands(app, () => (done ? [mine, model] : [model]));

  function setTools() {
    // The squishy's own colours, mixed in with some others to choose from.
    const own = ['base', 'accent', 'detail', 'pink', 'berry', 'leaf'].map((k) => design.colors[k]).filter(Boolean);
    const all = shuffle([...new Set([...own, ...paints.slice(0, 12 - own.length)])]);
    if (!all.includes('#ffffff')) all[all.findIndex((c) => !own.includes(c))] = '#ffffff';
    color = all.find((c) => c !== '#ffffff');
    const list = [
      ...all.map((c, i) => ({ id: c, label: `Paint ${i + 1}`, color: c })),
      { id: 'thick', label: 'Big', icon: 'thick' },
      { id: 'thin', label: 'Small', icon: 'thin' },
    ];
    app.tools(list, color, (id) => {
      if (id in brushes) brush = id; else color = id;
      show();
    });
    const show = () => list.forEach((t) => app.markTool(t.id, t.id === color || t.id === brush));
    show();
  }

  function newPicture() {
    design = shuffle(designs.filter((d) => !d.picture && d.id !== design?.id))[0]; // drawings have no lines to colour in
    done = false;
    strokes.clear();
    model = new Squishy(design, { events: hands.events() });
    mine = new Squishy(design, { events: hands.events() });
    paint = newLayer();
    mine.still = true;
    mine.skin = [paint.canvas, colouringPage(design, app.look.squishy.ink || app.look.faceInk).canvas];
    setTools();
    app.say('Paint yours to match!');
    app.button('Done', 'done', 'quiet', finish);
    layout();
  }

  function layout() {
    const { area } = app;
    const wide = area.w > area.h * 1.15;
    const shelves = [];
    if (wide) {
      const size = Math.min(area.h * 0.4, area.w * 0.2);
      const small = size * 0.55;
      const ground = area.y + area.h * 0.93;
      model.place(area.w * 0.24, ground, small);
      mine.place(area.w * 0.62, ground, size);
      shelves.push({ x: area.w * 0.24 - small * 1.6, y: ground, w: small * 3.2, t: small * 0.17 });
    } else {
      const size = Math.min(area.h * 0.27, area.w * 0.34);
      const small = Math.min(size * 0.5, area.h * 0.14);
      model.place(area.w / 2, area.y + small * 2.25, small);
      mine.place(area.w / 2, area.y + area.h * 0.97, size);
      shelves.push({ x: area.w / 2 - small * 1.8, y: model.ground, w: small * 3.6, t: small * 0.17 });
    }
    app.paintWall(shelves);
  }

  function brushTo(id, px, py) {
    const at = { x: (px - mine.x) / mine.size, y: 1 + (py - mine.ground) / mine.size };
    const from = strokes.get(id) || at;
    const { ctx } = paint;
    ctx.strokeStyle = color;
    ctx.lineWidth = brushes[brush] * 2;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(at.x + 0.0001, at.y);
    ctx.stroke();
    strokes.set(id, at);
    // The tail is one thin line, so one touch fills it in.
    for (const p of shapesOf(design).parts.filter((q) => q.layer === 'back')) {
      if (Math.hypot(at.x, at.y) < 0.9 || !p.pts.some(([x, y]) => x > 1 && Math.hypot(x - at.x, y - at.y) < 0.16)) continue;
      mine.tail = color;
      ctx.lineWidth = p.width;
      ctx.beginPath();
      p.pts.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
    }
  }

  function finish() {
    if (done) return;
    done = true;
    strokes.clear();
    const score = scorePainting(design, paint.canvas);
    const earned = app.pay('paint', score);
    // Flatten the paint and the lines into one solid picture, ready to bend.
    const whole = newLayer(512);
    whole.ctx.setTransform(1, 0, 0, 1, 0, 0);
    whole.ctx.fillStyle = '#ffffff';
    whole.ctx.fillRect(0, 0, 512, 512);
    mine.skin.forEach((layer) => whole.ctx.drawImage(layer, 0, 0));
    mine.skin = [whole.canvas];
    mine.still = false;
    mine.landed = 0;
    mine.cheer = 1.6;
    app.party();
    app.tools(null);
    const praise = score > 0.75 ? 'Wow, a perfect copy!' : score > 0.4 ? 'Great painting!' : 'One of a kind!';
    app.say(`${praise} ${earned} coins! It's alive, so squeeze it!`);
    app.button('Paint another', 'again', 'glow', newPicture);
  }

  newPicture();

  return {
    layout,
    squishies: () => [model, mine],
    update(dt) {
      if (strokes.size && (rubIn -= dt) < 0) { rubIn = 0.13; app.sound.rub('paint'); }
    },
    draw(ctx) {
      model.draw(ctx, app.look);
      mine.draw(ctx, app.look);
      if (!done) for (const at of strokes.values()) {
        ctx.strokeStyle = app.look.css.ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(mine.x + at.x * mine.size, mine.ground + (at.y - 1) * mine.size, brushes[brush] * mine.size, 0, 7);
        ctx.stroke();
      }
    },
    down(id, x, y) {
      if (hands.down(id, x, y) || done) return;
      brushTo(id, x, y);
    },
    move(id, x, y) {
      if (strokes.has(id)) brushTo(id, x, y);
      else hands.move(id, x, y);
    },
    up(id) { strokes.delete(id); hands.up(id); },
    test: { finish, brushTo, setColor: (c) => { color = c; }, get design() { return design; }, get mine() { return mine; }, get paint() { return paint; } },
  };
}
