// People drawn in code: store workers now, and anyone else later.
// (x, ground) is the middle of the bottom edge and `size` is about half a head-and-shoulders tall.

import { clamp } from './util.js';

export function drawWorker(ctx, x, ground, size, person, { talking = 0, clock = 0 } = {}) {
  const ink = '#2b2140';
  const shape = (fill, draw) => {
    ctx.beginPath();
    draw();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(size, size);
  ctx.lineWidth = 0.055;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.beginPath(); ctx.rect(-2, -3.6, 4, 3.6); ctx.clip();
  const nod = Math.sin(clock * 1.8) * 0.015 + (talking ? Math.sin(clock * 13) * 0.02 : 0);
  // Shoulders and apron.
  shape(person.shirt, () => { ctx.moveTo(-0.82, 0.1); ctx.bezierCurveTo(-0.82, -0.5, -0.5, -0.62, 0, -0.62); ctx.bezierCurveTo(0.5, -0.62, 0.82, -0.5, 0.82, 0.1); });
  if (person.bow) {
    shape('#ffffff', () => { ctx.moveTo(-0.2, -0.6); ctx.lineTo(0.2, -0.6); ctx.lineTo(0, 0.1); ctx.closePath(); });
    for (const s of [-1, 1]) shape(person.bow, () => { ctx.moveTo(0, -0.42); ctx.lineTo(s * 0.24, -0.54); ctx.lineTo(s * 0.24, -0.28); ctx.closePath(); });
  } else if (!person.cap) shape('#ffffff', () => ctx.roundRect(-0.42, -0.36, 0.84, 0.6, 0.1));
  // A waving hand.
  ctx.save();
  ctx.translate(0.86, -0.42);
  ctx.rotate(talking ? Math.sin(clock * 9) * 0.35 : 0.15);
  shape(person.skin, () => ctx.arc(0.06, -0.12, 0.17, 0, 7));
  ctx.restore();
  ctx.translate(0, nod);
  shape(person.hair, () => ctx.ellipse(0, -1.08, 0.63, 0.6, 0, 0, 7));
  shape(person.skin, () => ctx.ellipse(0, -1.0, 0.54, 0.52, 0, 0, 7));
  if (person.topHat) {
    shape(person.hat, () => ctx.roundRect(-0.42, -2.2, 0.84, 0.86, 0.06));
    shape('#e8304f', () => ctx.rect(-0.42, -1.58, 0.84, 0.16));
    shape(person.hat, () => ctx.roundRect(-0.72, -1.42, 1.44, 0.13, 0.06));
  } else if (person.cap) {
    shape(person.hat, () => { ctx.moveTo(-0.58, -1.24); ctx.bezierCurveTo(-0.55, -1.8, 0.55, -1.8, 0.58, -1.24); ctx.closePath(); });
    shape(person.hat, () => ctx.ellipse(0.42, -1.24, 0.48, 0.1, 0.08, 0, 7));
  } else shape(person.hat, () => { ctx.moveTo(-0.6, -1.2); ctx.bezierCurveTo(-0.55, -1.85, 0.55, -1.85, 0.6, -1.2); ctx.quadraticCurveTo(0, -1.36, -0.6, -1.2); });
  // Face.
  ctx.fillStyle = 'rgba(255,110,130,.4)';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.33, -0.86, 0.09, 0.06, 0, 0, 7); ctx.fill(); }
  if (person.freckles) { ctx.fillStyle = 'rgba(120,60,30,.55)'; for (const [x, y] of [[-0.36, -0.9], [-0.28, -0.85], [0.28, -0.85], [0.36, -0.9]]) { ctx.beginPath(); ctx.arc(x, y, 0.018, 0, 7); ctx.fill(); } }
  const blink = clock % 3.7 < 0.13;
  ctx.fillStyle = ink;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.2, -1.0, 0.055, blink ? 0.012 : 0.08, 0, 0, 7); ctx.fill(); }
  if (person.monocle) {
    ctx.strokeStyle = '#d9a520';
    ctx.beginPath(); ctx.arc(0.2, -1.0, 0.16, 0, 7); ctx.moveTo(0.34, -0.92); ctx.quadraticCurveTo(0.5, -0.7, 0.44, -0.5); ctx.stroke();
    ctx.strokeStyle = ink;
  }
  if (person.moustache) for (const s of [-1, 1]) shape(person.moustache, () => { ctx.moveTo(0, -0.86); ctx.quadraticCurveTo(s * 0.18, -0.94, s * 0.36, -0.8); ctx.quadraticCurveTo(s * 0.16, -0.74, 0, -0.8); });
  ctx.fillStyle = ink;
  ctx.beginPath();
  if (talking && Math.sin(clock * 16) > -0.2) { ctx.ellipse(0, -0.76, 0.1, 0.075, 0, 0, 7); ctx.fill(); } else { ctx.arc(0, -0.85, 0.14, 0.5, 2.64); ctx.stroke(); }
  ctx.restore();
}

// A speech bubble that wraps its words. The tail points left at the speaker, or down.
export function drawBubble(ctx, text, x, y, w, h, look, down = false) {
  if (!text) return;
  ctx.save();
  let size = clamp(h * 0.3, 12, 30), lines;
  for (;; size -= 1) {
    ctx.font = `700 ${size}px ${look.font}`;
    lines = [''];
    for (const word of text.split(' ')) {
      const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (ctx.measureText(longer).width > w - 36 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = longer;
    }
    if (size <= 12 || lines.length * size * 1.25 < h - 20) break;
  }
  const tall = lines.length * size * 1.25 + 26;
  const wide = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 40;
  const top = y + (h - tall) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2b2140';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(x, top, wide, tall, 22); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  if (down) { const at = x + wide * 0.4; ctx.moveTo(at - 12, top + tall - 2); ctx.lineTo(at - 2, top + tall + 18); ctx.lineTo(at + 14, top + tall - 2); } else { ctx.moveTo(x + 2, top + tall / 2 - 12); ctx.lineTo(x - 18, top + tall / 2 + 6); ctx.lineTo(x + 2, top + tall / 2 + 12); }
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = '#2b2140';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, x + wide / 2, top + 13 + size * 1.25 * (i + 0.5)));
  ctx.restore();
}
