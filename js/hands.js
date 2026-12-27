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
