// Squishies made from real drawings, by hand, on paper. Shared with the family's OK.
//
// Each picture is art/<file>.webp, and its outline and eyes are in cutouts.js.
// Ids are PERMANENT, like the ones in squishies.js. Names and everything else are easy to change.
import { cutouts } from './cutouts.js';

const list = [
  { id: 'doodles-01-a', file: 'pig', name: 'Piggle', rarity: 'common', texture: 'marshmallow', voice: 0.95, emotes: ['happy', 'giggly'] },
  { id: 'doodles-02-a', file: 'frog', name: 'Ribbit', rarity: 'common', texture: 'gooey', voice: 0.7, emotes: ['giggly', 'happy'] },
  { id: 'doodles-03-a', file: 'chick', name: 'Peep', rarity: 'common', texture: 'fluff', voice: 1.6, emotes: ['giggly', 'happy'] },
  { id: 'doodles-04-a', file: 'bunny', name: 'Flopsy', rarity: 'common', texture: 'fluff', voice: 1.4, emotes: ['happy', 'sleepy'] },
  { id: 'doodles-05-a', file: 'cat', name: 'Swish', rarity: 'common', texture: 'foam', voice: 1.25, emotes: ['sleepy', 'happy'] },
  { id: 'doodles-06-a', file: 'dog', name: 'Woofles', rarity: 'common', texture: 'jelly', voice: 0.9, emotes: ['happy', 'giggly'] },
  { id: 'doodles-07-a', file: 'panda', name: 'Bamboo', rarity: 'common', texture: 'marshmallow', voice: 0.8, emotes: ['sleepy', 'happy'] },
  { id: 'doodles-08-a', file: 'cow', name: 'Moo-Moo', rarity: 'common', texture: 'gummy', voice: 0.65, emotes: ['happy', 'sleepy'] },
  { id: 'doodles-09-a', file: 'flower', name: 'Sunny', rarity: 'common', texture: 'jelly', voice: 1.5, emotes: ['giggly', 'happy'], color: '#ffc845' },
  { id: 'doodles-10-a', file: 'mouse', name: 'Pizza Mouse', rarity: 'rare', texture: 'gooey', voice: 1.55, emotes: ['giggly', 'happy'] },
  { id: 'doodles-11-a', file: 'penguin', name: 'Flaps', rarity: 'rare', texture: 'gel', voice: 1.3, emotes: ['happy', 'giggly'] },
  { id: 'doodles-12-a', file: 'swan', name: 'Swoosh', rarity: 'rare', texture: 'fluff', voice: 1.1, emotes: ['sleepy', 'happy'] },
  { id: 'doodles-13-a', file: 'stripes', name: 'Stripy Bear', rarity: 'rare', texture: 'foam', voice: 0.75, emotes: ['happy', 'sleepy'] },
  { id: 'doodles-14-a', file: 'sloth', name: 'Slow Mo', rarity: 'limited', texture: 'marshmallow', voice: 0.6, emotes: ['sleepy', 'happy'] },
  { id: 'doodles-15-a', file: 'bat', name: 'Night Wing', rarity: 'limited', texture: 'foam', voice: 1.35, emotes: ['sleepy', 'giggly'] },
  { id: 'doodles-16-a', file: 'duck', name: 'Sir Quacks', rarity: 'rare', texture: 'marshmallow', voice: 1.2, emotes: ['happy', 'giggly'], color: '#fbf6b4' },
  { id: 'doodles-17-a', file: 'robot', name: 'Robot AK76', rarity: 'rare', texture: 'gummy', voice: 0.55, emotes: ['happy', 'giggly'], color: '#3f86cc' },
];

// Waits for the pictures, but never holds the game up for long.
const opening = [];
export const drawingsReady = () => Promise.race([Promise.all(opening), new Promise((r) => { setTimeout(r, 5000); })]);

function open(file) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const image = new Image();
  opening.push(new Promise((done) => {
    image.onload = () => { canvas.getContext('2d').drawImage(image, 0, 0); canvas.changed = true; done(); };
    image.onerror = done;
  }));
  image.src = new URL(`../../art/${file}.webp`, import.meta.url).href;
  return canvas;
}

export const drawings = list.map(({ file, color, ...rest }) => ({
  ...rest, family: 'doodles', traced: true, parts: [], face: null, ...cutouts[file],
  colors: { base: color || '#ffffff', detail: '#6b5a80' }, picture: open(file),
}));
