// Stores and their workers. Names are stand-ins and easy to change, but ids are permanent.
//
//   slots       how many squishies are on the shelves
//   rareChance  how likely each one is to be rare
//   fakeChance  how likely a delivery is to have a fake hiding in it
export const stores = [
  {
    id: 'corner', name: 'The Corner Squish', slots: 4, rareChance: 0.4, fakeChance: 0.75, color: '#ffc6d4',
    worker: { name: 'Bo', hello: 'Hi! Squeeze anything you like!', skin: '#c98a5b', hair: '#4a2c1a', shirt: '#3f9bff', hat: '#ffd02e' },
  },
  {
    id: 'mega', name: 'Mega Squish Mart', slots: 6, rareChance: 0.12, fakeChance: 0.9, color: '#bfe3ff',
    worker: { name: 'Dot', hello: 'Welcome! So many squishies!', skin: '#ffd2b0', hair: '#d9542b', shirt: '#54b95c', hat: '#ff6b81' },
  },
];

// New squishies arrive after this many mini games, so nobody waits for a real clock.
export const gamesPerDelivery = 3;

export const rarities = {
  common: { name: 'Common', price: 12, color: '#6fc3ff' },
  rare: { name: 'Rare', price: 28, color: '#a986ff' },
};
