// Finds any squishy design by its id: the built-in ones and the ones made in the factory.
import { designs } from './data/squishies.js';

const builtIn = new Map(designs.map((d) => [d.id, d]));
const made = new Map();

export const designOf = (id) => builtIn.get(id) || made.get(id);
export const madeDesigns = () => [...made.values()];
export const forgetMade = () => made.clear();

// `art` holds the outline, eyes and picture. Another iPad that only knows the name
// gets a plain blob as a stand-in, because drawings never leave the iPad they're on.
export function addMade(info, art) {
  const standIn = designs[0];
  const design = {
    ...standIn, id: info.id, family: info.family, name: info.name, texture: info.texture, made: true,
    rarity: 'made', voice: info.voice || 1.1, emotes: ['happy', 'giggly', 'sleepy'],
    colors: { ...standIn.colors, base: info.color || standIn.colors.base },
  };
  if (art) {
    const picture = document.createElement('canvas');
    picture.width = picture.height = 512;
    Object.assign(design, { traced: true, body: art.body, parts: [], face: art.face || null, eyes: art.eyes || null, picture });
    if (art.canvas) picture.getContext('2d').drawImage(art.canvas, 0, 0);
    else {
      const image = new Image();
      image.onload = () => { picture.getContext('2d').drawImage(image, 0, 0); picture.changed = true; };
      image.src = art.picture;
    }
  }
  made.set(info.id, design);
  return design;
}

// Squishies for the mini games: the built-in ones, plus the ones you made.
export const playDesigns = () => [...designs, ...madeDesigns().filter((d) => d.picture)];
