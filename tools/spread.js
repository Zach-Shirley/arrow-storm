// How far does each way of building get? Fierce, hard bots, carried on into endless. Same seeds for every plan.
//   node tools/spread.js [folder with the rules] [seconds to spend] [first seed] [plans, e.g. Helpers,Blood] [file for raw results]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const dir = path.resolve(process.argv[2] || 'src/rules'), sec = +(process.argv[3] || 300), s0 = +(process.argv[4] || 700), only = process.argv[5] && process.argv[5] !== 'all' ? process.argv[5].split(',') : null, J = (f) => import(pathToFileURL(path.join(dir, f)).href);
const W = await J('world.js'), B = await J('bots.js'), { MAPS } = await J('maps.js'), maps = Object.keys(MAPS), bows = ['long', 'beam', 'orb', 'glaive'].filter((b) => W.BOWS[b]), R = {}, t0 = Date.now(), P = Object.entries(B.PLANS).filter(([n]) => !only || only.some((o) => n.startsWith(o)));
for (let k = 0; (Date.now() - t0) / 1000 < sec; k++) for (const [name, plan] of P) { // whole rounds only, so every plan gets the same seeds
  const w = W.createWorld({ mode: 'siege', diff: 'hard', map: maps[(k >> 2) % maps.length], seed: s0 + k, archers: [{ bot: true, skill: 'hard', style: plan ? 'plan:' + plan : 'random', bow: bows[k % bows.length] }] }); let won = 0;
  while (!w.over && w.t < 1000) { W.step(w); if (w.over && w.won && !won) { won = 1; w.over = false; w.endless = true; w.won = false; w.gap = 1; } } (R[name] ||= []).push([w.wave, won, bows[k % bows.length]]);
}
if (process.argv[6]) fs.writeFileSync(process.argv[6], JSON.stringify(R));
report(R);
export function report(R) { const a = (l) => l.reduce((x, y) => x + y, 0) / l.length, L = Object.entries(R).map(([n, l]) => { const v = l.map((q) => q[0]), m = a(v); return [n, l.length, a(l.map((q) => q[1])), m, Math.sqrt(a(v.map((x) => (x - m) ** 2)) / v.length)]; }).sort((x, y) => y[3] - x[3]); for (const [n, c, w, m, e] of L) console.log(`${n} | ${c} runs | ${Math.round(100 * w)}% cleared 15 | average last wave ${m.toFixed(1)} ± ${e.toFixed(1)}`); console.log('best / worst', (L[0][3] / L[L.length - 1][3]).toFixed(2)); }
