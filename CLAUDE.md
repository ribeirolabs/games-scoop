# Scoop

Online closed Chinese poker (13 cards into rows of 3, 5 and 5) for 2 to 4 friends, plus an offline solo mode. Alone it can also be played open face, a few cards at a time. The same with friends is built, and off until Igor says yes (`OPEN_WITH_FRIENDS`). Pixel art. Must work well on phone, tablet and computer.

The design is approved. Read `design/HANDOFF.md` first, then the file in `design/docs/` for the part you are building. Paths inside those documents start from `design/`.

`design/` is reference material. Put the game's own code outside it.

## Always true
- **No gameplay help.** While someone is arranging, never show suggestions, what could be made, bonuses, points or foul warnings. The one thing it may say is the name of the hand that already lies in a row ("Pair"), always in the same look, good or bad, foul or not. Working out the rest is the fun. Everything is revealed at the showdown.
- **The server decides.** It shuffles, deals, keeps the clock, checks hands and scores. A client only ever receives its own cards until the showdown. One exception, in open face only: the cards a player has set for good, on the board everyone sees. Never a discard, a card still being placed, or anything of a player in Fantasyland.
- **`design/rules/vectors.json` must pass** on the shared rules code, always.
- **`design/feel/index.html` is the reference for how it moves and sounds.** Match it before changing it.
- **Readable first.** Calm backgrounds, one suit symbol per card, no scanlines or decoration behind text.
- Tone of the text: short, plain, dry. Not childish, not solemn.
- Respect `prefers-reduced-motion` and the "Less motion" setting.

## The code
`docs/plan.md` says what lives where. `npm run check` runs types, tests and the build.
- `packages/poker` imports nothing from this repo and knows nothing about Scoop. It will become its own library.
- The game must still build and play solo with no server (GitHub Pages).
