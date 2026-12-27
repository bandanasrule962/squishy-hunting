// Milestone 1: the squeeze. One shelf, three squishies and one fake.

import { designs } from './data/squishies.js';
import { fakeLevels } from './data/textures.js';
import { pickLook } from './looks.js';
import { Squishy } from './squishy.js';
import { Bits } from './bits.js';
import * as sound from './sound.js';

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d');
const wall = document.createElement('canvas');
const look = pickLook();
const bits = new Bits(look);

const icons = {
  find: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5l-7 7 7 7M3.5 12H21"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 11-2.5-5.8M20 3v4.5h-4.5"/></svg>',
};

const game = {
  mode: 'title', // title -> squeeze <-> find -> found -> squeeze ...
  round: 1,
  found: 0,
  shelf: [],
  fingers: new Map(),
  wrongHint: false,
  W: 0, H: 0,
};

// ---- the shelf ----

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const events = {
  press: (s) => sound.squish(s.feel),
  smear: (s) => sound.smear(s.feel),
  release: (s) => { s.hush = sound.puffUp(s.feel, s.squash); showHint(); },
  puffed: () => showHint(),
  emote: (s, emote) => sound.voice(emote.voice, s.design.voice),
  bits: (s, kind) => bits.float(kind, s.x + (Math.random() - 0.5) * s.size * 1.4, s.ground - s.size * 1.6, s.size),
  land: () => sound.plop(),
};

function newShelf() {
  // The fake is a lookalike of one of the real ones.
  const trio = shuffle(designs).slice(0, 3);
  const copied = trio[Math.floor(Math.random() * trio.length)];
  const fakeness = fakeLevels[Math.min(game.round, fakeLevels.length) - 1];
  game.shelf = shuffle([
    ...trio.map((d) => new Squishy(d, { events })),
    new Squishy(copied, { fakeness, round: game.round, events }),
  ]);
  game.shelf.forEach((s, i) => s.dropIn(0.1 + i * 0.13));
  game.fingers.clear();
  game.wrongHint = false;
  layout();
}

// The title screen has one big squishy to squeeze while you wait.
function titleShelf() {
  game.shelf = [new Squishy(designs.find((d) => d.family === 'kitties'), { events })];
  layout();
}

function layout() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const W = (game.W = window.innerWidth);
  const H = (game.H = window.innerHeight);
  for (const c of [canvas, wall]) {
    c.width = Math.round(W * ratio);
    c.height = Math.round(H * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const w = wall.getContext('2d');
  w.setTransform(ratio, 0, 0, ratio, 0, 0);

  if (game.mode === 'title') {
    const size = Math.min(W * 0.27, H * 0.17);
    const y = H * 0.46;
    game.shelf[0]?.place(W / 2, y, size);
    look.paint(w, W, H, [{ x: W / 2 - size * 2, y, w: size * 4, t: size * 0.17 }]);
    return;
  }

  const wide = W > H;
  const top = Math.min(84, H * 0.1);
  const bottom = wide ? Math.min(118, H * 0.2) : Math.min(196, H * 0.24);
  const room = H - top - bottom;
  const fit = (cols) => Math.min(W / cols / 2.9, room / (4 / cols) / 2.75, 190);
  const cols = fit(4) > fit(2) ? 4 : 2;
  const size = fit(cols);
  const rows = 4 / cols;
  const cellW = Math.min(W / cols, size * 3.5);
  const thick = Math.max(12, size * 0.17);
  const shelves = [];
  for (let r = 0; r < rows; r++) {
    const y = top + (room / rows) * (r + 1) - thick * 1.2;
    const long = Math.min(W - 24, cellW * cols + size * 0.2);
    shelves.push({ x: (W - long) / 2, y, w: long, t: thick });
    for (let c = 0; c < cols; c++) {
      game.shelf[r * cols + c]?.place(W / 2 + (c - (cols - 1) / 2) * cellW, y, size);
    }
  }
  look.paint(w, W, H, shelves);
}

// ---- hints and buttons ----

let shown = '';
function show(text, icon, label, style) {
  const key = text + label + style;
  if (key === shown) return;
  shown = key;
  $('hint').textContent = text;
  $('action').innerHTML = icons[icon];
  $('action').append(label);
  $('action').className = `big ${style}`;
}

function showHint() {
  if (game.mode === 'title') return;
  if (game.mode === 'find') return show('Tap the fake one!', 'back', 'Squeeze more', 'quiet');
  if (game.mode === 'found') return show('You found the fake!', 'next', 'New shelf', 'glow');
  const left = game.shelf.filter((s) => !s.squeezed).length;
  const ready = left === 0 && !game.wrongHint;
  let text = 'Which one feels wrong?';
  if (game.wrongHint) text = 'That one is real. Try squeezing them again!';
  else if (game.round === 1 && left === 4 && game.fingers.size) text = 'Now let go and watch it puff up!';
  else if (left === 4) text = game.round === 1 ? 'Press and hold a squishy!' : 'This fake is sneakier. Squeeze!';
  else if (left) text = 'One is a fake. Squeeze them all!';
  show(text, 'find', 'Find the fake', ready ? 'glow' : 'quiet');
}

function guess(s) {
  if (s.fake) {
    game.mode = 'found';
    game.found++;
    $('found-count').textContent = game.found;
    $('found').hidden = false;
    s.caught = 0.001;
    s.kick(0.3);
    game.shelf.forEach((other) => { if (!other.fake) other.cheer = 2.1; });
    bits.party(game.W, game.H);
    sound.win();
  } else {
    game.mode = 'squeeze';
    game.wrongHint = true;
    s.sad = 1.3;
    sound.oops();
  }
  showHint();
}

$('play').addEventListener('click', () => {
  sound.unlock();
  $('title').classList.add('gone');
  $('tray').hidden = false;
  game.mode = 'squeeze';
  newShelf();
  showHint();
});

$('action').addEventListener('click', () => {
  sound.unlock();
  sound.tap();
  if (game.mode === 'found') {
    game.round++;
    game.mode = 'squeeze';
    newShelf();
  } else {
    game.mode = game.mode === 'find' ? 'squeeze' : 'find';
    game.wrongHint = false;
  }
  showHint();
});

function showMute() {
  $('mute').setAttribute('aria-pressed', String(sound.isMuted()));
  $('mute').setAttribute('aria-label', sound.isMuted() ? 'Turn sound on' : 'Turn sound off');
}
$('mute').addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.isMuted());
  showMute();
});

// ---- fingers ----

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  const near = game.shelf
    .filter((s) => s.hits(e.clientX, e.clientY))
    .sort((a, b) => Math.abs(a.x - e.clientX) - Math.abs(b.x - e.clientX))[0];
  if (!near) return;
  if (game.mode === 'find') return guess(near);
  if (near.caught) near.caught = 1;
  dropFinger(e.pointerId); // in case the iPad never told us it lifted
  try { canvas.setPointerCapture(e.pointerId); } catch { /* the finger already left */ }
  game.fingers.set(e.pointerId, near);
  near.press(e.pointerId, e.clientX, e.clientY);
  showHint();
});

canvas.addEventListener('pointermove', (e) => {
  game.fingers.get(e.pointerId)?.move(e.pointerId, e.clientX, e.clientY);
  for (const s of game.shelf) {
    const dx = e.clientX - s.x, dy = e.clientY - (s.ground - s.size);
    const far = Math.hypot(dx, dy) + s.size;
    s.look = { x: dx / far, y: dy / far };
  }
});

function dropFinger(id) {
  const s = game.fingers.get(id);
  game.fingers.delete(id);
  s?.release(id);
}

const letGo = (e) => {
  sound.unlock();
  dropFinger(e.pointerId);
};
canvas.addEventListener('pointerup', letGo);
canvas.addEventListener('pointercancel', letGo);

function letGoOfEverything() {
  for (const [id, s] of game.fingers) s.release(id);
  game.fingers.clear();
}

// Stop the iPad zooming, selecting text or opening menus.
for (const name of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick', 'selectstart']) {
  document.addEventListener(name, (e) => e.preventDefault());
}
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

// ---- drawing ----

let last = 0;
let clock = 0;

function step(dt) {
  clock += dt;
  // Small steps keep the fast, stiff fakes steady.
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  for (const s of game.shelf) for (let i = 0; i < steps; i++) s.update(dt / steps);
  bits.update(dt);
}

function draw() {
  ctx.drawImage(wall, 0, 0, game.W, game.H);
  const pulse = 0.5 + 0.5 * Math.sin(clock * 5);
  for (const s of game.shelf) s.draw(ctx, look, game.mode === 'find' ? 0.4 + pulse * 0.6 : 0);
  drawFingerHint();
  bits.draw(ctx);
}

// A pulsing ring that shows where to press, until the first squeeze.
function drawFingerHint() {
  if (game.mode !== 'squeeze' || game.round > 1 || game.fingers.size || game.shelf.some((s) => s.squeezed)) return;
  const s = game.shelf[0];
  if (!s || s.dropY || s.landed < 0.8) return;
  const t = (clock * 0.8) % 1;
  ctx.strokeStyle = look.css.button;
  ctx.lineWidth = 6;
  for (const k of [t, (t + 0.5) % 1]) {
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    ctx.arc(s.x, s.ground - s.size * 0.8, s.size * (0.2 + k * 0.75), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---- start ----

for (const [name, value] of Object.entries(look.css)) document.documentElement.style.setProperty(`--${name}`, value);
document.documentElement.style.setProperty('--font', look.font);
document.querySelector('meta[name=theme-color]').content = look.css.theme;
showMute();
titleShelf();
window.addEventListener('resize', () => { letGoOfEverything(); layout(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) letGoOfEverything(); });
requestAnimationFrame(frame);

// For testing on this computer only.
if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
  window.squishyTest = { game, step, draw, newShelf, guess, showHint };
}
