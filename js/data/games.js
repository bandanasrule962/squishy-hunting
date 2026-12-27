// The mini games on the menu. `pay` is the fewest and the most coins a go can earn,
// so every try earns something.
export const games = [
  { id: 'squeeze', name: 'Spot the fake', color: '#8fdcff', pay: [3, 8] },
  { id: 'memory', name: 'Memory match', color: '#ffb3c7', pay: [4, 15] },
  { id: 'paint', name: 'Painting', color: '#c9b6ff', pay: [4, 15] },
  { id: 'claw', name: 'Claw machine', color: '#ffdf6b', pay: [3, 15] },
  { id: 'wash', name: 'Squishy Wash', color: '#a5ebb5', pay: [5, 12] },
];

export function coinsFor(id, score) {
  const [least, most] = games.find((g) => g.id === id).pay;
  return Math.round(least + (most - least) * Math.min(1, Math.max(0, score)));
}
