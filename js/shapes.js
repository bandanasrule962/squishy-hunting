// Turns the shapes in js/data/squishies.js into smooth outlines, and draws
// flat pictures ("skins") of a squishy for painting, washing and scoring.

// Joins points with a smooth curve.
function curve(pts, closed) {
  const out = [];
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.min(n - 1, Math.max(0, i))]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < 6; s++) {
      const t = s / 6, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

const shapeCache = new Map();
export function shapesOf(design) {
  if (design.traced) return { body: design.body, parts: [] }; // drawings already have a smooth edge
  if (!shapeCache.has(design.id)) {
    shapeCache.set(design.id, {
      body: curve(design.body, true),
      parts: design.parts.map((p) => (p.pts ? { ...p, pts: curve(p.pts, p.kind === 'shape') } : p)),
    });
  }
  return shapeCache.get(design.id);
}

// The part of the squishy grid that a flat picture covers.
export const skinBox = { x: -1.35, y: -1.5, size: 2.7, pixels: 512 };
const unit = skinBox.pixels / skinBox.size;

export function newLayer(pixels = skinBox.pixels) {
  const c = document.createElement('canvas');
  c.width = c.height = pixels;
  const ctx = c.getContext('2d', { willReadFrequently: pixels < 200 });
  if (pixels === skinBox.pixels) ctx.setTransform(unit, 0, 0, unit, -skinBox.x * unit, -skinBox.y * unit);
  ctx.lineCap = ctx.lineJoin = 'round';
  return { canvas: c, ctx };
}

function trace(ctx, pts, closed) {
  ctx.beginPath();
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  if (closed) ctx.closePath();
}

function eachPart(ctx, design, draw) {
  const { body, parts } = shapesOf(design);
  const some = (layer) => parts.filter((p) => p.layer === layer).forEach((p) => {
    if (p.kind === 'dot') { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); } else trace(ctx, p.pts, p.kind === 'shape');
    draw(p);
  });
  some('back');
  trace(ctx, body, true);
  draw({ kind: 'shape', fill: 'base', layer: 'body' });
  ctx.save();
  ctx.clip();
  some('in');
  ctx.restore();
  some('front');
}

// The squishy in plain flat colours, or all one colour if you give one.
export function flatPicture(design, oneColor) {
  const layer = newLayer();
  const { ctx } = layer;
  if (design.picture && !oneColor) {
    ctx.drawImage(design.picture, skinBox.x, skinBox.y, skinBox.size, skinBox.size);
    return layer;
  }
  eachPart(ctx, design, (p) => {
    const color = oneColor || design.colors[p.fill || p.stroke];
    if (p.kind === 'line') { ctx.strokeStyle = color; ctx.lineWidth = p.width; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); }
  });
  return layer;
}

// Just the lines, like a page in a colouring book.
export function colouringPage(design, ink) {
  const layer = newLayer();
  const { ctx } = layer;
  eachPart(ctx, design, (p) => {
    if (p.layer === 'body' || p.layer === 'back') return;
    ctx.strokeStyle = ink;
    if (p.kind === 'line') {
      ctx.lineWidth = p.width + 0.045;
      ctx.stroke();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = p.width;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    } else {
      ctx.lineWidth = 0.03;
      ctx.stroke();
    }
  });
  return layer;
}
