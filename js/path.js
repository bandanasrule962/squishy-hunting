// Finds a way around buildings on the city grid (A* search).
import { CELL, city, roads, places, park } from './data/city.js';

const cols = city.w / CELL, rows = city.h / CELL;
const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const cells = [];
for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
  const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
  const { pond } = park;
  const blocked = places.some((p) => inside({ x: p.x, y: p.y - p.h * 0.7, w: p.w, h: p.h * 0.7 }, x, y))
    || ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1;
  cells.push({ blocked, road: roads.some((r) => inside(r, x, y)) });
}

const clampTo = (n, max) => Math.min(max - 1, Math.max(0, Math.floor(n / CELL)));
const indexAt = (x, y) => clampTo(y, rows) * cols + clampTo(x, cols);
const middle = (k) => ({ x: ((k % cols) + 0.5) * CELL, y: (Math.floor(k / cols) + 0.5) * CELL });
export const isRoad = (x, y) => cells[indexAt(x, y)].road;
export const isBlocked = (x, y) => cells[indexAt(x, y)].blocked;

function nearestFree(k) {
  if (!cells[k].blocked) return k;
  const m = middle(k);
  let best = k, far = Infinity;
  cells.forEach((c, i) => {
    if (c.blocked) return;
    const p = middle(i), d = Math.hypot(p.x - m.x, (p.y - m.y) * (p.y > m.y ? 0.6 : 1)); // prefers the front
    if (d < far) { far = d; best = i; }
  });
  return best;
}

// Cars stay on the road, so this finds the closest bit of it.
export function nearestRoad(x, y) {
  if (isRoad(x, y)) return { x, y };
  let best = null, far = Infinity;
  cells.forEach((c, i) => {
    if (!c.road) return;
    const p = middle(i), d = Math.hypot(p.x - x, p.y - y);
    if (d < far) { far = d; best = p; }
  });
  return best;
}

function clearLine(a, b, roadOnly) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 15);
  const nx = -(b.y - a.y), ny = b.x - a.x, len = Math.hypot(nx, ny) || 1;
  for (let i = 0; i <= steps; i++) for (const side of [-18, 18]) {
    const x = a.x + ((b.x - a.x) * i) / steps + (nx / len) * side, y = a.y + ((b.y - a.y) * i) / steps + (ny / len) * side;
    if (isBlocked(x, y) || (roadOnly && !isRoad(x, y))) return false;
  }
  return true;
}

export function findPath(from, to, driving) {
  const start = nearestFree(indexAt(from.x, from.y));
  const exact = !isBlocked(to.x, to.y);
  const goal = nearestFree(indexAt(to.x, to.y));
  const g = middle(goal);
  const cost = new Map([[start, 0]]), came = new Map(), open = new Set([start]), guess = (k) => { const m = middle(k); return Math.hypot(m.x - g.x, m.y - g.y) / CELL; };
  while (open.size) {
    let k = -1, low = Infinity;
    for (const o of open) { const f = cost.get(o) + guess(o); if (f < low) { low = f; k = o; } }
    if (k === goal) break;
    open.delete(k);
    const i = k % cols, j = Math.floor(k / cols);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ni = i + di, nj = j + dj;
      if ((!di && !dj) || ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const n = nj * cols + ni;
      if (cells[n].blocked || (di && dj && (cells[j * cols + ni].blocked || cells[nj * cols + i].blocked))) continue;
      const c = cost.get(k) + Math.hypot(di, dj) * (driving && !cells[n].road ? 3.5 : 1);
      if (c < (cost.get(n) ?? Infinity)) { cost.set(n, c); came.set(n, k); open.add(n); }
    }
  }
  const way = [];
  for (let k = goal; k !== undefined; k = came.get(k)) way.unshift(middle(k));
  way[0] = { x: from.x, y: from.y };
  if (exact) way.push({ x: to.x, y: to.y });
  // Cut the corners the grid leaves behind.
  const out = [way[0]];
  for (let i = 0; i < way.length - 1;) {
    let j = way.length - 1;
    while (j > i + 1 && !clearLine(way[i], way[j], driving)) j--;
    out.push(way[j]);
    i = j;
  }
  return out.slice(1);
}
