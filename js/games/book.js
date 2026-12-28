// The collection book, one family to a page. Real squishies you've owned show up in
// colour. Fakes don't count, and the ones you made get a page of their own.
import { designs, families } from '../data/squishies.js';
import { rarities, stores } from '../data/stores.js';
import { traders } from '../data/traders.js';
import { madeDesigns } from '../designs.js';
import { flatPicture, skinBox } from '../shapes.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { star } from './store.js';

// Where to look for each kind of squishy.
const placeFor = (rarity) => {
  const best = stores.filter((s) => s.odds[rarity]).sort((a, b) => b.odds[rarity] - a.odds[rarity])[0];
  if (best?.id === 'secret') return 'a secret store';
  return best ? best.name : `swaps with ${traders.find((t) => t.offers[0] === rarity).name}`;
};

const PAGE = 6; // the most squishies on a page

export function start(app, first = 0) {
  const { look, save } = app;
  const have = save.book();
  const full = designs.every((d) => have.has(d.id));
  // Big families are split over a few pages, so the cards stay big enough to squeeze.
  const pages = Object.entries(families).flatMap(([id, f]) => {
    const list = designs.filter((d) => d.family === id), many = Math.ceil(list.length / PAGE), each = Math.ceil(list.length / many);
    return Array.from({ length: many }, (_, i) => ({ name: many > 1 ? `${f.name} ${i + 1}` : f.name, list: list.slice(i * each, (i + 1) * each) }));
  });
  const mine = madeDesigns();
  for (let i = 0; i < mine.length; i += 6) pages.push({ name: 'Made by me!', list: mine.slice(i, i + 6), own: true });
  let page = Math.min(first, pages.length - 1);
  let cards = [];
  let cw = 100, ch = 120, top = 0;
  const hands = new Hands(app, () => cards.filter((c) => c.s).map((c) => c.s));

  function open(n) {
    page = (n + pages.length) % pages.length;
    cards = pages[page].list.map((design) => {
      const got = design.made || have.has(design.id);
      return { design, got, x: 0, y: 0, s: got ? new Squishy(design, { events: hands.events() }) : null, shadow: got ? null : flatPicture(design, '#cfc6dc').canvas };
    });
    app.tools([{ id: 'back', label: 'Back', icon: 'back' }, { id: 'next', label: `${page + 1} of ${pages.length}`, icon: 'forward' }], null, (id) => {
      open(page + (id === 'next' ? 1 : -1));
      layout();
    });
    app.say(full ? 'You found them all! More are coming!' : `You have ${have.size} of ${designs.length} squishies!`);
  }

  function layout() {
    const { area } = app;
    const title = Math.min(56, area.h * 0.1);
    top = area.y + title * 0.5;
    const h = area.h - title;
    let best = { w: 0 };
    for (let cols = 1; cols <= cards.length; cols++) {
      const rows = Math.ceil(cards.length / cols);
      const w = Math.min((area.w - 24) / cols - 16, (h / rows - 16) * 0.86, 300);
      if (w > best.w) best = { w, cols, rows };
    }
    cw = best.w;
    ch = cw / 0.86;
    cards.forEach((c, i) => {
      const row = Math.floor(i / best.cols), inRow = Math.min(best.cols, cards.length - row * best.cols);
      c.x = area.w / 2 + ((i % best.cols) - (inRow - 1) / 2) * (cw + 16);
      c.y = area.y + title + h / 2 + (row - (best.rows - 1) / 2) * (ch + 16);
      c.s?.place(c.x, c.y + ch * 0.24, cw * 0.28);
    });
    app.paintWall([]);
  }

  open(page);
  app.button(full ? 'Go to the party' : 'Go to the city', 'city', 'quiet', () => app.go('city'));
  if (full) app.party();

  return {
    layout,
    squishies: () => cards.filter((c) => c.s).map((c) => c.s),
    draw(ctx) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2b2140';
      const px0 = Math.min(38, app.area.h * 0.065);
      ctx.font = `900 ${px0}px ${look.font}`;
      const got = cards.filter((c) => c.got).length;
      ctx.fillText(pages[page].own ? pages[page].name : `${pages[page].name}  ${got}/${cards.length}`, app.W / 2, top);
      for (const c of cards) {
        const rarity = rarities[c.design.rarity];
        ctx.fillStyle = c.got ? '#ffffff' : '#f3eefa';
        ctx.strokeStyle = c.got ? '#2b2140' : '#b9afc9';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(c.x - cw / 2, c.y - ch / 2, cw, ch, cw * 0.12); ctx.fill(); ctx.stroke();
        const size = cw * 0.28;
        if (c.s) c.s.draw(ctx, look);
        else ctx.drawImage(c.shadow, c.x + skinBox.x * size, c.y + ch * 0.24 + (skinBox.y - 1) * size, skinBox.size * size, skinBox.size * size);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (!c.got) {
          ctx.font = `900 ${cw * 0.3}px ${look.font}`;
          ctx.fillStyle = '#ffffff';
          ctx.fillText('?', c.x, c.y + ch * 0.05);
        }
        ctx.fillStyle = c.got ? '#2b2140' : '#8d81a3';
        let px = cw * 0.115;
        ctx.font = `800 ${px}px ${look.font}`;
        const wide = ctx.measureText(c.design.name).width;
        if (wide > cw * 0.9) { px *= (cw * 0.9) / wide; ctx.font = `800 ${px}px ${look.font}`; }
        ctx.fillText(c.design.name, c.x, c.y + ch * 0.4);
        if (rarity && c.design.rarity !== 'common') star(ctx, c.x + cw * 0.4, c.y - ch * 0.4, cw * 0.085, rarity.color);
      }
    },
    down(id, x, y) {
      const c = cards.find((k) => Math.abs(x - k.x) < cw / 2 && Math.abs(y - k.y) < ch / 2);
      if (!c) return;
      if (c.s) hands.down(id, x, y);
      else app.sound.tap();
      if (c.design.made) app.say(`You made ${c.design.name}!`);
      else {
        const kind = rarities[c.design.rarity].name;
        app.say(c.got ? `${c.design.name}. ${kind}!` : `${c.design.name}: ${kind.toLowerCase()}. Look in ${placeFor(c.design.rarity)}!`.replace('Look in swaps', 'Try swaps'));
      }
    },
    move: (id, x, y) => hands.move(id, x, y),
    up: (id) => hands.up(id),
    test: { open, get cards() { return cards; } },
  };
}
