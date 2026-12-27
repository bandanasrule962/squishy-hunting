// People who swap squishies. Names are stand-ins and easy to change, but ids are permanent.
//
//   offers       the kinds of squishy they have
//   asks         how much they want back (1 = a fair swap, less = a bargain)
//   fakeChance   how often they try to slip you a fake
//   bluffChance  how likely they are to fall for a cheeky bluff
//   rest         mini games to play before they have something new
//   wary         mini games before you can bluff them again, after they catch you
export const traders = [
  {
    id: 'reginald', name: 'Sir Reginald', offers: ['soldout', 'collab', 'limited'], asks: 1, fakeChance: 0, bluffChance: 0.35, rest: 2, wary: 3,
    person: { skin: '#ffd2b0', hair: '#d8d3e0', shirt: '#5b2f95', hat: '#2b2140', topHat: true, monocle: true, moustache: '#d8d3e0', bow: '#e8304f' },
    velvet: '#6b3fa0',
    says: {
      hello: 'Good day! Behold my finest squishy!',
      yes: 'Splendid! A fair swap!',
      more: 'Hmm. Add {n} coins and it’s yours!',
      fooled: 'A squishy fit for a king? I’ll take it!',
      caught: 'My monocle popped off! That’s no royal squishy!',
      wary: 'No more tricks, please! An honest swap only.',
      fakeOffer: 'Good heavens, that one is a FAKE!',
      real: 'A fake? In MY manor? Never!',
      busted: 'Oh my! How did that get there?',
      deal: 'Marvellous! Treat it like royalty!',
      sneaky: '',
      empty: 'My case is empty. Come back after {n} more games!',
    },
  },
  {
    id: 'kid', name: 'The sneaky kid', offers: ['rare', 'common', 'limited'], asks: 0.75, fakeChance: 0.5, bluffChance: 0.6, rest: 1, wary: 2,
    person: { skin: '#dd9c68', hair: '#6b4226', shirt: '#54b95c', hat: '#ff8a3c', cap: true, freckles: true },
    velvet: '#8fd66a',
    says: {
      hello: 'Psst! Wanna swap? Super good deal!',
      yes: 'Yeah! Deal?',
      more: 'Gimme {n} coins too and it’s yours!',
      fooled: 'Whoa, a magic one? Yes please!',
      caught: 'Ha! Nice try! You can’t trick a tricker!',
      wary: 'I’m watching you! No tricks today.',
      fakeOffer: 'Hey! That one’s a fake! I know fakes!',
      real: 'It’s real! Cross my heart!',
      busted: 'Aw, you got me! Here’s the real one.',
      deal: 'Cool! See ya!',
      sneaky: 'Hee hee hee! Bye!',
      empty: 'All swapped out! Play {n} more, then come back!',
    },
  },
];
