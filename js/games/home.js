// Your home: shelves of squishies to squeeze. A fake makes its neighbours flat and sad
// until you find it and toss it out. Nothing is ever lost for good.
import { fakesCopyFacesFromRound } from '../data/textures.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { designOf } from '../stock.js';

export function start(app) {
  const { save, sound } = app;
  let page = 0;
  let perPage = 6, cols = 2;
  let toys = []; // the ones on this page: { owned, s }
  let mode = 'squeeze'; // squeeze <-> find
  let message = '';
  let clock = 0;
  let leaving = null; // the fake on its way out
  const hands = new Hands(app, () => toys.map((t) => t.s));
  const plain = hands.events();
  const events = {
    ...plain,
    pop: (s) => {
      plain.pop(s);
      save.popped(toys.find((t) => t.s === s).owned.id);
      message = 'POP! Tap it to mend it.';
      hint();
    },
    // Tapping a flat one takes it to be mended. The short wait is so wild squeezing doesn't whisk you away.
    poke: (s) => { if (s.popped.t > 0.8) app.go('room', { mend: toys.find((t) => t.s === s).owned.id }); },
  };

  const all = () => save.owned().filter((o) => designOf(o.design));
  const pages = () => Math.max(1, Math.ceil(all().length / perPage));

  function fill(newPage) {
    page = Math.min(pages() - 1, Math.max(0, newPage));
    hands.held.clear();
    toys = all().slice(page * perPage, (page + 1) * perPage).map((owned) => ({
      owned,
      s: new Squishy(designOf(owned.design), { fakeness: owned.fake, round: owned.fake >= 1 ? 1 : fakesCopyFacesFromRound, events }),
    }));
    toys.forEach((t) => { t.s.canPop = true; if (save.isPopped(t.owned)) t.s.goFlat(); });
    trouble(true);
    arrows();
    hint();
  }

  // The squishies on each side of a fake go flat and sad.
  function trouble(now) {
    toys.forEach((t, i) => {
      const near = !t.owned.fake && [toys[i - 1], toys[i + 1]].some((n) => n && n.owned.fake && n !== leaving);
      t.s.droopTo = near ? 1 : 0;
      if (now) t.s.droop = t.s.droopTo;
    });
  }

  function arrows() {
    const turn = pages() > 1 ? [{ id: 'back', label: 'Back', icon: 'back' }, { id: 'next', label: `${page + 1} of ${pages()}`, icon: 'forward' }] : [];
    app.tools(toys.length ? [...turn, { id: 'room', label: 'Squish Room', icon: 'room' }] : null, null, (id) => {
      if (id === 'room') return app.go('room');
      mode = 'squeeze';
      message = '';
      fill((page + (id === 'next' ? 1 : pages() - 1)) % pages());
      return layout();
    });
  }

  function hint() {
    if (!toys.length) {
      app.say('Your shelf is empty. Let’s go shopping!');
      return app.button('Go to the store', 'store', 'glow', () => app.go('store'));
    }
    if (mode === 'find') {
      app.say('Tap the fake one!');
      return app.button('Squeeze more', 'back', 'quiet', () => { mode = 'squeeze'; hint(); });
    }
    const sad = toys.some((t) => t.s.droopTo);
    const flat = toys.some((t) => t.s.popped);
    app.say(message || (flat ? 'Oh no, one popped! Tap it to mend it.' : sad ? 'Oh no, a fake is making them sad! Squeeze to find it.' : 'Your squishies! Squeeze away!'));
    app.button('Toss out a fake', 'bin', sad ? 'glow' : 'quiet', () => { mode = 'find'; message = ''; hint(); });
  }

  function guess(t) {
    mode = 'squeeze';
    if (!t.owned.fake) {
      t.s.sad = 1.3;
      sound.oops();
      message = 'That one is real! Try squeezing them again.';
      return hint();
    }
    save.letGo(t.owned.id, 'tossed');
    leaving = t;
    t.s.caught = 0.001;
    t.gone = 0;
    trouble(false);
    sound.win();
    toys.forEach((o) => { if (o !== t) o.s.cheer = 1.8; });
    message = 'You tossed out the fake! Everyone feels better.';
    hint();
  }

  function layout() {
    const { area, W } = app;
    const wide = area.w > area.h;
    const shape = wide ? [3, 2] : [2, 3];
    if (shape[0] * shape[1] !== perPage || shape[0] !== cols) { [cols] = shape; perPage = shape[0] * shape[1]; }
    const rows = shape[1];
    const size = Math.min(W / cols / 2.9, area.h / rows / 2.75, 170);
    const cellW = Math.min(W / cols, size * 3.5);
    const thick = Math.max(12, size * 0.17);
    const shelves = [];
    for (let r = 0; r < rows; r++) {
      const w = Math.min(W - 24, cellW * cols + size * 0.2);
      shelves.push({ x: (W - w) / 2, y: area.y + (area.h / rows) * (r + 1) - thick * 1.2, w, t: thick });
    }
    toys.forEach((t, i) => t.s.place(W / 2 + ((i % cols) - (cols - 1) / 2) * cellW, shelves[Math.floor(i / cols)].y, size));
    app.paintWall(shelves);
  }

  fill(pages() - 1); // newest first, so you see what you just bought

  return {
    layout,
    squishies: () => toys.map((t) => t.s),
    update(dt) {
      clock += dt;
      if (!leaving) return;
      leaving.gone += dt;
      if (leaving.gone > 1.1) { // up and away
        leaving.s.ground -= dt * (leaving.gone - 1.1) * 2600;
        leaving.s.x += dt * 200;
      }
      if (leaving.gone > 2.2) { leaving = null; fill(page); layout(); }
    },
    draw(ctx) {
      const glow = mode === 'find' ? 0.7 + 0.3 * Math.sin(clock * 5) : 0;
      for (const t of toys) t.s.draw(ctx, app.look, glow);
    },
    down(id, x, y) {
      if (mode === 'find') {
        const s = hands.find(x, y);
        if (s && !leaving) guess(toys.find((t) => t.s === s));
        return;
      }
      const s = hands.down(id, x, y);
      if (s && !s.popped && message) { message = ''; hint(); }
    },
    move: (id, x, y) => hands.move(id, x, y),
    up: (id) => hands.up(id),
    test: { guess, get toys() { return toys; } },
  };
}
