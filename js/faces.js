// Eyes and mouths. Each one is drawn around (0, 0) in squishy-sized units.

function line(ctx, ink, width, draw) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  draw();
  ctx.stroke();
}

function ball(ctx, ink, look, size) {
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(look.x * 0.03, look.y * 0.03, 0.095 * size, 0.12 * size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(look.x * 0.045 - 0.028, look.y * 0.045 - 0.045, 0.038 * size, 0, Math.PI * 2);
  ctx.arc(look.x * 0.045 + 0.035, look.y * 0.045 + 0.04, 0.018 * size, 0, Math.PI * 2);
  ctx.fill();
}

export function drawEyes(ctx, kind, side, ink, look) {
  switch (kind) {
    case 'open': return ball(ctx, ink, look, 1);
    case 'wide': return ball(ctx, ink, look, 1.28);
    case 'blink': return line(ctx, ink, 0.05, () => { ctx.moveTo(-0.09, 0.02); ctx.lineTo(0.09, 0.02); });
    case 'arc': return line(ctx, ink, 0.058, () => ctx.arc(0, 0.06, 0.11, Math.PI * 1.08, Math.PI * 1.92));
    case 'shut': return line(ctx, ink, 0.054, () => ctx.arc(0, -0.05, 0.11, Math.PI * 0.1, Math.PI * 0.9));
    case 'squint': return line(ctx, ink, 0.058, () => {
      ctx.moveTo(side * 0.09, -0.09); ctx.lineTo(-side * 0.08, 0); ctx.lineTo(side * 0.09, 0.09);
    });
    case 'worried':
      ball(ctx, ink, { x: 0, y: 0.6 }, 1);
      return line(ctx, ink, 0.04, () => { ctx.moveTo(-side * 0.1, -0.24); ctx.lineTo(side * 0.1, -0.17); });
    case 'dizzy': return line(ctx, ink, 0.058, () => {
      ctx.moveTo(-0.09, -0.09); ctx.lineTo(0.09, 0.09); ctx.moveTo(0.09, -0.09); ctx.lineTo(-0.09, 0.09);
    });
  }
}

export function drawMouth(ctx, kind, ink, time) {
  switch (kind) {
    case 'smile': return line(ctx, ink, 0.048, () => ctx.arc(0, -0.06, 0.12, Math.PI * 0.18, Math.PI * 0.82));
    case 'cat': return line(ctx, ink, 0.045, () => {
      ctx.moveTo(-0.14, -0.01); ctx.quadraticCurveTo(-0.07, 0.09, 0, -0.02); ctx.quadraticCurveTo(0.07, 0.09, 0.14, -0.01);
    });
    case 'frown': return line(ctx, ink, 0.048, () => ctx.arc(0, 0.12, 0.1, Math.PI * 1.2, Math.PI * 1.8));
    case 'wavy': return line(ctx, ink, 0.045, () => {
      ctx.moveTo(-0.16, 0.02); ctx.quadraticCurveTo(-0.1, -0.06, -0.05, 0.02); ctx.quadraticCurveTo(0, 0.09, 0.05, 0.02); ctx.quadraticCurveTo(0.1, -0.06, 0.16, 0.02);
    });
    case 'tiny': {
      const r = 0.045 + Math.sin(time * 3) * 0.014;
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, 0.03, r, r * 1.2, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    case 'oh':
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, 0.03, 0.065, 0.085, 0, 0, Math.PI * 2); ctx.fill();
      return;
    case 'laugh':
      ctx.save();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.moveTo(-0.16, -0.05); ctx.quadraticCurveTo(0, -0.01, 0.16, -0.05);
      ctx.bezierCurveTo(0.17, 0.17, -0.17, 0.17, -0.16, -0.05); ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#ff7d92';
      ctx.beginPath(); ctx.ellipse(0, 0.13, 0.09, 0.07, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
  }
}
