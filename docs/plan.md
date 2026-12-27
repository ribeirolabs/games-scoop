# How the build is split

The design and its build plan are in `design/`. This page says who builds what, so the parts can be made at the same time.

| Where | What it is |
|---|---|
| `packages/poker` | Cards, shuffle, hand rankings. **Imports nothing from this repo**, so it can become its own library. Nothing about Scoop goes in |
| `packages/rules` | Scoop only: rows, fouls, bonuses, scoring, limits. Passes `design/rules/vectors.json` |
| `packages/protocol` | Messages between client and server |
| `packages/player` | What one player shares between devices: its shape, how two copies become one, the code. No storage, no network |
| `packages/engine` | One table's life as a pure state machine: no sockets, no timers, no host-specific code. Turns of open face are in `open.ts` |
| `apps/server` | Puts the engine on the internet |
| `apps/web` | The game. `src/kit` is the shared canvas kit from the feel test, with the sounds and the music (`tune.ts` makes the table's, `lobby.ts` the one for everywhere else, `music.ts` plays them) |
| `apps/e2e` | A whole match in four browsers, and two players when one leaves. `fit.spec.ts` checks that the buttons of each screen stay clear of the edges, status bar and home indicator on phones, a tablet and a computer. `share.spec.ts` shares a hand from the built game in every way a device allows. `settings.spec.ts` goes back and forth in Settings. `sync.spec.ts` is one player on two devices, and in two tabs. `music.spec.ts` listens to the music: which tune plays when, the menus and the waiting room, the switches, two windows, no network. `xp.spec.ts` is the bar that fills after a hand. `alone.spec.ts` chooses a game to play alone, goes back and carries on. `open.spec.ts` plays open face alone, `open-friends.spec.ts` with three. `sleeve.spec.ts` wins, holds, swaps and throws away special cards, closes the app in between, and tries again after a foul. `open-sleeve.spec.ts` plays the four of open face. `table.spec.ts` presses the sort keys and the one button. `npm run e2e`, about 14 minutes; GitHub splits it over four machines (`.github/workflows/ci.yml`), about 5. It leaves a build with online play in `apps/web/dist` |
| `apps/social` | The pictures for shared links and social media, made from the game with `npm run social`. Not in the game's download |

The version at the bottom of Settings is the commit the site was built from (`apps/web/src/version`). The build writes it into the page, and the game compares it with the page the site has now.

`apps/web/src/contracts.ts` holds the props each part must accept.

## Parts
| Part | Owns |
|---|---|
| Online | `packages/engine`, `apps/server`, `apps/web/src/net` |
| Table | `apps/web/src/table` |
| Showdown | `apps/web/src/show/ShowdownScreen.tsx`, `apps/web/src/show/showdown/` |
| Standings | `apps/web/src/show/StandingsScreen.tsx`, `MatchEndScreen.tsx`, `apps/web/src/show/standings/` |
| Menus | `apps/web/src/App.tsx`, `apps/web/src/screens`, `apps/web/src/ui`. To add a page to Settings, such as a language: its name in `SETTINGS_PAGES` (`router.ts`) and the texts, then a line in `useLines` and a case in `Contents` (`SettingsPage.tsx`) |
| Solo | `apps/web/src/solo` (one hand, two hands and open face: `GAMES` in `run.ts`), offline install (service worker, manifest) |
| Experience | `apps/web/src/xp`: what a hand gives, the levels, what they open. To add another kind of unlock, add it to `UNLOCKS` in `xp.ts` |
| Special cards | "Up your sleeve", in One hand and Open face alone: modes of their own, `sleeve` and `opensleeve`. `packages/rules/src/sleeve.ts` has every number (marks for each number of cards, how often each card comes, what a foul costs) and the draws. The marks come from `design/sleeve/marks.ts` and `marks-open.mjs`, which play runs; a run keeps the ones it began with, and has `version` 2 for it, so that a game from before them leaves it alone. `apps/web/src/solo/sleeve.ts` is what each card does to a run; what those of open face do to the cards is in `packages/rules/src/openSpecials.ts`. `apps/web/src/sleeve` is what you see: the corner (`Held.tsx`), winning one (`WinScene.ts`), the points on the table's edge (`meter.ts`). A result that can still be tried again counts nowhere until you go on (`isPending` in `run.ts`). Runs with them are saved and shared under names of their own (`Save.sleeves`), because an older server or app refuses what it does not know. `#/dev/sleeve` shows winning |
| Places | `apps/web/src/rooms`: where the table stands. One file for each in `places/`, painted by code, so there are no pictures to download. Scenes ask `room()` for the colours and `draw.ts` for the rest. To add one: a file, its id in `settings.ts`, a level in `xp.ts` and a name in the texts |
| Share | `apps/web/src/share`: the picture of a result. `words.ts` is what goes in, `draw.ts` paints it, `send.ts` hands it over, `ShareButton.tsx` is all a page needs. No server. `#/dev/share` shows every kind |
| Player code | `packages/player`, `apps/web/src/sync`, `apps/server/src/players.ts`, `player-object.ts`. To share another setting, add its line to `SHARED` in `sync/shared.ts` |
| Art | `apps/web/src/assets`, `apps/web/src/art` |
| Main session | `packages/poker`, `packages/rules`, `packages/protocol`, `apps/web/src/kit`, `contracts.ts`, and joining it all up |

## Working rules
- Stay in your own files. A small fix in a shared file is fine as its own commit; a change to a contract is for the main session.
- All text goes in your section of `apps/web/src/text/en.ts`.
- Work on your part alone at `#/dev/<name>`, from a `src/dev/<name>.demo.tsx` file with made-up data.
- `npm run check` passes before you push.

## Two homes
- **Cloudflare:** the server, and the game it serves. `apps/server/README.md` has the details.
- **GitHub Pages:** the same game as static files, playing on that server. Solo needs no server, and with `VITE_SERVER_URL` unset the build plays alone only.
