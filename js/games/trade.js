// Swapping with a trader. Pick one of yours, offer it honestly or try a cheeky bluff,
// and squeeze theirs before you say "Deal!".
import { traders } from '../data/traders.js';
import { rarities } from '../data/stores.js';
import { fakesCopyFacesFromRound } from '../data/textures.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { offerOf, designOf } from '../stock.js';
import { drawWorker, drawBubble } from '../worker.js';
import { star } from './store.js';
import { clamp } from '../util.js';

export function start(app, id = 'reginald') {
  const trader = traders.find((t) => t.id === id);
  const { save, sound } = app;
  const { offer, waiting } = offerOf(trader);
  const { says } = trader;
  let mode = waiting ? 'empty' : 'pick'; // pick <-> agreed -> done
  let theirs = null, yours = null; // squishies on the shelf
  let choices = [], at = 0;
  let extra = 0; // coins on top of the swap
  let clock = 0, talking = 0, speech = '';
  let person = { x: 0, y: 0, size: 60 }, bubble = { x: 0, y: 0, w: 100, h: 60 };
  let spots = [];
  const hands = new Hands(app, () => [theirs, yours].filter(Boolean));
  const make = (o) => new Squishy(designOf(o.design), { fakeness: o.fake, round: o.fake >= 1 ? 1 : fakesCopyFacesFromRound, events: hands.events() });
  const worth = (design) => (rarities[design.rarity] || rarities.common).price;

  function talk(text, n) {
    speech = text.replace('{n}', n);
    talking = Math.min(2.6, 0.5 + speech.length * 0.035);
    sound.chatter(trader.id === 'kid' ? 5 : 1);
  }

  // Home-made squishies stay home: they're too special to swap.
  function refill() {
    choices = save.owned().filter((o) => !o.made && !save.isPopped(o) && designOf(o.design));
    at = clamp(at, 0, Math.max(0, choices.length - 1));
    yours = choices.length ? make(choices[at]) : null;
  }

  function turn(by) {
    at = (at + by + choices.length) % choices.length;
    yours = make(choices[at]);
    mode = 'pick';
    show();
    layout();
  }

  function show() {
    if (mode === 'empty') {
      const n = Math.max(1, waiting);
      talk(says.empty, n);
      app.say(`Play ${n} more mini ${n === 1 ? 'game' : 'games'} first!`);
      app.tools(null);
      return app.button('Earn coins', 'coin', 'glow', () => app.earnMore());
    }
    if (mode === 'done') return undefined;
    if (!choices.length && save.owned().some((o) => !o.made && save.isPopped(o))) {
      app.say('Mend your popped squishy first!');
      app.tools(null);
      return app.button('Squish Room', 'room', 'glow', () => app.go('room', { mend: save.owned().find((o) => !o.made && save.isPopped(o)).id }));
    }
    if (!choices.length) {
      app.say('You need a squishy to swap!');
      app.tools(null);
      return app.button('Go to the store', 'store', 'glow', () => app.go('store'));
    }
    if (mode === 'agreed') {
      const short = extra - save.coins();
      app.tools([
        { id: 'fake', label: 'It’s a fake!', icon: 'find' },
        { id: 'no', label: 'No thanks', icon: 'back' },
      ], null, (what) => { if (what === 'fake') accuse(); else { mode = 'pick'; show(); } });
      if (short > 0) {
        app.say(`You need ${short} more ${short === 1 ? 'coin' : 'coins'}!`);
        return app.button('Earn coins', 'coin', 'quiet', () => app.earnMore());
      }
      app.say(theirs.squeezed ? 'Soft and squishy? Then shake on it!' : 'Squeeze theirs before you swap!');
      return app.button(extra ? `Deal! Pay ${extra}` : 'Deal!', 'done', 'glow', deal);
    }
    const wary = offer.waryUntil > save.gamesPlayed();
    app.tools([
      ...(choices.length > 1 ? [{ id: 'back', label: 'Back', icon: 'back' }, { id: 'next', label: 'Next', icon: 'forward' }] : []),
      ...(wary ? [] : [{ id: 'bluff', label: 'Cheeky bluff', icon: 'wink' }]),
    ], null, (what) => { if (what === 'bluff') bluff(); else turn(what === 'next' ? 1 : -1); });
    app.say('Which one will you swap?');
    return app.button('Offer this one', 'swap', 'glow', honest);
  }

  function honest() {
    const mine = choices[at];
    if (mine.fake) {
      talk(says.fakeOffer);
      yours.sad = 1;
      sound.oops();
      return app.say('Try a different one!');
    }
    extra = Math.max(0, Math.ceil(worth(theirs.design) * trader.asks - worth(yours.design)));
    talk(extra ? says.more : says.yes, extra);
    mode = 'agreed';
    return show();
  }

  // Say it's extra special and hope they believe it. No coins needed if it works.
  function bluff() {
    const mine = choices[at];
    const fair = clamp(worth(yours.design) / (worth(theirs.design) * trader.asks), 0, 1);
    const chance = trader.bluffChance * (0.6 + 0.8 * fair) * (mine.fake ? 0.7 : 1);
    if (Math.random() < chance) {
      extra = 0;
      yours.cheer = 1.5;
      talk(says.fooled);
      mode = 'agreed';
      show();
      return;
    }
    offer.waryUntil = save.gamesPlayed() + trader.wary;
    save.setStock(trader.id, offer);
    talk(says.caught);
    sound.oops();
    jump = 1;
    show();
    app.say('They didn’t believe you! Try an honest offer.');
  }
  let jump = 0; // a surprised hop

  function accuse() {
    if (!offer.item.fake) {
      talk(says.real);
      theirs.sad = 1;
      sound.oops();
      return app.say('It’s real! Squeeze it again to see.');
    }
    // Caught them! They hand over the real one, and you don't pay anything extra.
    offer.item.fake = 0;
    save.setStock(trader.id, offer);
    theirs.caught = 0.001;
    talk(says.busted);
    app.party();
    extra = 0;
    mode = 'done';
    app.tools(null);
    app.say('You caught the fake!');
    app.button('Swap for the real one!', 'done', 'glow', () => {
      theirs = make(offer.item);
      theirs.dropIn(0);
      layout();
      deal();
    });
    return undefined;
  }

  function deal() {
    const mine = choices[at], tricked = offer.item.fake > 0;
    if (!save.swap(trader.id, mine, offer.item, extra)) return;
    offer.at = save.gamesPlayed();
    save.setStock(trader.id, offer);
    mode = 'done';
    [theirs, yours] = [yours, theirs];
    layout();
    yours.cheer = 2;
    app.showCoins();
    sound.till();
    app.bits.float('heart', yours.x, yours.ground - yours.size * 1.4, yours.size);
    talk(tricked && says.sneaky ? says.sneaky : says.deal);
    app.tools(null);
    app.say(tricked ? 'Swapped! Hmm, what’s so funny?' : 'Swapped! It’s yours!');
    app.button('See it at home', 'house', 'glow', () => app.go('home'));
  }

  function layout() {
    const { area, W } = app;
    const wide = area.w > area.h * 1.2;
    const band = wide ? { w: Math.min(area.w * 0.36, 440), h: area.h } : { w: area.w, h: area.h * 0.44 };
    const room = wide ? { x: band.w, y: area.y, w: area.w - band.w, h: area.h } : { x: 0, y: area.y + band.h, w: area.w, h: area.h - band.h };
    const size = Math.min(room.w / 5.8, room.h / 3, 170);
    const y = room.y + room.h * (wide ? 0.78 : 0.81);
    const mid = room.x + room.w / 2;
    spots = [mid - size * 1.45, mid + size * 1.45];
    theirs?.place(spots[0], y, size);
    yours?.place(spots[1], y, size);
    const shelves = [{ x: mid - size * 2.8, y, w: size * 5.6, t: Math.max(12, size * 0.17) }];
    if (wide) {
      const k = Math.min(band.w * 0.3, area.h * 0.17);
      person = { x: band.w * 0.46, y: area.y + area.h * 0.9, size: k };
      bubble = { x: band.w * 0.08, y: area.y, w: band.w * 0.92, h: person.y - k * 2.5 - area.y - 10, down: true };
      shelves.push({ x: 16, y: person.y, w: band.w - 24, t: k * 0.18 });
    } else {
      const k = Math.min(band.h * 0.33, W * 0.17);
      person = { x: Math.max(k * 1.25, W * 0.22), y: area.y + band.h * 0.94, size: k };
      bubble = { x: person.x + k * 1.35, y: area.y + band.h * 0.2, w: W - person.x - k * 1.35 - 20, h: band.h * 0.55 };
      shelves.push({ x: person.x - k * 1.1, y: person.y, w: k * 2.2, t: k * 0.16 });
    }
    app.paintWall(shelves);
  }

  function label(ctx, s, text, design) {
    const px = clamp(s.size * 0.24, 13, 26);
    ctx.font = `800 ${px}px ${app.look.font}`;
    const kind = rarities[design.rarity];
    const w = Math.max(ctx.measureText(text).width, 40) + px * 1.6, y = s.ground + s.size * 0.26;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = kind && design.rarity !== 'common' ? kind.color : '#2b2140';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(s.x - w / 2, y, w, px * 1.7, px * 0.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b2140';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, s.x, y + px * 0.88);
    if (design.rarity !== 'common' && kind) star(ctx, s.x + w / 2, y, px * 0.6, kind.color);
  }

  if (mode !== 'empty') theirs = make(offer.item);
  refill();
  if (mode === 'empty') yours = null;
  else talk(offer.waryUntil > save.gamesPlayed() ? says.wary : says.hello);
  show();

  return {
    layout,
    squishies: () => [theirs, yours].filter(Boolean),
    update(dt) { clock += dt; talking = Math.max(0, talking - dt); jump = Math.max(0, jump - dt * 2); },
    draw(ctx) {
      drawWorker(ctx, person.x, person.y - Math.sin(jump * Math.PI) * person.size * 0.3, person.size, trader.person, { talking, clock });
      drawBubble(ctx, speech, bubble.x, bubble.y, bubble.w, bubble.h, app.look, bubble.down);
      if (theirs) {
        // A velvet cushion for the squishy on show.
        const s = theirs;
        ctx.fillStyle = trader.velvet;
        ctx.strokeStyle = '#2b2140';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(spots[0] - s.size * 1.2, s.ground - s.size * 0.12, s.size * 2.4, s.size * 0.32, s.size * 0.14); ctx.fill(); ctx.stroke();
      }
      const after = mode === 'done' && offer.item.sold;
      for (const s of [theirs, yours]) if (s) {
        s.draw(ctx, app.look);
        if (!s.dropY) label(ctx, s, s === yours ? (after ? 'Yours now!' : 'Yours') : after ? 'Theirs now' : 'Theirs', s.design);
      }
    },
    down(finger, x, y) {
      const s = hands.down(finger, x, y);
      if (s && s === theirs && mode === 'agreed' && extra <= save.coins()) app.say('Soft and squishy? Then shake on it!');
    },
    move: (finger, x, y) => hands.move(finger, x, y),
    up: (finger) => hands.up(finger),
    test: { honest, bluff, accuse, deal, turn, offer, get mode() { return mode; }, get extra() { return extra; }, get choices() { return choices; }, get speech() { return speech; } },
  };
}
