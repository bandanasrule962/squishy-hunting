// Joins two saves of the same player without losing anything. Used when opening a
// backup, and ready for sharing between iPads.
//
// It's safe because nothing is ever simply overwritten:
//   coins, plays, time  each iPad only adds to its own totals, so the bigger one is newer
//   squishies           never deleted, only marked as gone, so the lists can be joined

const biggest = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = typeof v === 'object' && v ? biggest(out[k], v) : Math.max(out[k] || 0, v || 0);
  }
  return out;
};

const joined = (a = [], b = []) => {
  const all = new Map(a.map((o) => [o.id, o]));
  for (const o of b) {
    const mine = all.get(o.id);
    if (!mine) all.set(o.id, o);
    else if (o.gone && !mine.gone) all.set(o.id, { ...mine, gone: o.gone, why: o.why });
  }
  return [...all.values()].sort((x, y) => (x.at || 0) - (y.at || 0));
};

export function merge(mine, other) {
  const [older, newer] = (mine.saved || 0) >= (other.saved || 0) ? [other, mine] : [mine, other];
  return {
    ...older, ...newer,
    id: mine.id, device: mine.device, // this iPad keeps its own place and its own totals
    coins: biggest(mine.coins, other.coins),
    plays: biggest(mine.plays, other.plays),
    time: biggest(mine.time, other.time),
    levels: biggest(mine.levels, other.levels),
    found: { ...mine.found, ...other.found },
    owned: joined(mine.owned, other.owned),
    made: joined(mine.made, other.made),
  };
}
