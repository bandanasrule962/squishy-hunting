// Saves progress on this iPad with IndexedDB.
//
// Coins are kept as running totals per iPad ("in" and "out"), not as one number.
// That way two iPads can be joined together later without losing anything.

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`);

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

const fresh = () => ({ id: 'current', version: 1, player: newId(), device: newId(), coins: {}, plays: {} });

export async function load() {
  state = fresh();
  try {
    db = await open();
    const old = await wrap(db.transaction('saves').objectStore('saves').get('current'));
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

export function earn(amount, game) {
  const mine = (state.coins[state.device] ||= { in: 0, out: 0 });
  mine.in += amount;
  state.plays[game] = (state.plays[game] || 0) + 1;
  write();
}
