// Spot the fake: three real squishies and one that feels wrong.
import { designs } from '../data/squishies.js';
import { fakeLevels } from '../data/textures.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { shuffle } from '../util.js';

export function start(app) {
  let mode = 'squeeze'; // squeeze <-> find -> found -> squeeze ...
  let round = 1;
  let wrong = 0;
  let wrongHint = false;
  let earned = 0;
  let shelf = [];
  let clock = 0;
  const hands = new Hands(app, () => shelf);
  const plain = hands.events();
  const events = { ...plain, release: (s) => { plain.release(s); hint(); } };

  function newShelf() {
    // The fake is a lookalike of one of the real ones.
    const trio = shuffle(designs).slice(0, 3);
    const copied = trio[Math.floor(Math.random() * 3)];
    const fakeness = fakeLevels[Math.min(round, fakeLevels.length) - 1];
    shelf = shuffle([
      ...trio.map((d) => new Squishy(d, { events })),
      new Squishy(copied, { fakeness, round, events }),
    ]);
    shelf.forEach((s, i) => s.dropIn(0.1 + i * 0.13));
    hands.held.clear();
    wrong = 0;
    wrongHint = false;
    mode = 'squeeze';
    hint();
    layout();
  }

  function layout() {
    const { W, area } = app;
    const fit = (cols) => Math.min(W / cols / 2.9, area.h / (4 / cols) / 2.75, 190);
    const cols = fit(4) > fit(2) ? 4 : 2;
    const size = fit(cols);
    const rows = 4 / cols;
    const cellW = Math.min(W / cols, size * 3.5);
    const thick = Math.max(12, size * 0.17);
    const shelves = [];
    for (let r = 0; r < rows; r++) {
      const y = area.y + (area.h / rows) * (r + 1) - thick * 1.2;
      const long = Math.min(W - 24, cellW * cols + size * 0.2);
      shelves.push({ x: (W - long) / 2, y, w: long, t: thick });
      for (let c = 0; c < cols; c++) shelf[r * cols + c]?.place(W / 2 + (c - (cols - 1) / 2) * cellW, y, size);
    }
    app.paintWall(shelves);
  }

  function hint() {
    if (mode === 'find') {
      app.say('Tap the fake one!');
      return app.button('Squeeze more', 'back', 'quiet', () => { mode = 'squeeze'; hint(); });
    }
    if (mode === 'found') {
      app.say(`You found the fake! ${earned} coins!`);
      return app.button('New shelf', 'again', 'glow', () => { round++; newShelf(); });
    }
    const left = shelf.filter((s) => !s.squeezed).length;
    let text = 'Which one feels wrong?';
    if (wrongHint) text = 'That one is real. Try squeezing them again!';
    else if (round === 1 && left === 4 && hands.held.size) text = 'Now let go and watch it puff up!';
    else if (left === 4) text = round === 1 ? 'Press and hold a squishy!' : 'New shelf! Squeeze them all!';
    else if (left) text = 'One is a fake. Squeeze them all!';
    app.say(text);
    app.button('Find the fake', 'find', left === 0 && !wrongHint ? 'glow' : 'quiet', () => { mode = 'find'; wrongHint = false; hint(); });
  }

  function guess(s) {
    if (s.fake) {
      mode = 'found';
      s.caught = 0.001;
      s.kick(0.3);
      shelf.forEach((other) => { if (!other.fake) other.cheer = 2.1; });
      earned = app.pay('squeeze', 1 / (1 + wrong));
      app.party();
    } else {
      mode = 'squeeze';
      wrong++;
      wrongHint = true;
      s.sad = 1.3;
      app.sound.oops();
    }
    hint();
  }

  newShelf();

  return {
    layout,
    squishies: () => shelf,
    update(dt) { clock += dt; },
    draw(ctx) {
      const glow = mode === 'find' ? 0.7 + 0.3 * Math.sin(clock * 5) : 0;
      for (const s of shelf) s.draw(ctx, app.look, glow);
      const first = shelf[0];
      if (mode === 'squeeze' && round === 1 && !hands.held.size && !first.dropY && first.landed > 0.8 && !shelf.some((s) => s.squeezed)) {
        app.pointHere(ctx, first.x, first.ground - first.size * 0.8, first.size, clock);
      }
    },
    down(id, x, y) {
      if (mode === 'find') {
        const s = hands.find(x, y);
        if (s) guess(s);
        return;
      }
      const s = hands.down(id, x, y);
      if (s?.caught) s.caught = 1;
      if (s) hint();
    },
    move: (id, x, y) => hands.move(id, x, y),
    up: (id) => hands.up(id),
    test: { guess, get shelf() { return shelf; }, get mode() { return mode; } },
  };
}
