/**
 * The climbs as they were when the level editor was made. The tests of the rules use these, so that a
 * ledge moved in the editor cannot fail a test about something else. Leave it as it is, whatever happens
 * to the real climbs in `src/game/level/layout.ts`: `level.test.ts` looks after those. When a kind of piece goes
 * from the game, its lines here become whatever behaves the same.
 */
import { buildLevel, readLayout } from '../src/game/level/index.ts';
import type { Level } from '../src/game/level/types.ts';

const LAYOUT = {
  /**
   * Up a great tree. The trunk stands at x 128-192, so branches grow either from it or from the trees at
   * the edges. Mostly forgiving: miss, and a lower branch usually catches you. It gets harder in three
   * steps, each with something new: saplings that bend, then brambles, then a jay who drops acorns.
   */
  woods: `
# Forest floor. One new idea at a time, with room to be clumsy.
log x=206 h=14 w=42 tall=14
stump x=278 h=34 w=42 tall=34
branch x=192 h=66 w=60 side=l
branch x=262 h=98 w=58 side=r
branch x=192 h=130 w=42 side=l
shelf x=141 h=160 w=36 seed=8
# First new thing: saplings. The tip sinks while you stand on it, so do not settle in.
sapling x=76 h=190 w=52 side=r sag=18
branch x=0 h=222 w=40 side=l
sapling x=80 h=254 w=48 side=r sag=18

# Mushrooms throw you.
branch x=0 h=284 w=52 side=l
cap x=6 h=295 w=26 rise=92
branch x=74 h=366 w=54 side=r
shelf x=146 h=396 w=30 seed=15
sapling x=192 h=424 w=48 side=l sag=20
branch x=262 h=452 w=58 side=r
cap x=290 h=463 w=26 rise=92

# The hollow: kick from wall to wall, or go round by the twigs.
branch x=192 h=532 w=50 side=l
shelf x=128 h=512 w=64 seed=20
limb x=128 h=732 w=14 tall=220 side=l
limb x=178 h=732 w=14 tall=172 side=r
twig x=290 h=564 w=30 side=r
twig x=192 h=596 w=34 side=l
twig x=290 h=628 w=30 side=r
twig x=192 h=660 w=36 side=l
twig x=280 h=692 w=40 side=r
branch x=192 h=724 w=38 side=l

# Second new thing: brambles. Hop over the first, and do not overshoot the rest.
branch x=66 h=760 w=62 side=r
bramble x=102 h=760 w=8 dir=0 seed=0
twig x=0 h=792 w=36 side=l
bramble x=0 h=792 w=9 dir=1 seed=1
twig x=92 h=825 w=36 side=r
shelf x=148 h=860 w=26 seed=32
twig x=192 h=892 w=30 side=l
branch x=270 h=920 w=50 side=r
cap x=294 h=931 w=24 rise=104
branch x=192 h=1012 w=38 side=l
shelf x=144 h=1044 w=24 seed=37
branch x=90 h=1076 w=38 side=r
branch x=0 h=1108 w=38 side=l
bramble x=0 h=1108 w=13 dir=1 seed=2

# Canopy. Longer leaps, a long way down, and the third new thing: somebody dropping acorns.
nestbox x=58 h=1140 w=22
twig x=98 h=1172 w=30 side=r
shelf x=150 h=1204 w=22 seed=42
# Something to land on while you learn about the acorns.
branch x=258 h=1080 w=62 side=r
branch x=192 h=1238 w=32 side=l
nestbox x=249 h=1270 w=24
acorn x=261 h=1424 drop=154 period=3.2 phase=0 seed=3
branch x=281 h=1304 w=39 side=r
bramble x=309 h=1304 w=11 dir=-1 seed=4
twig x=192 h=1334 w=38 side=l
acorn x=217 h=1476 drop=142 period=2.6 phase=0.4 seed=5
shelf x=146 h=1366 w=22 seed=48
sapling x=88 h=1398 w=40 side=r sag=18
branch x=0 h=1430 w=34 side=l

# Hanging nests, then one last mushroom up through the leaves.
nest x=68 h=1462 w=24 ax=18 ay=2 period=3.8 phase=0
shelf x=144 h=1492 w=24 seed=52
nest x=218 h=1524 w=24 ax=20 ay=2 period=4.2 phase=0.25
branch x=280 h=1556 w=40 side=r
twig x=192 h=1586 w=40 side=l
acorn x=216 h=1700 drop=114 period=2.4 phase=0.7 seed=6
shelf x=144 h=1616 w=24 seed=56
branch x=66 h=1644 w=62 side=r
cap x=70 h=1656 w=30 rise=112

# Who lives here, and what they say.
bird x=172 h=160 face=-1 hat=none say="Young branches bend. Keep moving."
bird x=225 h=724 face=-1 hat=none say="Brambles across the way. Hop over."
bird x=63 h=1140 face=-1 hat=none say="Jays up there. They drop acorns. They are not sorry."
`,

  /**
   * Upper Perching. Nobody here needs stairs, so there are none. Three steps up in difficulty: washing
   * lines that run on pulleys, then shutters that open and close, then cuckoos behind little doors.
   */
  town: `
# Market.
crate x=134 h=20 w=24 tall=20
awning x=172 h=52 w=56 rise=100
crate x=0 h=24 w=28 tall=24
sill x=0 h=58 w=28 side=l seed=65
lamp x=66 h=90 w=18
balcony x=0 h=122 w=36 side=l
balcony x=274 h=126 w=46 side=r

# Washing day. The lines give a little underfoot, and after the first one they run: the first new thing.
washing x=84 h=158 w=164 sag=9 run=0 seed=69
sill x=292 h=192 w=28 side=r seed=70
balcony x=0 h=192 w=42 side=l
washing x=66 h=226 w=172 sag=9 run=-36 seed=72
lamp x=252 h=258 w=18
balcony x=288 h=290 w=32 side=r
washing x=112 h=320 w=136 sag=8 run=40 seed=75
lamp x=80 h=350 w=18
balcony x=0 h=382 w=40 side=l
awning x=60 h=400 w=44 rise=100

# The alley between two birdhouses. Pegs round the side are slower but surer.
bridge x=112 h=474 w=142
limb x=66 h=716 w=62 tall=214 side=l
limb x=172 h=746 w=64 tall=244 side=r
peg x=128 h=606 w=12
sill x=296 h=506 w=24 side=r seed=83
peg x=236 h=538 w=16
sill x=300 h=570 w=20 side=r seed=85
peg x=236 h=602 w=16
sill x=300 h=634 w=20 side=r seed=87
peg x=236 h=666 w=16
sill x=300 h=698 w=20 side=r seed=89

# Shop signs, or wait for the bucket. Second new thing: shutters, which close again.
bucket x=140 h=730 w=20 rise=172 period=8 phase=0
sign x=260 h=776 w=24 seed=91
shutter x=294 h=808 w=26 side=r open=2.4 period=3.8 phase=0
sign x=228 h=838 w=24 seed=93
tile x=182 h=870 w=24
bridge x=92 h=900 w=38
balcony x=0 h=930 w=40 side=l

# Rooftops. Loose tiles, narrow ridges, a wire.
roof x=76 h=962 w=30 seed=97
wire x=122 h=992 w=98 sag=7 run=0
roof x=242 h=1022 w=28 seed=99
shutter x=294 h=1054 w=26 side=r open=2.1 period=3.6 phase=0.3
roof x=236 h=1086 w=26 seed=101
tile x=182 h=1118 w=24
roof x=120 h=1148 w=28 seed=103
roof x=64 h=1180 w=24 seed=104
shutter x=0 h=1212 w=28 side=l open=2 period=3.4 phase=0.6
awning x=46 h=1228 w=34 rise=104
roof x=106 h=1306 w=26 seed=107
wire x=152 h=1336 w=104 sag=7 run=-30
shutter x=292 h=1366 w=28 side=r open=2.2 period=3.6 phase=0.1
lamp x=252 h=1398 w=18

# The clock tower, climbed from the inside. Third new thing: cuckoos. Stand clear of the little doors.
bridge x=158 h=1430 w=74
limb x=86 h=1880 w=14 tall=408 side=l
limb x=220 h=1880 w=14 tall=370 side=r
sill x=100 h=1462 w=34 side=l seed=114
sill x=182 h=1494 w=38 side=r seed=115
cuckoo x=220 h=1494 side=r period=2.8 phase=0
nest x=148 h=1528 w=24 ax=26 ay=2 period=3.4 phase=0
sill x=100 h=1560 w=20 side=l seed=117
tile x=144 h=1592 w=26
sill x=192 h=1624 w=28 side=r seed=119
cuckoo x=220 h=1624 side=r period=2.5 phase=0.4
nest x=136 h=1656 w=26 ax=18 ay=4 period=3 phase=0.2
sill x=100 h=1688 w=26 side=l seed=121
cuckoo x=100 h=1688 side=l period=2.5 phase=0.8
tile x=148 h=1720 w=24
sill x=200 h=1750 w=20 side=r seed=123
nest x=148 h=1784 w=24 ax=24 ay=2 period=3 phase=0.5
sill x=100 h=1816 w=30 side=l seed=125
cuckoo x=100 h=1816 side=l period=2.4 phase=0.2
sill x=188 h=1846 w=32 side=r seed=126
awning x=134 h=1868 w=38 rise=170

# Who lives here, and what they say.
bird x=200 h=16 face=-1 hat=chef say="That awning is not a trampoline."
bird x=10 h=122 face=1 hat=bonnet say="Mind the washing."
bird x=308 h=290 face=-1 hat=cap say="Stairs? What are stairs?"
bird x=124 h=474 face=1 hat=bowler say="Most of us just fly."
bird x=82 h=716 face=1 hat=cap say="Bucket goes up. Bucket comes down."
bird x=10 h=930 face=1 hat=bonnet say="Those roofs are older than they look."
bird x=168 h=1430 face=1 hat=bonnet say="Everybody is asleep. Do not wake the hen."
bird x=10 h=192 face=-1 hat=bonnet say="This line runs. So should you."
bird x=230 h=746 face=-1 hat=bowler say="Shutters rattle just before they shut."
bird x=226 h=1430 face=-1 hat=cap say="Cuckoos upstairs. Mind the little doors."
`,

  /**
   * Nothing underneath but sky. Miss here and you generally go all the way down. Three steps up in
   * difficulty: warm air to ride, then storm clouds, then falling feathers.
   */
  sky: `
# Finding your feet.
cloud x=226 h=32 w=50
cloud x=277 h=64 w=38
wisp x=187 h=96 w=34
cloud x=99 h=126 w=34
# First new thing: warm air. Jump in and it carries you up; steer out at the top.
updraft x=46 h=112 w=42 tall=88
cloud x=6 h=190 w=30
wisp x=62 h=222 w=30
cloud x=123 h=252 w=30

# Big leaves on the wind, heading east, then west.
leaves h=286 speed=46 gap=96 offset=0 climb=0
cloud x=271 h=318 w=34
leaves h=352 speed=-48 gap=96 offset=40 climb=0
cloud x=13 h=384 w=32
wisp x=74 h=416 w=28
cloud x=132 h=446 w=28
cloud x=192 h=478 w=24

# A balloon. The top is springy.
basket x=248 h=508 w=30 ax=0 ay=8 period=6 phase=0
cloud x=188 h=540 w=22
updraft x=140 h=482 w=38 tall=130
cloud x=184 h=602 w=20
balloon x=236 h=618 w=54 rise=124 ax=0 ay=8 period=6 phase=0
cloud x=162 h=708 w=30

# Gusts. Wait for the lull, or lean into it. Second new thing: storm clouds. Leave before they go off.
# Only ever put one where the step before it is somewhere you can wait.
gust h=716 tall=294 force=42 period=5.2 phase=0
cloud x=102 h=740 w=28
kite x=52 h=772 w=26 ax=10 ay=3 period=4.4 phase=0
storm x=0 h=804 w=34 period=3.6 phase=0
wisp x=58 h=836 w=28
cloud x=112 h=868 w=28
kite x=176 h=900 w=26 ax=12 ay=3 period=4.8 phase=0.5
storm x=242 h=932 w=34 period=3.4 phase=0.5
cloud x=190 h=964 w=26
storm x=126 h=994 w=36 period=3.4 phase=0.2

# Rush hour.
leaves h=1026 speed=-44 gap=96 offset=0 climb=0
leaves h=1059 speed=48 gap=120 offset=70 climb=0
leaves h=1092 speed=-52 gap=120 offset=30 climb=0
cloud x=7 h=1124 w=32
cloud x=60 h=1155 w=26
storm x=92 h=1186 w=46 period=3.2 phase=0.7

# One leaf is going up. Get on.
leaves h=1131 speed=44 gap=160 offset=0 climb=324
cloud x=276 h=1392 w=38
cloud x=218 h=1424 w=36
# Third new thing: feathers. They only go down, so hop off before they take you with them.
feathers x=152 h=1504 drop=74 count=2 period=5.6
cloud x=100 h=1479 w=28
updraft x=36 h=1470 w=40 tall=94
cloud x=86 h=1552 w=22

# The last tree in the world, and the wind that lives there.
gust h=1560 tall=400 force=-40 period=4.8 phase=0.3
branch x=126 h=1586 w=32 side=r
branch x=162 h=1620 w=40 side=l
kite x=238 h=1652 w=24 ax=14 ay=3 period=4.2 phase=0
branch x=162 h=1684 w=34 side=l
branch x=128 h=1719 w=30 side=r
feathers x=80 h=1800 drop=74 count=2 period=5.6
branch x=132 h=1778 w=26 side=r
leaves h=1814 speed=52 gap=120 offset=20 climb=0
branch x=162 h=1851 w=30 side=l
feathers x=208 h=1932 drop=74 count=2 period=5.6
branch x=162 h=1908 w=28 side=l
branch x=134 h=1945 w=24 side=r
feathers x=86 h=2026 drop=74 count=2 period=5.6
branch x=136 h=2004 w=22 side=r
branch x=162 h=2038 w=26 side=l
branch x=136 h=2068 w=22 side=r

# Who lives here, and what they say.
bird x=128 h=126 face=-1 hat=none say="Warm air, that. Jump in, then lean out at the top."
bird x=126 h=740 face=-1 hat=none say="Black clouds crackle. Then they bite."
bird x=247 h=1424 face=-1 hat=none say="Feathers only go down. Do not stay for the ride."
`,
};

export const course = (): Level => buildLevel(readLayout(LAYOUT), [1710, 2000, 2100], 160);
