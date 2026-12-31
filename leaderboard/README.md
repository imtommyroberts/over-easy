# The Over Easy leaderboard

The game is a static page, so shared scores need somewhere to live. This is a Cloudflare Worker with one
D1 table, and it fits in Cloudflare's free plan. It is deployed on its own: nothing here imports from
outside this folder, though the game imports `names.ts` from here so that both use the same name filter.

## Setting it up

1. In Cloudflare, connect this repository to a Worker named `over-easy`, then set its root directory to
   `leaderboard` under Settings > Build, clear the build command, and set the watch path to
   `leaderboard/*`. The first deploy creates the database, and the table makes itself
   on the first visit.
2. Put the Worker's address, ending in `.workers.dev`, in `BOARD_URL` in `src/game/board.ts`. Until then
   the game does not mention a leaderboard.

After that, a push to `main` updates the service as well as the game.

## Taking an entry down

In the Cloudflare dashboard, open the `over-easy-leaderboard` D1 database, then its console:

```sql
SELECT rowid, name, ms / 1000 AS seconds, falls, rides FROM scores ORDER BY ms LIMIT 50;
DELETE FROM scores WHERE rowid = 12;
```

## What it checks

Names go through the filter again here, times under a minute or shorter than their stork rides allow are
refused, and at most 30 climbs a minute are accepted. A determined cheat can still send a believable time.
It stores a name, a time, falls, stork rides, the date and a random id made in the player's browser, and
no addresses or accounts.
