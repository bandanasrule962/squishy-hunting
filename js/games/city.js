// The city: walk or drive around, and tap a building to go in.
import { city, roads, places, park, travel, startAt } from '../data/city.js';
import { findPath, nearestRoad, isBlocked } from '../path.js';
import { drawPerson, drawPersonHead } from '../avatar.js';
import { icons } from '../icons.js';
import { clamp, shuffle } from '../util.js';
import { traders } from '../data/traders.js';
import { designs } from '../data/squishies.js';
import { designOf } from '../designs.js';
import { Squishy } from '../squishy.js';
import { drawWorker, drawBubble } from '../worker.js';
import { hiding, spotCoins } from '../data/cast.js';
import { Hands } from '../hands.js';

const INK = '#2b2140';
const door = (p) => ({ x: p.x + p.w / 2, y: p.y + 32 });

// The button pictures, as images the map can draw on signs.
const signs = new Map(places.map((p) => {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(icons[p.icon]
    .replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" `))}`;
  return [p.id, image];
}));

// Trees go wherever there's free grass, in the same spots every time.
const trees = [];
for (let i = 0, s = 11; trees.length < 46 && i < 900; i++) {
  s = (s * 16807) % 2147483647;
  const x = 40 + (s % (city.w - 80));
  s = (s * 16807) % 2147483647;
  const y = 90 + (s % (city.h - 120));
  const onRoad = roads.some((r) => x > r.x - 45 && x < r.x + r.w + 45 && y > r.y - 15 && y < r.y + r.h + 100);
  const onPlace = places.some((p) => x > p.x - 70 && x < p.x + p.w + 70 && y > p.y - p.h - 60 && y < p.y + 90);
  if (!onRoad && !onPlace && !isBlocked(x, y) && !isBlocked(x, y - 40) && !trees.some((t) => Math.hypot(t.x - x, t.y - y) < 110)) trees.push({ x, y, size: 34 + (s % 14) });
}

export function start(app) {
  const { save, sound } = app;
  const kept = save.spot();
  const me = { x: startAt.x, y: startAt.y, ...kept?.me, path: [], stride: 0, face: 1, moving: false };
  const car = { ...travel.car.start, ...kept?.car, side: 'right' };
  let driving = false;
  let goal = null; // { place } or { car: true }
  let clock = 0, sinceNoise = 0, sinceAim = 0;
  let finger = null;
  let flag = null; // where you tapped
  let cam = null;
  let S = 1;
  const look = save.avatar();
  const fakeAtHome = save.owned().some((o) => o.fake);

  // Some of your squishies come out to play in the park, the ones you made first.
  // When the book is full, there's a party all over the city.
  const party = designs.every((d) => save.book().has(d.id));
  const mineFirst = shuffle(save.owned().filter((o) => !o.fake && !save.isPopped(o) && designOf(o.design))).sort((a, b) => (b.made ? 1 : 0) - (a.made ? 1 : 0));
  const friends = [...new Set(mineFirst.map((o) => o.design))].slice(0, party ? 24 : 5).map((design) => {
    const s = new Squishy(designOf(design));
    const f = { s, wait: Math.random() * 2, hop: 0, party };
    [f.x, f.y] = somewhere(f);
    [f.toX, f.toY] = [f.x, f.y];
    return f;
  });
  let cheerIn = 1;

  // The drawings hiding around town. Tap one to say hello.
  const events = new Hands(app, () => []).events();
  const hiders = hiding.map((h) => {
    const s = new Squishy(designOf(h.design), { events });
    const t = h.tree === undefined ? null : trees[h.tree];
    const at = t ? { x: t.x, y: t.y - t.size - 14, sort: t.y + 1 } : { x: h.x, y: h.y, sort: h.sort || h.y };
    s.place(at.x, at.y, 33);
    return { ...h, ...at, s, said: 0 };
  });
  let chat = null; // { h, text, left }
  const spotted = () => hiding.filter((h) => save.found(`hiding-${h.id}`)).length;

  function meet(h) {
    const first = !save.found(`hiding-${h.id}`);
    chat = { h, text: h.says[h.said++ % h.says.length], left: 3.4 };
    h.s.cheer = 1;
    sound.voice('happy', h.s.design.voice);
    if (!first) return app.say(`${h.s.design.name} says hello!`);
    save.find(`hiding-${h.id}`);
    save.gift(spotCoins);
    app.showCoins();
    const all = spotted() === hiding.length;
    const [x, y] = [(h.x - cam.x) * S + app.W / 2, (h.y - cam.y) * S + app.area.y + app.area.h / 2];
    app.bits.coins(x, y - 40 * S, spotCoins);
    sound.coins(spotCoins);
    if (all) app.party();
    return app.say(all ? 'You found every hiding friend!' : `You found ${h.s.design.name}! ${spotted()} of ${hiding.length} hiding friends!`);
  }

  function somewhere(f) {
    for (let i = 0; i < 40; i++) {
      const x = f.party ? 60 + Math.random() * (city.w - 120) : park.x + 60 + Math.random() * (park.w - 120);
      const y = f.party ? 200 + Math.random() * (city.h - 260) : park.y + 340 + Math.random() * (park.h - 370);
      if (!isBlocked(x, y) && !isBlocked(x, y - 40)) return [x, y];
    }
    return [f.x || startAt.x, f.y || startAt.y];
  }

  function wander(dt) {
    for (const f of friends) {
      if (f.hop > 0) {
        f.hop = Math.max(0, f.hop - dt * 2);
        const k = Math.min(1, dt * 3);
        f.x += (f.toX - f.x) * k;
        f.y += (f.toY - f.y) * k;
        if (!f.hop) { f.s.landed = 0; f.wait = 0.6 + Math.random() * 3; }
      } else if ((f.wait -= dt) < 0) {
        const [x, y] = somewhere(f), far = Math.hypot(x - f.x, y - f.y), step = Math.min(far, 110);
        const next = { x: f.x + ((x - f.x) / (far || 1)) * step, y: f.y + ((y - f.y) / (far || 1)) * step };
        if (!isBlocked(next.x, next.y)) { f.toX = next.x; f.toY = next.y; }
        f.hop = 1;
      }
      f.s.place(f.x, f.y - Math.sin(f.hop * Math.PI) * 38, 30);
    }
    if (party && (cheerIn -= dt) < 0) { cheerIn = 5; app.bits.party(app.W, app.H); }
  }

  const keep = () => save.setSpot({ me: { x: me.x, y: me.y }, car: { x: car.x, y: car.y } });

  function buttons() {
    app.say(party ? 'You found every squishy! It’s a city party!' : driving ? 'Tap where you want to drive!' : 'Tap where you want to go!');
    app.tools([{ id: 'me', label: 'My look', icon: 'person' }, { id: 'book', label: 'My book', icon: 'book' }], null, (id) => app.go(id));
    if (driving) app.button('Get out', 'person', 'quiet', () => { driving = false; me.path = []; goal = null; stepOut(); buttons(); });
    else app.button('Drive my car', 'car', 'glow', () => aim({ car: true }));
  }

  // Stand beside the car rather than inside it.
  function stepOut() {
    const spots = [[0, 62], [0, -50], [95, 10], [-95, 10]].map(([dx, dy]) => ({ x: car.x + dx, y: car.y + dy }));
    Object.assign(me, spots.find((p) => p.x > 20 && p.y > 20 && p.x < city.w - 20 && p.y < city.h - 20 && !isBlocked(p.x, p.y)) || spots[0]);
    sound.clunk();
    keep();
  }

  function aim(what) {
    goal = what;
    const to = what.place ? door(what.place) : what.car ? { x: car.x, y: car.y } : what.point;
    const end = driving ? nearestRoad(to.x, to.y) : to;
    me.path = findPath(me, end, driving);
    flag = { ...to, age: 0 };
    if (what.place) app.say(what.place.look === 'bush' && !save.found('secret') ? 'What’s in that bush?' : `Off to ${what.place.name}!`);
  }

  function arrive() {
    const was = goal;
    goal = null;
    flag = null;
    keep();
    if (was?.car) {
      driving = true;
      me.x = car.x;
      me.y = car.y;
      sound.clunk();
      return buttons();
    }
    if (!was?.place) return undefined;
    if (driving) { // park, then walk the last bit
      driving = false;
      stepOut();
      buttons();
      return aim(was);
    }
    if (!was.place.go) return app.say(`${was.place.name} is opening soon!`);
    if (was.place.id === 'secret') save.find('secret');
    return app.go(...was.place.go);
  }

  function travelOn(dt) {
    let left = (driving ? travel.car : travel.walk).speed * dt;
    me.moving = me.path.length > 0;
    while (left > 0 && me.path.length) {
      const to = me.path[0], dx = to.x - me.x, dy = to.y - me.y, far = Math.hypot(dx, dy);
      if (Math.abs(dx) > 2) me.face = Math.sign(dx);
      if (driving && far > 2) car.side = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      const go = Math.min(far, left);
      if (far > 0) { me.x += (dx / far) * go; me.y += (dy / far) * go; }
      left -= go;
      if (go >= far) me.path.shift();
    }
    if (driving) { car.x = me.x; car.y = me.y; }
    if (me.moving) {
      me.stride += dt * 11;
      sinceNoise += dt;
      if (driving && sinceNoise > 0.12) { sinceNoise = 0; sound.motor(); }
      if (!me.path.length && finger === null) arrive();
    }
  }

  const toMap = (x, y) => ({ x: (x - app.W / 2) / S + cam.x, y: (y - (app.area.y + app.area.h / 2)) / S + cam.y });
  const onMap = (p) => ({ x: clamp(p.x, 30, city.w - 30), y: clamp(p.y, 40, city.h - 20) });

  function camera(dt) {
    // Stop at the edges of the city, unless the screen is bigger than the city.
    // It can go a little past the bottom, so the buttons never cover the last street.
    const halfW = app.W / 2 / S, up = (app.area.y + app.area.h / 2) / S, down = (app.area.h / 2 - 10) / S;
    const x = halfW * 2 > city.w ? city.w / 2 : clamp(me.x, halfW, city.w - halfW);
    const y = up + down > city.h ? city.h / 2 : clamp(me.y - 60, up, city.h - down);
    const k = cam ? 1 - Math.exp(-dt * 5) : 1;
    cam ||= { x, y };
    cam.x += (x - cam.x) * k;
    cam.y += (y - cam.y) * k;
  }

  buttons();

  return {
    layout() {
      S = clamp(Math.min(app.W, app.H) / 860, 0.5, 1.3);
      cam = null;
      camera(0);
      app.paintWall([]);
    },
    stop() {
      if (driving) stepOut();
      keep();
    },
    squishies: () => [...friends, ...hiders].map((f) => f.s),
    update(dt) {
      clock += dt;
      if (chat && (chat.left -= dt) < 0) chat = null;
      wander(dt);
      sinceAim += dt;
      if (flag) flag.age += dt;
      travelOn(dt);
      camera(dt);
    },
    draw(ctx) {
      ctx.save();
      ctx.translate(app.W / 2, app.area.y + app.area.h / 2);
      ctx.scale(S, S);
      ctx.translate(-cam.x, -cam.y);
      const a = toMap(0, 0), b = toMap(app.W, app.H);
      const seen = (x, y, r) => x > a.x - r && x < b.x + r && y > a.y - r && y < b.y + r;
      ground(ctx, a, b);
      if (flag) app.pointHere(ctx, flag.x, flag.y, 44, clock);
      const things = [
        ...places.filter((p) => seen(p.x + p.w / 2, p.y - p.h / 2, 420)).map((p) => ({ y: p.y, draw: () => drawPlace(ctx, p, app.look.font, clock, save.found('secret')) })),
        ...friends.filter((f) => seen(f.x, f.y, 90)).map((f) => ({ y: f.y, draw: () => f.s.draw(ctx, app.look) })),
        ...hiders.filter((h) => seen(h.x, h.y, 90)).map((h) => ({ y: h.sort, draw: () => drawHider(ctx, h, app.look) })),
        ...trees.filter((t) => seen(t.x, t.y, 120)).map((t) => ({ y: t.y, draw: () => tree(ctx, t) })),
        { y: car.y + 20, draw: () => drawCar(ctx, car, driving ? look : null, save.photo(), me.moving ? clock : 0) },
      ];
      if (!driving) things.push({ y: me.y, draw: () => drawPerson(ctx, me.x, me.y, 52, look, save.photo(), { stride: me.stride, moving: me.moving, face: me.face, clock }) });
      things.sort((p, q) => p.y - q.y).forEach((t) => t.draw());
      if (fakeAtHome) trouble(ctx, places.find((p) => p.id === 'home'), clock);
      if (chat) {
        const w = 330, x = clamp(chat.h.x - w * 0.4, a.x + 10, b.x - w - 10);
        drawBubble(ctx, chat.text, x, chat.h.y - 205, w, 110, app.look, true);
      }
      ctx.restore();
    },
    down(id, x, y) {
      if (finger !== null) return;
      const p = toMap(x, y);
      sound.tap();
      const friend = hiders.find((h) => Math.abs(p.x - h.x) < 42 && p.y > h.y - 88 && p.y < h.y + 14);
      if (friend) return void meet(friend);
      const place = places.find((k) => p.x > k.x - 10 && p.x < k.x + k.w + 10 && p.y > k.y - k.h - 50 && p.y < k.y + 45);
      if (place) return void aim({ place });
      if (!driving && Math.abs(p.x - car.x) < 90 && Math.abs(p.y - car.y + 20) < 70) return void aim({ car: true });
      finger = id;
      sinceAim = 0;
      buttons();
      aim({ point: onMap(p) });
    },
    // Hold and drag to lead the way.
    move(id, x, y) {
      if (id !== finger || sinceAim < 0.15) return;
      sinceAim = 0;
      aim({ point: onMap(toMap(x, y)) });
    },
    up(id) {
      if (id !== finger) return;
      finger = null;
      if (!me.path.length) arrive();
    },
    test: { hiders, meet, me, car, aim, places, get driving() { return driving; }, get goal() { return goal; }, toScreen: (p) => ({ x: (p.x - cam.x) * S + app.W / 2, y: (p.y - cam.y) * S + app.area.y + app.area.h / 2 }) },
  };
}

function drawHider(ctx, h, look) {
  if (h.on === 'lily') {
    ctx.fillStyle = '#54b95c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.ellipse(h.x, h.y, 46, 17, 0, 0.5, 6.1); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  h.s.draw(ctx, look);
  if (h.on === 'water') { // paddling, with its feet under
    ctx.fillStyle = '#7fd0ff';
    ctx.beginPath(); ctx.ellipse(h.x, h.y + 3, 44, 15, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(h.x, h.y - 6, 40, 9, 0, 0.2, 2.9); ctx.stroke();
  }
}

function ground(ctx, a, b) {
  ctx.fillStyle = '#a5d86e'; // beyond the edge of town
  ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  ctx.fillStyle = '#c4ec95';
  ctx.beginPath(); ctx.roundRect(0, 0, city.w, city.h, 40); ctx.fill();
  // Park and pond.
  ctx.fillStyle = '#aee07d';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.roundRect(park.x, park.y, park.w, park.h, 60); ctx.fill(); ctx.stroke();
  const { pond } = park;
  ctx.fillStyle = '#7fd0ff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, 7); ctx.fill(); ctx.stroke();
  // Pavements first, then all the roads, so crossings join up.
  ctx.fillStyle = '#fff3d6';
  for (const r of roads) ctx.fillRect(r.x - 22, r.y - 22, r.w + 44, r.h + 44);
  for (const p of places) { const d = door(p); ctx.fillRect(d.x - 40, p.y - 5, 80, 70); }
  ctx.fillStyle = '#8f86a8';
  for (const r of roads) ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.setLineDash([34, 30]);
  for (const r of roads) {
    ctx.beginPath();
    if (r.w > r.h) { ctx.moveTo(r.x, r.y + r.h / 2); ctx.lineTo(r.x + r.w, r.y + r.h / 2); } else { ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = '#8f86a8';
  for (const v of roads.filter((r) => r.h > r.w)) for (const h of roads.filter((r) => r.w > r.h)) ctx.fillRect(v.x, h.y, v.w, h.h);
}

function drawPlace(ctx, p, font, clock, found) {
  if (p.look === 'trader') {
    // A blanket on the grass, with someone waiting to swap.
    ctx.fillStyle = '#ff9fb8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(p.x + 20, p.y - 46); ctx.lineTo(p.x + p.w - 20, p.y - 46); ctx.lineTo(p.x + p.w + 4, p.y + 4); ctx.lineTo(p.x - 4, p.y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    drawWorker(ctx, p.x + p.w / 2, p.y - 18, 50, traders.find((t) => t.id === p.trader).person, { clock });
    return sign(ctx, p, p.y - p.h - 34, font);
  }
  if (p.look === 'bush') {
    const x = p.x + p.w / 2;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.fillStyle = '#3f9a4c';
    ctx.beginPath();
    for (const [dx, dy, r] of [[-78, -48, 50], [78, -48, 50], [-38, -96, 54], [40, -98, 56], [0, -46, 60]]) { ctx.moveTo(x + dx + r, p.y + dy); ctx.arc(x + dx, p.y + dy, r, 0, 7); }
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#241a2e';
    ctx.beginPath(); ctx.ellipse(x, p.y - 34, 38, 40, 0, 0, 7); ctx.fill();
    // Eyes that peek out now and then.
    if (clock % 4 > 0.9 && clock % 4 < 3.8) for (const s of [-1, 1]) {
      ctx.fillStyle = '#ffe23d';
      ctx.beginPath(); ctx.ellipse(x + s * 14, p.y - 40, 8, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#241a2e';
      ctx.beginPath(); ctx.arc(x + s * 14 + Math.sin(clock) * 3, p.y - 39, 4, 0, 7); ctx.fill();
    }
    return found ? sign(ctx, p, p.y - p.h - 50, font) : undefined;
  }
  return building(ctx, p, font);
}

// A sign with a picture, so nobody has to read.
function sign(ctx, p, top, font) {
  const { x, w } = p;
  let size = 32;
  ctx.font = `800 ${size}px ${font}`;
  let text = ctx.measureText(p.name).width;
  const most = Math.max(170, w - 70);
  if (text > most) { size *= most / text; text = most; ctx.font = `800 ${size}px ${font}`; }
  const signW = text + 82;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(x + w / 2 - signW / 2, top, signW, 58, 18); ctx.fill(); ctx.stroke();
  const image = signs.get(p.id);
  if (image?.complete && image.naturalWidth) ctx.drawImage(image, x + w / 2 - signW / 2 + 12, top + 7, 44, 44);
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.name, x + w / 2 - signW / 2 + 64, top + 30);
}

function building(ctx, p, font) {
  const { x, y, w, h } = p;
  const top = y - h;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  const box = (fill, bx, by, bw, bh, r) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, r); ctx.fill(); ctx.stroke(); };
  box(p.wall, x, top + 40, w, h - 40, [10, 10, 4, 4]);
  // Windows either side of the door.
  const doorW = 74, doorH = Math.min(96, h * 0.4);
  const room = w / 2 - doorW / 2 - 30;
  for (const side of [-1, 1]) {
    const wx = x + w / 2 + side * (doorW / 2 + 15 + room / 2) - Math.min(room, 110) / 2;
    box(p.go ? '#bfe8ff' : '#6f6780', wx, y - doorH, Math.min(room, 110), doorH * 0.55, 8);
  }
  box(p.go ? p.roof : '#8d81a3', x + w / 2 - doorW / 2, y - doorH, doorW, doorH, [36, 36, 0, 0]);
  ctx.fillStyle = '#ffd02e';
  ctx.beginPath(); ctx.arc(x + w / 2 + 20, y - doorH * 0.42, 6, 0, 7); ctx.fill();
  // Roof.
  ctx.fillStyle = p.roof;
  ctx.beginPath(); ctx.moveTo(x - 22, top + 62); ctx.lineTo(x + 30, top - 14); ctx.lineTo(x + w - 30, top - 14); ctx.lineTo(x + w + 22, top + 62); ctx.closePath(); ctx.fill(); ctx.stroke();
  sign(ctx, p, top + 2, font);
  if (!p.go) {
    ctx.font = `800 24px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText('Opening soon!', x + w / 2, y - doorH - 26);
  }
}

function tree(ctx, t) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.fillStyle = '#b5713a';
  ctx.beginPath(); ctx.rect(t.x - 7, t.y - 24, 14, 24); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#63bd5a';
  ctx.beginPath(); ctx.arc(t.x, t.y - 22 - t.size, t.size, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.arc(t.x - t.size * 0.35, t.y - 22 - t.size * 1.35, t.size * 0.22, 0, 7); ctx.fill();
}

function drawCar(ctx, car, me, photo, bounce) {
  const paint = travel.car.color;
  ctx.save();
  ctx.translate(car.x, car.y + 24);
  ctx.fillStyle = 'rgba(40,20,70,.22)';
  ctx.beginPath(); ctx.ellipse(0, 0, car.side === 'left' || car.side === 'right' ? 78 : 48, 13, 0, 0, 7); ctx.fill();
  ctx.translate(0, bounce ? Math.sin(bounce * 30) * 1.5 : 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  const part = (fill, draw) => { ctx.fillStyle = fill; ctx.beginPath(); draw(); ctx.fill(); ctx.stroke(); };
  const rider = (y) => { if (me) drawPersonHead(ctx, me, photo, y); };
  if (car.side === 'left' || car.side === 'right') {
    if (car.side === 'left') ctx.scale(-1, 1);
    part('#dff4ff', () => { ctx.moveTo(-46, -46); ctx.lineTo(-34, -84); ctx.lineTo(20, -84); ctx.lineTo(42, -46); ctx.closePath(); });
    rider(-66);
    part(paint, () => ctx.roundRect(-74, -52, 148, 40, [16, 24, 10, 10]));
    part('#ffe27a', () => ctx.arc(66, -34, 7, 0, 7));
    for (const x of [-42, 42]) { part('#3b3350', () => ctx.arc(x, -12, 16, 0, 7)); part('#ffffff', () => ctx.arc(x, -12, 6, 0, 7)); }
  } else {
    for (const x of [-34, 34]) part('#3b3350', () => ctx.roundRect(x - 9, -24, 18, 26, 6));
    part('#dff4ff', () => ctx.roundRect(-34, -90, 68, 50, 16));
    if (car.side === 'down') rider(-66);
    part(paint, () => ctx.roundRect(-46, -56, 92, 44, 16));
    for (const x of [-29, 29]) part(car.side === 'down' ? '#ffe27a' : '#ff8fa3', () => ctx.arc(x, -34, 8, 0, 7));
  }
  ctx.restore();
}

// Floats over your house when a fake is making trouble inside.
function trouble(ctx, p, clock) {
  const x = p.x + p.w - 10, y = p.y - p.h - 40 + Math.sin(clock * 3) * 7;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#f2425f';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2425f';
  ctx.beginPath(); ctx.roundRect(x - 5, y - 18, 10, 22, 5); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y + 13, 5.5, 0, 7); ctx.fill();
}
