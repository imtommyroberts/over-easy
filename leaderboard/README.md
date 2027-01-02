# The Over Easy leaderboard

The game is a static page, so shared scores need somewhere to live. This is a Cloudflare Worker with one
small D1 database, and it fits in Cloudflare's free plan. It is deployed on its own: nothing here imports from
outside this folder, though the game imports `names.ts` from here so that both use the same name filter.

## Setting it up

1. In Cloudflare, connect this repository to a Worker named `over-easy`, then set its root directory to
   `leaderboard` under Settings > Build, clear the build command, and set the watch path to
   `leaderboard/*`. The first deploy creates the database, and the tables make themselves
   on the first visit.
2. Put the Worker's address, ending in `.workers.dev`, in `BOARD_URL` in `src/game/board.ts`. Until then
   the game does not mention a leaderboard.

After that, a push to `main` updates the service as well as the game.

## Time and jumps in each climb

The game used to have three separate climbs, and up to course 6 the time and jumps in each were kept. Nothing is
added to them any more. What was kept is private: the service never sends it out. To read it, open the `over-easy-leaderboard` D1 database in the Cloudflare dashboard, then
its console:

```sql
SELECT s.name, s.ms / 1000.0 AS seconds, s.jumps,
  c.woods_ms / 1000.0 AS woods_seconds, c.woods_jumps,
  c.town_ms / 1000.0 AS town_seconds, c.town_jumps,
  c.sky_ms / 1000.0 AS sky_seconds, c.sky_jumps
FROM scores s JOIN climbs c USING (course, player)
WHERE s.course < 7 ORDER BY s.course, s.ms;
```

`course` goes up by one each time the levels change enough to start a fresh board, and 999 is for testing.

## Taking an entry down

In the same console:

```sql
SELECT rowid, name, ms / 1000 AS seconds, falls, rides, jumps FROM scores ORDER BY ms LIMIT 50;
-- Only for entries on course 6 or before.
DELETE FROM climbs WHERE (course, player) IN (SELECT course, player FROM scores WHERE rowid = 12);
DELETE FROM scores WHERE rowid = 12;
```

## What it checks

Names go through the filter again here, times under a minute or shorter than their stork rides allow are
refused, and at most 30 climbs a minute are accepted. A determined cheat can still send a believable time.
It stores a name, a time, falls, stork rides, jumps, the date and a random id for the climb, and
no addresses or accounts.
