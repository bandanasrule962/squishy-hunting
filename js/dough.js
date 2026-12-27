// The stuff inside a squishy. It's a grid of little cells that each try to keep their
// size, so when you squash one bit, the rest has to bulge out somewhere else.
//
// Everything is measured in squishy units: x from -1 to 1, y from -1 (top) to 1 (shelf).

import { skinBox } from './shapes.js';

const N = 12; // cells each way
const S = N + 1;
const COUNT = S * S;
const H = skinBox.size / N;
const ROUNDS = 3; // how many times the cells sort themselves out each step
const FAR = 1.7; // nothing ever strays further than this from where it should be

export function insideOf(pts, x, y) {
  let odd = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

// Where each point of the grid sits when nothing is touching it.
const restX = new Float32Array(COUNT), restY = new Float32Array(COUNT);
for (let i = 0; i < COUNT; i++) { restX[i] = skinBox.x + (i % S) * H; restY[i] = skinBox.y + Math.floor(i / S) * H; }

// Which cells have squishy in them (1 = full), worked out once for each design.
const fillings = new WeakMap();
function fillingOf(shapes) {
  if (fillings.has(shapes.body)) return fillings.get(shapes.body);
  const cells = new Float32Array(N * N), nodes = new Float32Array(COUNT);
  const extras = shapes.parts.filter((p) => p.kind === 'shape' && p.layer !== 'in');
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let full = 0, extra = 0;
    for (let k = 0; k < 9; k++) {
      const x = skinBox.x + (i + (k % 3) / 3 + 1 / 6) * H, y = skinBox.y + (j + Math.floor(k / 3) / 3 + 1 / 6) * H;
      if (insideOf(shapes.body, x, y)) full++;
      else if (extras.some((p) => insideOf(p.pts, x, y))) extra++;
    }
    const w = Math.max(0.05, full / 9 + (extra / 9) * 0.4); // empty space barely matters, but goes along for the ride
    cells[j * N + i] = w;
    for (const n of [j * S + i, j * S + i + 1, (j + 1) * S + i, (j + 1) * S + i + 1]) nodes[n] = Math.max(nodes[n], w);
  }
  const made = { cells, nodes };
  fillings.set(shapes.body, made);
  return made;
}

export class Dough {
  constructor(shapes) {
    const { cells, nodes } = fillingOf(shapes);
    this.cells = cells;
    this.nodes = nodes;
    for (const name of ['px', 'py', 'vx', 'vy', 'gx', 'gy', 'mx', 'my', 'ox', 'oy', 'dx', 'dy']) this[name] = new Float32Array(COUNT);
    this.thin = new Float32Array(N * N);
    this.awake = false;
    this.speed = 0; // how fast it's moving, for the squish sounds
  }

  wake(goal) {
    this.awake = true;
    for (let i = 0; i < COUNT; i++) [this.px[i], this.py[i]] = goal(restX[i], restY[i]);
    for (const name of ['vx', 'vy', 'mx', 'my', 'dx', 'dy']) this[name].fill(0);
  }

  // How firmly a finger at (x, y) has hold of each point.
  gripAt(x, y, size = 0.34) {
    const grip = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) grip[i] = Math.exp(-((restX[i] - x) ** 2 + (restY[i] - y) ** 2) / (size * size)) * Math.min(1, this.nodes[i] * 2);
    return grip;
  }

  // goal(x, y)  where a point wants to be
  // fingers     each { grip, dx, dy, depth, x, y } holds some of it, or { outside, x, y, r } pushes in from outside
  // relax       how fast it forgets the shape it was squeezed into (0 = still being squeezed)
  // collide     optional: keeps points out of a hand or a press
  step(dt, { goal, feel, fingers, relax, collide, floor }) {
    const { px, py, vx, vy, gx, gy, mx, my, ox, oy, dx, dy, cells, nodes, thin } = this;
    const w = 2 * Math.PI * feel.hz, pull = w * w, drag = 2 * feel.damp * w;
    for (let i = 0; i < COUNT; i++) {
      const g = goal(restX[i], restY[i]);
      gx[i] = g[0];
      gy[i] = g[1];
      vx[i] += (pull * (gx[i] + mx[i] - px[i]) - drag * vx[i]) * dt;
      vy[i] += (pull * (gy[i] + my[i] - py[i]) - drag * vy[i]) * dt;
      ox[i] = px[i];
      oy[i] = py[i];
      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
    }

    // A finger pressing in squeezes the dough thin there, so it spreads out sideways.
    thin.fill(0);
    for (const f of fingers) if (f.depth) for (let c = 0; c < thin.length; c++) {
      const cx = skinBox.x + ((c % N) + 0.5) * H - f.x, cy = skinBox.y + (Math.floor(c / N) + 0.5) * H - f.y;
      thin[c] += f.depth * Math.exp(-(cx * cx + cy * cy) / 0.17);
    }

    // If it's been squeezed smaller overall, everything swells a bit to make up for it.
    let now = 0, before = 0;
    for (let c = 0; c < cells.length; c++) if (cells[c] > 0.3) { now += this.area(px, py, c) * cells[c]; before += H * H * cells[c]; }
    const swell = 1 + feel.bulk * Math.max(0, Math.min(0.7, 1 - now / before)) * 0.8;

    for (let round = 0; round < ROUNDS; round++) {
      for (const f of fingers) {
        if (f.outside) this.pushOut(f);
        else for (let i = 0; i < COUNT; i++) {
          const k = f.grip[i] * f.hold;
          if (k < 0.02) continue;
          px[i] += (gx[i] + f.dx - px[i]) * k;
          py[i] += (gy[i] + f.dy - py[i]) * k;
        }
      }
      for (let c = 0; c < cells.length; c++) {
        const full = cells[c];
        this.keepShape(c, feel.firm * Math.min(1, full + 0.15));
        if (full > 0.12) {
          const wanted = this.area(gx, gy, c);
          this.keepSize(c, (wanted + (Math.max(wanted, H * H) - wanted) * feel.bulk) * (1 + Math.min(1.3, thin[c])) * swell, 0.55 * Math.min(1, full * 1.3));
        }
      }
      if (collide) for (let i = 0; i < COUNT; i++) if (nodes[i] > 0.2) collide(px, py, i);
      if (floor) for (let i = 0; i < COUNT; i++) { const low = Math.max(1, restY[i]); if (py[i] > low) py[i] = low; }
    }

    let fast = 0, off = 0, solid = 0;
    const learn = relax ? 0 : 1 - Math.exp(-dt / (feel.sink * 0.9)), forget = Math.exp(-dt * relax);
    for (let i = 0; i < COUNT; i++) {
      let ex = px[i] - gx[i], ey = py[i] - gy[i];
      const far = Math.hypot(ex, ey);
      if (!(far < FAR)) { // also catches anything that isn't a number
        const k = far > 0 && Number.isFinite(far) ? FAR / far : 0;
        ex = k ? ex * k : 0;
        ey = k ? ey * k : 0;
        px[i] = gx[i] + ex;
        py[i] = gy[i] + ey;
      }
      vx[i] = (px[i] - ox[i]) / dt;
      vy[i] = (py[i] - oy[i]) / dt;
      if (relax) { mx[i] *= forget; my[i] *= forget; } else {
        mx[i] += (ex * feel.memory - mx[i]) * learn;
        my[i] += (ey * feel.memory - my[i]) * learn;
      }
      dx[i] = ex;
      dy[i] = ey;
      const v = Math.abs(vx[i]) + Math.abs(vy[i]);
      fast += v * nodes[i];
      solid += nodes[i];
      off = Math.max(off, Math.abs(ex), Math.abs(ey), v * 0.08);
    }
    this.speed = fast / solid;
    if (relax && off < 0.004) this.awake = false;
  }

  area(x, y, c) {
    const a = Math.floor(c / N) * S + (c % N), b = a + 1, e = a + S, d = e + 1;
    return 0.5 * ((x[d] - x[a]) * (y[e] - y[b]) - (y[d] - y[a]) * (x[e] - x[b]));
  }

  // Nudges a cell's corners until it's the size it should be.
  keepSize(c, wanted, k) {
    const { px, py } = this;
    const a = Math.floor(c / N) * S + (c % N), b = a + 1, e = a + S, d = e + 1; // a b above, e d below
    const ux = px[d] - px[a], uy = py[d] - py[a], wx = px[e] - px[b], wy = py[e] - py[b];
    const sum = 0.5 * (ux * ux + uy * uy + wx * wx + wy * wy);
    if (sum < 1e-6) return;
    const push = (k * (wanted - 0.5 * (ux * wy - uy * wx))) / sum / 2;
    px[a] -= push * wy; py[a] += push * wx;
    px[d] += push * wy; py[d] -= push * wx;
    px[b] += push * uy; py[b] -= push * ux;
    px[e] -= push * uy; py[e] += push * ux;
  }

  // Nudges a cell's corners back towards its own shape, whichever way it's turned.
  keepShape(c, k) {
    const { px, py, gx, gy } = this;
    const a = Math.floor(c / N) * S + (c % N), n = [a, a + 1, a + S, a + S + 1];
    let mx = 0, my = 0, qx = 0, qy = 0;
    for (const i of n) { mx += px[i]; my += py[i]; qx += gx[i]; qy += gy[i]; }
    mx /= 4; my /= 4; qx /= 4; qy /= 4;
    let cos = 0, sin = 0;
    for (const i of n) {
      const ax = gx[i] - qx, ay = gy[i] - qy, bx = px[i] - mx, by = py[i] - my;
      cos += ax * bx + ay * by;
      sin += ax * by - ay * bx;
    }
    const long = Math.hypot(cos, sin);
    if (long < 1e-9) return;
    cos /= long; sin /= long;
    for (const i of n) {
      const ax = gx[i] - qx, ay = gy[i] - qy;
      px[i] += (mx + ax * cos - ay * sin - px[i]) * k;
      py[i] += (my + ax * sin + ay * cos - py[i]) * k;
    }
  }

  // A fingertip outside the squishy, pushing its way in.
  pushOut({ x, y, r }) {
    const { px, py, nodes } = this;
    for (let i = 0; i < COUNT; i++) {
      if (nodes[i] < 0.2) continue;
      const ax = px[i] - x, ay = py[i] - y, far = Math.hypot(ax, ay);
      if (far >= r || far < 1e-4) continue;
      px[i] += (ax / far) * (r - far) * 0.7;
      py[i] += (ay / far) * (r - far) * 0.7;
    }
  }

  // How far the dough has moved at any spot, smoothly blended from the points around it.
  moved(x, y, out) {
    const fx = Math.min(N - 1e-4, Math.max(0, (x - skinBox.x) / H)), fy = Math.min(N - 1e-4, Math.max(0, (y - skinBox.y) / H));
    const i = Math.floor(fx), j = Math.floor(fy);
    const a = spread(fx - i, wx), b = spread(fy - j, wy);
    let X = 0, Y = 0;
    for (let v = 0; v < 4; v++) {
      const row = Math.min(N, Math.max(0, j + v - 1)) * S;
      for (let u = 0; u < 4; u++) {
        const n = row + Math.min(N, Math.max(0, i + u - 1)), k = a[u] * b[v];
        X += this.dx[n] * k;
        Y += this.dy[n] * k;
      }
    }
    out[0] = X;
    out[1] = Y;
    return out;
  }
}

const wx = new Float32Array(4), wy = new Float32Array(4);
function spread(t, out) {
  const t2 = t * t, t3 = t2 * t;
  out[0] = (1 - 3 * t + 3 * t2 - t3) / 6;
  out[1] = (4 - 6 * t2 + 3 * t3) / 6;
  out[2] = (1 + 3 * t + 3 * t2 - 3 * t3) / 6;
  out[3] = t3 / 6;
  return out;
}
