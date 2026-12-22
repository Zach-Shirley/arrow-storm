// Which ways of building win? Each plan takes its own cards whenever offered, otherwise picks at random.
//   node tools/builds.js <diff> <skill> <rounds> [part/parts] [seconds] [endless]
// Columns: plan, runs, wave-15 wins, average waves cleared, damage per second, best damage per second, most waves cleared.
import { createWorld, step } from '../src/rules/world.js'; import { PLANS } from '../src/rules/bots.js';
const [diff = 'hard', skill = 'medium', n = 20, part = '1/1', sec = 55, endless = ''] = process.argv.slice(2), [pi, pn] = part.split('/').map(Number), t0 = Date.now();
const list = Object.entries(PLANS).filter((_, i) => i % pn === pi - 1), R = Object.fromEntries(list.map(([k]) => [k, []]));
for (let k = 0; k < +n && (Date.now() - t0) / 1000 < +sec; k++) for (const [name, plan] of list) { const w = createWorld({ mode: 'siege', diff, map: ['field', 'stones', 'mill', 'fen'][k % 4], seed: 40000 + k, archers: [{ bot: true, skill, style: plan ? 'plan:' + plan : 'random' }] }); while (!w.over && w.t < 1200) step(w); if (w.won && endless) { w.over = false; w.endless = true; w.gap = 2; while (!w.over && w.t < 2400) step(w); } const a = w.archers[0]; R[name].push([w.won && !w.endless ? 15 : w.wave - 1, a.dealt / w.t, +w.won]); }
for (const [k, v] of Object.entries(R)) { const m = (i) => v.reduce((a, x) => a + x[i], 0) / v.length; console.log(`| ${k} | ${v.length} | ${(100 * m(2)).toFixed(0)}% | ${m(0).toFixed(1)} | ${m(1).toFixed(0)} | ${Math.max(...v.map((x) => x[1])).toFixed(0)} | ${Math.max(...v.map((x) => x[0]))} |`); }
