// The collection book. Real squishies you've owned show up in colour. Fakes don't count.
import { designs } from '../data/squishies.js';
import { rarities, stores } from '../data/stores.js';
import { flatPicture, skinBox } from '../shapes.js';
import { Squishy } from '../squishy.js';
import { star } from './store.js';

export function start(app) {
  const { look, save } = app;
  const have = save.book();
  const full = designs.every((d) => have.has(d.id));
  let cw = 100, ch = 120;
  const cards = designs.map((design) => {
    const got = have.has(design.id);
    return { design, got, x: 0, y: 0, s: got ? new Squishy(design) : null, shadow: got ? null : flatPicture(design, '#cfc6dc').canvas };
  });

  function layout() {
    const { area } = app;
    let best = { w: 0 };
    for (let cols = 2; cols <= cards.length; cols++) {
      const rows = Math.ceil(cards.length / cols);
      const w = Math.min((area.w - 24) / cols - 14, (area.h / rows - 14) * 0.86, 230);
      if (w > best.w) best = { w, cols, rows };
    }
    cw = best.w;
    ch = cw / 0.86;
    cards.forEach((c, i) => {
      c.x = area.w / 2 + ((i % best.cols) - (best.cols - 1) / 2) * (cw + 14);
      c.y = area.y + area.h / 2 + (Math.floor(i / best.cols) - (best.rows - 1) / 2) * (ch + 14);
      c.s?.place(c.x, c.y + ch * 0.24, cw * 0.28);
    });
    app.paintWall([]);
  }

  app.say(full ? 'You found them all! More squishies are coming!' : `You have ${have.size} of ${designs.length} squishies!`);
  app.button(full ? 'See them at home' : 'Go to the store', full ? 'house' : 'store', 'quiet', () => app.go(full ? 'home' : 'store'));
  if (full) app.party();

  return {
    layout,
    squishies: () => cards.filter((c) => c.s).map((c) => c.s),
    draw(ctx) {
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
        ctx.fillStyle = c.got ? '#2b2140' : '#8d81a3';
        if (!c.got) {
          ctx.font = `900 ${cw * 0.3}px ${look.font}`;
          ctx.fillStyle = '#ffffff';
          ctx.fillText('?', c.x, c.y + ch * 0.05);
          ctx.fillStyle = '#8d81a3';
        }
        let px = cw * 0.115;
        ctx.font = `800 ${px}px ${look.font}`;
        const wide = ctx.measureText(c.design.name).width;
        if (wide > cw * 0.9) { px *= (cw * 0.9) / wide; ctx.font = `800 ${px}px ${look.font}`; }
        ctx.fillText(c.design.name, c.x, c.y + ch * 0.4);
        if (c.design.rarity !== 'common') star(ctx, c.x + cw * 0.4, c.y - ch * 0.4, cw * 0.085, rarity.color);
      }
    },
    down(id, x, y) {
      const c = cards.find((k) => Math.abs(x - k.x) < cw / 2 && Math.abs(y - k.y) < ch / 2);
      if (!c) return;
      app.sound.tap();
      const best = [...stores].sort((a, b) => (c.design.rarity === 'rare' ? b.rareChance - a.rareChance : a.rareChance - b.rareChance))[0];
      if (c.got) { c.s.cheer = 1.4; app.say(`${c.design.name} is ${rarities[c.design.rarity].name.toLowerCase()}. You’ve got it!`); } else app.say(`${c.design.name}: look in ${app.storeOpen(best.id) ? best.name : stores[0].name}!`);
    },
    test: { cards },
  };
}
