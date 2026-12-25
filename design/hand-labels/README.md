# Names for the hands you made

The first options for a label that names the hand in each row while arranging, asked for by Igor on 25 December 2026. None of them is what the game does.

**Later:** Igor asked to see the names over the bottom edge of the cards, so that the cards keep their size. That is in `apps/web/src/table`. This page stays for the record, and builds at commit c878162.

It runs the game's own table from `apps/web/src`, and `build.mjs` changes a few lines of its layout on the way in. The names come from `evaluate` in `packages/poker`. Nothing about them is sent anywhere.

Igor leans to A, with the names between the rows in landscape too, as they are upright. The first try, with the names at the end of the rows in landscape, is still there as `?bare&option=side`.

| File | What it does |
|---|---|
| `src/options.js` | The room each option asks for. Start here |
| `src/labelTable.js` | Draws the names |
| `src/names.js` | When a row has a name, and which word |
| `src/words.js` | What the page says about each option |

```
npm ci                                      # once, at the top of the repo
node design/hand-labels/build.mjs           # makes dist/index.html, one file, no outside requests
node design/hand-labels/check.mjs           # moves cards and reads the names
node design/hand-labels/shots.mjs <folder>  # every option, size and game, with the card sizes
```

