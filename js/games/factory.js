// The Squishy Factory: photograph a drawing (or draw one here), cut it out, colour it in,
// and bring it to life. Drawings stay on this iPad.
import { openPage, findDrawings, pieceFromBlob, pieceFromLoop, cutOut, pourPaint, findEye, usualFaint } from '../cutout.js';
import { families } from '../data/squishies.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { pick, clamp } from '../util.js';

const paints = ['#ff6b7f', '#ff9b3d', '#ffd84d', '#8edb6e', '#54c5b0', '#6fb8ff', '#a986ff', '#ff9ed0', '#c98a5b', '#b9b4c6', '#ffffff'];
const pens = ['#2b2140', '#e8304f', '#ff8a1f', '#ffc800', '#37a84a', '#2f7fff', '#8a4fd0', '#8a5a3c'];
const feels = [['gooey', 'Gooey', 'drip'], ['foam', 'Foamy', 'cube'], ['marshmallow', 'Puffy', 'cloud'], ['jelly', 'Jiggly', 'wink'], ['gummy', 'Stretchy', 'stretch']];
const sillyNames = ['Squidge', 'Wobbles', 'Pudding', 'Boop', 'Mr Squish', 'Bubbles', 'Noodle', 'Jellybean', 'Puffin', 'Sir Squeezy', 'Biscuit', 'Zoomy', 'Splodge', 'Button', 'Tater Tot', 'Fluffy McSquash'];

export function start(app) {
  const { save, sound } = app;
  let step = 'start'; // start -> draw or pick -> tidy -> colour -> eyes -> feel -> name -> done
  let page = null, found = null, shine = null;
  let piece = null, cut = null, toy = null;
  let options = { faint: usualFaint, gap: 0 };
  let color = paints[5], pen = pens[0];
  let eyes = [], drawnFace = false;
  let feel = 'gooey', family = 'blobs', name = '';
  let loop = null, rubbing = false, rebuildIn = 0;
  let sheet = null, stroke = null, inked = false;
  let clock = 0;
  let view = { x: 0, y: 0, k: 1 };
  const hands = new Hands(app, () => (toy && (step === 'feel' || step === 'name' || step === 'done') ? [toy] : []));

  function go(next) {
    step = next;
    loop = null;
    show();
    app.relayout();
  }

  const design = () => ({
    id: 'mine-now', made: true, traced: true, family, texture: feel, name, voice: 1.1, emotes: ['happy', 'giggly', 'sleepy'],
    colors: { base: '#ffffff', detail: '#6b5a80' }, body: cut.body, parts: [], picture: cut.canvas,
    eyes: eyes.length && !drawnFace ? eyes : null, face: drawnFace ? faceSpot() : null,
  });

  function rebuild() {
    const next = cutOut(piece, options);
    if (!next) return false;
    cut = next;
    const still = step !== 'feel' && step !== 'name' && step !== 'done';
    toy = new Squishy(design(), { events: hands.events() });
    toy.still = still;
    layout();
    return true;
  }

  // ---- each step's words and buttons ----

  function show() {
    app.input(null);
    if (step === 'start') {
      app.say('Draw a squishy on white paper with a thick pen!');
      app.tools([{ id: 'here', label: 'Draw it here', icon: 'pencil' }], null, () => { newSheet(); go('draw'); });
      return app.button('Add a photo', 'camera', 'glow', () => app.pickPhoto(open, 2400));
    }
    if (step === 'draw') {
      app.say('Draw your squishy! Join up the outside.');
      app.tools([...pens.map((c, i) => ({ id: c, label: `Pen ${i + 1}`, color: c })), { id: 'clear', label: 'Start again', icon: 'again', newRow: true }, { id: 'photo', label: 'Use a photo', icon: 'camera' }], pen, (id) => {
        if (id === 'clear') return newSheet();
        if (id === 'photo') return app.pickPhoto(open, 2400);
        app.markTool(pen, false);
        pen = id;
        return app.markTool(pen, true);
      });
      return app.button('Cut it out!', 'scissors', 'glow', () => { if (inked) open(sheet); else app.say('Draw something first!'); });
    }
    if (step === 'pick') {
      app.say(found.blobs.length ? 'Tap a drawing, or draw a loop around one!' : 'Draw a loop around your squishy!');
      app.tools([{ id: 'photo', label: 'New photo', icon: 'camera' }], null, () => app.pickPhoto(open, 2400));
      return app.button(null);
    }
    if (step === 'tidy') {
      app.say('Rub out anything extra!');
      app.tools([
        { id: 'less', label: 'Less', icon: 'minus' }, { id: 'more', label: 'More', icon: 'plus' },
        { id: 'gap', label: 'Fill gaps', icon: 'drip' }, { id: 'undo', label: 'Undo rubs', icon: 'again' }, { id: 'back', label: 'Back', icon: 'back' },
      ], null, tidy);
      return app.button('Looks good!', 'done', 'glow', () => go('colour'));
    }
    if (step === 'colour') {
      app.say(cut.colourful > 0.3 ? 'Tap a white part to colour it in!' : 'Tap a part to colour it in!');
      app.tools([...paints.map((c, i) => ({ id: c, label: `Paint ${i + 1}`, color: c })), { id: 'undo', label: 'Clean off', icon: 'again', newRow: true }, { id: 'back', label: 'Back', icon: 'back' }], color, (id) => {
        if (id === 'back') return go('tidy');
        if (id === 'undo') { piece.paint.getContext('2d').clearRect(0, 0, piece.w, piece.h); return rebuild(); }
        app.markTool(color, false);
        color = id;
        return app.markTool(color, true);
      });
      return app.button('Next', 'done', 'glow', () => go('eyes'));
    }
    if (step === 'eyes') {
      const enough = eyes.length === 2;
      app.say(enough ? (drawnFace ? 'What a nice face!' : 'Now it can blink!') : drawnFace ? 'Tap where the two eyes go!' : eyes.length ? 'Tap the other eye, or go on!' : 'Tap its eyes, so it can blink!');
      app.tools([
        { id: 'face', label: drawnFace ? 'Use my eyes' : 'Add a face', icon: 'person' }, { id: 'undo', label: 'Try again', icon: 'again' }, { id: 'back', label: 'Back', icon: 'back' },
      ], null, (id) => {
        if (id === 'back') return go('colour');
        if (id === 'face') drawnFace = !drawnFace;
        eyes = [];
        rebuild();
        return show();
      });
      return app.button(eyes.length ? 'Next' : 'No eyes', 'done', eyes.length ? 'glow' : 'quiet', () => { if (drawnFace && eyes.length < 2) drawnFace = false; go('feel'); });
    }
    if (step === 'feel') {
      rebuild();
      app.say('Squeeze it! How should it feel?');
      app.tools(feels.map(([id, label, icon]) => ({ id, label, icon })), feel, (id) => {
        app.markTool(feel, false);
        feel = id;
        app.markTool(feel, true);
        rebuild();
        toy.kick(0.4);
        sound.squish(toy.feel);
      });
      return app.button('Next', 'done', 'glow', () => go('name'));
    }
    if (step === 'name') {
      rebuild();
      name ||= pick(sillyNames);
      app.say('What’s its name?');
      app.input('Name', name, 18, (text) => { name = text; });
      app.tools([{ id: 'dice', label: 'Silly name', icon: 'dice' }, { id: 'family', label: families[family].name, icon: 'heart' }], null, (id) => {
        if (id === 'dice') name = pick(sillyNames.filter((n) => n !== name));
        else { const all = Object.keys(families); family = all[(all.indexOf(family) + 1) % all.length]; }
        show();
      });
      return app.button('Bring it to life!', 'star', 'glow', make);
    }
    app.say(`${name} is alive!`);
    app.tools([{ id: 'more', label: 'Make another', icon: 'again' }], null, () => app.go('factory'));
    return app.button('See it at home', 'house', 'glow', () => app.go('home'));
  }

  function tidy(id) {
    if (id === 'back') return found ? go('pick') : go('draw');
    const before = { ...options };
    if (id === 'less') options.faint = clamp(options.faint * 1.3, 0.03, 0.6);
    if (id === 'more') options.faint = clamp(options.faint / 1.3, 0.03, 0.6);
    if (id === 'gap') options.gap = (options.gap + 1) % 5;
    if (id === 'undo') piece.rubbed.fill(0);
    if (!rebuild()) { options = before; app.say('That’s as far as it goes!'); }
    return undefined;
  }

  async function make() {
    name = name.trim() || pick(sillyNames);
    app.button(null);
    const info = { id: `mine-${save.newId()}`, name, family, texture: feel, voice: 0.8 + Math.random() * 0.7, color: '#c9b8ff', at: Date.now() };
    await save.addToMade(info, { body: cut.body.map((p) => p.map((n) => Math.round(n * 1000) / 1000)), eyes: eyes.length && !drawnFace ? eyes : null, face: drawnFace ? faceSpot() : null, canvas: cut.canvas });
    if (app.here() !== 'factory') return;
    go('done');
    rebuild();
    toy.dropIn(0);
    toy.cheer = 2.4;
    app.party();
  }

  const faceSpot = () => (eyes.length < 2 ? null : {
    x: (eyes[0].x + eyes[1].x) / 2, y: (eyes[0].y + eyes[1].y) / 2,
    gap: clamp(Math.abs(eyes[0].x - eyes[1].x) / 2, 0.12, 0.6), size: clamp(Math.abs(eyes[0].x - eyes[1].x) / 0.66, 0.5, 1.4), mouth: 'smile',
  });

  // ---- the photo ----

  function open(source) {
    page = openPage(source);
    found = findDrawings(page);
    piece = null;
    eyes = [];
    drawnFace = false;
    options = { faint: usualFaint, gap: 0 };
    // Tint each drawing it found, so you can see what's tappable.
    shine = document.createElement('canvas');
    shine.width = found.w;
    shine.height = found.h;
    const g = shine.getContext('2d'), image = g.createImageData(found.w, found.h);
    const tints = [[255, 92, 147], [63, 155, 255], [255, 176, 46], [84, 185, 92], [138, 92, 240]];
    const tintOf = new Map(found.blobs.map((b, i) => [b.id, tints[i % tints.length]]));
    for (let i = 0; i < found.label.length; i++) {
      const t = tintOf.get(found.label[i]);
      if (t) image.data.set([...t, 90], i * 4);
    }
    g.putImageData(image, 0, 0);
    // Only one big drawing? Then there's nothing to choose.
    const [a, b] = found.blobs;
    if (a && (!b || (source === sheet && b.area < a.area * 0.15)) && choose(pieceFromBlob(page, found, a))) return;
    go('pick');
  }

  function choose(next) {
    const old = piece;
    piece = next;
    eyes = [];
    options = { faint: usualFaint, gap: 0 };
    step = 'tidy';
    if (!cutOut(piece, options)) {
      piece = old;
      step = 'pick';
      show();
      app.say('I couldn’t find it. Try a loop around it!');
      return false;
    }
    rebuild();
    go('tidy');
    return true;
  }

  function newSheet() {
    sheet = document.createElement('canvas');
    sheet.width = sheet.height = 1000;
    const g = sheet.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1000, 1000);
    inked = false;
  }

  function layout() {
    const { area } = app;
    const size = Math.min(area.w * 0.36, area.h * 0.38);
    const ground = area.y + area.h * 0.95;
    toy?.place(area.w / 2, ground, size);
    const sw = step === 'draw' ? 1000 : page?.w, sh = step === 'draw' ? 1000 : page?.h;
    if (sw) {
      const k = Math.min((area.w - 24) / sw, area.h / sh);
      view = { k, x: (area.w - sw * k) / 2, y: area.y + (area.h - sh * k) / 2, w: sw * k, h: sh * k };
    }
    const shelf = [{ x: area.w / 2 - size * 1.5, y: ground, w: size * 3, t: size * 0.14 }];
    app.paintWall(step === 'start' || step === 'draw' || step === 'pick' ? [] : shelf);
  }

  const onPage = (x, y) => ({ x: (x - view.x) / view.k, y: (y - view.y) / view.k });

  function rub(x, y) {
    const u = toy.toUnit(x, y);
    const [px, py] = cut.toPiece(u.x, u.y);
    const r = 0.1 / cut.scale;
    for (let yy = Math.max(0, Math.floor(py - r)); yy < Math.min(piece.h, py + r); yy++) for (let xx = Math.max(0, Math.floor(px - r)); xx < Math.min(piece.w, px + r); xx++) {
      if ((xx - px) ** 2 + (yy - py) ** 2 < r * r) piece.rubbed[yy * piece.w + xx] = 1;
    }
  }

  show();

  return {
    layout,
    squishies: () => (toy && !toy.still ? [toy] : []),
    update(dt) {
      clock += dt;
      if (rebuildIn > 0 && (rebuildIn -= dt) <= 0) rebuild();
    },
    draw(ctx) {
      if (step === 'start') return drawMachine(ctx, app, clock);
      if (step === 'draw' || step === 'pick') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(view.x, view.y, view.w, view.h);
        ctx.drawImage(step === 'draw' ? sheet : page.source, view.x, view.y, view.w, view.h);
        ctx.strokeStyle = '#2b2140';
        ctx.lineWidth = 4;
        ctx.strokeRect(view.x, view.y, view.w, view.h);
        if (step === 'pick') {
          ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 4);
          ctx.drawImage(shine, view.x, view.y, view.w, view.h);
          ctx.globalAlpha = 1;
        }
        if (loop) {
          ctx.setLineDash([14, 10]);
          ctx.strokeStyle = '#ff2f6e';
          ctx.lineWidth = 6;
          ctx.beginPath();
          loop.forEach((p) => ctx.lineTo(view.x + p.x * view.k, view.y + p.y * view.k));
          ctx.stroke();
          ctx.setLineDash([]);
        }
        return undefined;
      }
      toy.draw(ctx, app.look);
      if (step === 'eyes') for (const e of eyes) {
        const [x, y] = toy.toScreen(e.x, e.y);
        app.pointHere(ctx, x, y, Math.max(14, e.rx * toy.size * 1.5), clock);
      }
      if (rubbing) {
        ctx.strokeStyle = '#ff2f6e';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(rubbing.x, rubbing.y, toy.size * 0.1, 0, 7); ctx.stroke();
      }
      return undefined;
    },
    down(id, x, y) {
      if (step === 'draw') { stroke = { id, ...onPage(x, y) }; return this.move(id, x + 0.1, y); }
      if (step === 'pick') { loop = [onPage(x, y)]; loop.id = id; return undefined; }
      if (step === 'tidy') { rubbing = { id, x, y }; rub(x, y); rebuildIn = 0.12; return undefined; }
      if (step === 'colour') {
        const u = toy.toUnit(x, y);
        if (pourPaint(piece, cut, u.x, u.y, color)) { sound.plop(); rebuild(); }
        return undefined;
      }
      if (step === 'eyes') {
        const u = toy.toUnit(x, y);
        if (Math.abs(u.x) > 1.2 || u.y < -1.4 || u.y > 1.05) return undefined;
        if (eyes.length === 2) eyes = [];
        const eye = drawnFace ? { x: u.x, y: u.y, rx: 0.09, ry: 0.09, lid: '#fff' } : findEye(piece, cut, u.x, u.y);
        if (eyes.some((e) => Math.hypot(e.x - eye.x, e.y - eye.y) < 0.06)) { app.say('Got that one! Tap the other eye.'); return undefined; }
        eyes.push(eye);
        eyes.sort((a, b) => a.x - b.x);
        sound.tap();
        rebuild();
        if (eyes.length === 2) toy.blinkIn = 0; // show it off
        return show();
      }
      return hands.down(id, x, y);
    },
    move(id, x, y) {
      if (stroke?.id === id) {
        const p = onPage(x, y), g = sheet.getContext('2d');
        g.strokeStyle = pen;
        g.lineWidth = 16;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath(); g.moveTo(stroke.x, stroke.y); g.lineTo(p.x, p.y); g.stroke();
        inked = true;
        stroke = { id, ...p };
      } else if (loop?.id === id) loop.push(onPage(x, y));
      else if (rubbing?.id === id) {
        // Fill in between, so fast fingers don't leave gaps.
        const n = Math.ceil(Math.hypot(x - rubbing.x, y - rubbing.y) / (toy.size * 0.06)) || 1;
        for (let i = 1; i <= n; i++) rub(rubbing.x + ((x - rubbing.x) * i) / n, rubbing.y + ((y - rubbing.y) * i) / n);
        rubbing = { id, x, y };
        if (rebuildIn <= 0) rebuildIn = 0.12;
      } else hands.move(id, x, y);
    },
    up(id) {
      if (stroke?.id === id) stroke = null;
      else if (loop?.id === id) {
        const path = loop;
        loop = null;
        const long = Math.max(...path.map((p) => Math.hypot(p.x - path[0].x, p.y - path[0].y)));
        if (long > Math.max(page.w, page.h) * 0.04) return void choose(pieceFromLoop(page, path));
        const { x, y } = path[0], k = found.scale, reach = 26 / view.k;
        const hit = found.blobs.filter((b) => x > b.x0 / k - reach && x < b.x1 / k + reach && y > b.y0 / k - reach && y < b.y1 / k + reach)
          .sort((a, b) => a.area - b.area)[0];
        if (hit) { sound.tap(); choose(pieceFromBlob(page, found, hit)); }
      } else if (rubbing?.id === id) { rubbing = false; rebuildIn = 0; if (!rebuild()) { piece.rubbed.fill(0); rebuild(); app.say('Oops, that was all of it! It’s back.'); } } else hands.up(id);
      return undefined;
    },
    test: { open, go, get step() { return step; }, get found() { return found; }, get toy() { return toy; }, get view() { return view; }, get cut() { return cut; }, get eyes() { return eyes; } },
  };
}

// A silly machine: a drawing goes in and a squishy comes out.
function drawMachine(ctx, app, clock) {
  const { area } = app;
  const S = Math.min(area.w / 7, area.h / 5.2), x = area.w / 2, y = area.y + area.h * 0.72;
  const box = (fill, bx, by, w, h, r) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(bx, by, w, h, r); ctx.fill(); ctx.stroke(); };
  ctx.strokeStyle = '#2b2140';
  ctx.lineWidth = Math.max(4, S * 0.06);
  ctx.lineJoin = ctx.lineCap = 'round';
  box('#b9b4c6', x - S * 3.2, y, S * 6.4, S * 0.4, S * 0.2);
  for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.arc(x + i * S * 0.58, y + S * 0.2, S * 0.09, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke(); }
  const t = (clock * 0.35) % 1;
  const along = x - S * 2.8 + t * S * 5.6;
  if (t < 0.5) { // paper going in
    ctx.save();
    ctx.translate(along, y - S * 0.62);
    ctx.rotate(-0.06);
    box('#ffffff', -S * 0.45, -S * 0.6, S * 0.9, S * 1.2, S * 0.05);
    ctx.beginPath(); ctx.arc(0, S * 0.05, S * 0.27, 0, 7); ctx.moveTo(-S * 0.2, -S * 0.14); ctx.lineTo(-S * 0.2, -S * 0.38); ctx.lineTo(-S * 0.04, -S * 0.2); ctx.moveTo(S * 0.2, -S * 0.14); ctx.lineTo(S * 0.2, -S * 0.38); ctx.lineTo(S * 0.04, -S * 0.2); ctx.stroke();
    ctx.restore();
  } else { // squishy coming out
    const hop = Math.abs(Math.sin(clock * 6)) * S * 0.12, w = S * 0.5;
    ctx.fillStyle = '#ff9ed0';
    ctx.beginPath();
    ctx.moveTo(along - w, y);
    ctx.bezierCurveTo(along - w * 1.1, y - S * 0.8 - hop, along - w * 0.7, y - S - hop, along - w * 0.62, y - S * 1.25 - hop);
    ctx.lineTo(along - w * 0.2, y - S * 0.98 - hop); ctx.lineTo(along + w * 0.2, y - S * 0.98 - hop); ctx.lineTo(along + w * 0.62, y - S * 1.25 - hop);
    ctx.bezierCurveTo(along + w * 0.7, y - S - hop, along + w * 1.1, y - S * 0.8 - hop, along + w, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b2140';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(along + s * w * 0.35, y - S * 0.6 - hop, S * 0.07, 0, 7); ctx.fill(); }
  }
  const shake = Math.sin(clock * 22) * S * 0.015;
  box('#8a5cf0', x - S * 1.1 + shake, y - S * 2.3, S * 2.2, S * 2.3, S * 0.2);
  box('#fff7e2', x - S * 0.7 + shake, y - S * 1.9, S * 1.4, S * 0.8, S * 0.12);
  ctx.beginPath(); ctx.moveTo(x + shake, y - S * 1.3); ctx.lineTo(x + shake + Math.cos(clock * 3 - 1.5) * S * 0.4, y - S * 1.3 - Math.abs(Math.sin(clock * 3 - 1.5)) * S * 0.45); ctx.stroke();
  for (const [i, c] of ['#ff5c7f', '#ffd02e', '#54d6a8'].entries()) { ctx.beginPath(); ctx.arc(x + (i - 1) * S * 0.5 + shake, y - S * 0.6, S * 0.15, 0, 7); ctx.fillStyle = Math.floor(clock * 4) % 3 === i ? '#ffffff' : c; ctx.fill(); ctx.stroke(); }
  box('#ff8a3c', x - S * 0.25 + shake, y - S * 2.95, S * 0.5, S * 0.65, S * 0.06);
  for (let i = 0; i < 3; i++) { const u = (clock * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.arc(x + Math.sin(u * 5 + i) * S * 0.25, y - S * 3.1 - u * S * 0.9, S * (0.12 + u * 0.18), 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; }
}
