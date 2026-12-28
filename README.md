# The World of Squishy Hunting and Other Stuff

A squishy-collecting web game, designed for iPad.

**So far:** earn coins in five mini games, squish your squishies every way you can in the Squish Room, squeeze before you buy, and collect all 57 squishies, 17 of them made from real drawings. Walk or drive around the city, visit two stores (and find the secret one), swap with two cheeky traders, and look like yourself with a photo or a drawn face. Turn a drawing on paper into a squishy of your own. If a fake gets home, the squishies next to it go flat and sad until you toss it out.

Up to six people can play on one iPad. It works without Wi-Fi after the first visit. Everything is saved on the iPad, and photos and drawings never leave it unless you save a backup file yourself.

- **Spot the fake:** squeeze four squishies. One looks right but feels wrong.
- **Memory match:** flip cards to find matching squishies. Each win adds another pair.
- **Painting:** copy a squishy's colours, then your painting comes alive.
- **Claw machine:** steer, grab and carry a squishy to the chute.
- **Squish Room** (just for fun): squeeze your squishies with your fingers, a giant hand or a press, or stretch and twist them. Squeeze too long and they pop! Slide the filling back in and stick on a plaster to mend them.
- **Squishy Wash:** soap, scrub and rinse. Hot water turns squishies blue and cold turns them red.

## Run it

There is nothing to install or build:

```
python3 -m http.server 8417
```

Then open http://localhost:8417.

## Change things

| To change | Edit |
|---|---|
| How squishies and fakes feel | `js/data/textures.js` |
| How bulging and popping works, and what happens after a pop | `js/data/squishing.js` |
| The ways to squish in the Squish Room | `ways` in `js/games/room.js` |
| Squishies, families, colours and faces | `js/data/squishies.js` |
| The look (`sticker`, `candy` or `night`) | `chosenLook` in `js/looks.js`, or add `?look=candy` to the address |
| Mini game names, colours and coins | `js/data/games.js` |
| The city map, places and car | `js/data/city.js` |
| Stores, workers, prices and deliveries | `js/data/stores.js` |
| Traders, what they say and how tricky they are | `js/data/traders.js` |
| How drawings are cut out | `js/cutout.js` |
| The hand-drawn squishies | `js/data/drawings.js`, with pictures in `art/` |
| Who works where, who's hiding, and what they say | `js/data/cast.js` |
| One mini game or place | its file in `js/games/` |
| Sounds (all made in code) | `js/sound.js` |

## Before publishing

```
python3 tools/stamp.py
```

This updates the list of files the iPad keeps for playing without Wi-Fi. Players then see a "New version ready!" button on the title or menu, never in the middle of a game. To try this on your own computer, add `?offline` to the address.

## Art

The **Doodle Pals** are real drawings, made by hand on paper and cut out by the game. Some of them also work in the shops or hide around the city (`js/data/cast.js`). The other squishies are **placeholders** drawn with simple shapes in code. No AI-generated images.
