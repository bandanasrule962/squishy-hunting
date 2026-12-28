// Stores, their workers, prices and deliveries. Names are stand-ins and easy to change, but ids are permanent.
//
//   slots       how many squishies are on the shelves
//   odds        how likely each kind of squishy is (they don't have to add up to anything)
//   fakeChance  how likely a delivery is to have a fake hiding in it
export const stores = [
  {
    id: 'corner', name: 'The Corner Squish', slots: 4, odds: { common: 6, rare: 4 }, fakeChance: 0.7,
    worker: { name: 'Bo', hello: 'Hi! Squeeze anything you like!', skin: '#c98a5b', hair: '#4a2c1a', shirt: '#3f9bff', hat: '#ffd02e' },
    gossip: ['Something blinks in the big bush up the road…', 'Is that a sloth up a tree?', 'I think a cat is napping on your roof!', 'Sir Reginald at the Manor has sold-out squishies!', 'Watch out for the kid in the park!'],
  },
  {
    id: 'mega', name: 'Mega Squish Mart', slots: 6, odds: { common: 9, rare: 1 }, fakeChance: 0.9,
    // `design` makes one of the drawings the worker.
    worker: { name: 'AK76', design: 'doodles-17-a', hello: 'BEEP BOOP! Welcome, humans!', says: ['BEEP! Do not squeeze the staff!', 'Ha ha ha! I am ticklish. BOOP!', 'My arms can bend. See?'] },
    gossip: ['BEEP! Someone took my pizza! Was it a mouse?', 'Rare ones? Try The Corner Squish. BOOP!', 'My friend the duck runs the claw machine!', 'I heard there’s a secret store in a bush!', 'Some squishies are sold out. You have to swap for those!'],
  },
  {
    id: 'secret', name: 'The Secret Store', slots: 3, odds: { limited: 7, collab: 3 }, fakeChance: 0.5,
    worker: { name: 'Shh', hello: 'Psst! You found me! Special ones only.', skin: '#8a5230', hair: '#241a2e', shirt: '#4a3f70', hat: '#5b2f95' },
    gossip: ['Only I sell these. Shh!', 'Something sleeps on the Manor roof…', 'Mash-ups are two families in one!', 'The Manor has the ones even I can’t get!'],
  },
];

// New squishies arrive after this many mini games, so nobody waits for a real clock.
export const gamesPerDelivery = 3;

// `price` is what stores charge. Traders use it to work out what a squishy is worth.
export const rarities = {
  common: { name: 'Common', price: 12, color: '#6fc3ff' },
  rare: { name: 'Rare', price: 28, color: '#a986ff' },
  limited: { name: 'Limited edition', price: 45, color: '#ff8a3c' },
  collab: { name: 'Crazy collab', price: 60, color: '#ff5c93' },
  soldout: { name: 'Sold out', price: 80, color: '#e0a800' },
};
