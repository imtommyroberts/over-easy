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
export const COURSE = 6;

export const LAYOUT = {
  /**
   * Up the great tree. The trunk stands at x 124-196 here and in the town, so branches grow either from it
   * or from the trees at the edges. Unforgiving: most falls go past several ledges before one catches you.
   * Three steps, each with something new on top of what came before: branches that bend, then brambles, then
   * jays who drop acorns. The last 40% needs all three.
   */
  woods: `
# STEP ONE, from about 100 to 600: branches that bend. The tip sinks while you stand on it.
log x=206 h=14 w=42 tall=14
stump x=278 h=34 w=42 tall=34
branch x=196 h=70 w=38 side=l
branch x=286 h=106 w=34 side=r
sapling x=196 h=142 w=38 side=l sag=22
sapling x=284 h=174 w=36 side=r sag=22
branch x=196 h=208 w=32 side=l
sapling x=278 h=246 w=42 side=r sag=22
sapling x=196 h=278 w=36 side=l sag=24
branch x=290 h=312 w=30 side=r
branch x=196 h=350 w=30 side=l
shelf x=152 h=388 w=14 seed=8
# Over to the left, with nothing under you but the ground.
branch x=86 h=424 w=38 side=r
sapling x=0 h=460 w=36 side=l sag=24
sapling x=90 h=492 w=34 side=r sag=24
branch x=0 h=526 w=32 side=l
sapling x=88 h=564 w=36 side=r sag=24

# STEP TWO, from about 600 to 1160: brambles, and the bending branches are still here.
branch x=0 h=596 w=42 side=l
branch x=80 h=634 w=44 side=r
bramble x=100 h=634 w=14 dir=-1 seed=10
branch x=0 h=672 w=36 side=l
bramble x=0 h=672 w=16 dir=1 seed=0
sapling x=86 h=710 w=38 side=r sag=18
branch x=0 h=732 w=44 side=l
bramble x=35 h=732 w=9 dir=1 seed=11
twig x=80 h=772 w=44 side=r
shelf x=152 h=812 w=14 seed=15
branch x=196 h=848 w=40 side=l
bramble x=196 h=848 w=12 dir=1 seed=1
branch x=286 h=886 w=34 side=r
sapling x=196 h=922 w=42 side=l sag=20
branch x=276 h=944 w=44 side=r
bramble x=276 h=944 w=9 dir=-1 seed=2
sapling x=196 h=984 w=44 side=l sag=24
# The hollow has no floor. In at the bottom, kick up, out on the left, and in again higher up.
shelf x=146 h=1016 w=16 seed=20
limb x=182 h=1182 w=14 tall=142 side=r
limb x=124 h=1152 w=14 tall=132 side=l

# STEP THREE, from about 1160: jays drop acorns wherever there are old shells. Watch the first one from here.
branch x=78 h=1168 w=46 side=r
branch x=0 h=1196 w=44 side=l
bramble x=35 h=1196 w=9 dir=1 seed=12
acorn x=18 h=1328 drop=132 period=2.4 phase=0 seed=9
sapling x=80 h=1234 w=44 side=r sag=20
shelf x=146 h=1262 w=16 seed=42
limb x=124 h=1430 w=14 tall=138 side=l
limb x=182 h=1396 w=14 tall=126 side=r
# All three at once, from here to the leaves.
branch x=196 h=1412 w=34 side=l
branch x=286 h=1448 w=34 side=r
acorn x=296 h=1588 drop=140 period=2.2 phase=0.5 seed=10
sapling x=196 h=1484 w=42 side=l sag=16
branch x=276 h=1508 w=44 side=r
bramble x=276 h=1508 w=9 dir=-1 seed=5
nest x=240 h=1546 w=18 ax=20 ay=2 period=2.8 phase=0
branch x=196 h=1586 w=26 side=l
acorn x=209 h=1718 drop=130 period=2.2 phase=0.3 seed=3
branch x=280 h=1624 w=40 side=r
branch x=196 h=1650 w=44 side=l
bramble x=231 h=1650 w=9 dir=1 seed=6
branch x=280 h=1686 w=40 side=r
sapling x=196 h=1724 w=34 side=l sag=22
acorn x=216 h=1862 drop=138 period=2.4 phase=0.1 seed=13

# The canopy, straight up the face of the trunk. Under this is the hollow, and under the hollow is the ground.
shelf x=174 h=1760 w=14 seed=52
shelf x=130 h=1796 w=14 seed=53
acorn x=137 h=1946 drop=150 period=2.4 phase=0.6 seed=14
sapling x=86 h=1832 w=38 side=r sag=26
shelf x=150 h=1870 w=14 seed=54
sapling x=196 h=1904 w=42 side=l sag=18
branch x=276 h=1926 w=44 side=r
bramble x=276 h=1926 w=9 dir=-1 seed=7
branch x=196 h=1966 w=38 side=l
shelf x=150 h=2002 w=14 seed=55
acorn x=157 h=2134 drop=132 period=2.4 phase=0.3 seed=4
branch x=88 h=2038 w=36 side=r
bramble x=88 h=2038 w=16 dir=1 seed=8
shelf x=150 h=2074 w=14 seed=56
sapling x=196 h=2104 w=34 side=l sag=22

# A sign where each step begins.
decor x=298 h=106 art="The woods/Signpost/Bending branches" face=1 layer=back
decor x=14 h=596 art="The woods/Signpost/Brambles" face=1 layer=back
decor x=94 h=1168 art="The woods/Signpost/Falling acorns" face=1 layer=back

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
   * Upper Perching, which is built on the same tree. The trunk has front doors in it, and everything else
   * is fixed to the trunk or to the houses at the edges. Nobody here needs stairs, so there are none. Three
   * steps, each on top of what came before: washing lines that run on pulleys, then shutters that open and
   * close, then cuckoos behind little doors. The last 40% needs all three.
   */
  town: `
# STEP ONE, from the square to about 650: washing lines that run on pulleys.
crate x=236 h=20 w=24 tall=20
awning x=172 h=52 w=54 rise=100
balcony x=276 h=112 w=44 side=r
washing x=196 h=148 w=64 sag=8 run=44 seed=66
sill x=292 h=182 w=28 side=r seed=70
washing x=196 h=216 w=60 sag=8 run=50 seed=69
balcony x=288 h=252 w=32 side=r
wire x=196 h=288 w=60 sag=7 run=-52
# Round the trunk, to the other side. There is nothing here to catch you but the square.
sill x=144 h=324 w=20 side=l seed=72
balcony x=84 h=360 w=40 side=r
washing x=0 h=396 w=60 sag=8 run=54 seed=73
sill x=96 h=430 w=28 side=r seed=74
washing x=0 h=466 w=60 sag=8 run=60 seed=75
tile x=100 h=502 w=24
balcony x=0 h=538 w=50 side=l
washing x=64 h=574 w=60 sag=8 run=-60 seed=76
sill x=0 h=608 w=34 side=l seed=77
sign x=66 h=642 w=20 seed=83

# STEP TWO, from about 650 to 1260: shutters that open and close, and the lines still run.
bridge x=86 h=676 w=38
sill x=150 h=710 w=18 side=l seed=78
shutter x=196 h=744 w=30 side=l open=2.4 period=3.8 phase=0
balcony x=274 h=780 w=46 side=r
# Kick up between the limb and the wall, or wait for the bucket.
limb x=236 h=950 w=24 tall=150 side=l
bucket x=204 h=786 w=20 rise=150 period=8 phase=0
shutter x=290 h=984 w=30 side=r open=2.2 period=3.6 phase=0.3
sign x=236 h=1018 w=20 seed=91
sill x=168 h=1052 w=20 side=l seed=79
wire x=60 h=1088 w=64 sag=7 run=-56
shutter x=0 h=1122 w=32 side=l open=2.2 period=3.6 phase=0.6
roof x=66 h=1156 w=24 seed=99
shutter x=0 h=1190 w=30 side=l open=2.1 period=3.5 phase=0.1
washing x=64 h=1226 w=60 sag=8 run=-62 seed=80

# STEP THREE, from about 1260: cuckoos. Stand clear of the little doors.
balcony x=0 h=1262 w=36 side=l
balcony x=88 h=1298 w=36 side=r
cuckoo x=124 h=1298 side=r period=3.2 phase=0.2
sill x=150 h=1334 w=18 side=l seed=81

# All three at once, from here to the top.
shutter x=196 h=1370 w=30 side=l open=2.1 period=3.5 phase=0.3
balcony x=276 h=1406 w=44 side=r
cuckoo x=320 h=1406 side=r period=3 phase=0.5
wire x=196 h=1442 w=60 sag=7 run=58
shutter x=292 h=1476 w=28 side=r open=2.1 period=3.5 phase=0.7
cuckoo x=320 h=1476 side=r period=3.5 phase=0.1
sill x=196 h=1512 w=46 side=l seed=82
cuckoo x=196 h=1512 side=l period=2.8 phase=0
tile x=290 h=1548 w=30
washing x=196 h=1584 w=62 sag=8 run=-60 seed=84
sill x=150 h=1620 w=16 side=l seed=85
balcony x=88 h=1656 w=36 side=r
cuckoo x=124 h=1656 side=r period=2.6 phase=0.6
shutter x=0 h=1690 w=36 side=l open=2 period=3.4 phase=0
roof x=72 h=1726 w=22 seed=101
shutter x=0 h=1760 w=32 side=l open=2 period=3.4 phase=0.5
cuckoo x=0 h=1760 side=l period=3.4 phase=0
wire x=62 h=1796 w=62 sag=7 run=-64
sill x=0 h=1830 w=30 side=l seed=86
cuckoo x=0 h=1830 side=l period=2.6 phase=0.4
sign x=72 h=1866 w=20 seed=93
sill x=136 h=1900 w=18 side=l seed=87
shutter x=196 h=1936 w=32 side=l open=2 period=3.4 phase=0.2
balcony x=280 h=1972 w=40 side=r
cuckoo x=320 h=1972 side=r period=2.6 phase=0.1
# Kick up the outside of this limb, or go up the inside on whatever will hold you.
limb x=236 h=2160 w=20 tall=160 side=l
tile x=196 h=1972 w=24
shutter x=196 h=2008 w=26 side=l open=2 period=3.4 phase=0.6
tile x=196 h=2044 w=22
sill x=196 h=2080 w=20 side=l seed=88
shutter x=196 h=2116 w=26 side=l open=2 period=3.4 phase=0
shutter x=292 h=2194 w=28 side=r open=2 period=3.4 phase=0.4
wire x=196 h=2230 w=62 sag=7 run=60
sill x=296 h=2264 w=24 side=r seed=89
roof x=236 h=2300 w=20 seed=103
sill x=172 h=2334 w=18 side=l seed=90
shutter x=92 h=2368 w=32 side=r open=2 period=3.4 phase=0.5

# Who lives here, and what they say.
bird x=200 h=16 face=-1 hat=chef say="Please don't bounce on my awning. I've only just ironed it."
bird x=308 h=252 face=-1 hat=cap say="Some of that washing is mine, so please wipe your feet."
bird x=308 h=780 face=-1 hat=cap say="I sent my lunch up in that bucket an hour ago and nobody's sent it back."
bird x=78 h=1156 face=1 hat=bonnet say="If they look up, tell them I'm the chimney."
bird x=308 h=2264 face=-1 hat=bonnet say="Could you keep your voice down? I've told everybody I'm out."

# A sign where each step begins.
decor x=304 h=112 art="The town/Signpost/Running lines" face=1 layer=back
decor x=100 h=676 art="The town/Signpost/Shutters" face=1 layer=back
decor x=14 h=1262 art="The town/Signpost/Cuckoos" face=1 layer=back

# Scenery in the other layers: the backdrop and mid ground behind, the foreground in front.
decor x=104 h=840 art="The town/Distant hill/With a mill" face=1 layer=backdrop
decor x=82 h=180 art="The town/Bunting/In the distance" face=1 layer=midground
decor x=236 h=624 art="The town/Bunting/In the distance" face=1 layer=midground
decor x=110 h=1032 art="The town/Bunting/In the distance" face=1 layer=midground
decor x=226 h=1416 art="The town/Bunting/In the distance" face=1 layer=midground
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
   * Nothing underneath but sky. The trunk thins out as it goes up and ends at the nest, in the middle, but
   * there is nothing on it to stand on near the top. Miss here and you generally go all the way down. Three
   * steps, each on top of what came before: warm air to ride, then storm clouds and wind, then falling
   * feathers. The last 40% needs all three.
   */
  sky: `
# STEP ONE, from the rooster to about 600: warm air. Jump in and it carries you up; steer out at the top.
cloud x=232 h=32 w=36
updraft x=278 h=20 w=36 tall=106
cloud x=232 h=116 w=22
wisp x=282 h=150 w=24
cloud x=236 h=184 w=18
cloud x=189 h=218 w=14
wisp x=140 h=252 w=22
cloud x=95 h=286 w=14
updraft x=44 h=274 w=34 tall=110
cloud x=95 h=374 w=14
# Big leaves on the wind, heading east.
leaves h=408 speed=56 gap=120 offset=0 climb=0
cloud x=272 h=442 w=18
updraft x=222 h=430 w=34 tall=110
cloud x=273 h=530 w=14
cloud x=225 h=564 w=14
wisp x=176 h=598 w=22

# STEP TWO, from about 600 to 1230: storm clouds, and a wind that comes and goes. Leave before they go off.
# Only ever put one where the step before it is somewhere you can wait.
cloud x=118 h=630 w=34
# The one wind, from here to just below the last few jumps. Every sock shows what it is doing.
gust h=648 tall=1502 force=50 period=6 phase=0
storm x=64 h=666 w=28 period=2.6 phase=0
cloud x=17 h=700 w=14
storm x=62 h=734 w=28 period=2.6 phase=0.4
cloud x=113 h=768 w=14
storm x=158 h=802 w=28 period=2.6 phase=0.2
kite x=212 h=836 w=22 ax=16 ay=3 period=3.8 phase=0
storm x=268 h=870 w=28 period=2.6 phase=0.6
wisp x=222 h=904 w=22
cloud x=273 h=938 w=14
leaves h=972 speed=-58 gap=160 offset=20 climb=0
cloud x=107 h=1006 w=14
storm x=56 h=1040 w=28 period=2.6 phase=0.7
cloud x=11 h=1074 w=14
updraft x=50 h=1062 w=34 tall=110
cloud x=103 h=1162 w=14
storm x=148 h=1196 w=28 period=2.6 phase=0.3

# STEP THREE, from about 1230: feathers. They only go down, so hop off before they take you with them.
cloud x=88 h=1230 w=34
feathers x=142 h=1314 drop=78 count=2 period=5
cloud x=191 h=1286 w=14
# All three at once, from here to the nest.
branch x=181 h=1320 w=46 side=l
storm x=262 h=1354 w=28 period=2.6 phase=0.1
cloud x=231 h=1388 w=14
# One leaf is going up. Get on.
leaves h=1342 speed=-46 gap=240 offset=0 climb=270
cloud x=70 h=1562 w=18
storm x=22 h=1596 w=28 period=2.6 phase=0.5
cloud x=73 h=1630 w=14
feathers x=106 h=1714 drop=78 count=2 period=5
cloud x=59 h=1686 w=14
kite x=14 h=1720 w=22 ax=12 ay=3 period=3.6 phase=0.3
wisp x=66 h=1754 w=22
cloud x=21 h=1788 w=14
feathers x=62 h=1872 drop=78 count=2 period=5
cloud x=109 h=1844 w=14
storm x=104 h=1878 w=28 period=2.6 phase=0.3
cloud x=63 h=1912 w=14
feathers x=12 h=1996 drop=78 count=2 period=5
cloud x=63 h=1968 w=14
updraft x=100 h=1956 w=34 tall=104
cloud x=63 h=2050 w=14
storm x=104 h=2084 w=28 period=2.6 phase=0.7
cloud x=63 h=2118 w=14
cloud x=12 h=2150 w=22

# The wind drops. One last ride, and there it is. Then a leaf takes you right underneath it and out the other side,
# and it is three small jumps back, with a very long way down.
# Keep it empty between the last of these and the trunk.
updraft x=50 h=2138 w=36 tall=76
cloud x=92 h=2200 w=18
leaves h=2206 speed=52 gap=240 offset=0 climb=0
cloud x=292 h=2220 w=18
cloud x=257 h=2250 w=14
cloud x=222 h=2280 w=14

# Who lives here, and what they say.
bird x=22 h=2150 face=1 hat=none say="Your nest is just up there. I think you left a light on."

# A sign where each step begins.
decor x=258 h=32 art="The sky/Signpost/Warm air" face=1 layer=back
decor x=140 h=630 art="The sky/Signpost/Storm clouds" face=1 layer=back
decor x=100 h=1230 art="The sky/Signpost/Falling feathers" face=1 layer=back

# Socks that got away from the washing lines below. There should always be one in sight where it is windy.
sock x=22 h=700
sock x=122 h=768
sock x=282 h=938
sock x=112 h=1006
sock x=16 h=1074
sock x=112 h=1162
sock x=200 h=1286
sock x=240 h=1388
sock x=80 h=1562
sock x=66 h=1686
sock x=28 h=1788
sock x=114 h=1844
sock x=70 h=1968
sock x=70 h=2118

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
