/**
 * Every word a player can read, apart from what the birds in the climbs say, which is with the birds in
 * `level/layout.ts`. The text editor (editor/text/) shows whatever is in this list and in those lines, and
 * rewrites them in place, so a new text only has to be added here and fetched with `say` or `lines`.
 *
 * The name says where it turns up: Place/What it is, or Place/What it is/Which one. A comment above a text is
 * shown in the editor. A text that starts on a new line is a list, one line to a speech bubble or a choice.
 * {Things in braces} are filled in by the game. Only letters that have a sprite can be drawn.
 * Keep to this layout: `src/editor/textfile.ts` reads and writes it.
 */
export const TEXT = {
  // ---- The first screen

  'The first screen/Start/On a keyboard': `Press space to jump`,
  'The first screen/Start/On a phone': `Tap to jump`,
  'The first screen/Start/With a gamepad': `Press A to jump`,
  // When the browser cannot hear the keys yet.
  'The first screen/Start/Before the page is clicked': `Click to jump`,
  // Under the line above, for somebody who has reached a checkpoint.
  'The first screen/Carry on': `and carry on from {climb}`,
  'The first screen/Start over/With keys': `or press N to start again`,
  'The first screen/Start over/On a phone': `or tap here to start again`,
  'The first screen/Best time': `Your best time is {time}`,

  // ---- The names of the climbs

  // Shown as the clock starts, and on the first screen.
  'The names of the climbs/First climb': `Lower Perching`,
  'The names of the climbs/Second climb': `Upper Perching`,
  'The names of the climbs/Third climb': `Much Higher`,
  'The names of the climbs/Above the name': `{number} of 3`,

  // ---- The owl

  // After falling out of the nest for the first time.
  'The owl/First meeting': `
Why did you do that?
You'll have to climb back up to your nest now...
You'll have to climb through the forest, the undercity, and the clouds to reach it.
You get three minutes for each of them. After that a stork carries you back down, because he's paid by the trip.
{how to play}
You can jump off walls, too. I don't know why.
The clock won't start until you jump, so have a stretch first if you like.
`,
  'The owl/How to play/On a keyboard': `Use the arrow keys to run and space to jump. If you hold space down, you'll jump higher.`,
  'The owl/How to play/On a phone': `Use your left thumb to run and your right thumb to jump. If you hold it down, you'll jump higher.`,
  'The owl/How to play/With a gamepad': `Use the stick to run and A to jump. If you hold A down, you'll jump higher.`,
  // At the bottom of the screen while the owl talks.
  'The owl/Turning the page/On a keyboard': `Press space to continue`,
  'The owl/Turning the page/On a phone': `Tap to continue`,
  'The owl/Turning the page/With a gamepad': `Press A to continue`,
  'The owl/Turning the page/Before the page is clicked': `Click to continue`,
  // For players who have done this before.
  'The owl/Meeting again': `
Have you jumped out of your nest again? You still only get three minutes for each climb, I'm afraid.
`,
  // One of these, when the stork drops you back in the woods.
  'The owl/Back at the bottom': `
I kept your place in the queue, although there isn't really a queue.
Bad luck! I was going to shout, but it seemed rude.
Would you like a biscuit before you go back up?
`,

  // ---- The mayor

  // At the first checkpoint.
  'The mayor/Welcome': `
Well done!
Welcome to Upper Perching! I'm the mayor, which is why they let me have the hat.
I'm sorry about the stairs. We did have some, but everybody who lives here can fly.
You've got three minutes to get to the top of the town. I'd come with you, but I have a meeting about a bin.
`,
  // One of these, when the stork drops you back in the town.
  'The mayor/Back at the bottom': `
Could you ask the stork not to land on my begonias?
I saved you some cake and then I ate it, which I do regret.
Somebody rang to say a bird fell past their window. I said I'd look into it.
`,

  // ---- The rooster

  // At the second checkpoint.
  'The rooster/Before crowing': `
Well done!
All that falling over has woken everybody up.
That's supposed to be my job. I'm going to do it anyway, if you don't mind.
`,
  'The rooster/After crowing': `
Right, I feel much better. It's all clouds from here, and the leaves won't stop for you.
`,
  // One of these, when the stork drops you back at the start of the sky.
  'The rooster/Back at the bottom': `
Good morning! I have to say that, even in the afternoon.
Did you see my house from up there? I've just had the roof done.
One of the sparrows says you trod on him.
`,

  // ---- The stork

  // When the clock runs out. The first time it is the first line, then the second, and so on round.
  'The stork/Out of time': `
That's your three minutes, I'm afraid. Hop in.
Could you keep still, please? I have dropped people before.
I'm supposed to be delivering a baby in ten minutes.
If you want to complain, you have to fill in a form at the top.
You're a lot heavier than a baby, if you don't mind me saying.
You're very good for business, you know. I'm paid by the trip.
`,
  // Instead of the next line above, when you got further than before.
  'The stork/Out of time, but higher': `You got further up that time. It took me ages to find you.`,
  // At the nest, once you are home.
  'The stork/Welcome home': `
Well done.
{how many rides}
I'd stay in the nest for a bit now, if I were you.
`,
  'The stork/How many rides/None': `I didn't have to carry you once, and I'd kept the whole afternoon free for it.`,
  'The stork/How many rides/One': `I only had to carry you down once, which was very considerate of you.`,
  'The stork/How many rides/More': `I had to carry you down {rides} times, so some of today's babies are going to be very late.`,

  // ---- Birds in passing

  // A sparrow pops up in the corner with one of these after a really long drop. They come in any order.
  'Birds in passing/Sparrow, after a long fall': `
Are you all right? That was quite a long way.
I think you dropped something. Oh no, it was you.
Have you tried flapping?
Sorry, I wasn't watching. Could you do it again?
If you see my keys down there, give me a shout.
That's the furthest I've seen anybody fall this week.
Don't worry, there were only about forty of us watching.
I bet my brother a worm that you'd make it.
You were doing really well until you fell off.
My cousin fell off that once, and then he remembered he could fly.
Ooh, that looked sore.
I'd have gone left there, but I didn't like to say.
`,
  // As you pass the balloon in the sky.
  'Birds in passing/Sparrow in the balloon': `Excuse me, this is a private balloon!`,

  // ---- Pausing

  'Pausing/Title': `Paused`,
  'Pausing/On a phone/Do this': `Tap`,
  'Pausing/On a phone/To': `carry on`,
  'Pausing/Carry on/Key': `Space`,
  'Pausing/Carry on/What it does': `carry on`,
  'Pausing/Checkpoint/Key': `R`,
  'Pausing/Checkpoint/What it does': `go back to the checkpoint`,
  'Pausing/Music/Key': `M`,
  'Pausing/Music/What it does': `music on or off`,
  'Pausing/Game sounds/Key': `G`,
  'Pausing/Game sounds/What it does': `game sounds on or off`,
  'Pausing/Run/Key': `← →`,
  'Pausing/Run/What it does': `run`,
  'Pausing/Jump/Key': `Space`,
  'Pausing/Jump/What it does': `jump, or hold to go higher`,

  // ---- Notes in the corner

  // For a moment, when a sound button is pressed.
  'Notes in the corner/Music/On': `Music on`,
  'Notes in the corner/Music/Off': `Music off`,
  'Notes in the corner/Game sounds/On': `Game sounds on`,
  'Notes in the corner/Game sounds/Off': `Game sounds off`,

  // ---- The card at the end

  'The card at the end/Title': `You're home`,
  'The card at the end/Your time': `Your time`,
  'The card at the end/Your jumps': `Jumps`,
  'The card at the end/Your falls': `Falls`,
  'The card at the end/Your stork rides': `Stork rides`,
  'The card at the end/Your best time': `Best time`,
  'The card at the end/Button/Play again': `Go again`,
  'The card at the end/Button/Join the leaderboard': `Add my name`,
  'The card at the end/Button/See the leaderboard': `Scores`,
  // Under the card, on every page of it.
  'The card at the end/Choosing/On a keyboard': `← → to choose, space to pick`,
  'The card at the end/Choosing/With a gamepad': `← → to choose, A to pick`,
  'The card at the end/Only one button/On a keyboard': `Space to go again`,
  'The card at the end/Only one button/With a gamepad': `A to pick`,

  // ---- Adding your name

  'Adding your name/Title': `What's your name?`,
  'Adding your name/Your climb': `{time}, {falls}, {rides}`,
  'Adding your name/Falls/One': `{number} fall`,
  'Adding your name/Falls/None or several': `{number} falls`,
  'Adding your name/Stork rides/One': `{number} stork ride`,
  'Adding your name/Stork rides/None or several': `{number} stork rides`,
  'Adding your name/Button/Add': `Add`,
  'Adding your name/Button/Go back': `No thanks`,
  // Under the card, while typing.
  'Adding your name/Which keys': `Enter to add, Esc to go back`,
  'Adding your name/Please wait': `Looking for a pen...`,
  // Offered to players with a gamepad and nothing to type on. Twelve letters at most.
  'Adding your name/Suggested names': `
Lord Beaky
Big Sandra
Nigel
Not A Pigeon
Wren99
Mavis
Auntie Jean
Wingnut
Martin
Doreen
`,
  'Adding your name/Refused/Nothing typed': `Please use letters or numbers.`,
  'Adding your name/Refused/Rude': `I'm not writing that down.`,
  // For a time nobody could have managed.
  'Adding your name/Refused/Too good to be true': `The stork says that can't be right.`,

  // ---- The leaderboard

  'The leaderboard/Title': `Pecking order`,
  // Headings over the numbers.
  'The leaderboard/Above the jumps': `Jumps`,
  'The leaderboard/Above the times': `Time`,
  'The leaderboard/Please wait': `Fetching the list...`,
  'The leaderboard/Empty': `Nobody's on here yet.`,
  'The leaderboard/Too many people': `There's a queue. Try in a minute.`,
  'The leaderboard/Not working': `That didn't work. Try again?`,
  'The leaderboard/Button/Try again': `Try again`,

  // ---- Around the game

  // On the browser tab, and on the card people see when somebody sends them the link.
  'Around the game/Browser tab': `Over Easy`,
  // Never seen, but read out to players who cannot see the screen.
  'Around the game/Read out/The game': `Over Easy, a climbing game. Use the arrow keys to run and space to jump.`,
  'Around the game/Read out/The name box': `Your name for the leaderboard`,
} as const;
