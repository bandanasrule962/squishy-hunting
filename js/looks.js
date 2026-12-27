// The three sample looks. Change `chosenLook` to switch the whole game.
// To try one without changing anything, add ?look=candy, ?look=sticker or ?look=night to the address.

export const chosenLook = 'sticker';

const rounded = 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif';
const handmade = '"Chalkboard SE", "Comic Sans MS", ui-rounded, sans-serif';

function box(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

// Same "random" numbers every time, so the wall doesn't change when the iPad turns.
function dice(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export const looks = {
  candy: {
    name: 'Candy Shop',
    font: rounded,
    faceInk: '#4a2440',
    glow: '#ffffff',
    bits: ['#ff5c93', '#8f6bff', '#ffb62e'],
    css: { ink: '#5b2a55', panel: '#ffffff', button: '#ff4f8f', buttonInk: '#ffffff', buttonEdge: '#c92b68', theme: '#ffd3e6' },
    squishy: { kind: 'gloss', edge: 0.03, shadow: 'rgba(140,50,110,.24)', shine: 0.82 },
    paint(ctx, W, H, shelves) {
      const wall = ctx.createLinearGradient(0, 0, 0, H);
      wall.addColorStop(0, '#ffd3e6');
      wall.addColorStop(1, '#e3d6ff');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, W, H);
      const stripe = Math.max(46, W / 16);
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      for (let x = 0; x < W; x += stripe * 2) ctx.fillRect(x, 0, stripe, H);
      for (const s of shelves) {
        box(ctx, s.x + 16, s.y + s.t, s.w - 32, s.t * 0.9, 12, 'rgba(150,70,140,.16)');
        box(ctx, s.x, s.y - s.t * 0.35, s.w, s.t * 1.35, s.t * 0.5, '#ffffff');
        box(ctx, s.x, s.y + s.t * 0.45, s.w, s.t * 0.55, s.t * 0.3, '#ffc0da');
      }
    },
  },

  sticker: {
    name: 'Sticker Book',
    font: handmade,
    faceInk: '#2b2140',
    glow: '#ffb700',
    bits: ['#ff4f5e', '#2f8fff', '#ffb700'],
    css: { ink: '#2b2140', panel: '#ffffff', button: '#ffd02e', buttonInk: '#2b2140', buttonEdge: '#2b2140', theme: '#fff7e2' },
    squishy: { kind: 'sticker', edge: 0.055, ink: '#2b2140', shadow: 'rgba(43,33,64,0)', shine: 0 },
    paint(ctx, W, H, shelves) {
      ctx.fillStyle = '#fff7e2';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(66,150,220,.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 18; x < W; x += 34) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = 18; y < H; y += 34) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
      const roll = dice(77);
      const doodles = ['#ff8fa3', '#6fc3ff', '#8edb7a', '#ffc94d'];
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      for (let i = 0; i < 26; i++) {
        const x = roll() * W, y = roll() * H, r = 9 + roll() * 11, turn = roll() * 6;
        ctx.strokeStyle = doodles[i % 4];
        ctx.beginPath();
        if (i % 3 === 0) ctx.arc(x, y, r * 0.8, 0, 7);
        else for (let k = 0; k <= 10; k++) {
          const a = turn + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r;
          ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
        }
        ctx.stroke();
      }
      shelves.forEach((s, i) => {
        // Strips of patterned tape for shelves.
        const [a, b] = [['#7fd4ff', '#b5e7ff'], ['#ff9db5', '#ffc6d4']][i % 2];
        ctx.save();
        ctx.beginPath();
        ctx.rect(s.x, s.y - s.t * 0.3, s.w, s.t * 1.25);
        ctx.fillStyle = a;
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = b;
        for (let x = s.x - 40; x < s.x + s.w + 40; x += 34) {
          ctx.beginPath();
          ctx.moveTo(x, s.y + s.t); ctx.lineTo(x + 17, s.y + s.t); ctx.lineTo(x + 47, s.y - s.t * 0.4); ctx.lineTo(x + 30, s.y - s.t * 0.4);
          ctx.fill();
        }
        ctx.restore();
      });
    },
  },

  night: {
    name: 'Night Market',
    font: rounded,
    faceInk: '#1a1035',
    glow: '#fff3a0',
    bits: ['#ff7bd5', '#7df9ff', '#ffe66b'],
    css: { ink: '#fdf3ff', panel: '#33216b', button: '#ffcf4a', buttonInk: '#2a1650', buttonEdge: '#d18a14', theme: '#1b1145' },
    squishy: { kind: 'neon', edge: 0.035, shadow: 'rgba(5,0,25,.5)', shine: 0.6 },
    paint(ctx, W, H, shelves) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#1b1145');
      sky.addColorStop(0.6, '#45236f');
      sky.addColorStop(1, '#7a2f78');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      const roll = dice(41);
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + roll() * 0.5})`;
        ctx.beginPath();
        ctx.arc(roll() * W, roll() * H * 0.5, 0.8 + roll() * 1.5, 0, 7);
        ctx.fill();
      }
      for (let x = -10; x < W;) {
        const w = 56 + roll() * 70, h = H * (0.24 + roll() * 0.38);
        ctx.fillStyle = '#24154f';
        ctx.fillRect(x, H - h, w, h);
        for (let wy = H - h + 16; wy < H - 20; wy += 27) for (let wx = x + 12; wx < x + w - 14; wx += 21) {
          if (roll() < 0.36) {
            ctx.fillStyle = roll() < 0.5 ? 'rgba(255,214,110,.42)' : 'rgba(125,240,255,.3)';
            ctx.fillRect(wx, wy, 9, 13);
          }
        }
        x += w + 5;
      }
      for (const s of shelves) {
        const glow = ctx.createLinearGradient(0, s.y - s.t, 0, s.y + s.t * 4);
        glow.addColorStop(0, 'rgba(255,110,210,.0)');
        glow.addColorStop(0.3, 'rgba(255,110,210,.42)');
        glow.addColorStop(1, 'rgba(255,110,210,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(s.x, s.y - s.t, s.w, s.t * 5);
        box(ctx, s.x, s.y - s.t * 0.35, s.w, s.t * 1.25, 10, '#3a2378');
        box(ctx, s.x, s.y + s.t * 0.5, s.w, s.t * 0.32, 6, '#ff7bd5');
      }
    },
  },
};

export function pickLook() {
  const asked = new URLSearchParams(location.search).get('look');
  return looks[asked] || looks[chosenLook];
}
