# Build plan

Each step ends with something to try. The riskiest part, four phones at one table, comes before the polish.

1. **Rules.** Shared package from `rules/`, with `vectors.json` as tests.
   *Done when all 200 rounds and every bonus pass.*
2. **Four at a table, ugly.** Create, join by code, ready, deal, arrange with plain buttons, clock, score, next round. No art.
   *Done when four phones on different networks finish a 5-round match, and one can drop and come back.*
3. **The table.** Bring over the canvas from the feel test: cards, dragging, hand, clock, waiting view. Phone first, then computer and tablet.
   *Done when arranging feels the same as the feel test on a real phone.*
4. **The show.** Showdown, bonuses, scoop, scooped, standings, match end, all driven by the server's result.
   *Done when the points on screen always equal the server's.*
5. **Everything around it.** Home, menus, how to play, settings, lost-signal screens.
6. **Solo.** One hand, two hands, records, works offline.
7. **Polish.** App icon, install on phone, music, Igor's own sounds, Portuguese.

## Tests worth having
- `rules/vectors.json`
- Random drags, taps and swaps, checking after each that all the cards dealt exist exactly once. This found and proved the fix for a lost-card bug in the feel test
- The numbers counted out in the animation end at the server's total
- A client is never sent another player's cards early
- Dropping at every stage of a round, and coming back
