/** Puts an older style on for the tools: BITS=8 node tools/strip.ts ... Import it before anything that draws. */
if (process.env.BITS === '8') await import('../src/game/art/eight.ts');
if (process.env.BITS === '16') await import('../src/game/art/sixteen.ts');
export const bits = Number(process.env.BITS ?? 32);
