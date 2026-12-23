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

## Online
It is at https://scoop.ribeirolabs.games, on Cloudflare's free plan. The `workers.dev` address is off, because it goes around the rate limit rule below. Every merge to `main` builds and publishes it by itself. Cloudflare is connected to this one repository, so there is no token to keep.

The settings are in the Cloudflare dashboard, under Workers & Pages > `scoop` > Settings > Build:

| Setting | Value | Why |
|---|---|---|
| Project name | `scoop` | Must be the `name` in `wrangler.jsonc` |
| Root directory | `apps/server` | Where `wrangler.jsonc` is |
| Build command | `npm ci --prefix ../.. && npm run build:web` | Installing from here leaves out what the game needs, so it installs from the top |
| Deploy command | `npx wrangler deploy` | |
| Preview builds | Off | Only `main` is published |

The domain is registered at Namecheap, with its nameservers set to Cloudflare's. The address is connected to the game in the `scoop` Worker's Domains tab.

By hand, from a computer: `npx wrangler login`, then `npm run deploy -w @scoop/server`.

To play the whole test match on it, about 4 minutes and one table:
```
SCOOP_URL=https://scoop.ribeirolabs.games npx -w @scoop/e2e playwright test
```

The GitHub Pages copy plays on the same server:
- Its address is in `ALLOWED_ORIGINS` in `wrangler.jsonc`, or the server refuses it.
- The server's address is `VITE_SERVER_URL` in the build step of `.github/workflows/ci.yml`. It is public, like the address of any site.

A new version drops every socket for a moment. Players come back by themselves, to the same cards.

## Limits
The free plan allows 100,000 requests and 13,000 GB-s of running time a day, and messages from players count too. Past either, tables stop working until 00:00 UTC. Playing alone still works. `test/cost.test.ts` counts a whole match and fails if it gets chatty.
- Anything under `/api/`: 50 requests in 10 seconds per address, blocked before it counts towards the day. A rule in the dashboard, under the domain's Security rules.
- Looking up or joining: 60 a minute per address. Making tables: 10 a minute. Both in `wrangler.jsonc`.
- A table goes after 30 minutes with nobody there, or 6 hours with nothing happening. Both in `packages/engine/src/table.ts`.
- If a new version changes the shape of `Table`, raise `TABLE_VERSION` there. Tables from before are then forgotten.
