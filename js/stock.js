// Decides what is on a store's shelves.
import { designs } from './data/squishies.js';
import { gamesPerDelivery } from './data/stores.js';
import { fakeLevels } from './data/textures.js';
import { shuffle, pick } from './util.js';
import * as save from './save.js';

const byId = new Map(designs.map((d) => [d.id, d]));
export const designOf = (id) => byId.get(id);

export const gamesUntilDelivery = (store) => {
  const shelf = save.stockOf(store.id);
  return shelf ? Math.max(0, gamesPerDelivery - (save.gamesPlayed() - shelf.at)) : 0;
};

function newDelivery(store, count) {
  const missing = designs.filter((d) => !save.book().has(d.id));
  const items = [];
  const add = (design, fake = 0) => items.push({ id: save.newId(), design: design.id, fake, sold: false });

  // There is always at least one real squishy you still need, so the book can always be finished.
  add(pick(missing.length ? missing : designs));
  while (items.length < store.slots) {
    const rarity = Math.random() < store.rareChance ? 'rare' : 'common';
    const fresh = designs.filter((d) => d.rarity === rarity && !items.some((i) => i.design === d.id));
    add(pick(fresh.length ? fresh : designs));
  }
  // The first delivery always hides a fake, so everyone meets one early.
  if (count === 0 || Math.random() < store.fakeChance) {
    items[1 + Math.floor(Math.random() * (items.length - 1))].fake = fakeLevels[Math.min(count, fakeLevels.length - 1)];
  }
  return { at: save.gamesPlayed(), count: count + 1, items: shuffle(items) };
}

export function shelfOf(store) {
  const old = save.stockOf(store.id);
  if (old && gamesUntilDelivery(store) > 0 && old.items.every((i) => byId.has(i.design))) return { shelf: old, isNew: false };
  const shelf = newDelivery(store, old?.count || 0);
  save.setStock(store.id, shelf);
  return { shelf, isNew: true };
}
