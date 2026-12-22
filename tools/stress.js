// Speed check: every card at its maximum, and nasty partial builds, against a crowd.
import { createWorld, step, DT } from '../src/rules/world.js'; import { CARDS, CARD } from '../src/rules/cards.js';
const all = CARDS.filter((c) => c.id !== 'single').flatMap((c) => Array(c.max).fill(c.id));
const X = (o) => Object.entries(o).flatMap(([k, n]) => Array(n).fill(k));
const B = { 'every card maxed': all, 'splinter storm': X({ twin: 5, quick: 6, split: 4, family: 1, dandelion: 3, stormbow: 1, shatterbow: 1, echo: 3, swarm: 2, bounce: 4 }), 'overload web': X({ spark: 4, conduct: 3, overload: 1, blast: 4, split: 4, fork: 2, crit: 5, thunder: 3, eye: 3, quick: 6, twin: 5 }), 'orbit and return': X({ ret: 3, orbit: 2, pierce: 4, twin: 5, price: 2, quick: 6, undertow: 2, homing: 3 }), 'sentry farm': X({ sentry: 2, twin: 5, side: 3, rear: 3, circle: 3, split: 4, bounce: 4, quick: 6 }) };
let bad = 0;
for (const [name, build] of Object.entries(B)) {
  const w = createWorld({ mode: 'siege', map: 'stones', seed: 5, diff: 'hard', archers: [{ bot: true, skill: 'hard', build }] }), a = w.archers[0]; w.wave = 17; w.endless = true; const T = []; let dps0 = 0;
  for (let i = 0; i < 60 * 30; i++) { a.hp = a.maxHp; for (const u of w.units) if (u.kind === 'mob') { u.maxHp = 1e7; if (u.hp < 5e6) u.hp = 1e7; } const t = performance.now(); step(w); T.push(performance.now() - t); }
  T.sort((x, y) => x - y); const med = T[T.length >> 1], p99 = T[(T.length * 0.99) | 0], mobs = w.units.length - 1; dps0 = a.dealt / 30; if (p99 > 12) bad++;
  console.log(`${name}: ${build.length} cards, ${mobs} enemies, most arrows ${w.perf.maxArrows}, folded ${w.perf.merged}, lightning dropped ${w.perf.drops}, step ${med.toFixed(2)} ms typical, ${p99.toFixed(2)} ms at the 99th percentile (budget ${(DT * 1000).toFixed(1)}), ${Math.round(dps0).toLocaleString()} damage/s`);
}
process.exit(bad ? 1 : 0);
