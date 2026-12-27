// How squishies FEEL. Every number here is safe to play with.
//
//   give      how far it squashes (1 = very soft, 0 = rock hard)
//   sink      seconds to sink in while you hold
//   rise      seconds to puff back up after you let go
//   dent      seconds a finger mark stays before it fades
//   memory    how much it keeps the shape you squeezed it into (1 = like dough, 0 = springs back)
//   bulk      how much it bulges out elsewhere when squeezed (1 = like a water balloon, 0 = like a sponge)
//   firm      how much each bit holds its shape (low = runny, high = rubbery)
//   hz, damp  wobble speed, and how quickly the wobble settles (1 = no wobble)
//   wobble    how big the wobble is
//   strong    how much squeezing it takes before it bulges and pops (1 = normal)
//   sound     which squish sound to use (see js/sound.js)

export const textures = {
  // Stretchy goo: runny, and pours out wherever you aren't pressing.
  gooey: { give: 1.0, sink: 0.42, rise: 1.7, dent: 1.0, memory: 0.4, bulk: 0.95, firm: 0.07, hz: 2.3, damp: 0.17, wobble: 1.0, strong: 1, sound: 'squelch' },
  // Slow-rising foam: sinks deep, holds your dent, then creeps back up.
  foam: { give: 1.05, sink: 0.5, rise: 3.0, dent: 2.8, memory: 0.92, bulk: 0.45, firm: 0.2, hz: 2.1, damp: 0.75, wobble: 0.22, strong: 1.1, sound: 'foam' },
  // Bouncy jelly: quick, and jiggles for ages.
  jelly: { give: 0.85, sink: 0.16, rise: 0.55, dent: 0.35, memory: 0.05, bulk: 0.95, firm: 0.22, hz: 3.5, damp: 0.085, wobble: 1.6, strong: 0.95, sound: 'jelly' },
  // Thick gel: heavy and slow, like cold honey.
  gel: { give: 1.1, sink: 0.95, rise: 2.4, dent: 1.8, memory: 0.65, bulk: 1.0, firm: 0.06, hz: 1.4, damp: 0.45, wobble: 0.7, strong: 1.15, sound: 'gel' },
  // Cotton fluff: almost no push back at all.
  fluff: { give: 1.15, sink: 0.22, rise: 1.5, dent: 0.8, memory: 0.6, bulk: 0.3, firm: 0.12, hz: 2.4, damp: 0.5, wobble: 0.5, strong: 0.9, sound: 'puff' },
  // Gummy rubber: pushes back, stretches far and twangs.
  gummy: { give: 0.8, sink: 0.28, rise: 0.8, dent: 0.5, memory: 0.12, bulk: 1.0, firm: 0.4, hz: 3.0, damp: 0.16, wobble: 1.1, strong: 1.4, sound: 'gummy' },
  // Fresh cake: the slowest riser of all.
  cake: { give: 1.05, sink: 0.6, rise: 4.2, dent: 3.8, memory: 0.96, bulk: 0.35, firm: 0.16, hz: 1.8, damp: 0.8, wobble: 0.15, strong: 0.95, sound: 'foam' },
  marshmallow: { give: 1.1, sink: 0.65, rise: 2.6, dent: 2.2, memory: 0.75, bulk: 0.6, firm: 0.12, hz: 1.9, damp: 0.38, wobble: 0.6, strong: 1, sound: 'puff' },
};

// The fake feel: stiff, springs back too fast, buzzes and crinkles.
export const fakeTexture = { give: 0.24, sink: 0.05, rise: 0.07, dent: 0.05, memory: 0, bulk: 0.2, firm: 0.8, hz: 13, damp: 0.12, wobble: 0.5, strong: 2.6 };

// How fake a fake feels, round by round (1 = very obvious). The last one repeats.
export const fakeLevels = [1, 0.85, 0.7, 0.58];

// From this round on, fakes also copy the squish faces. Before it, a fake's face stays frozen.
export const fakesCopyFacesFromRound = 2;

const mix = (a, b, t) => a + (b - a) * t;
const mixTime = (a, b, t) => a * Math.pow(b / a, t);

export function feelOf(textureName, fakeness = 0) {
  const real = textures[textureName] || textures.gooey;
  if (!fakeness) return { ...real, fakeness: 0 };
  const feel = { ...real, fakeness };
  for (const key of ['sink', 'rise', 'dent', 'hz']) feel[key] = mixTime(real[key], fakeTexture[key], fakeness);
  for (const key of ['give', 'memory', 'bulk', 'firm', 'damp', 'wobble', 'strong']) feel[key] = mix(real[key], fakeTexture[key], fakeness);
  return feel;
}
