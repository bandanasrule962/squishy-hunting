// Who's playing? Each player has their own coins, squishies and city.
// Grown-ups can also save or open a backup here.
import { drawPerson } from '../avatar.js';
import { MOST_PLAYERS } from '../save.js';

export function start(app) {
  const { save } = app;
  let cards = [];
  let clock = 0, cw = 100, ch = 120;
  let naming = null; // null, 'new' or a player's slot
  let text = '', busy = false;

  async function gather() {
    const list = await Promise.all(save.players().map(async (p) => {
      const s = await save.peek(p.slot);
      const me = save.avatar(s);
      const isMe = p.slot === save.current();
      return { ...p, me: isMe ? me : { ...me, photo: false }, photo: isMe ? () => save.photo() : () => null, coins: save.coins(s), book: save.book(s).size, x: 0, y: 0 };
    }));
    if (app.here() !== 'who') return;
    cards = list;
    if (cards.length < MOST_PLAYERS) cards.push({ isNew: true, x: 0, y: 0 });
    layout();
  }

  function show() {
    if (naming) {
      app.say('Type your name!');
      app.input('Your name', text, 14, (t) => { text = t; });
      app.tools([{ id: 'no', label: 'Back', icon: 'back' }], null, () => { naming = null; show(); app.relayout(); });
      return app.button('That’s me!', 'done', 'glow', done);
    }
    app.input(null);
    app.say('Who’s playing?');
    app.tools([{ id: 'save', label: 'Save a backup', icon: 'down' }, { id: 'open', label: 'Open a backup', icon: 'open' }, { id: 'name', label: 'Change name', icon: 'pencil' }], null, async (id) => {
      if (id === 'name') { naming = save.current(); text = save.players().find((p) => p.slot === naming)?.name || ''; show(); return app.relayout(); }
      if (busy) return undefined;
      busy = true;
      try { await (id === 'save' ? saveBackup() : openBackup()); } finally { busy = false; }
      return undefined;
    });
    return app.button(null);
  }

  async function done() {
    if (busy) return;
    const name = text.trim();
    if (!name) return void app.say('Type a name first!');
    busy = true;
    if (naming === 'new') { await save.addPlayer(name); app.showCoins(); app.go('me'); return; }
    save.namePlayer(naming, name);
    naming = null;
    busy = false;
    show();
    app.relayout();
    gather();
  }

  // The file has photos and drawings in it, so it only goes where a grown-up puts it.
  async function saveBackup() {
    const file = new File([await save.backup()], `squishy-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return app.say('No backup saved.'); return download(file); }
      return app.say('Backup saved! Keep it private.');
    }
    return download(file);
  }

  function download(file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    app.say('Backup saved! Keep it private.');
  }

  async function openBackup() {
    const file = await app.pickFile('.json,application/json');
    if (!file) return;
    try {
      const n = await save.restore(await file.text());
      app.showCoins();
      app.party();
      app.say(`${n} ${n === 1 ? 'player is' : 'players are'} back! Nothing here was lost.`);
      gather();
    } catch { app.say('That isn’t a squishy backup. Nothing changed.'); }
  }

  function layout() {
    const { area } = app;
    if (cards.length) {
      let best = { w: 0 };
      for (let cols = 1; cols <= cards.length; cols++) {
        const rows = Math.ceil(cards.length / cols);
        const w = Math.min((area.w - 24) / cols - 18, (area.h / rows - 18) * 0.8, 250);
        if (w > best.w) best = { w, cols, rows };
      }
      cw = best.w;
      ch = cw / 0.8;
      cards.forEach((c, i) => {
        const row = Math.floor(i / best.cols), inRow = Math.min(best.cols, cards.length - row * best.cols);
        c.x = area.w / 2 + ((i % best.cols) - (inRow - 1) / 2) * (cw + 18);
        c.y = area.y + area.h / 2 + (row - (best.rows - 1) / 2) * (ch + 18);
      });
    }
    app.paintWall([]);
  }

  show();
  gather();

  return {
    layout,
    update(dt) { clock += dt; },
    draw(ctx) {
      for (const c of cards) {
        const here = !c.isNew && c.slot === save.current();
        ctx.fillStyle = c.isNew ? '#e8ffe4' : '#ffffff';
        ctx.strokeStyle = here ? '#ffb700' : '#2b2140';
        ctx.lineWidth = here ? 8 : 4;
        ctx.beginPath(); ctx.roundRect(c.x - cw / 2, c.y - ch / 2, cw, ch, cw * 0.12); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (c.isNew) {
          ctx.fillStyle = '#54b95c';
          ctx.font = `900 ${cw * 0.5}px ${app.look.font}`;
          ctx.fillText('+', c.x, c.y - ch * 0.08);
        } else drawPerson(ctx, c.x, c.y + ch * 0.2, cw * 0.31, c.me, c.photo(), { clock });
        ctx.fillStyle = '#2b2140';
        let px = cw * 0.13;
        const title = c.isNew ? 'New player' : c.name || 'Player 1';
        ctx.font = `900 ${px}px ${app.look.font}`;
        const wide = ctx.measureText(title).width;
        if (wide > cw * 0.88) { px *= (cw * 0.88) / wide; ctx.font = `900 ${px}px ${app.look.font}`; }
        ctx.fillText(title, c.x, c.y + ch * 0.3);
        if (!c.isNew) {
          const about = `${c.book} squishies · ${c.coins} coins`;
          let small = cw * 0.085;
          ctx.font = `700 ${small}px ${app.look.font}`;
          small *= Math.min(1, (cw * 0.88) / ctx.measureText(about).width);
          ctx.font = `700 ${small}px ${app.look.font}`;
          ctx.fillText(about, c.x, c.y + ch * 0.41);
        }
      }
    },
    async down(id, x, y) {
      if (naming || busy) return;
      const c = cards.find((k) => Math.abs(x - k.x) < cw / 2 && Math.abs(y - k.y) < ch / 2);
      if (!c) return;
      app.sound.tap();
      if (c.isNew) { naming = 'new'; text = ''; show(); app.relayout(); return; }
      busy = true;
      await save.choosePlayer(c.slot);
      app.showCoins();
      app.go(save.hasAvatar() ? 'city' : 'me');
    },
    test: { gather, get cards() { return cards; }, get busy() { return busy; } },
  };
}
