// The drawings as characters in the story: who works where, what they say, and who is hiding.
// Everything here is easy to change. `design` is an id from drawings.js.

// Looks after the claw machine.
export const clawKeeper = {
  design: 'doodles-16-a',
  hello: 'Quack! Welcome to my claw machine!',
  win: ['Quack! You got one!', 'Quack-tastic!', 'Hats off to you!'],
  miss: ['Ooh, so close!', 'Aim for the middle!', 'Quack! Try again!'],
  poke: ['Mind my hat!', 'Quack!', 'That tickles!', 'I polish the claw myself!'],
  end: 'Come back soon! Quack!',
};

// Coins for spotting each one the first time.
export const spotCoins = 5;

// (x, y) is where they stand on the city map. `sort` puts them in front of or behind things:
// they're drawn after everything with a smaller number. Spotted ones are remembered by `id`, so keep ids.
export const hiding = [
  { id: 'frog', design: 'doodles-02-a', x: 1195, y: 1098, on: 'lily', says: ['Ribbit! This is my lily pad!', 'The swan hogs the pond!'] },
  { id: 'swan', design: 'doodles-12-a', x: 1325, y: 1130, on: 'water', says: ['I am the queen of this pond!', 'The frog splashes too much!'] },
  { id: 'cat', design: 'doodles-05-a', x: 415, y: 1972, sort: 2221, says: ['Zzz… oh! I like your warm roof!', 'Best napping spot in town!'] },
  { id: 'bat', design: 'doodles-15-a', x: 2215, y: 1852, sort: 2221, says: ['Shh! It’s still bedtime for bats!', 'Sir Reginald snores!'] },
  { id: 'mouse', design: 'doodles-10-a', x: 1470, y: 592, says: ['This pizza? I found it! Honest!', 'Don’t tell AK76 I have his pizza!'] },
  { id: 'bunny', design: 'doodles-04-a', x: 1835, y: 1432, says: ['You found me! I’m the best hider!', 'Is the duck still wearing that hat?'] },
  { id: 'cow', design: 'doodles-08-a', x: 1880, y: 1010, says: ['Mooo! Yummy grass here!', 'I tried the claw machine. Hooves are hard!'] },
  { id: 'sloth', design: 'doodles-14-a', tree: 7, says: ['Heeeeey… theeeere…', 'I’ve been up here since Tuesday.'] },
  { id: 'flower', design: 'doodles-09-a', x: 900, y: 1395, says: ['Hello, sunshine!', 'I’m a flower! And a squishy!'] },
  { id: 'penguin', design: 'doodles-11-a', x: 525, y: 612, says: ['I’m waiting for a cold bath!', 'Brrr-illiant day!'] },
];
