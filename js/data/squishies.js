// Families and squishy designs.
//
// PLACEHOLDER ART: these squishies are simple shapes drawn in code. They are
// stand-ins until there are real hand-made drawings to use.
//
// Design ids are PERMANENT. Never rename or reuse one: saved collections and
// trades will depend on them. Names and colours are free to change.
//
// Shapes use a small grid: x goes from -1 (left) to 1 (right), and y goes from
// -1 (top) to 1 (the shelf). Points are joined with smooth curves.

export const families = {
  blobs: { name: 'Wobbly Blobs', texture: 'gooey' },
  kitties: { name: 'Chill Kitties', texture: 'foam' },
  doggos: { name: 'Disco Doggos', texture: 'foam' },
  bergs: { name: 'Frosty Bergs', texture: 'gooey' },
  fluffs: { name: 'Fluffernubs', texture: 'marshmallow' },
  saurs: { name: 'Squishosaurs', texture: 'foam' },
  cakes: { name: 'Cake Puffs', texture: 'marshmallow' },
  pillows: { name: 'Mellow Pillows', texture: 'marshmallow' },
};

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
];

// More colours of the same design. Each one is its own design with its own permanent id.
const recolours = [
  { id: 'blobs-01-b', of: 'blobs-01-a', name: 'Grape Gloop', colors: { base: '#a986ff', accent: '#ddd0ff', detail: '#7450d8' } },
  { id: 'blobs-01-c', of: 'blobs-01-a', name: 'Berry Gloop', rarity: 'rare', colors: { base: '#ff7fae', accent: '#ffd0e0', detail: '#d94a80' } },
  { id: 'kitties-01-b', of: 'kitties-01-a', name: 'Misty Snoozle', colors: { base: '#9db7d9', accent: '#eef5ff', detail: '#64809f' } },
  { id: 'kitties-01-c', of: 'kitties-01-a', name: 'Midnight Snoozle', rarity: 'rare', colors: { base: '#76699c', accent: '#d8cdf2', detail: '#4a3f70' } },
  { id: 'cakes-01-b', of: 'cakes-01-a', name: 'Choccy Puffcake', colors: { base: '#c98a5b', accent: '#7a4a35', detail: '#94592f' } },
  { id: 'cakes-01-c', of: 'cakes-01-a', name: 'Minty Puffcake', rarity: 'rare', colors: { base: '#fff0b8', accent: '#7fdcc4', detail: '#dcb95a' } },
];

export const designs = [
  ...originals,
  ...recolours.map(({ of, colors, ...rest }) => {
    const first = originals.find((d) => d.id === of);
    return { ...first, ...rest, colors: { ...first.colors, ...colors } };
  }),
];

// Squish faces. `bits` are the little things that float up.
export const emotes = {
  happy: { eyes: 'arc', mouth: 'laugh', bits: 'heart', voice: 'happy' },
  sleepy: { eyes: 'shut', mouth: 'tiny', bits: 'zed', voice: 'sleepy' },
  giggly: { eyes: 'squint', mouth: 'laugh', bits: 'spark', voice: 'giggle', shake: 0.022 },
};
