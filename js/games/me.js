// Make yourself: pick a drawn face, or use a photo. Photos never leave this iPad.
import { skins, hairs, shirts, styles, drawPerson } from '../avatar.js';

const parts = {
  skin: { label: 'Skin', icon: 'person', list: skins },
  hair: { label: 'Hair', icon: 'comb', list: hairs },
  shirt: { label: 'Shirt', icon: 'shirt', list: shirts },
};

export function start(app) {
  const { save } = app;
  const me = save.avatar();
  let part = 'skin';
  let clock = 0;
  let fit = null; // a new photo being lined up: { image, x, y, zoom }
  let oval = { x: 0, y: 0, rx: 100, ry: 120 };
  let body = { x: 0, y: 0, size: 100 };
  const touches = new Map();

  function change(what) {
    Object.assign(me, what);
    save.setAvatar(me);
    tools();
  }

  function tools() {
    if (fit) {
      app.say('Fit your face in the shape!');
      app.tools([{ id: 'out', label: 'Smaller', icon: 'minus' }, { id: 'in', label: 'Bigger', icon: 'plus' }, { id: 'no', label: 'Cancel', icon: 'back' }], null, (id) => {
        if (id === 'no') { fit = null; tools(); return refit(); }
        zoomBy(id === 'in' ? 1.12 : 1 / 1.12);
      });
      return app.button('That’s me!', 'done', 'glow', usePhoto);
    }
    app.say(me.photo ? 'Looking good!' : 'This is you! Pick your look.');
    const list = [
      { id: 'photo', label: me.photo ? 'New photo' : 'Use a photo', icon: 'camera' },
      ...(me.photo ? [{ id: 'drawn', label: 'Drawn face', icon: 'person' }] : [{ id: 'style', label: 'Hair style', icon: 'scissors' }]),
      ...Object.entries(parts).filter(([id]) => !me.photo || id !== 'hair').map(([id, p]) => ({ id, label: p.label, icon: p.icon })),
      ...parts[part].list.map((c, i) => ({ id: c, label: `${parts[part].label} ${i + 1}`, color: c, newRow: i === 0 })),
    ];
    app.tools(list, part, (id) => {
      if (id === 'photo') return app.pickPhoto(openPhoto);
      if (id === 'drawn') return change({ photo: false });
      if (id === 'style') return change({ style: styles[(styles.indexOf(me.style) + 1) % styles.length] });
      if (parts[id]) { part = id; tools(); return refit(); }
      return change({ [part]: id });
    });
    app.markTool(me[part], true);
    app.button('Go to the city', 'city', 'glow', () => { save.setAvatar(me); app.go('city'); });
  }

  // The number of buttons changes, so line everything up again.
  const refit = () => app.relayout();

  function openPhoto(image) {
    fit = { image, x: 0, y: 0, zoom: 1 };
    tools();
    refit();
  }

  function zoomBy(by) { if (fit) fit.zoom = Math.min(8, Math.max(0.6, fit.zoom * by)); }

  // How the photo sits on screen: at zoom 1 it just fills the oval.
  function photoBox() {
    const { image, x, y, zoom } = fit;
    const k = Math.max((oval.rx * 2) / image.width, (oval.ry * 2) / image.height) * zoom;
    const w = image.width * k, h = image.height * k;
    return { x: oval.x + x * oval.rx - w / 2, y: oval.y + y * oval.rx - h / 2, w, h };
  }

  function usePhoto() {
    // Only the small cut-out face is kept, not the whole photo.
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 360;
    const ctx = c.getContext('2d');
    const k = 300 / (oval.rx * 2), b = photoBox();
    ctx.fillStyle = me.skin;
    ctx.fillRect(0, 0, 300, 360);
    ctx.drawImage(fit.image, (b.x - oval.x + oval.rx) * k, (b.y - oval.y + oval.ry) * k, b.w * k, b.h * k);
    fit = null;
    save.setPhoto(c);
    if (part === 'hair') part = 'skin';
    app.party();
    change({ photo: true });
    refit();
  }

  function layout() {
    const { area } = app;
    const size = Math.min(area.h * 0.42, area.w * 0.34);
    body = { x: area.w / 2, y: area.y + area.h * 0.94, size };
    const ry = Math.min(area.h * 0.36, area.w * 0.36);
    oval = { x: area.w / 2, y: area.y + area.h * 0.5, rx: ry / 1.2, ry };
    app.paintWall(fit ? [] : [{ x: body.x - size * 0.9, y: body.y, w: size * 1.8, t: size * 0.1 }]);
  }

  tools();

  return {
    layout,
    update(dt) { clock += dt; },
    draw(ctx) {
      if (!fit) return drawPerson(ctx, body.x, body.y, body.size, me, save.photo(), { clock });
      const b = photoBox();
      ctx.drawImage(fit.image, b.x, b.y, b.w, b.h);
      ctx.beginPath();
      ctx.rect(0, 0, app.W, app.H);
      ctx.ellipse(oval.x, oval.y, oval.rx, oval.ry, 0, 0, 7);
      ctx.fillStyle = 'rgba(255,247,226,.88)';
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.ellipse(oval.x, oval.y, oval.rx, oval.ry, 0, 0, 7);
      ctx.strokeStyle = '#2b2140';
      ctx.lineWidth = 6;
      ctx.stroke();
      return undefined;
    },
    down(id, x, y) { touches.set(id, { x, y }); },
    move(id, x, y) {
      const t = touches.get(id);
      if (!t || !fit) return;
      const others = [...touches.entries()].filter(([k]) => k !== id).map(([, o]) => o);
      if (others.length) {
        const o = others[0];
        zoomBy(Math.hypot(x - o.x, y - o.y) / Math.max(20, Math.hypot(t.x - o.x, t.y - o.y)));
      }
      fit.x += (x - t.x) / oval.rx / touches.size;
      fit.y += (y - t.y) / oval.rx / touches.size;
      t.x = x;
      t.y = y;
    },
    up(id) { touches.delete(id); },
    test: { openPhoto, usePhoto, me, get fit() { return fit; } },
  };
}
