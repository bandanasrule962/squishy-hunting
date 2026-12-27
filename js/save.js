// Saves progress on this iPad with IndexedDB.
//
// Coins are kept as running totals per iPad ("in" and "out"), not as one number.
// That way two iPads can be joined together later without losing anything.

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`);

// Add ?save=test to the address to play with a separate save.
const slot = new URLSearchParams(location.search).get('save') || 'current';

let db = null;
let state = null;

const wrap = (request) => new Promise((yes, no) => {
  request.onsuccess = () => yes(request.result);
  request.onerror = () => no(request.error);
});

function open() {
  const request = indexedDB.open('squishy-hunting', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('saves', { keyPath: 'id' });
  return wrap(request);
}

const fresh = () => ({ id: slot, version: 1, player: newId(), device: newId(), coins: {}, plays: {}, owned: [], stock: {} });

export async function load() {
  state = fresh();
  try {
    db = await open();
    const old = await wrap(db.transaction('saves').objectStore('saves').get(slot));
    if (old) state = { ...state, ...old };
    else write();
    navigator.storage?.persist?.();
  } catch { db = null; /* private browsing: play on without saving */ }
}

function write() {
  if (!db) return;
  try { db.transaction('saves', 'readwrite').objectStore('saves').put(state); } catch { /* try again next time */ }
}

export function coins() {
  return Object.values(state?.coins || {}).reduce((sum, c) => sum + c.in - c.out, 0);
}

export const gamesPlayed = () => Object.values(state?.plays || {}).reduce((sum, n) => sum + n, 0);

// Squishies you've owned stay in this list for ever, even after they leave.
// `gone` marks the ones that left, so two iPads can agree about it later.
export const owned = () => state.owned.filter((o) => !o.gone);
export const book = () => new Set(state.owned.filter((o) => !o.fake).map((o) => o.design));

export const stockOf = (store) => state.stock[store];
export function setStock(store, shelf) {
  state.stock[store] = shelf;
  write();
}

// Pays, takes it off the shelf and brings it home, all in one save.
export function buy(store, item, price) {
  if (coins() < price || item.sold) return false;
  const mine = (state.coins[state.device] ||= { in: 0, out: 0 });
  mine.out += price;
  item.sold = true;
  state.owned.push({ id: item.id, design: item.design, fake: item.fake, from: store, at: Date.now() });
  write();
  return true;
}

export function letGo(id, why) {
  const o = state.owned.find((k) => k.id === id);
  if (!o || o.gone) return;
  o.gone = Date.now();
  o.why = why;
  write();
}

export function earn(amount, game) {
  const mine = (state.coins[state.device] ||= { in: 0, out: 0 });
  mine.in += amount;
  state.plays[game] = (state.plays[game] || 0) + 1;
  write();
}
