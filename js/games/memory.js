// Memory match: flip two cards and find the matching squishies.
import { playDesigns } from '../designs.js';
import { memory } from '../data/games.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { shuffle, clamp } from '../util.js';

export function start(app) {
  // It remembers how far you got, even after closing the game.
  let pairs = clamp(app.save.level('memory') || memory.firstPairs, memory.firstPairs, memory.mostPairs);
  let cards = [];
  let open = [];
  let misses = 0;
  let peek = 0; // seconds until two wrong cards turn back over
  let over = false;
  let cardW = 100, cardH = 120;
  const hands = new Hands(app, () => []);

  function deal() {
    const all = shuffle(playDesigns());
    // Always slip in one of your own, if you've made any.
    const mine = all.filter((d) => d.made).slice(0, 2);
    const chosen = [...mine, ...all.filter((d) => !mine.includes(d))].slice(0, pairs);
    cards = shuffle([...chosen, ...chosen]).map((design, i) => ({
      design, squishy: new Squishy(design, { events: hands.events({ land: () => {} }) }),
      turn: 0, up: false, matched: false, x: 0, y: 0, deal: -0.06 * i,
    }));
    open = [];
    misses = 0;
    peek = 0;
    over = false;
    app.say(`Find ${pairs} matching pairs!`);
    app.button('New cards', 'again', 'quiet', () => { if (!over) deal(); });
    layout();
  }

  function layout() {
    const { area } = app;
    let best = { w: 0 };
    for (let cols = 2; cols <= cards.length; cols++) {
      const rows = Math.ceil(cards.length / cols);
      const w = Math.min((area.w - 24) / cols - 14, (area.h / rows - 14) * 0.84, 210);
      if (w > best.w) best = { w, cols, rows };
    }
    cardW = best.w;
    cardH = cardW / 0.84;
    cards.forEach((c, i) => {
      // A short last row sits in the middle.
      const row = Math.floor(i / best.cols);
      const inRow = Math.min(best.cols, cards.length - row * best.cols);
      c.x = area.w / 2 + ((i % best.cols) - (inRow - 1) / 2) * (cardW + 14);
      c.y = area.y + area.h / 2 + (row - (best.rows - 1) / 2) * (cardH + 14);
      c.squishy.place(0, cardH * 0.36, cardW * 0.3);
    });
    app.paintWall([]);
  }

  function turnBack() {
    open.forEach((c) => { c.up = false; });
    open = [];
    peek = 0;
  }

  function flip(card) {
    if (over || card.up || card.matched) return;
    if (open.length === 2) turnBack();
    card.up = true;
    open.push(card);
    app.sound.flip();
    if (open.length < 2) return;
    const [a, b] = open;
    if (a.design.id !== b.design.id) {
      misses++;
      peek = 1.1;
      const left = memory.tries(pairs) - misses;
      if (left <= 0) return void runOut();
      if (left <= 5) app.say(left === 1 ? 'Last try! You can do it!' : `${left} tries left!`);
      return;
    }
    open = [];
    for (const c of [a, b]) {
      c.matched = true;
      c.squishy.cheer = 1.6;
      app.bits.float('heart', c.x, c.y - cardH * 0.3, cardW * 0.5);
    }
    app.sound.voice('happy', a.design.voice);
    if (cards.every((c) => c.matched)) finish();
    else app.say('A match!');
  }

  // Out of tries. You still get coins, and the same number of cards next time.
  function runOut() {
    over = true;
    peek = 0;
    const score = cards.filter((c) => c.matched).length / cards.length;
    cards.forEach((c) => { c.up = true; }); // show where they all were
    const earned = app.pay('memory', score * 0.35);
    app.sound.oops();
    app.say(`So close! ${earned} coins! Same number again?`);
    app.button('Try again', 'again', 'glow', deal);
  }

  function finish() {
    over = true;
    // A few misses are free, because nobody knows where the cards are at first.
    const earned = app.pay('memory', 1 - Math.max(0, misses - pairs * 0.7) / (pairs * 1.4));
    app.party();
    const most = pairs >= memory.mostPairs;
    app.say(most ? `Wow! The biggest one! ${earned} coins!` : `You found them all! ${earned} coins! More cards next!`);
    pairs = Math.min(memory.mostPairs, pairs + 1);
    app.save.setLevel('memory', pairs);
    app.button(most ? 'Play again' : 'More cards!', 'again', 'glow', deal);
  }

  function drawCard(ctx, c) {
    const { look } = app;
    const show = clamp(c.deal * 4, 0, 1);
    if (!show) return;
    const angle = c.turn * Math.PI;
    const wide = Math.max(0.02, Math.abs(Math.cos(angle)));
    const front = c.turn > 0.5;
    ctx.save();
    ctx.translate(c.x, c.y + (1 - show) * 60);
    ctx.globalAlpha = show;
    ctx.scale(wide, 1);
    const r = cardW * 0.14;
    ctx.fillStyle = 'rgba(40,20,70,.18)';
    ctx.beginPath(); ctx.roundRect(-cardW / 2, -cardH / 2 + 6, cardW, cardH, r); ctx.fill();
    ctx.fillStyle = front ? (c.matched ? '#e8ffe4' : '#ffffff') : look.css.button;
    ctx.strokeStyle = front && c.matched ? '#4fbf5b' : '#2b2140';
    ctx.lineWidth = Math.max(3, cardW * 0.03);
    ctx.beginPath(); ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, r); ctx.fill(); ctx.stroke();
    if (front) c.squishy.draw(ctx, look);
    else {
      // Card backs have a paw print, so they look the same from every side.
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      const k = cardW * 0.2;
      for (const [x, y, rx, ry] of [[0, 0.5, 0.75, 0.6], [-0.95, -0.25, 0.28, 0.38], [-0.35, -0.75, 0.3, 0.4], [0.35, -0.75, 0.3, 0.4], [0.95, -0.25, 0.28, 0.38]]) {
        ctx.beginPath(); ctx.ellipse(x * k, y * k, rx * k, ry * k, 0, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }

  deal();

  return {
    layout,
    squishies: () => cards.filter((c) => c.up).map((c) => c.squishy),
    update(dt) {
      for (const c of cards) {
        c.deal += dt;
        c.turn = clamp(c.turn + (c.up ? dt : -dt) * 4.5, 0, 1);
      }
      if (peek && (peek -= dt) <= 0) turnBack();
    },
    draw(ctx) { cards.forEach((c) => drawCard(ctx, c)); },
    down(id, x, y) {
      const card = cards.find((c) => Math.abs(x - c.x) < cardW / 2 && Math.abs(y - c.y) < cardH / 2);
      if (card) flip(card);
    },
    test: { flip, get pairs() { return pairs; }, get cards() { return cards; }, get over() { return over; } },
  };
}
