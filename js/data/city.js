// The city map. Everything sits on a grid of 60-unit squares, so keep numbers in multiples of 60.
//
// To add a place, add a line to `places`. `go` is the screen it opens, and anything
// after that is passed along. A place with no `go` shows "Opening soon!".
// `look` draws something other than a building: 'trader' or 'bush'.

export const CELL = 60;
export const city = { w: 2400, h: 2520 };

export const roads = [
  { x: 600, y: 0, w: 180, h: 2520 },
  { x: 1560, y: 0, w: 180, h: 2520 },
  { x: 0, y: 660, w: 2400, h: 180 },
  { x: 0, y: 1500, w: 2400, h: 180 },
  { x: 0, y: 2280, w: 2400, h: 180 },
];

// (x, y) is the bottom-left corner of the building, where the door faces you.
export const places = [
  { id: 'wash', name: 'Squishy Wash', icon: 'wash', x: 120, y: 600, w: 360, h: 300, wall: '#c9f2d3', roof: '#54b95c', go: ['wash'] },
  { id: 'mega', name: 'Mega Squish Mart', icon: 'store', x: 900, y: 600, w: 540, h: 360, wall: '#d6ecff', roof: '#3f7dd9', go: ['store', 'mega'] },
  { id: 'factory', name: 'Squishy Factory', icon: 'factory', x: 1860, y: 600, w: 420, h: 300, wall: '#e6dff5', roof: '#8a5cf0', go: ['factory'] },
  { id: 'corner', name: 'The Corner Squish', icon: 'store', x: 180, y: 1440, w: 300, h: 240, wall: '#ffe0ea', roof: '#ff6b98', go: ['store', 'corner'] },
  { id: 'arcade', name: 'The Arcade', icon: 'claw', x: 1860, y: 1440, w: 420, h: 300, wall: '#fff0b8', roof: '#f2425f', go: ['arcade'] },
  { id: 'home', name: 'My Home', icon: 'house', x: 180, y: 2220, w: 300, h: 240, wall: '#fff6e0', roof: '#ff8a3c', go: ['home'] },
  { id: 'art', name: 'Art Studio', icon: 'paint', x: 840, y: 2220, w: 300, h: 300, wall: '#efe6ff', roof: '#8a5cf0', go: ['paint'] },
  { id: 'room', name: 'The Squish Room', icon: 'room', x: 1200, y: 2220, w: 300, h: 300, wall: '#ffe0f0', roof: '#ff5c93', go: ['room'] },
  { id: 'manor', name: 'Plumpington Manor', icon: 'star', x: 1860, y: 2220, w: 420, h: 360, wall: '#f3e2c4', roof: '#5b3a7a', go: ['trade', 'reginald'] },
  { id: 'park', name: 'The Park', icon: 'swap', x: 900, y: 1200, w: 180, h: 120, look: 'trader', trader: 'kid', go: ['trade', 'kid'] },
  // Shh! This one only shows its sign once you've been in.
  { id: 'secret', name: 'The Secret Store', icon: 'star', x: 180, y: 1080, w: 240, h: 150, look: 'bush', wall: '#4a3f70', roof: '#5b2f95', go: ['store', 'secret'] },
];

export const park = { x: 840, y: 900, w: 660, h: 540, pond: { x: 1260, y: 1080, rx: 150, ry: 90 } };

// Ways to get around. Speeds are map units a second.
export const travel = {
  walk: { speed: 270 },
  car: { speed: 760, color: '#ff4f5e', start: { x: 690, y: 2370 } },
};

export const startAt = { x: 330, y: 2262 };
