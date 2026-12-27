// Cuts a drawing out of a photo of a piece of paper. It all happens here on the
// iPad with plain sums: no AI, and nothing is sent anywhere.
//
//   openPage(photo)      works out how bright the paper is all over, even if one side is in shadow
//   findDrawings(page)   finds each separate drawing on the page
//   takePiece(page, …)   zooms in on one of them
//   cutOut(piece, …)     finds its edge, fills in its middle and makes its picture

import { newLayer, skinBox } from './shapes.js';

const LOOK = 900; // size used for finding drawings
const PIECE = 420; // size used for cutting one out
export const usualFaint = 0.13; // how much darker than paper something must be to count as drawn

const terms = (x, y) => [1, x, y, x * x, x * y, y * y];

// Solves a small set of equations (for fitting the paper's brightness).
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    [b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-9) return null;
    for (let r = 0; r < n; r++) if (r !== i) {
      const k = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= k * A[i][c];
      b[r] -= k * b[i];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}

function pixels(source, x, y, w, h, W, H) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(source, x, y, w, h, 0, 0, W, H);
  return ctx.getImageData(0, 0, W, H).data;
}

// The paper is a smooth sheet of light, so a gentle curve is fitted to the bright parts
// again and again, each time ignoring anything that stands out (the drawing, or the table).
export function openPage(source) {
  const k = 160 / Math.max(source.width, source.height);
  const w = Math.max(8, Math.round(source.width * k)), h = Math.max(8, Math.round(source.height * k));
  const data = pixels(source, 0, 0, source.width, source.height, w, h);
  const paper = [0, 1, 2].map((ch) => {
    const all = [];
    for (let i = ch; i < data.length; i += 4) all.push(data[i]);
    const middle = [...all].sort((a, b) => a - b)[Math.floor(all.length * 0.7)];
    let fit = [middle, 0, 0, 0, 0, 0];
    for (let round = 0; round < 7; round++) {
      const slack = round < 3 ? 0.2 : 0.08;
      const A = Array.from({ length: 6 }, () => new Array(6).fill(0)), b = new Array(6).fill(0);
      let used = 0;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const t = terms(x / w, y / h);
        const guess = t.reduce((s, v, j) => s + v * fit[j], 0);
        if (all[i] < guess * (1 - slack) || all[i] > guess * (1 + slack * 1.5)) continue;
        used++;
        for (let r = 0; r < 6; r++) { b[r] += t[r] * all[i]; for (let c = 0; c < 6; c++) A[r][c] += t[r] * t[c]; }
      }
      const next = used > all.length * 0.1 ? solve(A, b) : null;
      if (!next) break;
      fit = next;
    }
    return fit;
  });
  return { source, w: source.width, h: source.height, paper };
}

// How dark each spot is compared with the paper there, and its colour as if the paper were white.
function compare(page, x0, y0, w, h, W, H) {
  const data = pixels(page.source, x0, y0, w, h, W, H);
  const dark = new Float32Array(W * H), rgb = new Float32Array(W * H * 3);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const t = terms((x0 + (x / W) * w) / page.w, (y0 + (y / H) * h) / page.h);
    let least = 1;
    for (let ch = 0; ch < 3; ch++) {
      const paper = Math.max(40, t.reduce((s, v, j) => s + v * page.paper[ch][j], 0));
      const n = Math.min(1, data[i * 4 + ch] / paper);
      rgb[i * 3 + ch] = n;
      if (n < least) least = n;
    }
    dark[i] = 1 - least;
  }
  return { dark, rgb };
}

// Makes a shape fatter by r all round.
function grow(mask, w, h, r) {
  if (!r) return mask;
  const side = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, last = -999; x < w + r; x++) {
    if (x < w && mask[y * w + x]) last = x;
    if (x - r >= 0 && x - last <= 2 * r) side[y * w + x - r] = 1;
  }
  for (let x = 0; x < w; x++) for (let y = 0, last = -999; y < h + r; y++) {
    if (y < h && side[y * w + x]) last = y;
    if (y - r >= 0 && y - last <= 2 * r) out[(y - r) * w + x] = 1;
  }
  return out;
}
const invert = (mask) => mask.map((v) => (v ? 0 : 1));
const shrink = (mask, w, h, r) => invert(grow(invert(mask), w, h, r));

// Everything the outside can't reach is the inside of a drawing. `gap` is how big
// a hole in the outline gets ignored.
function fillIn(ink, w, h, gap) {
  // Clear space all round, so the outside joins up and the edges don't get in the way.
  const pad = gap + 1, W = w + pad * 2, H = h + pad * 2;
  const lines = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) lines.set(ink.subarray(y * w, y * w + w), (y + pad) * W + pad);
  const wall = grow(lines, W, H, gap);
  const inside = new Uint8Array(W * H).fill(1), todo = [0];
  inside[0] = 0;
  while (todo.length) {
    const k = todo.pop(), x = k % W;
    for (const n of [k - W, k + W, x ? k - 1 : -1, x < W - 1 ? k + 1 : -1]) {
      if (n < 0 || n >= W * H || !inside[n] || wall[n]) continue;
      inside[n] = 0;
      todo.push(n);
    }
  }
  const slim = shrink(inside, W, H, gap), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = slim[(y + pad) * W + x + pad] || ink[y * w + x] ? 1 : 0;
  return out;
}

// Splits a shape into its separate parts, biggest first.
function parts(mask, w, h) {
  const label = new Int32Array(w * h), list = [];
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || label[s]) continue;
    const p = { id: list.length + 1, area: 0, x0: w, y0: h, x1: 0, y1: 0 };
    const todo = [s];
    label[s] = p.id;
    while (todo.length) {
      const k = todo.pop(), x = k % w, y = (k - x) / w;
      p.area++;
      if (x < p.x0) p.x0 = x;
      if (x > p.x1) p.x1 = x;
      if (y < p.y0) p.y0 = y;
      if (y > p.y1) p.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || !mask[n] || label[n]) continue;
        label[n] = p.id;
        todo.push(n);
      }
    }
    list.push(p);
  }
  return { label, list: list.sort((a, b) => b.area - a.area) };
}

export function findDrawings(page, faint = usualFaint) {
  const k = LOOK / Math.max(page.w, page.h);
  const w = Math.round(page.w * k), h = Math.round(page.h * k);
  const { dark } = compare(page, 0, 0, page.w, page.h, w, h);
  const ink = Uint8Array.from(dark, (d) => (d > faint ? 1 : 0));
  const { label, list } = parts(fillIn(ink, w, h, 2), w, h);
  // Skip specks, and anything running off the edge, such as the table or a shadow.
  const smallest = Math.max(14, Math.min(w, h) * 0.05);
  const blobs = list.filter((p) => Math.max(p.x1 - p.x0, p.y1 - p.y0) > smallest && Math.min(p.x1 - p.x0, p.y1 - p.y0) > 6
    && p.x0 > 1 && p.y0 > 1 && p.x1 < w - 2 && p.y1 < h - 2 && p.area > smallest * 6).slice(0, 40);
  return { w, h, label, blobs, scale: k };
}

// `inPage` draws the part to keep onto a canvas, in page-sized units.
export function takePiece(page, box, inPage) {
  const pad = Math.max(box.w, box.h) * 0.05;
  const x0 = Math.max(0, box.x - pad), y0 = Math.max(0, box.y - pad);
  const pw = Math.min(page.w, box.x + box.w + pad) - x0, ph = Math.min(page.h, box.y + box.h + pad) - y0;
  const k = PIECE / Math.max(pw, ph);
  const w = Math.max(8, Math.round(pw * k)), h = Math.max(8, Math.round(ph * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  inPage(ctx);
  const alpha = ctx.getImageData(0, 0, w, h).data;
  const keep = new Uint8Array(w * h);
  for (let i = 0; i < keep.length; i++) keep[i] = alpha[i * 4 + 3] > 100 ? 1 : 0;
  const paint = document.createElement('canvas');
  paint.width = w;
  paint.height = h;
  return { w, h, keep, ...compare(page, x0, y0, pw, ph, w, h), rubbed: new Uint8Array(w * h), paint };
}

export function pieceFromBlob(page, found, blob) {
  // A see-through picture of just this blob, a little fatter so no lines are lost.
  const { w, h, label, scale } = found;
  const only = grow(Uint8Array.from(label, (l) => (l === blob.id ? 1 : 0)), w, h, 2);
  // Don't let the extra bit reach into a neighbour.
  for (let i = 0; i < only.length; i++) if (label[i] && label[i] !== blob.id) only[i] = 0;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const image = ctx.createImageData(w, h);
  for (let i = 0; i < only.length; i++) image.data[i * 4 + 3] = only[i] * 255;
  ctx.putImageData(image, 0, 0);
  const box = { x: blob.x0 / scale, y: blob.y0 / scale, w: (blob.x1 - blob.x0) / scale, h: (blob.y1 - blob.y0) / scale };
  return takePiece(page, box, (to) => to.drawImage(c, 0, 0, page.w, page.h));
}

export function pieceFromLoop(page, points) {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys));
  return takePiece(page, { x, y, w: Math.min(page.w, Math.max(...xs)) - x, h: Math.min(page.h, Math.max(...ys)) - y }, (ctx) => {
    ctx.beginPath();
    points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.fill();
  });
}

// Walks round the edge of a shape, one step at a time.
function walkEdge(mask, w, h) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
  const first = mask.indexOf(1);
  if (first < 0) return [];
  const sx = first % w, sy = (first - sx) / w;
  const step = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const right = [[0, 0], [-1, 0], [-1, -1], [0, -1]], left = [[0, -1], [0, 0], [-1, 0], [-1, -1]];
  const out = [];
  let x = sx, y = sy, d = 0;
  do {
    out.push([x, y]);
    x += step[d][0];
    y += step[d][1];
    if (at(x + left[d][0], y + left[d][1])) d = (d + 3) % 4;
    else if (!at(x + right[d][0], y + right[d][1])) d = (d + 1) % 4;
  } while ((x !== sx || y !== sy || d !== 0) && out.length < w * h);
  return out;
}

// Turns the jagged edge into a smooth line with a sensible number of points.
function smoothEdge(edge, count) {
  const n = edge.length, reach = 4, out = [];
  for (let i = 0; i < count; i++) {
    const c = Math.round((i / count) * n);
    let x = 0, y = 0;
    for (let j = -reach; j <= reach; j++) { const p = edge[(c + j + n) % n]; x += p[0]; y += p[1]; }
    out.push([x / (reach * 2 + 1), y / (reach * 2 + 1)]);
  }
  return out;
}

// `faint`: smaller finds fainter lines. `gap`: bigger closes bigger holes in the outline.
export function cutOut(piece, { faint = usualFaint, gap = 0, fill = '#ffffff' } = {}) {
  const { w, h, dark, rgb, keep, rubbed } = piece;
  const ink = new Uint8Array(w * h);
  for (let i = 0; i < ink.length; i++) ink[i] = dark[i] > faint && keep[i] && !rubbed[i] ? 1 : 0;

  // If closing a small hole suddenly fills in a lot more, there was a gap in the outline.
  const sizes = [2, 6, 12, 20, 28].slice(Math.min(4, gap));
  let shape = null, area = 0, last = 0;
  for (const g of sizes) {
    const next = fillIn(ink, w, h, g);
    const { label, list } = parts(next, w, h);
    if (!list.length) return null;
    if (!shape || (list[0].area > last * 1.35 && list[0].area > area)) {
      const id = list[0].id;
      shape = Uint8Array.from(label, (l) => (l === id ? 1 : 0));
      area = list[0].area;
    }
    last = list[0].area;
  }
  if (area < 60) return null;

  // A little border outside the lines, with the bumps smoothed off.
  const W = w + 12, H = h + 12, room = new Uint8Array(W * H);
  for (let y = 0; y < h; y++) room.set(shape.subarray(y * w, y * w + w), (y + 6) * W + 6);
  const fat = shrink(grow(room, W, H, 5), W, H, 2);
  const edge = walkEdge(fat, W, H).map(([x, y]) => [x - 6, y - 6]);
  const line = smoothEdge(edge, Math.max(60, Math.min(170, Math.round(edge.length / 8))));
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.min(2.2 / (x1 - x0), 2.3 / (y1 - y0)), cx = (x0 + x1) / 2;
  const toUnit = (x, y) => [(x - cx) * k, 1 - (y1 - y) * k];
  const toPiece = (u, v) => [u / k + cx, y1 - (1 - v) / k];
  const body = line.map(([x, y]) => toUnit(x, y));

  // The drawing as if the paper were pure white, with pencil lines made bolder.
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cc = c.getContext('2d');
  const image = cc.createImageData(w, h);
  const cover = new Uint8Array(w * h);
  let colourful = 0, drawn = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!fat[(y + 6) * W + x + 6]) continue;
    cover[i] = 1;
    const other = !keep[i] || rubbed[i]; // a neighbour's lines, or something rubbed out
    const [r, g, b] = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
    const strong = Math.max(r, g, b) - Math.min(r, g, b);
    if (dark[i] > faint) { drawn++; if (strong > 0.15) colourful++; }
    const bold = strong > 0.12 ? 1.25 : 2.1;
    [r, g, b].forEach((v, ch) => {
      const clean = Math.min(1, v / 0.955);
      image.data[i * 4 + ch] = other ? 255 : 255 * clean ** bold;
    });
    image.data[i * 4 + 3] = 255;
  }
  cc.putImageData(image, 0, 0);

  const layer = newLayer();
  const { ctx } = layer;
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  body.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.transform(k, 0, 0, k, -cx * k, 1 - y1 * k);
  ctx.drawImage(piece.paint, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(c, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return { canvas: layer.canvas, body, ink, cover, toUnit, toPiece, colourful: drawn ? colourful / drawn : 0, scale: k };
}

// Colours in the part you tapped, up to the lines, like a paint bucket.
export function pourPaint(piece, cut, u, v, color) {
  const { w, h, paint } = piece;
  const [px, py] = cut.toPiece(u, v).map(Math.round);
  if (px < 0 || py < 0 || px >= w || py >= h) return false;
  const wall = grow(cut.ink, w, h, 1);
  let start = py * w + px;
  if (!cut.cover[start]) return false;
  if (wall[start]) { // tapped on a line: use the nearest clear spot
    let best = -1, far = 15 * 15;
    for (let y = Math.max(0, py - 14); y < Math.min(h, py + 15); y++) for (let x = Math.max(0, px - 14); x < Math.min(w, px + 15); x++) {
      const d = (x - px) ** 2 + (y - py) ** 2, i = y * w + x;
      if (d < far && cut.cover[i] && !wall[i]) { far = d; best = i; }
    }
    if (best < 0) return false;
    start = best;
  }
  const area = new Uint8Array(w * h), todo = [start];
  area[start] = 1;
  while (todo.length) {
    const k = todo.pop(), x = k % w;
    for (const n of [k - w, k + w, x ? k - 1 : -1, x < w - 1 ? k + 1 : -1]) {
      if (n < 0 || n >= w * h || area[n] || wall[n] || !cut.cover[n]) continue;
      area[n] = 1;
      todo.push(n);
    }
  }
  const fat = grow(area, w, h, 3); // tuck the paint under the lines
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cc = c.getContext('2d'), image = cc.createImageData(w, h);
  for (let i = 0; i < fat.length; i++) image.data[i * 4 + 3] = fat[i] ? 255 : 0;
  cc.putImageData(image, 0, 0);
  cc.globalCompositeOperation = 'source-in';
  cc.fillStyle = color;
  cc.fillRect(0, 0, w, h);
  paint.getContext('2d').drawImage(c, 0, 0);
  return true;
}

// Finds the eye someone tapped, so it can blink.
export function findEye(piece, cut, u, v) {
  const { w, h, dark } = piece;
  const [px, py] = cut.toPiece(u, v).map(Math.round);
  const reach = Math.round(Math.max(w, h) * 0.035), most = Math.max(w, h) * 0.15;
  let best = null;
  for (const level of [0.6, 0.45, 0.3]) {
    let start = -1, far = Infinity;
    for (let y = Math.max(0, py - reach); y <= Math.min(h - 1, py + reach); y++) for (let x = Math.max(0, px - reach); x <= Math.min(w - 1, px + reach); x++) {
      const d = (x - px) ** 2 + (y - py) ** 2;
      if (d < far && dark[y * w + x] > level) { far = d; start = y * w + x; }
    }
    if (start < 0) continue;
    const seen = new Set([start]), todo = [start];
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (todo.length && seen.size < 9000) {
      const k = todo.pop(), x = k % w, y = (k - x) / w;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const n of [k - w, k + w, x ? k - 1 : -1, x < w - 1 ? k + 1 : -1]) if (n >= 0 && n < w * h && dark[n] > level && !seen.has(n)) { seen.add(n); todo.push(n); }
    }
    if (x1 - x0 < most && y1 - y0 < most) { best = [x0, y0, x1, y1]; break; }
  }
  const least = 0.05;
  const eye = best
    ? (([x, y]) => ({ x, y, rx: Math.max(least, ((best[2] - best[0] + 3) / 2) * cut.scale), ry: Math.max(least, ((best[3] - best[1] + 3) / 2) * cut.scale) }))(cut.toUnit((best[0] + best[2]) / 2, (best[1] + best[3]) / 2))
    : { x: u, y: v, rx: 0.08, ry: 0.08 };
  // The eyelid is the colour just around the eye: the brightest common one.
  const g = cut.canvas.getContext('2d'), unit = skinBox.pixels / skinBox.size, ring = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x = Math.round((eye.x + Math.cos(a) * eye.rx * 1.7 - skinBox.x) * unit), y = Math.round((eye.y + Math.sin(a) * eye.ry * 1.7 - skinBox.y) * unit);
    const p = g.getImageData(x, y, 1, 1).data;
    if (p[3] > 200) ring.push([p[0], p[1], p[2]]);
  }
  ring.sort((a, b) => b[0] + b[1] + b[2] - a[0] - a[1] - a[2]);
  const [r, gg, b] = ring[Math.floor(ring.length * 0.35)] || [255, 255, 255];
  return { ...eye, lid: `rgb(${r},${gg},${b})` };
}
