// Lets fingers squeeze squishies. Used by every screen that has some to squish.
export class Hands {
  constructor(app, list) {
    this.app = app;
    this.list = list; // a function that returns the squishies you can squeeze
    this.held = new Map();
  }

  // What squishies do when squeezed: sounds, voices and floating hearts.
  events(extra = {}) {
    const { sound, bits } = this.app;
    return {
      press: (s) => sound.squish(s.feel),
      smear: (s) => sound.smear(s.feel),
      release: (s) => { s.hush = sound.puffUp(s.feel, s.squash); },
      emote: (s, emote) => sound.voice(emote.voice, s.design.voice),
      bits: (s, kind) => bits.float(kind, s.x + (Math.random() - 0.5) * s.size * 1.4, s.ground - s.size * 1.6, s.size),
      land: () => sound.plop(),
      poke: () => sound.plop(),
      squeezing: (s, speed) => {
        if (!s.voice || s.voice.over) s.voice = sound.hold(s.feel);
        s.voice?.set(speed, s.load);
      },
      pop: (s) => {
        sound.pop();
        const x = s.x + s.popped.x * s.size, y = s.ground + (s.popped.y - 1) * s.size;
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * Math.PI * 2, v = s.size * (1.5 + Math.random() * 4.5), skin = i % 4 === 0;
          bits.add('fluff', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - s.size * 2, g: s.size * 11, r: s.size * (0.05 + Math.random() * 0.12), spin: (Math.random() - 0.5) * 9, life: 0.7 + Math.random() * 0.5, color: skin ? s.popped.skin : '#fffdf8' });
        }
      },
      mending: () => sound.mend(1.2),
      mended: (s) => { sound.voice('happy', s.design.voice); bits.float('heart', s.x, s.ground - s.size * 1.6, s.size); },
      ...extra,
    };
  }

  find(x, y) {
    return this.list().filter((s) => s.hits(x, y)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
  }

  down(id, x, y) {
    const s = this.find(x, y);
    if (!s) return null;
    this.held.set(id, s);
    s.press(id, x, y);
    return s;
  }

  move(id, x, y) { this.held.get(id)?.move(id, x, y); }

  up(id) {
    const s = this.held.get(id);
    this.held.delete(id);
    s?.release(id);
  }
}
