// Families and squishy designs.
//
// The ones in this file are PLACEHOLDER ART: simple shapes drawn in code. The Doodle Pals
// are real hand-made drawings, and they're in drawings.js.
//
// Design ids are PERMANENT. Never rename or reuse one: saved collections and
// trades will depend on them. Names and colours are free to change.
//
// Shapes use a small grid: x goes from -1 (left) to 1 (right), and y goes from
// -1 (top) to 1 (the shelf). Points are joined with smooth curves.

import { drawings } from './drawings.js';

export const families = {
  doodles: { name: 'Doodle Pals', texture: 'marshmallow' },
  blobs: { name: 'Wobbly Blobs', texture: 'gooey' },
  kitties: { name: 'Chill Kitties', texture: 'foam' },
  doggos: { name: 'Disco Doggos', texture: 'jelly' },
  bergs: { name: 'Frosty Bergs', texture: 'gel' },
  fluffs: { name: 'Fluffernubs', texture: 'fluff' },
  saurs: { name: 'Squishosaurs', texture: 'gummy' },
  cakes: { name: 'Cake Puffs', texture: 'cake' },
  pillows: { name: 'Mellow Pillows', texture: 'marshmallow' },
};

// ---- helpers for drawing shapes ----

const flip = (pts) => pts.map(([x, y]) => [-x, y]);
// Give the right-hand half from top to bottom, and this adds the left half.
const both = (half) => [...half, ...flip(half.filter(([x]) => x !== 0)).reverse()];
// A rounded blob from `top` down to the shelf. Bigger `square` = boxier.
const blob = (wide, top, square = 2.5, bottom = 1) => Array.from({ length: 20 }, (_, i) => {
  const a = (i / 20) * Math.PI * 2 - Math.PI / 2;
  const bend = (n) => Math.sign(n) * Math.abs(n) ** (2 / square);
  return [bend(Math.cos(a)) * wide, (top + bottom) / 2 + bend(Math.sin(a)) * ((bottom - top) / 2)];
});
// A round shape with bumps all the way round.
const bumpy = (r, y, bumps, deep) => Array.from({ length: bumps * 4 }, (_, i) => {
  const a = (i / (bumps * 4)) * Math.PI * 2 - Math.PI / 2;
  const k = r + deep * Math.cos(a * bumps);
  return [Math.cos(a) * k, y + Math.sin(a) * k];
});
const dot = (x, y, rx, ry, fill) => ({ kind: 'dot', layer: 'in', x, y, rx, ry, fill });
const line = (pts, stroke, width) => ({ kind: 'line', layer: 'in', pts, stroke, width });
const inside = (pts, fill) => ({ kind: 'shape', layer: 'in', pts, fill });
const front = (pts, fill, plain) => ({ kind: 'shape', layer: 'front', pts, fill, plain });
const behind = (pts, fill) => ({ kind: 'shape', layer: 'back', pts, fill });
const pair = (make, pts, ...rest) => [make(pts, ...rest), make(flip(pts), ...rest)];

const originals = [
  {
    id: 'blobs-01-a',
    family: 'blobs',
    name: 'Gloop',
    rarity: 'common',
    placeholder: true,
    emotes: ['giggly', 'happy'],
    voice: 0.85,
    colors: { base: '#4fd6a8', accent: '#b9f7dc', detail: '#25a97f' },
    face: { y: 0.18, gap: 0.33, size: 1.08, mouth: 'smile' },
    body: [[0.08, -0.86], [0.24, -0.72], [0.52, -0.62], [0.8, -0.32], [0.9, 0.12], [0.92, 0.5], [1.08, 0.8], [0.92, 0.99], [0.45, 1], [0, 1], [-0.45, 1], [-0.94, 0.99], [-1.08, 0.78], [-0.92, 0.48], [-0.9, 0.1], [-0.8, -0.32], [-0.52, -0.6], [-0.2, -0.7], [-0.06, -0.8]],
    parts: [
      { kind: 'dot', layer: 'in', x: -0.62, y: 0.62, rx: 0.13, ry: 0.13, fill: 'accent' },
      { kind: 'dot', layer: 'in', x: -0.42, y: 0.8, rx: 0.07, ry: 0.07, fill: 'accent' },
      { kind: 'dot', layer: 'in', x: 0.66, y: 0.7, rx: 0.1, ry: 0.1, fill: 'accent' },
      { kind: 'dot', layer: 'in', x: 0.48, y: -0.3, rx: 0.08, ry: 0.08, fill: 'accent' },
      { kind: 'dot', layer: 'in', x: 0.3, y: -0.5, rx: 0.05, ry: 0.05, fill: 'accent' },
    ],
  },
  {
    id: 'kitties-01-a',
    family: 'kitties',
    name: 'Snoozle',
    rarity: 'common',
    placeholder: true,
    emotes: ['sleepy', 'happy'],
    voice: 1.25,
    colors: { base: '#ffb25e', accent: '#fff0d6', detail: '#e07f2c', pink: '#ff94a8' },
    face: { y: 0.0, gap: 0.36, size: 1, mouth: 'cat' },
    body: [[0, -0.66], [0.32, -0.68], [0.5, -0.8], [0.72, -0.98], [0.83, -0.72], [0.88, -0.28], [0.97, 0.2], [0.98, 0.7], [0.76, 0.97], [0.36, 1], [0, 1], [-0.36, 1], [-0.76, 0.97], [-0.98, 0.7], [-0.97, 0.2], [-0.88, -0.28], [-0.83, -0.72], [-0.72, -0.98], [-0.5, -0.8], [-0.32, -0.68]],
    parts: [
      { kind: 'line', layer: 'back', pts: [[0.8, 0.82], [1.05, 0.74], [1.12, 0.44], [1.0, 0.2]], stroke: 'base', width: 0.2 },
      { kind: 'shape', layer: 'in', pts: [[-0.7, -0.8], [-0.52, -0.64], [-0.68, -0.46], [-0.76, -0.6]], fill: 'pink' },
      { kind: 'shape', layer: 'in', pts: [[0.7, -0.8], [0.52, -0.64], [0.68, -0.46], [0.76, -0.6]], fill: 'pink' },
      { kind: 'line', layer: 'in', pts: [[0, -0.7], [0, -0.42]], stroke: 'detail', width: 0.09 },
      { kind: 'line', layer: 'in', pts: [[-0.2, -0.7], [-0.17, -0.5]], stroke: 'detail', width: 0.08 },
      { kind: 'line', layer: 'in', pts: [[0.2, -0.7], [0.17, -0.5]], stroke: 'detail', width: 0.08 },
      { kind: 'dot', layer: 'in', x: 0, y: 0.92, rx: 0.5, ry: 0.36, fill: 'accent' },
      { kind: 'line', layer: 'in', pts: [[-0.98, 0.34], [-0.78, 0.36]], stroke: 'detail', width: 0.08 },
      { kind: 'line', layer: 'in', pts: [[0.98, 0.34], [0.78, 0.36]], stroke: 'detail', width: 0.08 },
      { kind: 'line', layer: 'in', pts: [[-0.99, 0.56], [-0.8, 0.56]], stroke: 'detail', width: 0.08 },
      { kind: 'line', layer: 'in', pts: [[0.99, 0.56], [0.8, 0.56]], stroke: 'detail', width: 0.08 },
    ],
  },
  {
    id: 'cakes-01-a',
    family: 'cakes',
    name: 'Puffcake',
    rarity: 'common',
    placeholder: true,
    emotes: ['happy', 'giggly', 'sleepy'],
    voice: 1.05,
    colors: { base: '#ffd89a', accent: '#ff9ec4', detail: '#e9a95c', berry: '#f2425f', leaf: '#54b95c', cream: '#fff6ec' },
    face: { y: 0.46, gap: 0.34, size: 0.98, mouth: 'smile' },
    body: [[0, -0.52], [0.5, -0.5], [0.82, -0.36], [0.93, 0], [0.94, 0.5], [0.88, 0.88], [0.6, 1], [0, 1], [-0.6, 1], [-0.88, 0.88], [-0.94, 0.5], [-0.93, 0], [-0.82, -0.36], [-0.5, -0.5]],
    parts: [
      { kind: 'shape', layer: 'in', pts: [[0, -0.7], [0.6, -0.68], [1.1, -0.4], [1.1, 0.02], [0.86, 0.2], [0.68, 0.0], [0.46, 0.02], [0.3, 0.17], [0.12, 0.02], [-0.12, 0.0], [-0.32, 0.12], [-0.5, 0.02], [-0.68, 0.24], [-0.9, 0.12], [-1.1, 0.0], [-1.1, -0.4], [-0.6, -0.68]], fill: 'accent' },
      { kind: 'line', layer: 'in', pts: [[-0.3, -0.14], [-0.2, -0.2]], stroke: 'berry', width: 0.07 },
      { kind: 'line', layer: 'in', pts: [[0.52, -0.3], [0.62, -0.24]], stroke: 'cream', width: 0.07 },
      { kind: 'line', layer: 'in', pts: [[0.26, -0.12], [0.36, -0.17]], stroke: 'leaf', width: 0.07 },
      { kind: 'line', layer: 'in', pts: [[-0.76, -0.04], [-0.7, 0.04]], stroke: 'leaf', width: 0.07 },
      { kind: 'line', layer: 'in', pts: [[0.76, -0.06], [0.82, -0.12]], stroke: 'berry', width: 0.07 },
      { kind: 'shape', layer: 'front', pts: [[0, -0.46], [0.28, -0.46], [0.36, -0.58], [0.2, -0.68], [0, -0.7], [-0.2, -0.68], [-0.36, -0.58], [-0.28, -0.46]], fill: 'cream' },
      { kind: 'shape', layer: 'front', pts: [[0, -1.06], [0.18, -1.0], [0.24, -0.84], [0.14, -0.66], [0, -0.58], [-0.14, -0.66], [-0.24, -0.84], [-0.18, -1.0]], fill: 'berry' },
      { kind: 'shape', layer: 'front', plain: true, pts: [[0, -0.95], [0.16, -0.98], [0.06, -1.06], [0.03, -1.14], [-0.03, -1.14], [-0.06, -1.06], [-0.16, -0.98]], fill: 'leaf' },
    ],
  },
  {
    id: 'blobs-02-a', family: 'blobs', name: 'Jelly Wibble', rarity: 'limited', placeholder: true, emotes: ['sleepy', 'giggly'], voice: 1.1,
    colors: { base: '#8fd3ff', accent: '#e2f5ff', detail: '#4c9fd8', pink: '#ffb0d0' },
    face: { y: 0.0, gap: 0.33, size: 1, mouth: 'smile' },
    body: both([[0, -0.84], [0.45, -0.76], [0.8, -0.44], [0.95, 0.05], [1.02, 0.42], [0.86, 0.6], [0.68, 0.46], [0.5, 0.62], [0.32, 0.48], [0.14, 0.62], [0, 0.52]]),
    parts: [
      ...[-0.62, -0.22, 0.22, 0.62].map((x, i) => ({ kind: 'line', layer: 'back', pts: [[x, 0.45], [x + 0.08, 0.66], [x - 0.06, 0.82], [x + (i % 2 ? 0.05 : -0.05), 0.95]], stroke: i % 2 ? 'pink' : 'base', width: 0.13 })),
      dot(-0.5, -0.42, 0.13, 0.09, 'accent'), dot(-0.26, -0.58, 0.06, 0.05, 'accent'), dot(0.56, -0.3, 0.09, 0.08, 'accent'),
    ],
  },
  {
    id: 'blobs-03-a', family: 'blobs', name: 'Gloopcake', rarity: 'collab', collab: 'cakes', placeholder: true, emotes: ['giggly', 'happy'], voice: 0.95,
    colors: { base: '#ff9ed8', accent: '#8ff0d2', detail: '#d768ad', berry: '#f2425f', leaf: '#54b95c', cream: '#fff6ec' },
    face: { y: 0.36, gap: 0.33, size: 1, mouth: 'smile' },
    body: both([[0, -0.66], [0.4, -0.62], [0.74, -0.36], [0.88, 0.1], [0.92, 0.5], [1.08, 0.8], [0.92, 0.99], [0.45, 1], [0, 1]]),
    parts: [
      inside([[0, -0.9], [0.8, -0.8], [1.1, -0.2], [0.98, 0.16], [0.78, 0.04], [0.6, -0.08], [0.42, 0.12], [0.24, 0], [0, -0.06], [-0.24, 0.1], [-0.44, -0.04], [-0.64, 0.16], [-0.86, 0.04], [-1.1, 0], [-1.1, -0.4], [-0.8, -0.8]], 'accent'),
      line([[-0.4, -0.3], [-0.3, -0.36]], 'berry', 0.07), line([[0.44, -0.34], [0.52, -0.26]], 'cream', 0.07), line([[0.12, -0.24], [0.2, -0.3]], 'detail', 0.07),
      front([[0, -0.6], [0.28, -0.6], [0.36, -0.72], [0.2, -0.82], [0, -0.84], [-0.2, -0.82], [-0.36, -0.72], [-0.28, -0.6]], 'cream'),
      front([[0, -1.2], [0.18, -1.14], [0.22, -0.96], [0.12, -0.8], [0, -0.76], [-0.12, -0.8], [-0.22, -0.96], [-0.18, -1.14]], 'berry'),
    ],
  },
  {
    id: 'kitties-02-a', family: 'kitties', name: 'Loaf Cat', rarity: 'rare', placeholder: true, emotes: ['sleepy', 'happy'], voice: 1.05, secret: 'cold',
    colors: { base: '#fff3e2', accent: '#8b7f94', detail: '#c9b79f', pink: '#ff94a8' },
    face: { y: 0.24, gap: 0.34, size: 0.96, mouth: 'cat' },
    body: both([[0, -0.36], [0.3, -0.38], [0.46, -0.54], [0.64, -0.78], [0.76, -0.46], [0.96, -0.1], [1.12, 0.36], [1.1, 0.84], [0.8, 1], [0, 1]]),
    parts: [
      ...pair(inside, [[0.62, -0.62], [0.5, -0.44], [0.62, -0.32], [0.7, -0.44]], 'pink'),
      inside([[0.2, -0.5], [0.8, -0.9], [1.3, 0], [0.9, 0.16], [0.56, 0.02], [0.3, -0.12]], 'accent'),
      line([[-0.42, 1], [-0.44, 0.84], [-0.28, 0.76], [-0.14, 0.84], [-0.14, 1]], 'detail', 0.05), line([[0.42, 1], [0.44, 0.84], [0.28, 0.76], [0.14, 0.84], [0.14, 1]], 'detail', 0.05),
    ],
  },
  {
    id: 'cakes-02-a', family: 'cakes', name: 'Dozy Donut', rarity: 'common', placeholder: true, emotes: ['sleepy', 'giggly'], voice: 0.9,
    colors: { base: '#e8b06c', accent: '#b69cff', detail: '#b97f3f', berry: '#ff5c7f', leaf: '#7be0a4', cream: '#fff6ec' },
    face: { y: 0.3, gap: 0.36, size: 0.96, mouth: 'smile' },
    body: blob(1, -0.74, 2.3),
    parts: [
      inside(bumpy(0.84, 0.08, 9, 0.045), 'accent'),
      dot(0, -0.22, 0.2, 0.15, 'detail'), dot(0, -0.19, 0.15, 0.1, 'cream'),
      ...[[-0.5, -0.3, 'berry'], [0.46, -0.36, 'leaf'], [-0.2, -0.52, 'cream'], [0.24, -0.56, 'berry'], [0.68, 0, 'cream'], [-0.7, 0.04, 'leaf'], [0.1, 0.8, 'berry'], [-0.34, 0.74, 'cream'], [0.5, 0.68, 'leaf']].map(([x, y, c]) => line([[x - 0.05, y], [x + 0.05, y + 0.05]], c, 0.07)),
    ],
  },
  {
    id: 'cakes-03-a', family: 'cakes', name: 'Dumplo', rarity: 'rare', placeholder: true, emotes: ['happy', 'sleepy'], voice: 1.15, secret: 'hot',
    colors: { base: '#fff4df', accent: '#ffffff', detail: '#d9b98a', pink: '#ffd0c0' },
    face: { y: 0.36, gap: 0.32, size: 1, mouth: 'smile' },
    body: both([[0, -0.78], [0.14, -0.72], [0.2, -0.54], [0.5, -0.4], [0.86, 0], [1.02, 0.48], [0.94, 0.88], [0.6, 1], [0, 1]]),
    parts: [
      ...[-0.5, -0.26, 0, 0.26, 0.5].map((x) => line([[x * 0.25, -0.62], [x * 0.7, -0.36], [x * 1.25, -0.06]], 'detail', 0.05)),
      dot(0, 1, 0.8, 0.16, 'pink'),
    ],
  },
  {
    id: 'doggos-01-a', family: 'doggos', name: 'Boogie', rarity: 'common', placeholder: true, emotes: ['happy', 'giggly'], voice: 0.95,
    colors: { base: '#f0c48a', accent: '#a8683c', detail: '#b98246', cream: '#fff4e2', nose: '#3a2a3c', collar: '#ff5c93', star: '#ffd02e' },
    face: { y: -0.08, gap: 0.36, size: 1, mouth: 'smile' },
    body: blob(0.92, -0.74, 2.7),
    parts: [
      dot(0.4, -0.1, 0.28, 0.32, 'accent'), dot(0, 0.24, 0.36, 0.27, 'cream'), dot(0, 0.0, 0.1, 0.07, 'nose'),
      line([[-1, 0.62], [0, 0.72], [1, 0.62]], 'collar', 0.15), dot(-0.5, 0.68, 0.05, 0.05, 'star'), dot(0, 0.72, 0.08, 0.08, 'star'), dot(0.5, 0.68, 0.05, 0.05, 'star'),
      ...pair(front, [[0.56, -0.7], [0.88, -0.7], [1.14, -0.3], [1.14, 0.16], [0.94, 0.28], [0.8, 0], [0.72, -0.36]], 'accent'),
    ],
  },
  {
    id: 'doggos-02-a', family: 'doggos', name: 'Corgi Pop', rarity: 'common', placeholder: true, emotes: ['giggly', 'happy'], voice: 1.2,
    colors: { base: '#ff9f4a', accent: '#fff4e2', detail: '#cc6d1f', pink: '#ffb6b6', nose: '#3a2a3c' },
    face: { y: -0.02, gap: 0.36, size: 1, mouth: 'smile' },
    body: both([[0, -0.6], [0.28, -0.62], [0.44, -0.84], [0.66, -1.14], [0.82, -0.8], [0.88, -0.3], [0.98, 0.2], [1, 0.72], [0.74, 0.98], [0, 1]]),
    parts: [
      ...pair(inside, [[0.64, -0.96], [0.5, -0.7], [0.64, -0.5], [0.74, -0.72]], 'pink'),
      inside(both([[0, -0.7], [0.09, -0.4], [0.12, -0.04], [0.42, 0.2], [0.56, 0.62], [0.5, 1.1], [0, 1.1]]), 'accent'),
      dot(0, 0.07, 0.1, 0.07, 'nose'),
    ],
  },
  {
    id: 'bergs-01-a', family: 'bergs', name: 'Brrg', rarity: 'common', placeholder: true, emotes: ['happy', 'sleepy'], voice: 1.3,
    colors: { base: '#a5e4f7', accent: '#ffffff', detail: '#5fb4d4', shine: '#d3f4ff' },
    face: { y: 0.28, gap: 0.34, size: 1, mouth: 'smile' },
    body: [[0.02, -1], [0.26, -0.72], [0.44, -0.8], [0.7, -0.36], [0.92, 0.1], [1.02, 0.62], [0.92, 0.96], [0.4, 1], [-0.4, 1], [-0.92, 0.96], [-1.04, 0.56], [-0.88, 0.04], [-0.64, -0.3], [-0.4, -0.52], [-0.2, -0.82]],
    parts: [
      inside([[0.02, -1.1], [0.4, -0.95], [0.9, -0.3], [0.8, -0.06], [0.6, -0.2], [0.44, -0.04], [0.26, -0.24], [0.06, -0.06], [-0.16, -0.26], [-0.38, -0.02], [-0.6, -0.16], [-0.9, -0.1], [-0.5, -0.7]], 'accent'),
      line([[0.6, 0.5], [0.78, 0.8]], 'shine', 0.08), line([[-0.74, 0.46], [-0.6, 0.72]], 'shine', 0.08), line([[-0.2, 0.86], [0.12, 0.86]], 'shine', 0.07),
    ],
  },
  {
    id: 'bergs-02-a', family: 'bergs', name: 'Waddle', rarity: 'limited', placeholder: true, emotes: ['giggly', 'happy'], voice: 1.35,
    colors: { base: '#4d6cb8', accent: '#ffffff', detail: '#2f4784', beak: '#ffb02e', scarf: '#ff5c6e' },
    face: { y: -0.14, gap: 0.28, size: 0.94, mouth: 'tiny' },
    body: blob(0.84, -0.94, 2.5),
    parts: [
      dot(-0.27, -0.16, 0.36, 0.38, 'accent'), dot(0.27, -0.16, 0.36, 0.38, 'accent'), dot(0, 0.62, 0.6, 0.56, 'accent'),
      line([[-0.95, 0.24], [0, 0.4], [0.95, 0.24]], 'scarf', 0.2),
      ...pair(front, [[0.76, 0], [1.02, 0.24], [1.14, 0.6], [1, 0.68], [0.78, 0.46]], 'base'),
      ...pair(front, [[0.14, 0.94], [0.36, 0.84], [0.58, 0.94], [0.56, 1.02], [0.16, 1.02]], 'beak'),
      front([[-0.12, 0.0], [0, -0.06], [0.12, 0.0], [0, 0.1]], 'beak'),
    ],
  },
  {
    id: 'fluffs-01-a', family: 'fluffs', name: 'Fuzzle', rarity: 'common', placeholder: true, emotes: ['giggly', 'sleepy'], voice: 1.5,
    colors: { base: '#ffc9ec', accent: '#fff0fa', detail: '#e58bc4' },
    face: { y: 0.1, gap: 0.32, size: 1.1, mouth: 'cat' },
    body: bumpy(0.92, 0.06, 13, 0.06),
    parts: [
      dot(0, 0.78, 0.46, 0.34, 'accent'),
      ...[[-0.5, -0.46], [0.1, -0.6], [0.56, -0.36], [-0.68, 0.46], [0.66, 0.5]].map(([x, y]) => line([[x - 0.08, y], [x, y + 0.08], [x + 0.08, y]], 'detail', 0.045)),
    ],
  },
  {
    id: 'fluffs-02-a', family: 'fluffs', name: 'Bunbun', rarity: 'limited', placeholder: true, emotes: ['happy', 'giggly'], voice: 1.45,
    colors: { base: '#ffffff', accent: '#ffe3ee', detail: '#d6c6da', pink: '#ffaccb' },
    face: { y: 0.24, gap: 0.32, size: 1.05, mouth: 'cat' },
    body: bumpy(0.78, 0.2, 12, 0.05).map(([x, y]) => [x * 1.14, y]),
    parts: [
      dot(0, 0.92, 0.5, 0.3, 'accent'),
      ...pair(front, [[0.16, -0.42], [0.14, -0.9], [0.3, -1.34], [0.5, -1.36], [0.58, -0.95], [0.5, -0.36], [0.34, -0.32]], 'base'),
      ...pair(front, [[0.28, -0.6], [0.28, -0.94], [0.36, -1.18], [0.45, -1.1], [0.44, -0.72], [0.38, -0.54]], 'pink', true),
    ],
  },
  {
    id: 'saurs-01-a', family: 'saurs', name: 'Rawry', rarity: 'common', placeholder: true, emotes: ['giggly', 'happy'], voice: 0.75,
    colors: { base: '#8edb6e', accent: '#f3ffd0', detail: '#4fa53a', spike: '#ff9b3d' },
    face: { y: 0.0, gap: 0.36, size: 1, mouth: 'smile' },
    body: both([[0, -0.76], [0.5, -0.7], [0.8, -0.36], [0.84, 0.06], [0.94, 0.5], [0.96, 0.86], [0.7, 1], [0, 1]]),
    parts: [
      { kind: 'line', layer: 'back', pts: [[0.7, 0.84], [1.04, 0.86], [1.22, 0.62], [1.2, 0.4]], stroke: 'base', width: 0.24 },
      behind([[-0.66, -0.44], [-0.72, -0.86], [-0.36, -0.68]], 'spike'), behind([[-0.24, -0.66], [0, -1.12], [0.24, -0.66]], 'spike'), behind([[0.36, -0.68], [0.72, -0.86], [0.66, -0.44]], 'spike'),
      dot(0, 0.86, 0.5, 0.42, 'accent'), dot(-0.56, -0.38, 0.09, 0.08, 'detail'), dot(0.62, -0.26, 0.07, 0.06, 'detail'), dot(0.74, 0.44, 0.09, 0.08, 'detail'), dot(-0.76, 0.5, 0.08, 0.07, 'detail'),
    ],
  },
  {
    id: 'saurs-02-a', family: 'saurs', name: 'Tri-Tops', rarity: 'limited', placeholder: true, emotes: ['happy', 'sleepy'], voice: 0.7,
    colors: { base: '#7ec8d8', accent: '#ffcf7a', detail: '#3f8fa3', horn: '#fff6e0' },
    face: { y: 0.2, gap: 0.4, size: 1, mouth: 'smile' },
    body: blob(0.86, -0.4, 2.6),
    parts: [
      behind(bumpy(0.98, -0.16, 11, 0.06), 'accent'),
      ...pair(front, [[0.26, -0.3], [0.38, -0.82], [0.54, -0.26]], 'horn'),
      front([[-0.1, 0.22], [0, 0.0], [0.1, 0.22]], 'horn'),
      dot(-0.62, 0.62, 0.1, 0.08, 'detail'), dot(0.6, 0.7, 0.08, 0.07, 'detail'),
    ],
  },
  {
    id: 'pillows-01-a', family: 'pillows', name: 'Napkin', rarity: 'common', placeholder: true, emotes: ['sleepy', 'happy'], voice: 0.8,
    colors: { base: '#c9b8ff', accent: '#f0eaff', detail: '#8d78d8' },
    face: { y: 0.18, gap: 0.34, size: 1.05, mouth: 'smile' },
    body: both([[0, -0.52], [0.55, -0.56], [0.9, -0.74], [1.04, -0.6], [0.92, -0.2], [0.9, 0.4], [1.04, 0.86], [0.9, 1], [0.5, 0.94], [0, 0.96]]),
    parts: [
      ...[-0.36, 0.62, 0.82].map((y) => line([[-1.1, y], [1.1, y]], 'accent', 0.08)),
      ...pair(line, [[0.7, -0.46], [0.86, -0.6]], 'detail', 0.05),
    ],
  },
  {
    id: 'pillows-02-a', family: 'pillows', name: 'Starnap', rarity: 'limited', placeholder: true, emotes: ['sleepy', 'giggly'], voice: 1.2,
    colors: { base: '#ffe066', accent: '#fff6c9', detail: '#d9a520' },
    face: { y: 0.16, gap: 0.3, size: 0.98, mouth: 'smile' },
    body: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.68 : 1.16; return [Math.cos(a) * r, 0.1 + Math.sin(a) * r * 0.97]; }),
    parts: [dot(0, -0.62, 0.1, 0.1, 'accent'), dot(-0.72, -0.12, 0.07, 0.07, 'accent'), dot(0.72, -0.12, 0.07, 0.07, 'accent'), dot(-0.46, 0.74, 0.07, 0.07, 'accent'), dot(0.46, 0.74, 0.07, 0.07, 'accent')],
  },
  {
    // The soccer squishy, by special request.
    id: 'pillows-03-a', family: 'pillows', name: 'Kicky', rarity: 'rare', placeholder: true, emotes: ['giggly', 'happy'], voice: 1.0,
    colors: { base: '#ffffff', accent: '#352b45', detail: '#9b91ab' },
    face: { y: 0.1, gap: 0.3, size: 1, mouth: 'smile' },
    body: blob(0.96, -0.9, 2.05),
    parts: [
      ...[[0, -0.86], [0.92, -0.22], [0.6, 0.86], [-0.6, 0.86], [-0.92, -0.22]].flatMap(([x, y]) => [
        line([[x * 0.5, 0.05 + (y - 0.05) * 0.5], [x * 0.8, 0.05 + (y - 0.05) * 0.8]], 'detail', 0.05),
        inside(Array.from({ length: 5 }, (_, i) => { const a = Math.atan2(y - 0.05, x) + (i * Math.PI * 2) / 5; return [x + Math.cos(a) * 0.29, y + Math.sin(a) * 0.29]; }), 'accent'),
      ]),
    ],
  },
  {
    id: 'pillows-04-a', family: 'pillows', name: 'Cat Nap', rarity: 'collab', collab: 'kitties', placeholder: true, emotes: ['sleepy', 'happy'], voice: 1.2,
    colors: { base: '#ff9d7a', accent: '#ffe6d6', detail: '#d2603a', pink: '#ffd0d8' },
    face: { y: 0.18, gap: 0.34, size: 1, mouth: 'cat' },
    body: both([[0, -0.5], [0.34, -0.52], [0.6, -0.84], [0.92, -1.06], [1.02, -0.6], [0.92, -0.1], [0.9, 0.4], [1.04, 0.86], [0.9, 1], [0.5, 0.94], [0, 0.96]]),
    parts: [
      ...pair(inside, [[0.84, -0.88], [0.6, -0.6], [0.78, -0.46], [0.92, -0.62]], 'pink'),
      line([[0, -0.6], [0, -0.3]], 'detail', 0.08), line([[-0.2, -0.6], [-0.18, -0.36]], 'detail', 0.07), line([[0.2, -0.6], [0.18, -0.36]], 'detail', 0.07),
      line([[-1.1, 0.72], [1.1, 0.72]], 'accent', 0.1), line([[-1.1, 0.88], [1.1, 0.88]], 'accent', 0.06),
    ],
  },
];

// More colours of the same design. Each one is its own design with its own permanent id.
const recolours = [
  { id: 'blobs-01-b', of: 'blobs-01-a', name: 'Grape Gloop', colors: { base: '#a986ff', accent: '#ddd0ff', detail: '#7450d8' } },
  { id: 'blobs-01-c', of: 'blobs-01-a', name: 'Berry Gloop', rarity: 'rare', secret: 'cold', colors: { base: '#ff7fae', accent: '#ffd0e0', detail: '#d94a80' } },
  { id: 'kitties-01-b', of: 'kitties-01-a', name: 'Misty Snoozle', colors: { base: '#9db7d9', accent: '#eef5ff', detail: '#64809f' } },
  { id: 'kitties-01-c', of: 'kitties-01-a', name: 'Midnight Snoozle', rarity: 'rare', colors: { base: '#76699c', accent: '#d8cdf2', detail: '#4a3f70' } },
  { id: 'cakes-01-b', of: 'cakes-01-a', name: 'Choccy Puffcake', colors: { base: '#c98a5b', accent: '#7a4a35', detail: '#94592f' } },
  { id: 'cakes-01-c', of: 'cakes-01-a', name: 'Minty Puffcake', rarity: 'rare', colors: { base: '#fff0b8', accent: '#7fdcc4', detail: '#dcb95a' } },
  { id: 'kitties-02-b', of: 'kitties-02-a', name: 'Golden Loaf', rarity: 'soldout', colors: { base: '#ffd766', accent: '#fff2b8', detail: '#c9962a' } },
  { id: 'doggos-01-b', of: 'doggos-01-a', name: 'Cocoa Boogie', colors: { base: '#b07a52', accent: '#6b432b', detail: '#7d5232', collar: '#3fc1ff' } },
  { id: 'doggos-01-c', of: 'doggos-01-a', name: 'Disco Boogie', rarity: 'rare', secret: 'hot', colors: { base: '#d9c9ff', accent: '#8a5cf0', detail: '#7a52cf', collar: '#54d6a8' } },
  { id: 'doggos-02-b', of: 'doggos-02-a', name: 'Frosty Corgi', rarity: 'limited', colors: { base: '#8fc7e8', detail: '#4f92ba' } },
  { id: 'bergs-01-b', of: 'bergs-01-a', name: 'Minty Brrg', colors: { base: '#a8f0cf', detail: '#58bd92', shine: '#dbfff0' } },
  { id: 'bergs-01-c', of: 'bergs-01-a', name: 'Sunset Brrg', rarity: 'rare', secret: 'cold', colors: { base: '#ffb09a', detail: '#e0745a', shine: '#ffe0d6' } },
  { id: 'bergs-02-b', of: 'bergs-02-a', name: 'Royal Waddle', rarity: 'soldout', colors: { base: '#8a4fd0', detail: '#5b2f95', scarf: '#ffd02e' } },
  { id: 'fluffs-01-b', of: 'fluffs-01-a', name: 'Lemon Fuzzle', colors: { base: '#fff09a', accent: '#fffbe0', detail: '#d9b93a' } },
  { id: 'fluffs-01-c', of: 'fluffs-01-a', name: 'Storm Fuzzle', rarity: 'rare', secret: 'cold', colors: { base: '#a9b4d9', accent: '#e6ebff', detail: '#6b78a8' } },
  { id: 'fluffs-02-b', of: 'fluffs-02-a', name: 'Moon Bunbun', rarity: 'soldout', colors: { base: '#8a87d6', accent: '#c3c0f5', detail: '#5a57a3', pink: '#ffe27a' } },
  { id: 'saurs-01-b', of: 'saurs-01-a', name: 'Berry Rawry', colors: { base: '#ff8fb0', accent: '#ffe6ee', detail: '#d4557c', spike: '#8a5cf0' } },
  { id: 'saurs-01-c', of: 'saurs-01-a', name: 'Lava Rawry', rarity: 'rare', secret: 'hot', colors: { base: '#967c9c', accent: '#ffb347', detail: '#5f4a66', spike: '#ff4f3a' } },
  { id: 'saurs-02-b', of: 'saurs-02-a', name: 'Ice-Tops', rarity: 'collab', collab: 'bergs', colors: { base: '#c9f3ff', accent: '#7ac7f0', detail: '#6fb0cf', horn: '#ffffff' } },
  { id: 'pillows-01-b', of: 'pillows-01-a', name: 'Minty Napkin', colors: { base: '#a8ecd2', accent: '#e6fff6', detail: '#58b896' } },
];

export const designs = [
  ...originals,
  ...recolours.map(({ of, colors, ...rest }) => {
    const first = originals.find((d) => d.id === of);
    return { ...first, ...rest, colors: { ...first.colors, ...colors } };
  }),
  ...drawings,
];

// Squish faces. `bits` are the little things that float up.
export const emotes = {
  happy: { eyes: 'arc', mouth: 'laugh', bits: 'heart', voice: 'happy' },
  sleepy: { eyes: 'shut', mouth: 'tiny', bits: 'zed', voice: 'sleepy' },
  giggly: { eyes: 'squint', mouth: 'laugh', bits: 'spark', voice: 'giggle', shake: 0.022 },
};
