# The World of Squishy Hunting and Other Stuff

A squishy-collecting web game, designed for iPad.

**So far: the squeeze.** Three squishies and one fake sit on a shelf. Press, hold, drag and let go. Real ones squash softly and puff up slowly. The fake looks the same but feels wrong.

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
| Sounds (all made in code) | `js/sound.js` |

## Art

The squishies are **placeholders** drawn with simple shapes in code, waiting for real hand-made drawings. No AI-generated images.
