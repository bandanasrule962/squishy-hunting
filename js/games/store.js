// A store: chat to the worker, squeeze the squishies, then buy one.
import { stores, rarities } from '../data/stores.js';
import { fakesCopyFacesFromRound } from '../data/textures.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { shelfOf, designOf, gamesUntilDelivery } from '../stock.js';
import { drawWorker, drawBubble } from '../worker.js';
import { pick } from '../util.js';

export function start(app, id = 'corner') {
  const store = stores.find((s) => s.id === id);
  const { save, sound, look } = app;
  const { shelf, isNew } = shelfOf(store);
  let toys = []; // { item, design, s }
  let chosen = null;
  let bought = false;
  let clock = 0;
  let talking = 0;
  let gossiped = Math.floor(Math.random() * store.gossip.length);
  let speech = '';
  let person = { x: 0, y: 0, size: 60 };
  let bubble = { x: 0, y: 0, w: 100, h: 60 };
  const hands = new Hands(app, () => [...toys.map((t) => t.s), ...(helper ? [helper] : [])]);
  // One of the drawings can work here. You can squeeze them too.
  const helper = store.worker.design ? new Squishy(designOf(store.worker.design), { events: hands.events() }) : null;
  let hopIn = 0;

  shelf.items.forEach((item, i) => {
    if (item.sold) return;
    const design = designOf(item.design);
    const s = new Squishy(design, { fakeness: item.fake, round: item.fake >= 1 ? 1 : fakesCopyFacesFromRound, events: hands.events() });
    if (isNew) s.dropIn(0.2 + i * 0.12);
    toys.push({ item, design, s, spot: i });
  });

  const price = (t) => rarities[t.design.rarity].price;

  function talk(text) {
    speech = text;
    talking = Math.min(2.4, 0.5 + text.length * 0.035);
    sound.chatter(store.worker.name.length);
  }

  function ask(question) {
    const games = gamesUntilDelivery(store);
    const later = `${games} more mini ${games === 1 ? 'game' : 'games'}`;
    if (question === 'rare') {
      const special = toys.filter((t) => t.design.rarity !== 'common');
      if (special.length) { talk('Ooh, yes! See the stars on the tags?'); special.forEach((t) => { t.s.cheer = 1.2; }); } else talk(`Not today. Come back after ${later}!`);
    } else if (question === 'gossip') {
      talk(store.gossip[gossiped++ % store.gossip.length]);
    } else if (question === 'new') talk(`New ones come after ${later}!`);
    else if (toys.some((t) => t.item.fake)) talk('Hmm, one box felt a bit odd. Squeeze them all!');
    else talk('They all felt soft and squishy to me!');
  }

  function hint() {
    const coins = save.coins();
    if (!toys.length) {
      app.say('All sold! Play games to bring more.');
      return app.button('Earn coins', 'coin', 'glow', () => app.earnMore());
    }
    if (bought) {
      app.say('It’s yours!');
      return app.button('See it at home', 'house', 'glow', () => app.go('home'));
    }
    if (!chosen) {
      app.say('Squeeze one to see if it’s real!');
      return app.button(false);
    }
    const cost = price(chosen);
    if (coins < cost) {
      app.say(`${chosen.design.name} costs ${cost}. You need ${cost - coins} more!`);
      return app.button('Earn coins', 'coin', 'quiet', () => app.earnMore());
    }
    app.say(save.book().has(chosen.design.id) ? `You have ${chosen.design.name} already!` : `${chosen.design.name}: soft and squishy? Then it’s real!`);
    app.button(`Buy for ${cost}`, 'coin', 'glow', buy);
  }

  function buy() {
    if (!chosen || !save.buy(store.id, chosen.item, price(chosen))) return;
    const { s } = chosen;
    toys = toys.filter((t) => t !== chosen);
    app.bits.coins(s.x, s.ground - s.size, 6);
    app.bits.float('heart', s.x, s.ground - s.size * 1.4, s.size);
    sound.till();
    app.showCoins();
    chosen = null;
    bought = true;
    talk('Thank you! Enjoy your squishy!');
    hint();
  }

  function layout() {
    const { area, W } = app;
    const wide = area.w > area.h * 1.2;
    const band = wide ? { x: 0, w: Math.min(area.w * 0.32, 400), h: area.h } : { x: 0, w: area.w, h: Math.min(area.h * 0.24, 230) };
    const room = wide ? { x: band.w, y: area.y, w: area.w - band.w, h: area.h } : { x: 0, y: area.y + band.h, w: area.w, h: area.h - band.h };

    let best = { size: 0 };
    for (let cols = 2; cols <= 4; cols++) {
      const rows = Math.ceil(store.slots / cols);
      const size = Math.min(room.w / cols / 2.9, room.h / rows / 3.1, 170);
      if (size > best.size) best = { size, cols, rows };
    }
    const { size, cols, rows } = best;
    const cellW = Math.min(room.w / cols, size * 3.4);
    const thick = Math.max(16, size * 0.42);
    const middle = room.x + room.w / 2;
    const shelves = [];
    for (let r = 0; r < rows; r++) {
      const w = Math.min(room.w - 20, cellW * cols + size * 0.2);
      shelves.push({ x: middle - w / 2, y: room.y + (room.h / rows) * (r + 1) - thick * 1.15, w, t: thick });
    }
    for (const t of toys) t.s.place(middle + ((t.spot % cols) - (cols - 1) / 2) * cellW, shelves[Math.floor(t.spot / cols)].y, size);

    if (wide) {
      const k = Math.min(band.w * 0.3, area.h * 0.17);
      person = { x: band.w * 0.46, y: area.y + area.h * 0.9, size: k };
      bubble = area.h < 300 // on a sideways phone there's more room next to the worker
        ? { x: person.x + k * 1.25, y: person.y - k * 2.4, w: band.w - person.x - k * 0.9, h: k * 2 }
        : { x: band.w * 0.12, y: person.y - k * 2.05 - area.h * 0.3, w: band.w * 0.86, h: area.h * 0.28, down: true };
      if (area.h < 300) { person.x = band.w * 0.24; bubble.x = person.x + k * 1.4; bubble.w = band.w - bubble.x; }
      shelves.push({ x: 16, y: person.y, w: band.w - 24, t: thick });
    } else {
      const k = band.h * 0.5;
      person = { x: Math.max(k * 1.15, W * 0.17), y: area.y + band.h * 0.98, size: k };
      shelves.push({ x: person.x - k * 1.1, y: person.y, w: k * 2.2, t: k * 0.16 });
      bubble = { x: person.x + k * 1.35, y: area.y, w: W - person.x - k * 1.35 - 24, h: band.h * 0.86 };
    }
    helper?.place(person.x, person.y, person.size * 0.98);
    app.paintWall(shelves);
  }

  function drawTag(ctx, t) {
    const { s, design } = t;
    const h = Math.max(24, s.size * 0.36), w = h * 2.5;
    const x = s.x - w / 2, y = s.ground + s.size * 0.05;
    const { color } = rarities[design.rarity];
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = design.rarity === 'common' ? '#2b2140' : color;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h * 0.35); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e2a300';
    ctx.beginPath(); ctx.arc(x + h * 0.55, y + h / 2, h * 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf33';
    ctx.beginPath(); ctx.arc(x + h * 0.55, y + h / 2, h * 0.22, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b2140';
    ctx.font = `800 ${h * 0.68}px ${look.font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(price(t), x + h * 1.02, y + h * 0.54);
    if (design.rarity !== 'common') star(ctx, x + w * 0.98, y, h * 0.42, color);
    if (save.book().has(design.id)) tick(ctx, x + w * 0.02, y + h * 0.1, h * 0.36);
    ctx.restore();
  }

  hint();
  app.tools([
    { id: 'rare', label: 'Any rare?', icon: 'star' },
    { id: 'new', label: 'New stock?', icon: 'truck' },
    { id: 'real', label: 'All real?', icon: 'find' },
    { id: 'gossip', label: 'Any secrets?', icon: 'chat' },
  ], null, ask);
  talk(isNew && shelf.count > 1 ? 'You’re just in time! New squishies!' : store.worker.hello);

  return {
    layout,
    squishies: () => [...toys.map((t) => t.s), ...(helper ? [helper] : [])],
    update(dt) {
      clock += dt;
      talking = Math.max(0, talking - dt);
      if (helper && talking && (hopIn -= dt) < 0) { hopIn = 0.32; helper.kick(0.28); } // jiggles while it talks
    },
    draw(ctx) {
      if (helper) helper.draw(ctx, look);
      else drawWorker(ctx, person.x, person.y, person.size, store.worker, { talking, clock });
      drawBubble(ctx, speech, bubble.x, bubble.y, bubble.w, bubble.h, look, bubble.down);
      for (const t of toys) {
        t.s.draw(ctx, look, t === chosen ? 0.8 : 0);
        if (!t.s.dropY) drawTag(ctx, t);
      }
    },
    down(finger, x, y) {
      const s = hands.down(finger, x, y);
      if (!s) return;
      if (s === helper) return void talk(pick(store.worker.says));
      chosen = toys.find((t) => t.s === s);
      bought = false;
      hint();
    },
    move: (finger, x, y) => hands.move(finger, x, y),
    up: (finger) => hands.up(finger),
    test: { ask, get toys() { return toys; }, get speech() { return speech; } },
  };
}

export function star(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.5 : r;
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.22;
  ctx.stroke();
  ctx.fill();
}

function tick(ctx, x, y, r) {
  ctx.fillStyle = '#54b95c';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - r * 0.45, y); ctx.lineTo(x - r * 0.1, y + r * 0.38); ctx.lineTo(x + r * 0.48, y - r * 0.35); ctx.stroke();
}
