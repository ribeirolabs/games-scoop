# Settings, three ways

Pictures of three ways to arrange Settings, for Igor to choose from. Made of the game's own parts, but nothing works when pressed, and none of it is in the game.

| File | What it is |
|---|---|
| `side-by-side.png` | Today and the three options, with the taps each needs |
| `a.png`, `b.png`, `c.png` | One option each: phone, during a game, computer |
| `screens.jsx`, `screens.css` | The screens |
| `shots.mjs`, `boards.mjs` | Take the pictures, and put them together |

```
npm ci                                        # once, at the top of the repo
node design/settings-menu/shots.mjs <folder>  # every screen, and what does not fit
node design/settings-menu/boards.mjs <folder>
```

Resetting the solo records is in Play alone, not in Settings, and stays there.

Not drawn: a phone on its side, a tablet, and a language setting.
