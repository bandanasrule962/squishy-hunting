// Saves progress on this iPad with IndexedDB. Each player has their own save.
//
// Coins and plays are kept as running totals per iPad, not as one number.
// That way two iPads can be joined together later without losing anything (see merge.js).
//
// Photos and drawings have their own records and are never part of the main save.
// That way they can't go online by accident when iPads start sharing progress.

import { plainAvatar } from './avatar.js';
import { merge } from './merge.js';
import { addMade, forgetMade } from './designs.js';

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`);

// Add ?save=test to the address to play with a separate set of saves.
const test = new URLSearchParams(location.search).get('save');
const playersKey = test ? `players-${test}` : 'players';
export const MOST_PLAYERS = 6;

let db = null;
let state = null;
let face = null; // your photo, if you use one
let people = { id: playersKey, list: [{ slot: test || 'current', name: '' }], last: test || 'current' };

const wrap = (request) => new Promise((yes, no) => {
  request.onsuccess = () => yes(request.result);
  request.onerror = () => no(request.error);
});
const get = (id) => wrap(db.transaction('saves').objectStore('saves').get(id));

function put(record) {
  if (!db) return Promise.resolve();
  try {
    return wrap(db.transaction('saves', 'readwrite').objectStore('saves').put(record)).catch(() => {});
  } catch { return Promise.resolve(); /* try again next time */ }
}

function open() {
  const request = indexedDB.open('squishy-hunting', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('saves', { keyPath: 'id' });
  return wrap(request);
}

const fresh = (slot) => ({
  id: slot, version: 2, player: newId(), device: newId(), saved: 0,
  coins: {}, plays: {}, time: {}, levels: {}, found: {}, owned: [], made: [], stock: {}, avatar: null, spot: null,
});

// Brings older saves up to date.
function upToDate(old, slot) {
  const next = { ...fresh(slot), ...old };
  if ((old.version || 1) < 2) {
    next.plays = { [next.device]: old.plays || {} }; // plays used to be one total
    next.version = 2;
  }
  return next;
}

export async function load() {
  state = fresh(people.last);
  try {
    db = await open();
    people = (await get(playersKey)) || people;
    navigator.storage?.persist?.();
  } catch { db = null; /* private browsing: play on without saving */ }
  await choosePlayer(people.last);
}

const write = () => { state.saved = Date.now(); return put(state); };

// ---- who's playing ----

export const players = () => people.list;
export const current = () => people.last;

export async function choosePlayer(slot) {
  people.last = slot;
  face = null;
  forgetMade();
  let old = null;
  if (db) {
    try { old = await get(slot); } catch { /* start fresh */ }
    put(people);
    // The photo opens in its own time, so the game never waits for it.
    get(`${slot}-face`).then((kept) => {
      if (!kept) return;
      const image = new Image();
      image.onload = () => { if (people.last === slot) face ||= image; };
      image.src = kept.picture;
    }, () => {});
  }
  state = old ? upToDate(old, slot) : fresh(slot);
  if (!old) await write();
  for (const info of state.made) {
    const art = db && await get(`${slot}-art-${info.id}`).catch(() => null);
    addMade(info, art || null);
  }
}

export async function addPlayer(name) {
  if (people.list.length >= MOST_PLAYERS) return;
  const slot = newId();
  people.list.push({ slot, name });
  await choosePlayer(slot);
}

export function namePlayer(slot, name) {
  const who = people.list.find((p) => p.slot === slot);
  if (who) who.name = name;
  put(people);
}

// A quick look at someone else's save, for the "Who's playing?" screen.
export async function peek(slot) {
  if (slot === people.last) return state;
  return (db && await get(slot).catch(() => null)) || fresh(slot);
}

// ---- you ----

export const photo = () => face;
export function setPhoto(canvas) {
  face = canvas;
  put({ id: `${state.id}-face`, picture: canvas.toDataURL('image/jpeg', 0.88) });
}

export const hasAvatar = () => Boolean(state.avatar);
export const avatar = (from = state) => ({ ...plainAvatar, ...from.avatar });
export function setAvatar(me) {
  state.avatar = { ...me };
  write();
}

// Where you and your car are in the city.
export const spot = () => state.spot;
export function setSpot(where) {
  state.spot = where;
  write();
}

// ---- coins, games and time ----

export const coins = (from = state) => Object.values(from?.coins || {}).reduce((sum, c) => sum + c.in - c.out, 0);
export const gamesPlayed = () => Object.values(state?.plays || {}).reduce((sum, games) => sum + Object.values(games).reduce((a, b) => a + b, 0), 0);
const purse = () => (state.coins[state.device] ||= { in: 0, out: 0 });

export function earn(amount, game) {
  purse().in += amount;
  const mine = (state.plays[state.device] ||= {});
  mine[game] = (mine[game] || 0) + 1;
  write();
}

export function addTime(seconds) {
  state.time[state.device] = Math.round((state.time[state.device] || 0) + seconds);
  write();
}

export const level = (game) => state.levels[game] || 0;
export function setLevel(game, n) {
  state.levels[game] = n;
  write();
}

// Coins for something that isn't a mini game.
export function gift(amount) { purse().in += amount; write(); }

export const found = (thing) => Boolean(state.found[thing]);
export function find(thing) {
  if (state.found[thing]) return;
  state.found[thing] = true;
  write();
}

// ---- squishies ----

// Squishies you've owned stay in this list for ever, even after they leave.
// `gone` marks the ones that left, so two iPads can agree about it later.
export const owned = () => state.owned.filter((o) => !o.gone);
// Popped squishies stay popped until they're mended. Both times are kept, so two iPads can agree.
export const isPopped = (o) => (o.popped || 0) > (o.mended || 0);
export const popped = (id) => mark(id, 'popped');
export const mended = (id) => mark(id, 'mended');
function mark(id, what) {
  const o = state.owned.find((k) => k.id === id);
  if (!o) return;
  o[what] = Math.max(Date.now(), (o.popped || 0) + 1, (o.mended || 0) + 1);
  write();
}

// The book counts every real squishy you've ever had. Fakes and home-made ones don't count.
export const book = (from = state) => new Set((from.owned || []).filter((o) => !o.fake && !o.made).map((o) => o.design));

export const stockOf = (store) => state.stock[store];
export function setStock(store, shelf) {
  state.stock[store] = shelf;
  write();
}

const bringHome = (item, from) => state.owned.push({ id: item.id, design: item.design, fake: item.fake || 0, from, at: Date.now() });
function leave(id, why) {
  const o = state.owned.find((k) => k.id === id);
  if (o && !o.gone) Object.assign(o, { gone: Date.now(), why });
}

// Pays, takes it off the shelf and brings it home, all in one save.
export function buy(store, item, price) {
  if (coins() < price || item.sold) return false;
  purse().out += price;
  item.sold = true;
  bringHome(item, store);
  write();
  return true;
}

// Swaps one of yours (and maybe some coins) for one of theirs, all in one save.
export function swap(trader, yours, theirs, price) {
  if (coins() < price || theirs.sold || !owned().some((o) => o.id === yours.id)) return false;
  purse().out += price;
  theirs.sold = true;
  leave(yours.id, `swapped with ${trader}`);
  bringHome(theirs, trader);
  write();
  return true;
}

export function letGo(id, why) {
  leave(id, why);
  write();
}

// ---- squishies made in the factory ----

export const made = () => state.made;
export async function addToMade(info, art) {
  const { canvas, ...rest } = art;
  addMade(info, art);
  await put({ id: `${state.id}-art-${info.id}`, ...rest, picture: canvas.toDataURL('image/png') });
  state.made.push(info);
  state.owned.push({ id: newId(), design: info.id, fake: 0, made: true, from: 'factory', at: Date.now() });
  await write();
}

// ---- backup ----

export async function backup() {
  const all = [];
  for (const who of people.list) {
    const save = await peek(who.slot);
    const art = [];
    for (const m of save.made || []) {
      const kept = db && await get(`${who.slot}-art-${m.id}`).catch(() => null);
      if (kept) art.push({ ...kept, id: m.id });
    }
    const kept = db && await get(`${who.slot}-face`).catch(() => null);
    all.push({ name: who.name, save, art, face: kept?.picture || null });
  }
  return JSON.stringify({ game: 'squishy-hunting', backup: 1, made: new Date().toISOString(), players: all });
}

// Adds a backup to what's already here. Players on both are joined, so nothing is lost.
export async function restore(text) {
  const file = JSON.parse(text);
  const good = file?.game === 'squishy-hunting' && Array.isArray(file.players) && file.players.length
    && file.players.every((p) => p?.save && typeof p.save.player === 'string' && Array.isArray(p.save.owned) && typeof p.save.coins === 'object');
  if (!good) throw new Error('not a backup');
  const here = await Promise.all(people.list.map(async (who) => ({ who, save: upToDate(await peek(who.slot), who.slot) })));
  let count = 0;
  for (const p of file.players) {
    const same = here.find((h) => h.save.player === p.save.player);
    let slot;
    if (same) {
      slot = same.who.slot;
      await put({ ...same.save, id: `${slot}-before` }); // keep a copy, just in case
      await put(merge(same.save, upToDate(p.save, slot)));
      same.who.name ||= p.name || '';
    } else {
      // An unused first player is replaced, so a new iPad doesn't end up with an empty one.
      const empty = here.find((h) => !h.used && !h.save.avatar && !h.save.owned.length && !coins(h.save));
      slot = empty ? empty.who.slot : newId();
      if (empty) { empty.used = true; empty.who.name = p.name || ''; } else if (people.list.length < MOST_PLAYERS) people.list.push({ slot, name: p.name || '' });
      else continue;
      await put({ ...upToDate(p.save, slot), id: slot, device: newId() });
    }
    count++;
    if (p.face && !(same && await get(`${slot}-face`))) await put({ id: `${slot}-face`, picture: String(p.face) });
    for (const a of p.art || []) if (!await get(`${slot}-art-${a.id}`)) await put({ ...a, id: `${slot}-art-${a.id}` });
  }
  await put(people);
  await choosePlayer(people.last);
  return count;
}
