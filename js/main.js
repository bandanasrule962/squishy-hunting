// The frame around every game: the screen, fingers, buttons, coins and the menu.
// Each game lives in js/games/ and is started by name.

import { games, coinsFor } from './data/games.js';
import { drawingsReady } from './data/drawings.js';
import { pickLook } from './looks.js';
import { Bits } from './bits.js';
import { icons } from './icons.js';
import * as sound from './sound.js';
import * as save from './save.js';
import * as title from './games/title.js';
import * as menu from './games/menu.js';
import * as squeeze from './games/squeeze.js';
import * as memory from './games/memory.js';
import * as paint from './games/paint.js';
import * as claw from './games/claw.js';
import * as wash from './games/wash.js';
import * as store from './games/store.js';
import * as home from './games/home.js';
import * as book from './games/book.js';
import * as cityMap from './games/city.js';
import * as me from './games/me.js';
import * as arcade from './games/arcade.js';
import * as trade from './games/trade.js';
import * as factory from './games/factory.js';
import * as who from './games/who.js';
import * as room from './games/room.js';

const screens = { title, menu, squeeze, memory, paint, claw, wash, store, home, book, city: cityMap, me, arcade, trade, factory, who, room };
const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d');
const wall = $('wall'); // the background sits underneath, so it's only painted once
const look = pickLook();
const bits = new Bits(look);

let scene = null;
let here = '';
let waiting = null; // a new version of the game that's ready to use
let outside = 'menu'; // where the top-left button takes you: the menu or the city
let ratio = 1;
let sharpest = 2; // drops if this device can't keep up
const fingers = new Set();

// What games can use.
const app = {
  W: 0, H: 0,
  area: { x: 0, y: 0, w: 0, h: 0 }, // the free space between the top bar and the buttons
  look, bits, sound, save,
  go: (name, detail) => go(name, detail),
  showCoins: () => showCoins(),
  here: () => here,
  relayout: () => layout(),
  earnMore: () => go(outside === 'city' ? 'arcade' : 'menu'),

  // Picks or takes a photo. It's only ever read here on the iPad, never sent anywhere.
  async pickPhoto(done, most = 1200) {
    const file = await app.pickFile('image/*');
    if (!file) return;
    const from = here;
    app.say('Opening your photo…');
    const address = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise((yes, no) => { image.onload = yes; image.onerror = no; image.src = address; });
      // Big photos are shrunk straight away, so the iPad doesn't slow down.
      const k = Math.min(1, most / Math.max(image.naturalWidth, image.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(image.naturalWidth * k));
      c.height = Math.max(1, Math.round(image.naturalHeight * k));
      c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
      if (here === from) done(c);
    } catch { app.say('That picture won’t open. Try another!'); }
    URL.revokeObjectURL(address);
  },
  // The file box has to be on the page: Safari forgets about loose ones while you're
  // still choosing, and then the photo never arrives.
  pickFile: (accept) => new Promise((done) => {
    document.getElementById('picker')?.remove();
    const input = document.createElement('input');
    input.id = 'picker';
    input.type = 'file';
    input.accept = accept;
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    input.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    const finish = (file) => { input.remove(); done(file); };
    input.onchange = () => finish(input.files[0]);
    input.oncancel = () => finish(null);
    document.body.append(input);
    input.click();
  }),

  // A box to type in. Leave out the label to hide it.
  input(label, value, most, typed) {
    const box = $('typing');
    box.hidden = !label;
    if (!label) return void box.blur();
    box.placeholder = label;
    box.setAttribute('aria-label', label);
    box.maxLength = most;
    box.value = value;
    box.oninput = () => typed(box.value);
    box.onkeydown = (e) => { if (e.key === 'Enter') box.blur(); };
  },

  say(text) { if ($('hint').textContent !== text) $('hint').textContent = text; },

  // No label hides it. A label of false hides it but keeps its space free.
  button(label, icon, style, press) {
    const b = $('action');
    b.hidden = !label && label !== false;
    b.style.visibility = label === false ? 'hidden' : '';
    b.onclick = () => { sound.unlock(); sound.tap(); press?.(); };
    const key = `${label}|${icon}|${style}`;
    if (!label || b.dataset.key === key) return;
    b.dataset.key = key;
    b.innerHTML = icons[icon] || '';
    b.append(label);
    b.className = `big ${style || ''}`;
  },

  // Things to pick from. Each is { id, label, icon } or { id, label, color }.
  // Add newRow: true to start another row.
  tools(list, chosen, pickOne) {
    const row = $('tools');
    row.hidden = !list?.length;
    row.replaceChildren(...(list || []).flatMap((t) => {
      const b = document.createElement('button');
      b.className = t.color ? 'tool paint' : 'tool';
      b.dataset.id = t.id;
      b.setAttribute('aria-label', t.label);
      b.setAttribute('aria-pressed', String(t.id === chosen));
      if (t.color) b.style.setProperty('--paint', t.color);
      else { b.innerHTML = icons[t.icon]; const s = document.createElement('span'); s.textContent = t.label; b.append(s); }
      b.onclick = () => {
        sound.unlock();
        sound.tap();
        pickOne(t.id);
      };
      if (!t.newRow) return b;
      const gap = document.createElement('i');
      gap.className = 'new-row';
      return [gap, b];
    }));
  },
  markTool(id, on, name = 'aria-pressed') { $('tools').querySelector(`[data-id="${id}"]`)?.setAttribute(name, String(on)); },

  paintWall(shelves) {
    const w = wall.getContext('2d');
    w.setTransform(ratio, 0, 0, ratio, 0, 0);
    look.paint(w, app.W, app.H, shelves);
  },

  pay(id, score) {
    const amount = coinsFor(id, score);
    save.earn(amount, id);
    sound.coins(amount);
    bits.coins(app.W / 2, app.area.y + app.area.h * 0.45, amount);
    showCoins();
    return amount;
  },

  party() {
    bits.party(app.W, app.H);
    sound.win();
  },

  // Pulsing rings that show where to touch.
  pointHere(c, x, y, size, clock) {
    c.save();
    c.strokeStyle = look.css.button;
    c.lineWidth = 7;
    for (const k of [(clock * 0.8) % 1, (clock * 0.8 + 0.5) % 1]) {
      c.globalAlpha = 1 - k;
      c.beginPath();
      c.arc(x, y, size * (0.2 + k * 0.75), 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  },
};

// ---- moving between screens ----

function go(name, detail) {
  letGoOfEverything();
  scene?.stop?.();
  here = name;
  if (name === 'menu' || name === 'city') outside = name;
  bits.list = [];
  app.button(null);
  app.tools(null);
  app.input(null);
  app.say('');
  const playing = name !== 'title' && name !== 'menu';
  $('title').classList.toggle('gone', name !== 'title');
  $('menu').hidden = name !== 'menu';
  $('tray').hidden = !playing;
  $('home').hidden = !playing;
  const back = name === 'city' || name === 'who' ? 'menu' : outside;
  $('home').innerHTML = icons[back];
  $('home').setAttribute('aria-label', back === 'city' ? 'Back to the city' : 'Menu');
  $('home').onclick = () => { sound.unlock(); sound.tap(); go(back); };
  $('coins').hidden = name === 'title';
  showUpdate();
  measure();
  scene = screens[name].start(app, detail);
  layout();
}

function measure() {
  app.W = window.innerWidth;
  app.H = window.innerHeight;
  const top = $('bar').getBoundingClientRect().bottom + 6;
  const bottom = $('tray').hidden ? app.H : $('tray').getBoundingClientRect().top;
  app.area = { x: 0, y: top, w: app.W, h: Math.max(120, bottom - top - 6) };
}

function layout() {
  measure();
  ratio = Math.min(sharpest, window.devicePixelRatio || 1);
  for (const c of [canvas, wall]) {
    c.width = Math.round(app.W * ratio);
    c.height = Math.round(app.H * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  scene.layout();
}

const showCoins = () => { $('coin-count').textContent = save.coins(); };

// Places first, then the games that earn coins.
const places = [
  { id: 'city', name: 'The city', color: '#c4ec95' },
  { id: 'store', name: 'The store', color: '#ffc6d4' },
  { id: 'room', name: 'Squish Room', color: '#ffc4dc' },
  { id: 'factory', name: 'Squishy Factory', color: '#ffd9b0' },
  { id: 'home', name: 'My home', color: '#ffe9a8', icon: 'house' },
  { id: 'book', name: 'My book', color: '#d6f1ff' },
  { id: 'me', name: 'My look', color: '#e6dcff', icon: 'person' },
];

const tiles = (list) => list.map((g) => {
  const b = document.createElement('button');
  b.className = 'tile';
  b.style.setProperty('--tile', g.color);
  b.innerHTML = icons[g.icon || g.id];
  const name = document.createElement('span');
  name.textContent = g.name;
  b.append(name);
  b.onclick = () => { sound.unlock(); sound.tap(); go(g.id); };
  return b;
});
for (const [title, list] of [['Places', places], ['Earn coins', games]]) {
  const h = document.createElement('h2');
  h.textContent = title;
  const row = document.createElement('div');
  row.className = 'tiles';
  row.append(...tiles(list));
  $('menu').append(h, row);
}
// The first time you play, you make yourself. After that, you start in the city.
$('who').onclick = () => { sound.unlock(); sound.tap(); go('who'); };
$('play').onclick = () => { sound.unlock(); sound.tap(); go(save.hasAvatar() ? 'city' : 'me'); };

function showMute() {
  $('mute').setAttribute('aria-pressed', String(sound.isMuted()));
  $('mute').setAttribute('aria-label', sound.isMuted() ? 'Turn sound on' : 'Turn sound off');
}
$('mute').onclick = () => {
  sound.unlock();
  sound.setMuted(!sound.isMuted());
  showMute();
};

// ---- fingers ----

function liftFinger(id, x, y) {
  if (fingers.delete(id)) scene.up?.(id, x, y);
}

function letGoOfEverything() {
  for (const id of [...fingers]) liftFinger(id);
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  liftFinger(e.pointerId); // in case the iPad never told us it lifted
  try { canvas.setPointerCapture(e.pointerId); } catch { /* the finger already left */ }
  fingers.add(e.pointerId);
  scene.down?.(e.pointerId, e.clientX, e.clientY);
});

canvas.addEventListener('pointermove', (e) => {
  if (fingers.has(e.pointerId)) scene.move?.(e.pointerId, e.clientX, e.clientY);
  for (const s of scene.squishies?.() || []) {
    const dx = e.clientX - s.x, dy = e.clientY - (s.ground - s.size);
    const far = Math.hypot(dx, dy) + s.size;
    s.look = { x: dx / far, y: dy / far };
  }
});

for (const name of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(name, (e) => {
    sound.unlock();
    liftFinger(e.pointerId, e.clientX, e.clientY);
  });
}

// Stop the iPad zooming, selecting text or opening menus.
for (const name of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick', 'selectstart']) {
  document.addEventListener(name, (e) => { if (e.target !== $('typing')) e.preventDefault(); });
}
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

// ---- every frame ----

let played = 0; // seconds since the play time was last saved
function step(dt) {
  if (here !== 'title' && (played += dt) > 30) { save.addTime(played); played = 0; }
  // Small steps keep the fast, stiff fakes steady.
  const steps = Math.max(1, Math.ceil(dt * 240));
  for (const s of scene.squishies?.() || []) for (let i = 0; i < steps; i++) s.update(dt / steps);
  scene.update?.(dt);
  bits.update(dt);
}

function draw() {
  ctx.clearRect(0, 0, app.W, app.H);
  scene.draw(ctx);
  bits.draw(ctx);
}

// If the game runs slowly for a while, draw a little less sharply to speed it up.
let slow = 0;
function keepUp(dt) {
  slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 1);
  if (slow < 90 || sharpest <= 1 || fingers.size) return;
  sharpest -= 0.5;
  slow = 0;
  layout();
}

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  keepUp(dt);
  step(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---- start ----

for (const [name, value] of Object.entries(look.css)) document.documentElement.style.setProperty(`--${name}`, value);
document.documentElement.style.setProperty('--font', look.font);
document.querySelector('meta[name=theme-color]').content = look.css.theme;
// On an iPad, the home screen app keeps its own save, so it's best to install first.
if (navigator.standalone === false) $('note').textContent = 'Tap Share, then Add to Home Screen, so your coins stay in one place.';
showMute();
go('title');
Promise.all([save.load(), drawingsReady()]).then(() => {
  showCoins();
  $('play').disabled = $('who').disabled = false;
  const name = save.players().find((p) => p.slot === save.current())?.name;
  if (name) $('who').textContent = `${name} is playing. Swap?`;
});
window.addEventListener('resize', () => { letGoOfEverything(); layout(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) letGoOfEverything(); });
requestAnimationFrame(frame);

// ---- playing without Wi-Fi ----
// The service worker (sw.js) keeps a copy of the game on the iPad. When there's a new
// version, a button shows up, but only on the title and menu, never in the middle of a game.

function showUpdate() { $('update').hidden = !(waiting && (here === 'title' || here === 'menu')); }
const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
if ('serviceWorker' in navigator && (!local || location.search.includes('offline'))) {
  const had = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const check = () => { if (reg.waiting && navigator.serviceWorker.controller) { waiting = reg.waiting; showUpdate(); } };
    check();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had || waiting) location.reload(); });
}
$('update').onclick = () => waiting?.postMessage('use the new one');

// For testing on this computer only.
if (local) {
  window.squishyTest = { app, step, draw, go, save, get scene() { return scene; }, get here() { return here; }, get sharpest() { return sharpest; } };
}
