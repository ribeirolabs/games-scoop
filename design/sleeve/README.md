# Up your sleeve

Pictures of special cards for a solo run, and of the table around them. **A proposal: Igor is still giving feedback, and nothing here is in the game.**

Now:
- `cards.png`: the seven cards. The rim says how rare.
- `mix-table.png`, `mix-sort.png`: the table on a phone. No header, sort keys between the table and the hand, special cards in the bottom left corner, at most two.
- `mix-open.png`: open face, with four ideas for its own special cards. Give up is in the menu.
- `mix-win.png`, `mix-play.png`, `mix-third.png`, `mix-result.png`: winning one, playing one, a third one, trying a hand again.
- `mix-short.png`, `mix-side.png`, `mix-computer.png`: other screens.
- `mix-friends.png`: with friends, and two hands.

Made with `python3 cards.py <folder>` (needs Pillow), then `node mix.mjs <folder> [names]` with the web dev server on port 5205, or `URL`. `kit.mjs` is what the pictures share. They are drawn over the game's own dev pages with the layout changed on the way to the browser. The numbers of that change are at the top of `mix.mjs`.

Asked for by Igor: the cards at the bottom left (from B), the meter on the table's edge (from C), an icon for the menu, no header, sort above the hand as two separate keys, at most two cards.

Worth knowing when building:
- In places other than the back room, the thing drawn at the top right of the table is where the menu now stands.
- The meter uses the edge that is the clock online. Alone there is no clock, so they never meet.

Earlier: `screens.png` (first try, places not liked), `option-a.png`, `option-b.png`, `option-c.png`. By `shots.mjs` and `options.mjs`.
