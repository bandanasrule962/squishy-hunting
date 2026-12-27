// How squishies FEEL. Every number here is safe to play with.
//
//   give      how far it squashes (1 = very soft, 0 = rock hard)
//   sink      seconds to sink in while you hold
//   rise      seconds to puff back up after you let go
//   dent      seconds a finger dent stays before it fills in
//   hz, damp  wobble speed, and how quickly the wobble settles (1 = no wobble)
//   wobble    how big the wobble is
//   sound     which squish sound to use (see js/sound.js)

export const textures = {
  gooey: { give: 1.0, sink: 0.45, rise: 1.5, dent: 1.0, hz: 2.6, damp: 0.16, wobble: 1.0, sound: 'squelch' },
  foam: { give: 0.95, sink: 0.6, rise: 2.4, dent: 2.0, hz: 2.0, damp: 0.6, wobble: 0.35, sound: 'foam' },
  marshmallow: { give: 1.1, sink: 0.7, rise: 3.0, dent: 2.6, hz: 1.7, damp: 0.5, wobble: 0.45, sound: 'puff' },
};

// The fake feel: stiff, springs back too fast, buzzes and crinkles.
export const fakeTexture = { give: 0.24, sink: 0.05, rise: 0.07, dent: 0.05, hz: 13, damp: 0.12, wobble: 0.5 };

// How fake a fake feels, round by round (1 = very obvious). The last one repeats.
export const fakeLevels = [1, 0.85, 0.7, 0.58];

// From this round on, fakes also copy the squish faces. Before it, a fake's face stays frozen.
export const fakesCopyFacesFromRound = 2;

const mix = (a, b, t) => a + (b - a) * t;
const mixTime = (a, b, t) => a * Math.pow(b / a, t);

export function feelOf(textureName, fakeness = 0) {
  const real = textures[textureName];
  if (!fakeness) return { ...real, fakeness: 0 };
  return {
    give: mix(real.give, fakeTexture.give, fakeness),
    sink: mixTime(real.sink, fakeTexture.sink, fakeness),
    rise: mixTime(real.rise, fakeTexture.rise, fakeness),
    dent: mixTime(real.dent, fakeTexture.dent, fakeness),
    hz: mixTime(real.hz, fakeTexture.hz, fakeness),
    damp: mix(real.damp, fakeTexture.damp, fakeness),
    wobble: mix(real.wobble, fakeTexture.wobble, fakeness),
    sound: real.sound,
    fakeness,
  };
}
