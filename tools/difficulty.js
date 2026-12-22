// How hard is each setting? Plays one stand-in player of a given skill against each difficulty.
//   node tools/difficulty.js arena|siege <player skill> <rounds> [seconds]
import { createWorld, step } from '../src/rules/world.js'; import { SKILLS } from '../src/rules/bots.js';
const [mode, skill, n, sec = 55] = process.argv.slice(2), t0 = Date.now(), res = { easy: [], medium: [], hard: [] };
for (let k = 0; k < +n && (Date.now() - t0) / 1000 < +sec; k++) for (const diff of ['easy', 'medium', 'hard']) {
  const me = { bot: true, skill, style: skill === 'easy' ? 'random' : 'combo' }, map = ['field', 'stones', 'mill', 'fen'][k % 4];
  const w = createWorld({ mode, diff, map, seed: 7000 + k, archers: mode === 'arena' ? [me, ...Array.from({ length: 23 }, (_, i) => ({ bot: true, skill: diff, style: SKILLS[diff].styles[i % SKILLS[diff].styles.length] }))] : [me] });
  while (!w.over && w.t < 1200 && (mode === 'siege' || w.archers[0].alive)) step(w);
  const a = w.archers[0]; res[diff].push(mode === 'arena' ? (a.alive ? 1 : a.place) : w.won ? 16 : w.wave);
}
for (const [d, v] of Object.entries(res)) { v.sort((a, b) => a - b); const win = v.filter((x) => (mode === 'arena' ? x === 1 : x === 16)).length; console.log(`${mode}, ${skill} player, ${d}: ${v.length} rounds, wins ${((100 * win) / v.length).toFixed(0)}%, middle result ${mode === 'arena' ? 'place' : 'wave'} ${v[v.length >> 1]}`); }
