// The Arcade: pick a game to play.
import { drawWorker, drawBubble } from '../worker.js';

const host = { skin: '#8a5230', hair: '#2b1d18', shirt: '#f2425f', hat: '#8a5cf0' };

export function start(app) {
  let clock = 0;
  let person = { x: 0, y: 0, size: 100 };
  app.say('Pick a game!');
  app.tools([
    { id: 'claw', label: 'Claw machine', icon: 'claw' },
    { id: 'memory', label: 'Memory match', icon: 'memory' },
    { id: 'squeeze', label: 'Spot the fake', icon: 'squeeze' },
  ], null, (id) => app.go(id));
  app.sound.chatter(4);
  return {
    layout() {
      const { area } = app;
      const size = Math.min(area.h * 0.3, area.w * 0.26);
      person = { x: area.w / 2, y: area.y + area.h * 0.92, size };
      app.paintWall([{ x: person.x - size * 1.4, y: person.y, w: size * 2.8, t: size * 0.22 }]);
    },
    update(dt) { clock += dt; },
    draw(ctx) {
      drawWorker(ctx, person.x, person.y, person.size, host, { talking: clock < 1.6 ? 1 : 0, clock });
      const w = Math.min(app.W - 40, 460);
      drawBubble(ctx, 'Win coins here! What shall we play?', app.W / 2 - w * 0.45, person.y - person.size * 2.9, w, person.size * 0.9, app.look, true);
    },
  };
}
