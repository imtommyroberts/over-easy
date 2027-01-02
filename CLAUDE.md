# Flying Freehold

It was called Over Easy until the owner's art direction gave it a new name. The repo, the site address, the storage keys and the leaderboard service keep the old one.

Browser climbing game. `README.md` covers controls, commands and where files live; this is the rest.

## The brief (the owner's words)

> Browser based game. Typescript engine. Vertical parkour (think Getting Over It with Bennett Foddy). It should have a timer, with three sections. You have 3 minutes for each section. At the end of each section, there's a checkpoint. If the time runs out, a bird carries you back down. You can also fall easily. 2D, pixel art (style inspiration is 'Minit' but with a minimal approach to colours). Jumping should feel satisfying and 'smooth' (not 'slidy'). The theme is that it's a world populated by birds. The second level is their town. At the checkpoint, a bird should tell you 'well done'. A bird should also introduce you to the game.

Everything else was the first agent's choice and is open to change: the owl, mayor and rooster, the dance at the end and the jokes.

Since the brief, the owner has dropped the time limit, the clock on the screen, the bird that carries you down, and the sparrow that commented on falls. Time is still counted, unseen, for the card at the end and the leaderboard: `save.time` only goes up while `sim.running`.

Then the owner asked for the sections to go: "make it so you can fall beyond a section if you mess up badly, but still have a 'cutscene' trigger when the player reaches the level of the next section". So there are no checkpoints and the woods, the town and the sky are one climb. They are still three lists in `layout.ts`, and code still calls them climbs or sections.

## Shipping

- A push to `main` goes live to the owner's friends at https://imtommyroberts.github.io/over-easy/ once tests pass. There is no preview site. Push only when asked.
- The repo is public. Commit with the owner's GitHub noreply address, and keep personal details and local paths out.
- `dist/` is built by CI and ignored by git.

## The theme

The art direction is the owner's own document, [Flying Freehold](https://claude.ai/artifact/TZHBavTzfWCtruig8Zjbqw), with a list of every sprite. The owner asked for all of it. In short:

- Cuckoos are buying up the tree. They put their son in your nest as a lodger, he shoves you out, and your furniture goes with you. You are a dunnock chick, and climb home past your own belongings. The woods in the morning have what was heavy, the town at lighting-up time has what the neighbours caught, and the sky at night has what has not come down yet.
- Draw it as though a wood engraver had cut a NES game. Tone is lines, closer together or further apart: no dither, gradients or speckle. Lines run upright on anything big, because the camera moves up and down. Level lines on anything over 40 wide are at least three rows apart.
- Upright slate stripes on white are mattress ticking, and mean soft. Stripes across are a cuckoo's, and mean it can hit you.
- The wind comes from the left, so bare branches and grass reach to the right and are never mirrored.
- No more than one household object on a screen, apart from ledges and dangers.
- No moons, stars, suns, peaks, lanterns, bunting, mushrooms, sparkles or faces on things. No puns on signs, nobody winking at the player, no quotes from *Wuthering Heights*, no joke that could be about newcomers, and never the word "cuckooing".
- Nobody speaks to the player except the owl, the mayor and the weathercock (`The rooster` in the words), at the start of the woods, the town and the sky. The owner asked for that, so the other birds and the lodger are silent.

## Constraints

- No dependencies. Node 22.18+ runs the TypeScript directly, so only erasable syntax (no enums, namespaces or parameter properties), `.ts` in import paths, and `import type` for types.
- `tools/build.ts` is a small regex bundler. It handles relative named and `* as` imports in single quotes, and exported declarations. No default exports, re-exports from another file, or import cycles.
- CI does not type-check. `tsconfig.json` is strict and `src/` passed under TypeScript 5.9; run `tsc --noEmit` if a compiler is available.

## Sprites

- The owner redraws sprites at `/editor/` on the live site, which rewrites `src/game/art/sprites8.ts` and opens a pull request from a `sprites8-` branch. Fetch `main` before touching that file, and never overwrite a sprite they have redrawn unless asked.
- The owner's rule: all the art is pixel art they can edit, including anything added later. So every picture is an entry in `sprites8.ts` named `Category/Name/Pose`, and then it is in the editor by itself. The names come from `sprites.ts`, so a new one needs an entry there too (the same drawing will do). `Surface` has no lines or circles on purpose. `test/sprites.test.ts` fails when something outside `src/game/art/` draws by hand, or when nothing uses a sprite.
- `art.ts` has the ways to place them: `stand` and `bend` for things, `ledge` for things of several widths, `slab` for both ways, `fill`, `column`, `row`, `taper` and `strand` for things that repeat, `quartered` and `wheel` for quarter turns, `box` for panels. They need an entry in `LEDGES`, `SPANS`, `REPEATS` or `BOXES`, which the editor's preview also reads.
- Ledges are cut or lengthened near the middle to suit the platform. Repeating pieces need matching edges.
- The editor shows one card for each `Category/Name`, playing its animation, and opens it on its first pose with the rest in a numbered sheet. So put the pose that stands for a sprite first, and end the names of an animation's frames in a number (`Running 1`, `Running 2`): those play as a loop by themselves. `src/editor/motion.ts` has the few sprites whose movement the names cannot tell.
- Letters are sprites (`font.ts` finds them). Particles take their shape from a sprite and their colour from the game. Fading, quarter turns and colour changes are done by code.
- The player is a bird that cannot fly. It used to be an egg, and the owner asked for the egg to go, so never call it one or draw it as one. `sim.egg` and the `Egg` type in the code are left over from then. Its drawings are `The bird/...`, each a whole picture with the feet on the bottom row; `actor.ts` only chooses between them and never stretches or turns them.
- The look the owner asked for is 8-bit: "The 8-bit is an improvement. Let's make the whole game in the 8-bit style." Before that it was 32-bit, after Celeste and Shovel Knight, and the owner's "pixel perfect purist" still applies. Minit is no longer the model, in the owner's words: "please forget that". A subagent briefed as a professional pixel artist checks new art before the owner sees it. The rules:
  - It is a NES: a picture of 256 by 240 (taller on a phone held upright), colours from the machine's own list, and no more than 25 on the screen. Every 8x8 square of a sprite, counted from its top left corner, uses black and the three colours of one set (`SETS_8` in `art/eight.ts`). `node tools/rules.ts` lists those that do not.
  - A climb has its own colours for two sets only, what is far away (`s m d g`) and leaves (`7 9`). So one drawing of a cloud or a branch serves all three, and the whole screen changes at once between climbs.
  - One pixel size. Every sprite is drawn 1:1 and lands on whole pixels. Nothing is scaled, stretched or turned by anything but a quarter. `lengthened` changes the width of a ledge by leaving out or repeating columns where it shows least, so give a ledge an even pattern (4 or 5 to a repeat) or plain columns beside its picture.
  - The owner asked for more atmospheric perspective, so each of the three depths keeps to its own tone, and the further it is the closer it is to the sky (`s`) and the less is drawn on it. What is furthest is flat `m`. The mid ground is `d`, with lines. What can be touched is black with brown or brighter, and never uses `m` or `d`. `g` is for lit windows far away. Only the sky's clouds go the other way and get lighter as they come nearer, because it is night.
  - Nothing behind the climb scrolls by itself, nothing is drawn in front of it in a foreground, and things that fade flicker. The `foreground` lines in `layout.ts` are kept for the 32-bit woods and not drawn.
  - One outline: 1 pixel of `#` (`BLACK`). It only shows properly on the pale sky of the first climb. It is faint in the town and the last climb, so every sprite has to read by its own light edges too. Look at each one in all three palettes.
  - Two climbs share one palette where they meet, and what is far away changes colour there. So the clouds to stand on are drawn in `o` and `b`, which never change, and near walls in `1` and black.
  - What can be stood on has the brightest rows in the picture on top: green moss (`9`), cream wood (`5`), white paint (`o`) or a white cloud (`o`). Nothing else may have a light top edge that long. Window sills, eaves and what is far away are kept dark for that reason.
  - Red hurts or warns. Yolk is lamplight, lightning, boards, the interface, and the pegs that show which way a washing line runs. Springy things wear ticking. Beaks and legs are orange (`a`).
  - The player is a 16x16 picture with its feet on the bottom row. The owl, the mayor and the weathercock are 24x24, and the lodger 64x44. All face right, and are coloured only from the sets that are the same in every climb.
  - As few sprites as will do, because the owner means to redraw them by hand. Before adding one, see whether something there will serve. So every warning shares one sign, and box, post, basket and mushroom pieces in the level editor borrow other sprites.
  - The letters are capitals only, 8 wide with the gap, and white on black boxes. Words take nearly twice the room they did: a remark in passing fits about 22 letters to a line.
- Every character idles, and none more than another: `Idle 1` and `Idle 2`, two beats each, in `art/motion.ts` (a beat is 0.25 s).
- The great tree is the motif that ties the climbs together (the owner's idea): one trunk, from the forest floor, through the town, to the nest, and never off the screen. `trunkAt` in `paint/tree.ts` says where it is at any height, and everything in the town is fixed to it or to the houses at the edges (`wallBy`). It is the darkest thing behind the climb, and has no outline, because it can't be stood on. `taper` thins it by leaving out columns beside its edges. Limbs (`limb`), which can be kicked, are outlined.
- There is no bracket fungus, front door, signpost, log, treehouse, window, canopy or cloud floor, because the owner had them removed. `RENAMED` and `NO_PICTURE` in `things.ts` let an old draft in the level editor still open.
- There are no birdhouses, no clock tower or water tower, no hen and no geese, because the owner asked for them to go. Your post flies where the geese did (`The sky/Leaf/Blown`), and an umbrella is the kite. The owner was shown a black and white look with red, yellow and green for meaning, and turned it down.
- Random looks in `paint/` go through `looksOf` in `kit.ts`. Painters place everything from the platforms, and must cope with any of them missing.
- The Codixel skill in `.claude/skills/codixel/` helps with making pixel art. It is a working tool, not part of the game, and the rules here win over it: what it makes is a draft until it is a sprite in `sprites8.ts`, in the palette's slots, and movement is sprites or code in `art.ts`, not its PNG or GIF files. It is a copy of https://github.com/mankidev/codixel at 604a9dc without the example images. Only `package.json` is ours: without it Node reads `pixel.js` as a module and it will not load.
- GitHub will not send the editor a file over 1 MB, and `sprites8.ts` is about 0.2 MB.
- Sprites are placed by the middle of their bottom edge and the editor can make them bigger, so do not rely on their size.
- The editor holds the owner's GitHub key in the browser's storage. Its pages may only talk to `api.github.com` (see the policy in each `index.html` under `editor/`). Never put a key in the repo.

## The styles

The owner asked for the first climb in 8-bit and 16-bit, and then for the whole game in 8-bit. The first climb can still be opened by itself in each: `/8-bit/`, `/16-bit/` and `/32-bit/`.

- `art/style.ts` holds the style that is on, which starts as the game's own, `STYLE_8`. An entry file (`src/eight.ts`, `src/sixteen.ts`, `src/first.ts`) puts another on before it imports `main.ts`, so that import has to come first. Code asks `style`, never which page it is on. With `short` on, the game is the woods alone: it starts on the forest floor, ends with the mayor, and has a save of its own and no leaderboard.
- Sprites are in `sprites8.ts`, `sprites16.ts` and `sprites.ts` (32-bit), under the same names. A name that is missing from the first two falls back to the 32-bit drawing. Only the woods are complete in all three, so a new sprite used there needs drawing three times. The town and the sky in `sprites.ts` are no longer seen anywhere but in `/editor/32-bit/`.
- The editor has a page for each style, which pushes from a `sprites8-`, `sprites16-` or `sprites-` branch. The levels and the words are shared, and their editors show the game's own style.
- 16-bit is a Mega Drive: 320 by 224, colours with eight steps of red, green and blue, and each sprite keeps to one of four sets of 15 (`SETS_16` in `sixteen.ts`). One layer scrolls behind. The sky changes colour down the screen, and no sky colour may be one of a tree's. An outline is the darkest shade of what it goes round.
- 32-bit keeps the colours of `palettes.ts`, shades with ramps lit from straight above, and has four layers that scroll at their own speeds.
- `node tools/rules.ts` lists sprites that mix sets. It is not a test, so that the owner's own drawings always go live; the editor tells them instead. `BITS=16` or `BITS=32` in front of `tools/strip.ts`, `shot.ts` or `sheet.ts` draws in that style.
- `synth.chip` roughens the sounds to match. The agent that made it could not hear it.

## Text

- The owner rewrites the words at `/editor/text/`, which rewrites `src/game/text.ts` and opens a pull request from a `text-` branch. Fetch `main` before touching it, and never undo their wording unless asked.
- The owner wants every word a player can read to be editable there, including anything added later. So every one is an entry in `text.ts` named `Place/What it is` or `Place/What it is/Which one`, fetched with `say` or `lines` from `script.ts`. `test/text.test.ts` fails when code outside it has words of its own. `index.html` takes its words from there too, as `{{the name}}`.
- A comment above an entry is shown in the editor, so write it for the owner. An entry that starts on a new line is a list, and the owner may add, remove and reorder its lines.
- `src/editor/stage.ts` has the pictures. It draws each with the game's own functions on the narrowest screen (256) and notes which entries they ask for. A text shown somewhere new needs a picture there, and the test says so.
- The voice: RuneScape's deadpan and British understatement. Birds talk in whole, ordinary sentences, each with a small concern of their own (the mayor's begonias, the owl's parcel). The owner reads a lot and dislikes anything that sounds like AI: strings of clipped fragments ("Three minutes. Same stork."), "not X but Y", sayings, neat threes, a knowing last line. The owl's first lines are the owner's own, and the best example to copy. Labels and prompts stay plain.
- Tests must not expect particular words, because that stops the owner's edits from going live. Compare with `lines` or `say` from `script.ts`.
- A conversation is in a box along the top of the screen (`talk.ts`), a page at a time, with a picture of whoever is speaking, after Celeste. The player's side of it is only ever `...`: a line in `text.ts` with nothing but dots in it is said by the player (`isYours`). The pictures are `Interface/Portrait/...`, 32 by 32, facing right; the box turns the others round. Nothing may be in the top 66 rows while somebody talks, so the corner buttons go. The owner's rule still holds that words must not cover anything the player needs, which is why none come up during the climb.
- What fits is measured where it is drawn: pass `room` to `drawText`, or call `measure`, when text has to keep inside something narrower than the screen.

## Layers

- In 8-bit the backdrop and the mid ground are painted on the same surface as the climb, each thing where its line says, and there is no foreground. What follows about speeds is for the other two styles.
- Four, from the back: backdrop, mid ground, gameplay, foreground. `src/game/art/layers.ts` has their speeds and files each sprite under the layer it was made for. List a new sprite there unless it is for gameplay.
- Anything the player can touch, or that is fixed to something it can touch, has to be in gameplay: the great trunk, the house walls, the boards.
- Trees, houses, stars and clouds that repeat in the slow layers are placed by `paint/`. Everything else outside gameplay is a `decor` line in `layout.ts`, so the owner can move it.
- A slow or fast piece is where its line says when that height is halfway up the screen. `inSlow` in `scenery.ts` does the sum.
- Nothing outside gameplay may have a light top edge that looks like a ledge. Keep the foreground to the sides, where it hides no more than about a third of a ledge, on a phone too.
- Clouds that can be stood on are drawn in front of the player and hide it up to the beak, because the owner wants the sky to feel harder without being harder. `COVER` in `paint/kit.ts` is how far. It is only for show: `sim.ts` knows nothing of it. Sparks come out of the top of the cloud that is drawn, and nothing may cover the player's eyes.
- Things in the slow layers whose foot could show need to fade out at the bottom, because the ground in front moves away from them.

## Levels

- The owner rearranges the climbs at `/editor/levels/`, which rewrites `src/game/level/layout.ts` and opens a pull request from a `levels-` branch. Fetch `main` before touching that file, and never undo something they have moved unless asked.
- One piece to a line, written exactly as `writeThing` in `things.ts` writes it. `things.ts` lists every kind of piece, with its settings and limits. A new mechanic needs an entry there, and is then in the editor.
- `seed` only picks how a piece looks. Never use a platform's `id` for that: adding a ledge would change the look of everything after it.
- `test/course.ts` is a frozen copy of the climbs for testing the rules, so that the owner's edits cannot fail unrelated tests. Do not update it to match. `test/level.test.ts` is the one that looks at the real climbs.
- The owner asked for the game to be "considerably harder", "punishing and frustrating". So a fall should usually go past several ledges, and it has to be the player's own fault: see the hazard first, have somewhere still to wait, and no blind jumps.
- The owner wants three even steps to a climb, each building on the one before. Steps start early: at about 5, 27 and 53% of the height now, so that the last 40% or so needs all three. Nothing announces a step: the owner had the birds that explained hazards removed, and later the signposts. Every hazard has to be easy to see, and to give warning before it acts.
- The owner found the town's old wall-jump section unrecognisable and too linear. Keep more than one way up. Two walls can be climbed between when they are 24 to 72 apart and face each other for 60 or more.
- There is one wind in the sky, on one clock, blowing one way, so that it cannot seem to follow the player. `gale` and `brewing` in `sim.ts` say what it is doing, and `WIND` in `tuning.ts` how long the warning is. Keep a `sock` in sight wherever it blows.
- The owner wants the end of the sky to be tantalising, like the end of Jump King: simple jumps on small ledges, the nest in sight for a while before it is in reach, and a harsh fall from the last one. The nest used to be off to the right, and the owner asked for it and the trunk to go back to the middle. So a leaf now carries you underneath the nest and out the other side, and three small jumps come back to it. The trunk under it is bare, and nothing between the last cloud and the trunk may catch anyone for the next 600 down.
- Tests that need birds or ledges in known places use `test/course.ts` too. The heights of the climbs are in `level/index.ts`, and the scenery lines have to be spread out again when one changes.
- The town and the sky begin on boards (`deck` in `level/index.ts`) with a gap either side, and a fall through a gap carries on into whatever is below. `sim.section` is the furthest of the three reached and never goes down; `Game.whereabouts` picks colours and music by height. Each bird at the start speaks once in an attempt.
- `src/editor/robot.ts` is both the editor's "Can it be climbed?" and that test. It uses `tools/planner.ts` and `tools/bot.ts`, so those must run in a browser.

## Easy to get wrong

- World y points down; the level file gives heights up from the section floor. The field is 320 wide.
- `sim.ts` must stay deterministic and free of drawing. `Math.random` is for visuals and sound only.
- Whoever calls `sim.step` must empty `sim.events`. `Game.update` does.
- A ledge that goes and comes back to the same place leaves a dashed outline there until it does (the owner's rule). Call `outline` in `art.ts` for any new kind.
- Hazards, shutters and feathers run on `sim.t`. Draw them with that clock, not the game's own, or what the player sees is not what hits them.
- Never make a crumbling ledge the only place to wait for something timed. The player has to be able to stand still and watch first.
- A chain of falling feathers must start its descent out of reach of everything but the ledge meant to board it, or people get on one that is already too low.
- Colours are palette slots, not RGB. `PALETTES_8` in `art/eight.ts` says which colour each is in each climb; `palettes.ts` does the same for 32-bit. Ask `coloursAt` or `coloursOf`.
- Do not put a compressor on the audio output. It flattened the jump sound to a quarter of its level. Loudness is set in the `MIX` table in `sound.ts`.
- Times on the leaderboard are only comparable on the same climb. When a change to the levels or `tuning.ts` makes climbing noticeably faster or slower, add one to `COURSE` in `src/game/level/layout.ts`, which starts a fresh board. The level editor offers to do it when pushing.
- `leaderboard/` is deployed to Cloudflare by itself, so nothing in it may import from outside it. A push to `main` updates the service too, through the Cloudflare project connected to this repo.
- The service's `climbs` table has the time and jumps in each of three climbs for entries up to course 6. The owner had that dropped, so nothing is added to it, but what is there is theirs: never delete it, and no reply may include it. Kicking off a wall counts as a jump.
- Animation frames stop in a hidden browser pane. Step it by hand from the console: `overEasy.game.update(...)`, then `overEasy.display.present(layers, tint)` with the result of `overEasy.game.draw(1)`.

## Checking a change

- Always `npm test`. It includes a robot finishing the whole game.
- Levels or `tuning.ts`: also run `tools/playtest.ts` for each section and skill. It plays one climb at a time. When the robot falls out of the bottom, it starts that climb again and the way back is added at its usual pace (`pace` in `bot.ts`). There is no time limit, but the share of runs inside 3:00 still tells one version of a climb from the next. Baseline: novice about 34 / 32 / 9%, decent 99 / 99 / 92%, expert 98 to 100% throughout. Baseline median seconds: novice 250 / 285 / 500, decent 69 / 91 / 108, expert 52 / 59 / 79. A few novices never finish, and in the sky up to a third. A novice falls out of the town about 0.3 times a run and out of the sky about 2, decent 0.02 and 0.15.
- How hard a climb is, is judged by the novice's mistakes for its height: falls and knocks for each 1000 up, about 10.8 / 7.2 / 12.7 now (the sky over 4 seeds; the version before it measured the same). It was 4.9 / 2.7 / 4.9 before the owner asked for the game to be punishing. A climb made longer gets slower without getting harder, so do not judge it by the time.
- Spikes at the near end of a ledge (`bramble` where you come from) are only fair when the ledge is at most about 24 above the lowest point of the one before. At the far end, 38 is fine. A bending branch does not sink at its root, so that is where to wait on one.
- Over 4 seeds, novice shares moved by 6 points at most, novice medians by 13 s and the others by 7 s, except in the sky, where the novice went from 10 to 23% and from 355 to 583 s. Before believing a smaller change, run more seeds (fifth argument). `ROBOT STUCK` means the result is about the robot, not the level: fix `tools/bot.ts`.
- Visuals: `tools/scenes.ts <dir>` photographs the three conversations and the ending without a browser; `tools/strip.ts` draws a section. Look at the images.

## Not yet known

- Robots know the route, so real difficulty is a guess until people report back.
- Sound and music were balanced by measurement; the agent that made them could not hear them.
- Frame pacing was never watched live for long, and touch was tested with simulated events, not on a phone.
