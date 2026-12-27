# The World of Squishy Hunting and Other Stuff

A squishy-collecting web game, designed for iPad.

**So far:** earn coins in five mini games, chat to the worker at the store, squeeze before you buy, and fill your collection book. Walk or drive around the city, look like yourself with a photo or a drawn face, and visit two stores. If a fake gets home, the squishies next to it go flat and sad until you toss it out. Everything is saved on the iPad.

- **Spot the fake:** squeeze four squishies. One looks right but feels wrong.
- **Memory match:** flip cards to find matching squishies.
- **Painting:** copy a squishy's colours, then your painting comes alive.
- **Claw machine:** steer, grab and carry a squishy to the chute.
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
| Squishies, families, colours and faces | `js/data/squishies.js` |
| The look (`sticker`, `candy` or `night`) | `chosenLook` in `js/looks.js`, or add `?look=candy` to the address |
| Mini game names, colours and coins | `js/data/games.js` |
| The city map, places and car | `js/data/city.js` |
| Stores, workers, prices and deliveries | `js/data/stores.js` |
| One mini game or place | its file in `js/games/` |
| Sounds (all made in code) | `js/sound.js` |

## Art

The squishies are **placeholders** drawn with simple shapes in code, waiting for real hand-made drawings. No AI-generated images.
