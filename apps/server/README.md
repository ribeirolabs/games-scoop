# Server

A Cloudflare Worker with one Durable Object per table. It also serves the built game.

| File | What it does |
|---|---|
| `src/worker.ts` | HTTP routes, who may ask, how often, finding the table |
| `src/table-object.ts` | Sockets, storage and the alarm for one table |
| `wrangler.jsonc` | Settings: allowed sites, limits, bindings |

The game itself is in `packages/engine`. To move to another host, such as Node on Fly.io, write these two files again: pass events to `step`, store the table it returns, send `viewFor` to each seat, and call `step` with `wake` at `wakeAt`.

## Run it here
```
npm run dev:server                                      # http://localhost:8787, open to any site
VITE_SERVER_URL=http://localhost:8787 npm run dev       # the game, in another terminal
```
For phones on the same wifi, use the computer's address instead of `localhost`.

`npm test -w @scoop/server` starts its own copy, with nothing to set up.

## Put it online
You need a Cloudflare account. It is built for the free plan: check the current limits before a big night.

1. `npx wrangler login`
2. `npm run deploy -w @scoop/server` builds the game with online play on, then uploads both. Wrangler prints the address.
3. Open the address and make a table.

To let the GitHub Pages site use it too:

1. Its address must be in `ALLOWED_ORIGINS` in `wrangler.jsonc`. `https://ribeirolabs.github.io` already is.
2. Set `VITE_SERVER_URL` to the server's address in the build step of `.github/workflows/ci.yml`.

A new version drops every socket for a moment. Players come back by themselves, to the same cards.

## Limits
The free plan allows 100,000 requests a day, and messages from players count too. `test/cost.test.ts` counts a whole match and fails if it gets chatty.
- Looking up or joining: 60 a minute per address. Making tables: 10 a minute. Both in `wrangler.jsonc`.
- A table goes after 30 minutes with nobody there, or 6 hours with nothing happening. Both in `packages/engine/src/table.ts`.
- If a new version changes the shape of `Table`, raise `TABLE_VERSION` there. Tables from before are then forgotten.
