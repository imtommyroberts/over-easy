/**
 * The three climbs, one thing to a line. Heights (`h`) are measured up from the floor of the climb, and
 * `things.ts` says what each kind of thing is. The level editor rewrites this file, so keep to its shape:
 * lines starting with # are comments, and new things may go anywhere in the list.
 */

/**
 * Times are only comparable on the same climb. Add one whenever a change here or in `tuning.ts` makes
 * climbing noticeably faster or slower, and everybody starts again on a fresh leaderboard. The editor does
 * this by itself when asked to.
 */
export const COURSE = 3;

export const LAYOUT = {
  /**
   * Up a great tree. The trunk stands at x 128-192, so branches grow either from it or from the trees at
   * the edges. Mostly forgiving: miss, and a lower branch usually catches you. Three even steps, each with
   * something new on top of what came before: branches that bend, then brambles, then jays who drop acorns.
   * The canopy needs all three.
   */
  woods: `
# STEP ONE, from the floor to about 710: branches that bend. The tip sinks while you stand on it.
log x=206 h=14 w=42 tall=14
stump x=278 h=34 w=42 tall=34
branch x=192 h=66 w=56 side=l
branch x=262 h=98 w=58 side=r
branch x=192 h=130 w=42 side=l
shelf x=143 h=160 w=32 seed=8
sapling x=87 h=190 w=41 side=r sag=18
branch x=0 h=222 w=34 side=l
sapling x=89 h=254 w=39 side=r sag=20
branch x=0 h=284 w=43 side=l
cap x=6 h=295 w=26 rise=92
branch x=81 h=366 w=47 side=r
# The two on the right are for catching you.
branch x=250 h=330 w=70 side=r
branch x=192 h=361 w=44 side=l
shelf x=151 h=396 w=19 seed=15
# Two bending ones in a row: no stopping to think.
sapling x=192 h=427 w=35 side=l sag=20
sapling x=283 h=458 w=37 side=r sag=20
branch x=192 h=490 w=32 side=l
shelf x=147 h=521 w=17 seed=20
sapling x=86 h=552 w=42 side=r sag=22
branch x=0 h=584 w=32 side=l
sapling x=91 h=615 w=37 side=r sag=22
branch x=252 h=602 w=68 side=r
branch x=192 h=628 w=40 side=l
shelf x=149 h=646 w=17 seed=32
sapling x=192 h=677 w=35 side=l sag=22
branch x=278 h=708 w=42 side=r
cap x=292 h=719 w=24 rise=92

# STEP TWO, from about 710 to 1420: brambles, and the bending branches are still here.
branch x=0 h=758 w=61 side=l
branch x=85 h=789 w=43 side=r
branch x=192 h=788 w=40 side=l
shelf x=149 h=820 w=19 seed=37
branch x=74 h=852 w=54 side=r
bramble x=96 h=852 w=13 dir=0 seed=0
branch x=0 h=884 w=32 side=l
bramble x=0 h=884 w=13 dir=1 seed=1
twig x=91 h=916 w=37 side=r

# The hollow. In at the bottom, kick up, out through the hole, round by the branches, and in again higher up.
shelf x=128 h=946 w=64 seed=20
bramble x=165 h=946 w=13 dir=-1 seed=2
bark x=178 h=1064 w=14 tall=118 side=r
bark x=128 h=1096 w=14 tall=104 side=l
sapling x=192 h=1068 w=32 side=l sag=20
branch x=272 h=1100 w=48 side=r
bramble x=294 h=1100 w=26 dir=-1 seed=3
sapling x=192 h=1131 w=32 side=l sag=20
shelf x=145 h=1162 w=17 seed=42
bark x=178 h=1290 w=14 tall=84 side=r
bark x=128 h=1270 w=14 tall=104 side=l
branch x=88 h=1282 w=40 side=r
# Somewhere to land, for when that goes wrong.
branch x=0 h=1250 w=31 side=l
branch x=0 h=1314 w=31 side=l
bramble x=0 h=1314 w=13 dir=1 seed=4
sapling x=92 h=1346 w=36 side=r sag=26
shelf x=151 h=1378 w=17 seed=48
branch x=192 h=1410 w=56 side=l
bramble x=212 h=1410 w=13 dir=0 seed=5

# STEP THREE, from about 1420: jays drop acorns wherever there are old shells.
nestbox x=252 h=1442 w=24
acorn x=264 h=1584 drop=142 period=3.2 phase=0 seed=3
branch x=289 h=1474 w=31 side=r
bramble x=308 h=1474 w=12 dir=-1 seed=6
sapling x=192 h=1506 w=36 side=l sag=26
shelf x=149 h=1538 w=17 seed=52
nest x=92 h=1570 w=24 ax=14 ay=2 period=3.8 phase=0.4
branch x=0 h=1538 w=54 side=l
branch x=0 h=1602 w=42 side=l
acorn x=22 h=1742 drop=140 period=2.8 phase=0.3 seed=4
sapling x=94 h=1634 w=34 side=r sag=26
shelf x=147 h=1666 w=19 seed=56
twig x=192 h=1698 w=33 side=l
branch x=260 h=1666 w=60 side=r
acorn x=214 h=1838 drop=140 period=2.6 phase=0.4 seed=5

# The canopy: all three at once, from about 1720 to the leaves.
branch x=284 h=1730 w=36 side=r
bramble x=304 h=1730 w=16 dir=-1 seed=7
sapling x=192 h=1762 w=36 side=l sag=26
acorn x=214 h=1890 drop=128 period=3 phase=0.6 seed=6
shelf x=149 h=1794 w=17 seed=58
branch x=78 h=1826 w=50 side=r
bramble x=94 h=1826 w=13 dir=0 seed=8
branch x=0 h=1794 w=57 side=l
sapling x=0 h=1860 w=32 side=l sag=26
acorn x=34 h=2000 drop=140 period=3.2 phase=0.3 seed=7
nestbox x=53 h=1894 w=22
sapling x=97 h=1926 w=31 side=r sag=26
branch x=253 h=1926 w=67 side=r
branch x=192 h=1942 w=39 side=l
shelf x=147 h=1958 w=19 seed=60
nest x=214 h=1988 w=24 ax=20 ay=2 period=3.6 phase=0
branch x=288 h=2020 w=32 side=r
bramble x=305 h=2020 w=15 dir=-1 seed=9
acorn x=286 h=2130 drop=110 period=2.6 phase=0.7 seed=8
sapling x=192 h=2050 w=32 side=l sag=26
shelf x=147 h=2066 w=19 seed=62
branch x=78 h=2050 w=50 side=r
cap x=70 h=2062 w=30 rise=100

# Who lives here, and what they say.
bird x=172 h=160 face=-1 hat=none say="Young branches bend. Keep moving."
bird x=226 h=788 face=-1 hat=none say="Brambles from here. Hop over."
bird x=250 h=1410 face=-1 hat=none say="Jays up there. They drop acorns. They are not sorry."

# A sign where each step begins.
decor x=149 h=160 art="The woods/Signpost/Bending branches" face=1 layer=back
decor x=206 h=788 art="The woods/Signpost/Brambles" face=1 layer=back
decor x=238 h=1410 art="The woods/Signpost/Falling acorns" face=1 layer=back

# Scenery in the other layers: the backdrop and mid ground behind, the foreground in front.
decor x=44 h=4 art="The woods/Toadstools/In the distance" face=1 layer=midground
decor x=262 h=14 art="The woods/Toadstools/In the distance" face=-1 layer=midground
decor x=-10 h=-22 art="The woods/Fern/Large" face=1 layer=foreground
decor x=332 h=-22 art="The woods/Fern/Large" face=-1 layer=foreground
decor x=28 h=-16 art="The woods/Fern/Small" face=1 layer=foreground
decor x=351 h=238 art="The woods/Leafy bough/Overhanging" face=-1 layer=foreground
decor x=-31 h=488 art="The woods/Leafy bough/Overhanging" face=1 layer=foreground
decor x=351 h=776 art="The woods/Leafy bough/Overhanging" face=-1 layer=foreground
decor x=-31 h=1001 art="The woods/Leafy bough/Overhanging" face=1 layer=foreground
decor x=351 h=1264 art="The woods/Leafy bough/Overhanging" face=-1 layer=foreground
decor x=-31 h=1539 art="The woods/Leafy bough/Overhanging" face=1 layer=foreground
decor x=351 h=1777 art="The woods/Leafy bough/Overhanging" face=-1 layer=foreground
decor x=-4 h=338 art="The woods/Ivy/Hanging" face=1 layer=foreground
decor x=324 h=626 art="The woods/Ivy/Hanging" face=-1 layer=foreground
decor x=-4 h=1126 art="The woods/Ivy/Hanging" face=1 layer=foreground
decor x=324 h=1402 art="The woods/Ivy/Hanging" face=-1 layer=foreground
decor x=-4 h=1664 art="The woods/Ivy/Hanging" face=1 layer=foreground
decor x=324 h=1902 art="The woods/Ivy/Hanging" face=-1 layer=foreground
`,

  /**
   * Upper Perching. Nobody here needs stairs, so there are none. Three even steps, each on top of what
   * came before: washing lines that run on pulleys, then shutters that open and close, then cuckoos behind
   * little doors. The clock tower needs all three.
   */
  town: `
# STEP ONE, from the square to about 800: washing lines that run on pulleys.
crate x=134 h=20 w=24 tall=20
awning x=172 h=52 w=54 rise=100
crate x=0 h=24 w=28 tall=24
sill x=0 h=58 w=28 side=l seed=65
lamp x=66 h=90 w=18
balcony x=0 h=122 w=38 side=l
balcony x=274 h=126 w=46 side=r
washing x=84 h=158 w=162 sag=9 run=26 seed=69
sill x=292 h=192 w=28 side=r seed=70
balcony x=0 h=192 w=40 side=l
washing x=66 h=226 w=170 sag=9 run=-40 seed=72
lamp x=252 h=258 w=18
balcony x=288 h=290 w=32 side=r
washing x=114 h=322 w=132 sag=8 run=42 seed=75
lamp x=80 h=354 w=18
balcony x=0 h=386 w=38 side=l
awning x=60 h=404 w=42 rise=100

# The alley between two birdhouses, off a line that will not wait. Pegs round the side are slower but surer.
washing x=108 h=478 w=144 sag=8 run=-44 seed=77
house x=66 h=730 w=62 tall=214 seed=80 side=l
house x=172 h=760 w=64 tall=244 seed=81 side=r
peg x=128 h=620 w=12
sill x=296 h=510 w=24 side=r seed=83
peg x=236 h=542 w=16
sill x=300 h=574 w=20 side=r seed=85
peg x=236 h=606 w=16
sill x=300 h=638 w=20 side=r seed=87
peg x=236 h=670 w=16
sill x=300 h=702 w=20 side=r seed=89
peg x=236 h=732 w=16

# STEP TWO, from about 800 to 1600: shutters that open and close, and the lines still run.
bucket x=140 h=744 w=20 rise=172 period=8 phase=0
sign x=260 h=790 w=24 seed=91
shutter x=296 h=822 w=24 side=r open=2.4 period=3.8 phase=0
sign x=228 h=852 w=24 seed=93
tile x=183 h=884 w=22
bridge x=92 h=914 w=38
balcony x=0 h=944 w=36 side=l
roof x=77 h=976 w=26 seed=97
shutter x=0 h=1008 w=28 side=l open=2.2 period=3.6 phase=0.4
wire x=66 h=1040 w=122 sag=7 run=38
roof x=229 h=1072 w=28 seed=99
shutter x=296 h=1104 w=24 side=r open=2.1 period=3.6 phase=0.3
roof x=237 h=1136 w=24 seed=101
tile x=185 h=1168 w=22
roof x=123 h=1198 w=24 seed=103
roof x=61 h=1230 w=26 seed=104
shutter x=0 h=1262 w=26 side=l open=2 period=3.4 phase=0.6
awning x=46 h=1278 w=34 rise=104
roof x=107 h=1356 w=22 seed=107
wire x=152 h=1388 w=102 sag=7 run=-30
shutter x=294 h=1420 w=26 side=r open=2.1 period=3.5 phase=0.1
lamp x=248 h=1452 w=18
tile x=193 h=1484 w=22
roof x=135 h=1514 w=24 seed=109
roof x=75 h=1546 w=22 seed=110
shutter x=0 h=1578 w=30 side=l open=2 period=3.4 phase=0.2

# STEP THREE, from about 1600: cuckoos. Stand clear of the little doors.
bridge x=69 h=1610 w=58
balcony x=0 h=1642 w=40 side=l
cuckoo x=0 h=1642 side=l period=2.8 phase=0
roof x=77 h=1674 w=24 seed=113
wire x=136 h=1704 w=118 sag=7 run=50
balcony x=278 h=1736 w=42 side=r
cuckoo x=320 h=1736 side=r period=2.6 phase=0.3
lamp x=226 h=1768 w=18
roof x=165 h=1798 w=24 seed=116
tile x=110 h=1828 w=20
roof x=55 h=1860 w=24 seed=118
shutter x=0 h=1890 w=28 side=l open=2.1 period=3.5 phase=0.5
cuckoo x=0 h=1890 side=l period=3.5 phase=0.08

# The clock tower: all three at once, from 1920 to the hen on top. One wall is long gone, and a line runs out through the gap.
bridge x=63 h=1920 w=110
tower x=86 h=2296 w=14 tall=346 side=l
tower x=220 h=2296 w=14 tall=182 side=r
beam x=100 h=1952 w=30 side=l seed=114
cuckoo x=100 h=1952 side=l period=2.8 phase=0
wire x=150 h=1984 w=134 sag=7 run=52
shutter x=294 h=2016 w=26 side=r open=2.1 period=3.5 phase=0.2
sign x=258 h=2047 w=24 seed=119
plank x=190 h=2074 w=26
# Once round the clock.
wheel x=160 h=2140 w=24 count=4 period=9
beam x=192 h=2208 w=28 side=r seed=121
cuckoo x=220 h=2208 side=r period=2.2 phase=0.5
shutter x=100 h=2240 w=41 side=l open=2.2 period=3.6 phase=0.7
hen x=148 h=2264 w=38 rise=170

# Who lives here, and what they say.
bird x=200 h=16 face=-1 hat=chef say="That awning is not a trampoline."
bird x=10 h=122 face=1 hat=bonnet say="Mind the washing. The lines run, and so should you."
bird x=308 h=290 face=-1 hat=cap say="Stairs? What are stairs?"
bird x=82 h=730 face=1 hat=cap say="Bucket goes up. Bucket comes down."
bird x=230 h=760 face=-1 hat=bowler say="Shutters rattle just before they shut."
bird x=10 h=944 face=1 hat=bonnet say="Those roofs are older than they look."
bird x=120 h=1610 face=-1 hat=cap say="Cuckoos from here up. Mind the little doors."
bird x=166 h=1920 face=-1 hat=bonnet say="Everybody is asleep. Do not wake the hen."

# A sign where each step begins.
decor x=24 h=122 art="The town/Signpost/Running lines" face=1 layer=back
decor x=212 h=760 art="The town/Signpost/Shutters" face=1 layer=back
decor x=104 h=1610 art="The town/Signpost/Cuckoos" face=1 layer=back

# Scenery in the other layers: the backdrop and mid ground behind, the foreground in front.
decor x=104 h=840 art="The town/Distant hill/With a mill" face=1 layer=backdrop
decor x=82 h=180 art="The town/Bunting/In the distance" face=1 layer=midground
decor x=236 h=624 art="The town/Bunting/In the distance" face=1 layer=midground
decor x=110 h=1032 art="The town/Bunting/In the distance" face=1 layer=midground
decor x=226 h=1416 art="The town/Bunting/In the distance" face=1 layer=midground
decor x=264 h=396 art="The town/Dovecote/In the distance" face=1 layer=midground
decor x=92 h=792 art="The town/Water tower/In the distance" face=1 layer=midground
decor x=270 h=1152 art="The town/Water tower/In the distance" face=1 layer=midground
decor x=66 h=1632 art="The town/Dovecote/In the distance" face=1 layer=midground
decor x=258 h=1968 art="The town/Water tower/In the distance" face=1 layer=midground
decor x=-24 h=-14 art="The town/Potted tree/By the rail" face=1 layer=foreground
decor x=342 h=-14 art="The town/Potted tree/By the rail" face=-1 layer=foreground
decor x=344 h=288 art="The town/Window box/Overflowing" face=-1 layer=foreground
decor x=-24 h=672 art="The town/Window box/Overflowing" face=1 layer=foreground
decor x=344 h=1008 art="The town/Window box/Overflowing" face=-1 layer=foreground
decor x=-24 h=1356 art="The town/Window box/Overflowing" face=1 layer=foreground
decor x=344 h=1716 art="The town/Window box/Overflowing" face=-1 layer=foreground
decor x=-24 h=2064 art="The town/Window box/Overflowing" face=1 layer=foreground
decor x=-6 h=456 art="The town/Ivy/Climbing" face=1 layer=foreground
decor x=326 h=828 art="The town/Ivy/Climbing" face=-1 layer=foreground
decor x=-6 h=1176 art="The town/Ivy/Climbing" face=1 layer=foreground
decor x=326 h=1548 art="The town/Ivy/Climbing" face=-1 layer=foreground
decor x=-6 h=1896 art="The town/Ivy/Climbing" face=1 layer=foreground
`,

  /**
   * Nothing underneath but sky. Miss here and you generally go all the way down. Three even steps,
   * each on top of what came before: warm air to ride, then storm clouds, then falling feathers. The last
   * tree needs all three.
   */
  sky: `
# STEP ONE, from the weathervane to about 770: warm air. Jump in and it carries you up; steer out at the top.
cloud x=226 h=32 w=48
cloud x=277 h=64 w=38
wisp x=187 h=96 w=34
cloud x=99 h=126 w=34
updraft x=46 h=112 w=42 tall=88
cloud x=7 h=190 w=26
wisp x=63 h=222 w=26
cloud x=124 h=252 w=26

# Geese, heading east, then west.
geese h=286 speed=46 gap=96 offset=0 climb=0
cloud x=272 h=318 w=30
geese h=352 speed=-48 gap=96 offset=40 climb=0
cloud x=12 h=384 w=30
updraft x=62 h=370 w=38 tall=92
cloud x=123 h=454 w=22
cloud x=182 h=486 w=23

# A balloon. The top is springy.
basket x=240 h=516 w=30 ax=0 ay=8 period=6 phase=0
cloud x=184 h=548 w=22
updraft x=136 h=490 w=38 tall=132
cloud x=182 h=612 w=20
balloon x=234 h=628 w=54 rise=124 ax=0 ay=8 period=6 phase=0
cloud x=163 h=718 w=26

# STEP TWO, from about 770 to 1540: storm clouds, in gusts of wind. Leave before they go off.
# Only ever put one where the step before it is somewhere you can wait.
gust h=726 tall=300 force=43 period=5.2 phase=0
cloud x=101 h=750 w=32
storm x=37 h=782 w=31 period=3.6 phase=0
wisp x=1 h=814 w=24
kite x=58 h=846 w=26 ax=10 ay=3 period=4.4 phase=0
cloud x=117 h=878 w=22
kite x=176 h=910 w=26 ax=12 ay=3 period=4.8 phase=0.5
storm x=243 h=942 w=31 period=3.4 phase=0.5
cloud x=191 h=974 w=22
storm x=127 h=1005 w=33 period=3.4 phase=0.2
cloud x=71 h=1037 w=26
updraft x=20 h=1024 w=36 tall=90
cloud x=71 h=1106 w=26

# Rush hour.
geese h=1142 speed=-44 gap=96 offset=0 climb=0
geese h=1175 speed=48 gap=120 offset=70 climb=0
geese h=1208 speed=-52 gap=120 offset=30 climb=0
cloud x=8 h=1240 w=28
cloud x=59 h=1271 w=26
storm x=93 h=1302 w=43 period=3.2 phase=0.7

# One goose is going up. Get on.
geese h=1247 speed=44 gap=160 offset=0 climb=324
cloud x=277 h=1508 w=34

# STEP THREE, from about 1540: feathers. They only go down, so hop off before they take you with them.
cloud x=217 h=1540 w=34
feathers x=152 h=1620 drop=74 count=2 period=5.6
cloud x=101 h=1595 w=24
updraft x=36 h=1586 w=40 tall=94
cloud x=88 h=1668 w=23
storm x=143 h=1700 w=33 period=3.4 phase=0.4
cloud x=205 h=1731 w=22
feathers x=254 h=1811 drop=74 count=2 period=5.6
cloud x=197 h=1787 w=22

# The last tree in the world. Its trunk is bare, so go up beside it: all three at once, from about 1820, and the wind that lives there.
# Keep all of this to the left. Whoever misses the last jump should find nothing under it but the foot of the tree.
bough x=211 h=1818 w=29 side=r
gust h=1836 tall=310 force=-40 period=4.8 phase=0.3
storm x=140 h=1850 w=33 period=3.4 phase=0.1
cloud x=86 h=1882 w=24
updraft x=32 h=1870 w=40 tall=92
cloud x=86 h=1952 w=22
kite x=128 h=1984 w=26 ax=10 ay=3 period=4.4 phase=0
cloud x=78 h=2016 w=22
feathers x=34 h=2096 drop=74 count=3 period=6.6
cloud x=76 h=2070 w=26
storm x=122 h=2106 w=33 period=3.3 phase=0.6
cloud x=74 h=2139 w=24

# The wind drops. One last ride, and there it is, over on the right. Three small jumps, and a very long way down.
updraft x=22 h=2127 w=38 tall=92
cloud x=74 h=2210 w=24
cloud x=122 h=2243 w=14
cloud x=160 h=2277 w=14

# Who lives here, and what they say.
bird x=128 h=126 face=-1 hat=none say="Warm air, that. Jump in, then lean out at the top."
bird x=128 h=750 face=-1 hat=none say="Black clouds crackle. Then they bite."
bird x=248 h=1540 face=-1 hat=none say="Feathers only go down. Do not stay for the ride."
bird x=92 h=2139 face=1 hat=none say="Nearly home. Nobody has ever fallen from up there."

# A sign where each step begins.
decor x=110 h=126 art="The sky/Signpost/Warm air" face=1 layer=back
decor x=112 h=750 art="The sky/Signpost/Storm clouds" face=1 layer=back
decor x=229 h=1540 art="The sky/Signpost/Falling feathers" face=1 layer=back

# Scenery in the other layers: the backdrop and mid ground behind, the foreground in front.
decor x=210 h=363 art="The sky/Distant peak/Snowy" face=1 layer=backdrop
decor x=74 h=616 art="The sky/Hot air balloon/In the distance" face=1 layer=midground
decor x=262 h=1298 art="The sky/Hot air balloon/In the distance" face=1 layer=midground
decor x=48 h=1870 art="The sky/Hot air balloon/In the distance" face=1 layer=midground
decor x=376 h=165 art="The sky/Near cloud/Soft" face=-1 layer=foreground
decor x=-56 h=462 art="The sky/Near cloud/Soft" face=1 layer=foreground
decor x=376 h=770 art="The sky/Near cloud/Soft" face=-1 layer=foreground
decor x=-56 h=1078 art="The sky/Near cloud/Soft" face=1 layer=foreground
decor x=376 h=1364 art="The sky/Near cloud/Soft" face=-1 layer=foreground
decor x=-56 h=1650 art="The sky/Near cloud/Soft" face=1 layer=foreground
decor x=-31 h=1804 art="The sky/Birch spray/Overhanging" face=1 layer=foreground
decor x=351 h=1969 art="The sky/Birch spray/Overhanging" face=-1 layer=foreground
decor x=-31 h=2123 art="The sky/Birch spray/Overhanging" face=1 layer=foreground
`,
};
