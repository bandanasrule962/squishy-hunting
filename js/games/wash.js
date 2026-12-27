// Squishy Wash: soap, scrub and rinse a muddy squishy until it shines.
import { playDesigns } from '../designs.js';
import { Squishy } from '../squishy.js';
import { Hands } from '../hands.js';
import { flatPicture, newLayer, skinBox } from '../shapes.js';
import { shuffle, pick, clamp } from '../util.js';

// Hot water turns a squishy blue and cold water turns it red. That's the rule in
// this world, and it's on purpose, so please don't swap them.
const water = {
  hot: { color: '#3f7dff', temperature: 1, drop: '#8fd0ff' },
  cold: { color: '#ff4652', temperature: -1, drop: '#8fd0ff' },
};

const CLEAN = 0.035; // this little dirt left counts as clean

export function start(app) {
  let toy = null;
  let mask = null;
  let mud = null, slime = null, foam = null;
  let mess = null; // all three together, which is what you see
  let messy = true; // true when the mess needs redrawing
  let tool = 'soap';
  let startDirt = 1;
  let left = { mud: 1, slime: 1, foam: 0 };
  let temperature = 0; // -1 cold ... 1 hot
  let done = false;
  let starsFor = 0;
  let checkIn = 0, rubIn = 0, suggested = '';
  const soapy = new Map();
  const rubs = new Map(); // finger -> where it is
  const hands = new Hands(app, () => (done ? [toy] : []));

  function splat(layer, x, y, r, color) {
    const { ctx } = layer;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, q = r * (0.75 + Math.random() * 0.4);
      const px = x + Math.cos(a) * q * 0.5, py = y + Math.sin(a) * q * 0.5;
      ctx.moveTo(px + r * 0.5, py);
      ctx.arc(px, py, r * 0.55, 0, 7);
    }
    ctx.fill();
  }

  function keepInside(layer) {
    const { ctx } = layer;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, skinBox.x, skinBox.y, skinBox.size, skinBox.size);
    ctx.globalCompositeOperation = 'source-over';
  }

  function newToy() {
    const design = shuffle(playDesigns().filter((d) => d.id !== toy?.design.id))[0];
    toy = new Squishy(design, { events: hands.events({ smear: () => { if (done) app.sound.smear(toy.feel); } }) });
    mask = flatPicture(design, '#000000').canvas;
    [mud, slime, foam] = [newLayer(), newLayer(), newLayer()];
    mess = newLayer(512);
    mess.ctx.setTransform(1, 0, 0, 1, 0, 0);
    messy = true;
    toy.grime = [mess.canvas];
    for (let i = 0; i < 9; i++) {
      const x = -0.75 + (i % 3) * 0.75 + (Math.random() - 0.5) * 0.35, y = -0.5 + Math.floor(i / 3) * 0.6 + (Math.random() - 0.5) * 0.3;
      splat(mud, x, y, 0.2 + Math.random() * 0.13, '#80522f');
      for (let k = 0; k < 4; k++) splat(mud, x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.3, 0.035, pick(['#5f3a1e', '#9c6a40']));
    }
    for (let i = 0; i < 4; i++) {
      const x = -0.65 + i * 0.43 + (Math.random() - 0.5) * 0.15, y = -0.45 + Math.random() * 0.6;
      splat(slime, x, y, 0.15, '#a4e034');
      slime.ctx.fillRect(x - 0.05, y, 0.1, 0.3);
      splat(slime, x, y + 0.3, 0.06, '#a4e034');
      splat(slime, x - 0.05, y - 0.05, 0.03, '#e6ffa0');
    }
    keepInside(mud);
    keepInside(slime);
    done = false;
    temperature = 0;
    toy.tint = null;
    toy.sad = 1;
    rubs.clear();
    soapy.clear();
    left = measure();
    startDirt = left.mud + left.slime;
    tool = 'soap';
    suggested = '';
    app.tools([
      { id: 'soap', label: 'Soap', icon: 'soap' },
      { id: 'brush', label: 'Scrub', icon: 'brush' },
      { id: 'cold', label: 'Cold', icon: 'cold' },
      { id: 'hot', label: 'Hot', icon: 'hot' },
    ], tool, (id) => { choose(id); hint(); });
    app.button('All done', 'done', 'quiet', finish);
    hint();
    layout();
  }

  function choose(id) {
    app.markTool(tool, false);
    tool = id;
    app.markTool(tool, true);
  }

  function layout() {
    const { area } = app;
    const size = Math.min(area.w * 0.32, area.h * 0.37);
    const ground = area.y + area.h * 0.93;
    toy.place(area.w / 2, ground, size);
    app.paintWall([{ x: area.w / 2 - size * 1.7, y: ground, w: size * 3.4, t: size * 0.15 }]);
  }

  // How much of each kind of mess is left, as a share of the squishy.
  function measure() {
    const share = (picture) => {
      const { ctx } = newLayer(48);
      ctx.drawImage(picture, 0, 0, 48, 48);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, 0, 0, 48, 48);
      const { data } = ctx.getImageData(0, 0, 48, 48);
      let sum = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 40) sum += data[i];
      return sum;
    };
    const whole = share(mask);
    return { mud: share(mud.canvas) / whole, slime: share(slime.canvas) / whole, foam: share(foam.canvas) / whole };
  }

  function hint() {
    if (done) return;
    let next, text;
    if (left.mud > CLEAN && left.foam < 0.18 && tool !== 'brush') [next, text] = ['soap', 'Rub on some soap!'];
    else if (left.mud > CLEAN) [next, text] = ['brush', 'Scrub off the mud!'];
    else [next, text] = ['hot', 'Now rinse! Try hot and cold.'];
    if (next === 'soap' && left.foam > 0.18) next = 'brush';
    app.say(text);
    if (next !== suggested) {
      app.markTool(suggested, false, 'data-hint');
      suggested = next;
    }
    const rinsing = next === 'hot' && (tool === 'hot' || tool === 'cold');
    app.markTool(next, next !== tool && !rinsing, 'data-hint');
    if (next === 'hot') app.markTool('cold', !rinsing, 'data-hint');
  }

  function wipe(layer, x, y, r, strength) {
    const { ctx } = layer;
    const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function foamAt(x, y) {
    const { ctx } = foam;
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * 7, q = Math.random() * 0.22, r = 0.05 + Math.random() * 0.07;
      const fx = x + Math.cos(a) * q, fy = y + Math.sin(a) * q;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(130,185,235,.6)';
      ctx.lineWidth = 0.012;
      ctx.stroke();
    }
  }

  // A rough map of where the soap is. Much faster than looking at the picture.
  const cell = (x, y) => `${Math.round(x * 6)},${Math.round(y * 6)}`;
  const isFoamy = (x, y) => (soapy.get(cell(x, y)) || 0) > 0.3;
  function soapAround(x, y, amount) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const key = cell(x + i / 6, y + j / 6);
      soapy.set(key, clamp((soapy.get(key) || 0) + amount, 0, 1));
    }
  }

  function stirMess() {
    mess.ctx.clearRect(0, 0, 512, 512);
    for (const layer of [mud, slime, foam]) mess.ctx.drawImage(layer.canvas, 0, 0);
    mess.canvas.changed = true;
    messy = false;
  }

  // One little rub, about 40 times a second while a finger is down.
  function rub(finger) {
    const b = toy.toBody(toy.toUnit(finger.x, finger.y));
    const on = Math.abs(b.x) < 1.25 && b.y > -1.3 && b.y < 1.15;
    messy = messy || on;
    const { bits } = app;
    const spread = () => (Math.random() - 0.5) * toy.size * 0.4;
    if (tool === 'soap') {
      if (on) { foamAt(b.x, b.y); soapAround(b.x, b.y, 0.2); }
      if (Math.random() < 0.12) bits.add('bubble', finger.x + spread(), finger.y + spread(), { vy: -70, vx: spread() * 0.3, r: 6 + Math.random() * 10, life: 1.4 });
    } else if (tool === 'brush') {
      if (on) {
        // Scrubbing is much quicker where there's soap.
        wipe(mud, b.x, b.y, 0.3, isFoamy(b.x, b.y) ? 0.42 : 0.09);
        wipe(slime, b.x, b.y, 0.26, 0.05);
        if (Math.random() < 0.1) wipe(foam, b.x, b.y, 0.2, 0.3);
      }
      if (Math.random() < 0.2) bits.add('bubble', finger.x + spread(), finger.y + spread(), { vy: -50, r: 4 + Math.random() * 7, life: 0.9 });
    } else {
      const w = water[tool];
      if (on) {
        wipe(foam, b.x, b.y, 0.42, 0.4);
        soapAround(b.x, b.y, -0.3);
        wipe(slime, b.x, b.y, 0.34, 0.28);
        wipe(mud, b.x, b.y, 0.3, 0.05);
        temperature = clamp(temperature + w.temperature * 0.022, -1, 1);
      }
      for (let i = 0; i < 2; i++) bits.add('drop', finger.x + spread() * 0.5, finger.y + spread() * 0.4, { vx: spread() * 4, vy: 40 + Math.random() * 120, g: 700, r: 3 + Math.random() * 4, life: 0.6, color: w.drop });
      if (tool === 'hot' && Math.random() < 0.25) bits.add('bubble', finger.x + spread(), finger.y, { vy: -110, r: 9 + Math.random() * 12, life: 0.9 });
    }
  }

  function finish() {
    if (done) return;
    done = true;
    rubs.forEach((_, id) => toy.release(id));
    rubs.clear();
    left = measure();
    const clean = 1 - (left.mud + left.slime) / startDirt;
    const earned = app.pay('wash', (clean > 0.93 ? 1 : clean) * (toy.secret ? 1.25 : 1));
    toy.cheer = 2;
    if (clean > 0.8) {
      toy.grime = null;
      app.party();
      app.say(`Sparkling clean! ${earned} coins! Give it a squeeze!`);
    } else app.say(`A bit cleaner! ${earned} coins!`);
    app.tools(null);
    app.button('Wash another', 'again', 'glow', newToy);
  }

  newToy();

  return {
    layout,
    squishies: () => [toy],
    update(dt) {
      if (rubs.size) {
        for (const finger of rubs.values()) {
          finger.owed += dt;
          for (; finger.owed > 0.025; finger.owed -= 0.025) rub(finger);
        }
        if ((rubIn -= dt) < 0) { rubIn = tool === 'brush' ? 0.12 : 0.17; app.sound.rub(tool); }
      }
      // The colour always settles all the way, so it never looks muddy in between.
      toy.tint = temperature ? { color: temperature > 0 ? water.hot.color : water.cold.color, amount: Math.abs(temperature) * 0.72 } : null;
      // Some rare squishies hide gold stars that only the right water brings out.
      const right = toy.design.secret && temperature * water[toy.design.secret].temperature > 0.9;
      if (right && !toy.secret) { app.sound.win(); app.say('Wow! Secret stars!'); starsFor = 2.5; }
      if (right) toy.secret = Math.min(1, toy.secret + dt * 1.5 + 0.01);
      starsFor = Math.max(0, starsFor - dt);
      if (!done && (checkIn -= dt) < 0) {
        checkIn = 0.35;
        left = measure();
        if (!starsFor) hint();
        if (left.mud < CLEAN && left.slime < CLEAN && left.foam < 0.05) finish();
      }
    },
    draw(ctx) {
      if (messy) stirMess();
      toy.draw(ctx, app.look);
      if (done) return;
      for (const f of rubs.values()) drawTool(ctx, f);
    },
    down(id, x, y) {
      if (done) return void hands.down(id, x, y);
      rubs.set(id, { x, y, owed: 0.025 });
      if (toy.hits(x, y)) toy.press(id, x, y, tool === 'soap' || tool === 'brush' ? 0.32 : 0.12);
    },
    move(id, x, y) {
      const f = rubs.get(id);
      if (f) { f.x = x; f.y = y; toy.move(id, x, y); } else hands.move(id, x, y);
    },
    up(id) {
      if (rubs.delete(id)) toy.release(id);
      else hands.up(id);
    },
    test: { finish, choose, get left() { return left; }, get done() { return done; }, get toy() { return toy; }, get temperature() { return temperature; }, get tool() { return tool; } },
  };

  function drawTool(ctx, f) {
    const k = toy.size * 0.2;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#2b2140';
    if (tool === 'soap') {
      ctx.rotate(-0.2);
      ctx.fillStyle = '#ffb3d1';
      ctx.beginPath(); ctx.roundRect(-k, -k * 0.65, k * 2, k * 1.3, k * 0.45); ctx.fill(); ctx.stroke();
    } else if (tool === 'brush') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.roundRect(-k * 0.95, 0, k * 1.9, k * 0.7, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c98a5b';
      ctx.beginPath(); ctx.roundRect(-k * 1.1, -k * 0.5, k * 2.2, k * 0.62, k * 0.3); ctx.fill(); ctx.stroke();
    } else {
      // A hose nozzle, held just below the finger so you can see the spray.
      ctx.translate(k * 1.5, k * 1.5);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = tool === 'hot' ? '#ff9b3d' : '#5fc4ff';
      ctx.beginPath(); ctx.roundRect(-k * 0.35, -k * 0.6, k * 0.7, k * 2.6, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9d3e6';
      ctx.beginPath(); ctx.roundRect(-k * 0.55, -k * 0.9, k * 1.1, k * 0.5, 6); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}
