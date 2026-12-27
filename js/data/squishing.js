// How squeezing builds up, bulges and pops. Every number here is safe to play with.
//
// Pressure goes from 0 to about 1. It climbs while you hold, and drains away when you let go.
// Lots of quick squeezes build it up too.
export const pressure = {
  hold: 3.4, // seconds of holding with one finger to get from 0 to 1
  tap: 0.09, // how much each new squeeze adds
  fingers: [0, 1, 1.6, 2.1], // how much faster it climbs with 1, 2 or 3 fingers
  drain: 1.5, // seconds for most of it to drain away

  bulge: 0.27, // the skin starts to swell
  secondBulge: 0.6, // a second bulge joins in
  filling: 0.66, // the white filling starts to poke out
  worry: 0.72, // it trembles, creaks and pulls a worried face
  warning: 0.5, // the fastest it can climb once the filling shows, so there's always a warning
  safe: 0.86, // as far as it goes where popping isn't allowed
  pop: [1.02, 1.25], // somewhere in here it pops. You never know exactly when!
};

// What happens after a pop. For now it always puffs back together, so nothing is lost.
// (Still to decide: mend it yourself, or lose it for good.)
export const afterPop = {
  flat: 2.4, // seconds it stays flat
  puff: 1.2, // seconds to puff back up
  plaster: 14, // seconds it wears a sticking plaster
};
