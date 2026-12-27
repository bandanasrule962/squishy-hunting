// The title screen, with one big squishy to squeeze.
import { designs } from '../data/squishies.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';

export function start(app) {
  const hands = new Hands(app, () => [cat]);
  const cat = new Squishy(designs.find((d) => d.family === 'kitties'), { events: hands.events() });
  return {
    layout() {
      const { W, H } = app;
      const size = Math.min(W * 0.27, H * 0.17);
      cat.place(W / 2, H * 0.46, size);
      app.paintWall([{ x: W / 2 - size * 2, y: H * 0.46, w: size * 4, t: size * 0.17 }]);
    },
    squishies: () => [cat],
    draw: (ctx) => cat.draw(ctx, app.look),
    down: (id, x, y) => hands.down(id, x, y),
    move: (id, x, y) => hands.move(id, x, y),
    up: (id) => hands.up(id),
  };
}
