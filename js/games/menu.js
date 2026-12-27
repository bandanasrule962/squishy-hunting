// The game menu. The buttons are in index.html's #menu; this only paints the wall.
export function start(app) {
  return { layout: () => app.paintWall([]), draw() {} };
}
