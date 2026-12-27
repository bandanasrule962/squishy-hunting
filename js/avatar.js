// You! A cartoon body with either a drawn face or your own photo on top.
// (x, ground) is between the feet. The whole person is about 2 x size tall.

export const skins = ['#ffe0c7', '#f7c79b', '#dd9c68', '#b87745', '#8a5230', '#5c3520'];
export const hairs = ['#2b1d18', '#6b4226', '#b5713a', '#f0c75e', '#d9542b', '#ff7fae', '#5fa8ff', '#8a5cf0'];
export const shirts = ['#ff4f5e', '#ff9b3d', '#ffd02e', '#54b95c', '#3f9bff', '#8a5cf0', '#ff7fae', '#2b2140'];
export const styles = ['short', 'long', 'curly', 'bunches', 'spiky', 'none'];

export const plainAvatar = { skin: skins[2], hair: hairs[1], style: 'short', shirt: shirts[4], photo: false };

const INK = '#2b2140';

export function drawHead(ctx, me, photo, blink = false) {
  const fill = (color, draw) => { ctx.beginPath(); draw(); ctx.fillStyle = color; ctx.fill(); ctx.stroke(); };
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.055;
  if (me.photo && photo) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, 0.5, 0.6, 0, 0, 7); ctx.clip();
    ctx.drawImage(photo, -0.5, -0.6, 1, 1.2);
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, 0.5, 0.6, 0, 0, 7); ctx.stroke();
    return;
  }
  const { hair, style, skin } = me;
  // Hair behind the head.
  if (style === 'long') fill(hair, () => ctx.roundRect(-0.6, -0.5, 1.2, 1.2, [0.55, 0.55, 0.2, 0.2]));
  if (style === 'bunches') for (const s of [-1, 1]) fill(hair, () => ctx.ellipse(s * 0.66, 0.05, 0.2, 0.3, s * -0.3, 0, 7));
  if (style === 'curly') for (let i = 0; i < 9; i++) { const a = Math.PI * (0.92 + i * 0.145); fill(hair, () => ctx.arc(Math.cos(a) * 0.48, Math.sin(a) * 0.46 - 0.05, 0.22, 0, 7)); }
  fill(skin, () => ctx.ellipse(0, 0.02, 0.5, 0.5, 0, 0, 7));
  // Hair on top.
  if (style === 'short' || style === 'long' || style === 'bunches') fill(hair, () => { ctx.moveTo(-0.51, 0); ctx.bezierCurveTo(-0.56, -0.72, 0.56, -0.72, 0.51, 0); ctx.quadraticCurveTo(0.4, -0.22, 0.12, -0.27); ctx.quadraticCurveTo(-0.3, -0.24, -0.51, 0); });
  if (style === 'spiky') fill(hair, () => { ctx.moveTo(-0.5, -0.05); [[-0.62, -0.4], [-0.36, -0.36], [-0.34, -0.72], [-0.1, -0.48], [0.06, -0.8], [0.18, -0.47], [0.44, -0.66], [0.4, -0.34], [0.64, -0.34], [0.5, -0.05], [0.3, -0.24], [0, -0.28], [-0.3, -0.24]].forEach((p) => ctx.lineTo(...p)); ctx.closePath(); });
  if (style === 'curly') for (const x of [-0.27, 0, 0.27]) { ctx.beginPath(); ctx.arc(x, -0.38, 0.17, 0, 7); ctx.fillStyle = hair; ctx.fill(); }
  ctx.fillStyle = 'rgba(255,100,125,.4)';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.3, 0.2, 0.09, 0.06, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = INK;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 0.18, 0.06, 0.055, blink ? 0.012 : 0.08, 0, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 0.16, 0.13, 0.4, 2.74); ctx.stroke();
}

// Just the head, for looking out of a car window.
export function drawPersonHead(ctx, me, photo, y, size = 34) {
  ctx.save();
  ctx.translate(0, y);
  ctx.scale(size, size);
  drawHead(ctx, me, photo);
  ctx.restore();
}

export function drawPerson(ctx, x, ground, size, me, photo, { stride = 0, moving = false, face = 1, clock = 0 } = {}) {
  const swing = moving ? Math.sin(stride) : 0;
  const hop = moving ? Math.abs(Math.cos(stride)) * 0.06 : Math.sin(clock * 2) * 0.012;
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(size, size);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(40,20,70,.2)';
  ctx.beginPath(); ctx.ellipse(0, 0.02, 0.45, 0.11, 0, 0, 7); ctx.fill();
  const limb = (x1, y1, x2, y2, color, width) => {
    for (const [c, w] of [[INK, width + 0.1], [color, width]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  };
  limb(-0.14, -0.4, -0.15 + swing * 0.14 * face, -0.08 - Math.max(0, swing) * 0.1, '#4a5f9e', 0.15);
  limb(0.14, -0.4, 0.15 - swing * 0.14 * face, -0.08 - Math.max(0, -swing) * 0.1, '#4a5f9e', 0.15);
  ctx.translate(0, -hop);
  limb(-0.3, -0.78, -0.45 - swing * 0.1, -0.52 + swing * 0.08, me.skin, 0.12);
  limb(0.3, -0.78, 0.45 - swing * 0.1, -0.52 - swing * 0.08, me.skin, 0.12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.055;
  ctx.fillStyle = me.shirt;
  ctx.beginPath(); ctx.roundRect(-0.34, -0.95, 0.68, 0.62, 0.2); ctx.fill(); ctx.stroke();
  ctx.translate(0, -1.4);
  ctx.rotate(swing * 0.03);
  drawHead(ctx, me, photo, clock % 4.1 < 0.13);
  ctx.restore();
}
