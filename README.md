# Flying Freehold

A climbing game about a small, defiant bird. A cuckoo has moved into your nest and shoved you out of it. The nest is a very long way up, everybody
who lives in between can fly, and you cannot.

Three climbs, with a checkpoint after each: the woods, the town, the sky. Take as long as you like. You will
fall a lot.

**Play it:** https://imtommyroberts.github.io/over-easy/

| | Keys | Pad | Touch |
|---|---|---|---|
| Run | ← → or A D | stick or d-pad | left thumb |
| Jump, hold to go higher | Space, ↑, W, Z, X, K | A or B | right thumb |
| Pause | Esc or P | | button, top right |
| Music on or off | M | | button, top right |
| Game sounds on or off | G | | button, top right |

The three buttons work with a mouse as well. Pause also offers R, which gives up on the attempt and goes
back to the checkpoint. Progress and best time are kept in the browser. Close the tab mid-climb and you
come back to the same ledge.

## Working on it

Needs Node 22.18 or newer and nothing else: Node runs the TypeScript directly, and the bundler is
fifty lines in `tools/`.

```bash
npm run dev      # http://localhost:5173, reloads as you save
npm test         # feel of the jump, rules of the game, and a robot that plays it start to finish
npm run build    # writes dist/index.html
```

Every push to `main` runs the tests and, if they pass, updates the live game a minute or so later.

### Redrawing the sprites

Every sprite is at https://imtommyroberts.github.io/over-easy/editor/ (or `/editor/` on the dev server).
Click one to draw on it. Edits stay in your browser until you press Push change, which commits them to a
pull request; Merge, once its tests pass, puts them in the live game. Anybody can look, but pushing asks for
a GitHub access key with write access to this repository.

The sprites live in `src/game/art/sprites8.ts`, and the editor shows whatever is in there.

### 8-bit, and the other two styles

The game is drawn as a NES would have drawn it: 256 by 240, in the machine's own colours, with black and three
colours to each 8x8 square. `src/game/art/eight.ts` has the rules and the colours of each climb.

It was 32-bit before, and the woods were drawn in 16-bit as well. The first climb can still be played by itself in
each, at `/8-bit/`, `/16-bit/` and `/32-bit/` on the live site or the dev server. None of them sends anything to the
leaderboard or touches the progress kept for the real game. Their sprites are in `sprites16.ts` and `sprites.ts`
beside `sprites8.ts`, and the buttons at the top of the sprite editor go from one style to another.

### The layers

Everything belongs to a layer: the backdrop, the mid ground, gameplay or the foreground. In 8-bit they all move
together, and nothing is drawn in the foreground. In the other styles the backdrop hardly moves as you climb, the mid
ground goes at half speed, and the foreground a little faster than the climb. `src/game/art/layers.ts` has the speeds,
and says which layer each sprite was made for.

The sprite editor can show one layer at a time. In the level editor, the buttons above the climb show and hide
layers, and Decoration on the left adds a sprite to whichever layer you choose.

### Rearranging the levels

The level editor is at https://imtommyroberts.github.io/over-easy/editor/levels/ (or `/editor/levels/` on the
dev server). Drag pieces about, add new ones from the left, and change what is picked on the right. Play from
here tries it out on the spot, and Can it be climbed? sends a robot up. Pushing and merging work as they do for
sprites, with the same key.

The levels live in `src/game/level/layout.ts`, one piece to a line, and `things.ts` beside it says what pieces
there are. A kind of piece added there turns up in the editor by itself.

### Changing the words

Everything a player can read is at https://imtommyroberts.github.io/over-easy/editor/text/ (or `/editor/text/` on
the dev server), next to a picture of where they read it. The editor says when something is too long for its
place or uses a letter the game has no sprite for, and keeps that edit back when you push the others. Pushing
and merging work as they do for sprites, with the same key.

The words live in `src/game/text.ts`, apart from what the birds in the climbs say, which is in `layout.ts` with
the birds. The level editor changes those as well.

### Where things are

- `src/engine/` knows nothing about birds: indexed-colour drawing, layers, input, sound synthesis.
- `src/game/tuning.ts` is every number that decides how it feels. Start here.
- `src/game/level/layout.ts` is the three climbs, as text. Heights are measured up from the section floor.
- `src/game/art/sprites8.ts` is every sprite, as text. `art.ts` beside it draws them, and `motion.ts`
  beside that keeps every bird to the same beat.
- `src/editor/` is the three editors: `easel.ts` is where sprites are drawn, `motion.ts` is how the overview plays them, `board.ts` where levels are arranged, `text.ts` where words are written, `github.ts` does the pushing.
- `src/game/sim.ts` is the physics: a fixed 120 steps a second, no drawing, fully deterministic.
- `src/game/game.ts` is the running order: title, dive, owl, climb, checkpoint, home.
- `src/game/text.ts` is every word on the screen. `script.ts` beside it picks who says which, and when.
- `src/game/actor.ts` picks the player's drawing from what it is doing. `art/player.ts` has the animations.
- `src/game/finale.ts` is the card at the end: stats, adding your name, the leaderboard.
- `src/game/dance.ts` is the dance behind it.
- `leaderboard/` is the service that keeps the shared scores, and the name filter. It has its own README.
- `src/game/art/eight.ts` is the colours. Each climb has its own for what is far away and for the leaves, swapped as you arrive.

### One tree

All three climbs go up the same tree. Its trunk starts on the forest floor, goes through the town, which is
built on it, and thins out in the sky until it ends at the nest. `paint/tree.ts` draws it, and `trunkAt` there
says where it is at any height.

### What is new where

Each climb gets harder in three steps, with no extra checkpoints. Every step brings in one new thing, with a
sign, and keeps the ones before. The last 40% or so of each climb needs all three.

| | From the start | From about 27% | From about 53% | Ends with |
|---|---|---|---|---|
| The woods | branches that bend under you | forks left tines up | jackdaws dropping mugs | the canopy |
| The town | washing lines that run | shutters that open and close | landlords behind little red doors | the highest front door |
| The sky | warm air to ride | storm clouds, and a wind that comes and goes | falling feathers | the nest |

`level/things.ts` lists them, `level/builder.ts` builds them, `sim.ts` has their rules and `paint/hazards.ts` draws them.

### Is it still possible?

After moving a platform, ask the robots. They play badly on purpose.

```bash
node tools/playtest.ts 1 novice      # section 0-2; novice, decent or expert
node tools/playtest.ts 1 novice 20 200 2   # the same with other luck: samples, runs, seed
node tools/plan.ts plan.png 1        # the section as a diagram
node tools/strip.ts town.png 1 0     # the section as it looks
node tools/feel.ts                   # jump height, air time, reach, stopping distance
```

A full-height jump clears 46 pixels, so keep steps to about 32 up with a gap under 45 across.
