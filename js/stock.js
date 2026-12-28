// Decides what's on a store's shelves, and what traders have to swap.
import { designs } from './data/squishies.js';
import { gamesPerDelivery } from './data/stores.js';
import { fakeLevels } from './data/textures.js';
import { designOf } from './designs.js';
import { shuffle, pick } from './util.js';
import * as save from './save.js';

export { designOf };

const missingFrom = (kinds) => designs.filter((d) => kinds.includes(d.rarity) && !save.book().has(d.id));
const fakeLevel = (count) => fakeLevels[Math.min(count, fakeLevels.length - 1)];

export const gamesUntilDelivery = (store) => {
  const shelf = save.stockOf(store.id);
  return shelf ? Math.max(0, gamesPerDelivery - (save.gamesPlayed() - shelf.at)) : 0;
};

function pickKind(odds) {
  let roll = Math.random() * Object.values(odds).reduce((a, b) => a + b, 0);
  for (const [kind, n] of Object.entries(odds)) if ((roll -= n) < 0) return kind;
  return Object.keys(odds)[0];
}

function newDelivery(store, count) {
  const kinds = Object.keys(store.odds);
  const sells = designs.filter((d) => kinds.includes(d.rarity));
  const items = [];
  const add = (design, fake = 0) => items.push({ id: save.newId(), design: design.id, fake, sold: false });

  // There is always at least one real squishy you still need, so the book can always be finished.
  // It follows the store's odds, so a shop of mostly common ones stays that way.
  const missing = missingFrom(kinds);
  const kind = pickKind(store.odds);
  const wanted = missing.filter((d) => d.rarity === kind);
  add(pick(wanted.length ? wanted : missing.length ? missing : sells));
  // Every delivery has at least one of the real drawings, a new one if there is one.
  if (!items.some((i) => designOf(i.design).family === 'doodles')) {
    const doodles = sells.filter((d) => d.family === 'doodles'), fresh = doodles.filter((d) => missing.includes(d));
    if (doodles.length) add(pick(fresh.length ? fresh : doodles));
  }
  while (items.length < store.slots) {
    const next = pickKind(store.odds);
    const free = (d) => !items.some((i) => i.design === d.id);
    const choice = sells.filter((d) => d.rarity === next && free(d));
    add(pick(choice.length ? choice : sells.filter(free)));
  }
  // The first delivery always hides a fake, so everyone meets one early.
  if (count === 0 || Math.random() < store.fakeChance) items[1 + Math.floor(Math.random() * (items.length - 1))].fake = fakeLevel(count);
  return { at: save.gamesPlayed(), count: count + 1, items: shuffle(items) };
}

export function shelfOf(store) {
  const old = save.stockOf(store.id);
  if (old && gamesUntilDelivery(store) > 0 && old.items.every((i) => designOf(i.design))) return { shelf: old, isNew: false };
  const shelf = newDelivery(store, old?.count || 0);
  save.setStock(store.id, shelf);
  return { shelf, isNew: true };
}

// What a trader has. After a swap they need a few mini games to find something new.
export function offerOf(trader) {
  const old = save.stockOf(trader.id);
  const waiting = old?.item.sold ? Math.max(0, trader.rest - (save.gamesPlayed() - old.at)) : 0;
  if (old && (waiting || !old.item.sold) && designOf(old.item.design)) return { offer: old, waiting };
  const missing = missingFrom(trader.offers);
  // They like to show off their best, so the first kind on their list that you need comes up most.
  const best = trader.offers.map((kind) => missing.filter((d) => d.rarity === kind)).find((list) => list.length);
  const design = pick(best && Math.random() < 0.6 ? best : missing.length ? missing : designs.filter((d) => trader.offers.includes(d.rarity)));
  const count = old?.count || 0;
  const offer = {
    at: save.gamesPlayed(), count: count + 1, waryUntil: old?.waryUntil || 0,
    item: { id: save.newId(), design: design.id, fake: Math.random() < trader.fakeChance ? fakeLevel(count) : 0, sold: false },
  };
  save.setStock(trader.id, offer);
  return { offer, waiting: 0 };
}
