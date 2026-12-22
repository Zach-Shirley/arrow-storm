// Merge simulator outputs and write a readable report.
//   node tools/report.js out.md "Title" a.json b.json ...
import fs from 'node:fs';
import { CARD } from '../src/rules/cards.js';
const [out, title, ...files] = process.argv.slice(2);
const by = {};
for (const f of files) { const r = JSON.parse(fs.readFileSync(f)); (by[r.mode] ||= []).push(r); }
const sum = (a, b) => b.map((v, i) => (a[i] || 0) + v);
let md = `# ${title}\n\nLift compares runs where a random drafter was offered a card and took it with runs where it was offered and skipped. The drafter flips a coin, so the difference is caused by the card. In the arena, score is the share of rivals outlasted. In the siege, it is the share of 15 waves cleared.\n`;
const short = {};
for (const [mode, list] of Object.entries(by)) {
  const T = { runs: 0, rounds: 0, time: 0, stuck: 0, cards: {}, pairs: {}, styles: {}, bows: {}, best: [], perf: { drops: 0, merged: 0, maxArrows: 0 }, waves: {} };
  for (const r of list) {
    T.runs += r.runs; T.rounds += r.rounds; T.time += r.time; T.stuck += r.stuck; T.best.push(...r.best);
    for (const [k, v] of Object.entries(r.waves)) T.waves[k] = (T.waves[k] || 0) + v;
    T.perf.drops += r.perf.drops; T.perf.merged += r.perf.merged; T.perf.maxArrows = Math.max(T.perf.maxArrows, r.perf.maxArrows);
    for (const [k, v] of Object.entries(r.styles)) T.styles[k] = sum(T.styles[k] || [], v);
    for (const [k, v] of Object.entries(r.bows)) T.bows[k] = sum(T.bows[k] || [], v);
    for (const [k, v] of Object.entries(r.pairs)) T.pairs[k] = sum(T.pairs[k] || [], v);
    for (const [k, v] of Object.entries(r.cards)) { const c = (T.cards[k] ||= { offered: 0, picked: 0, take: [], skip: [], by: {} }); c.offered += v.offered; c.picked += v.picked; c.take = sum(c.take, v.take); c.skip = sum(c.skip, v.skip); for (const [s, q] of Object.entries(v.by)) c.by[s] = sum(c.by[s] || [], q); }
  }
  const pc = (x) => (100 * x).toFixed(1);
  md += `\n## ${mode === 'arena' ? 'Arena' : 'Siege'}: ${T.rounds} rounds, ${T.runs} archer runs\n\nAverage length ${(T.time / T.rounds).toFixed(0)} s. Rounds that never ended: ${T.stuck}. Most arrows alive at once: ${T.perf.maxArrows}. Arrows folded into others by the cap: ${T.perf.merged}. Lightning strikes dropped by the cap: ${T.perf.drops}.\n`;
  if (mode === 'siege') md += `\nWave reached when the run ended: ${Object.entries(T.waves).map(([k, v]) => `${k}: ${v}`).join(', ')}.\n`;
  md += `\n| Drafting style | Runs | Score | Win % | Level |\n|---|---|---|---|---|\n`;
  for (const [k, v] of Object.entries(T.styles)) md += `| ${k} | ${v[0]} | ${(v[1] / v[0]).toFixed(3)} | ${pc(v[2] / v[0])} | ${(v[3] / v[0]).toFixed(1)} |\n`;
  if (Object.keys(T.bows).length > 1) { md += `\n| Bow | Runs | Score | Win % |\n|---|---|---|---|\n`; for (const [k, v] of Object.entries(T.bows)) md += `| ${k} | ${v[0]} | ${(v[1] / v[0]).toFixed(3)} | ${pc(v[2] / v[0])} |\n`; }
  const rows = Object.entries(T.cards).filter(([k]) => CARD[k]).map(([id, c]) => { const t = c.take, s = c.skip, d = t[0] && s[0] ? t[1] / t[0] - s[1] / s[0] : 0; const se = 0.33 * Math.sqrt(1 / Math.max(1, t[0]) + 1 / Math.max(1, s[0])); return { id, c, lift: d, se, wt: t[0] ? t[2] / t[0] : 0, ws: s[0] ? s[2] / s[0] : 0 }; }).sort((a, b) => b.lift - a.lift);
  const stylesN = Object.keys(T.styles);
  const smart = stylesN.filter((s) => s !== 'random');
  md += `\n| Card | Rarity | Lift | ± | Win % taken | Win % skipped | Times taken |${smart.map((s) => ` Pick % ${s} |`).join('')}\n|---|---|---|---|---|---|---|${smart.map(() => '---|').join('')}\n`;
  for (const r of rows) md += `| ${CARD[r.id].name} | ${CARD[r.id].rar} | ${(100 * r.lift).toFixed(1)} | ${(196 * r.se).toFixed(1)} | ${pc(r.wt)} | ${pc(r.ws)} | ${r.c.picked} |${smart.map((s) => ` ${r.c.by[s] ? pc(r.c.by[s][1] / r.c.by[s][0]) : '-'} |`).join('')}\n`;
  const L = Object.fromEntries(rows.map((r) => [r.id, r.lift]));
  // both orders of a pair together; synergy = lift given the partner, minus the card's usual lift; shrunk towards 0
  const P = {};
  for (const [k, v] of Object.entries(T.pairs)) { const [o, c] = k.split('>'); if (!CARD[o] || !CARD[c] || v[0] < 8 || v[2] < 8) continue; const d = v[1] / v[0] - v[3] / v[2] - L[c], wgt = 1 / (1 / v[0] + 1 / v[2]); const key = [o, c].sort().join('+'); const p = (P[key] ||= [0, 0, 0]); p[0] += d * wgt; p[1] += wgt; p[2] += v[0]; }
  const pr = Object.entries(P).map(([k, v]) => ({ k, n: v[2], syn: v[0] / (v[1] + 60), z: (v[0] / v[1]) / (0.33 / Math.sqrt(v[1])) })).filter((p) => p.n >= 30).sort((a, b) => b.syn - a.syn);
  const nm = (k) => k.split('+').map((x) => CARD[x].name).join(' + ');
  md += `\n### Card pairs (${pr.length} pairs with at least 30 samples)\n\nSynergy is how much more a card helps when you already hold the other one. It is pulled towards zero for small samples. With this many pairs, about ${Math.round(pr.length * 0.023)} would pass z = 2 by luck alone, so read single rows with care.\n\n| Best pairs | Synergy | z | Samples | | Worst pairs | Synergy | z | Samples |\n|---|---|---|---|---|---|---|---|---|\n`;
  for (let i = 0; i < Math.min(20, pr.length >> 1); i++) { const a = pr[i], b = pr[pr.length - 1 - i]; md += `| ${nm(a.k)} | ${(100 * a.syn).toFixed(1)} | ${a.z.toFixed(1)} | ${a.n} | | ${nm(b.k)} | ${(100 * b.syn).toFixed(1)} | ${b.z.toFixed(1)} | ${b.n} |\n`; }
  T.best.sort((a, b) => b.dps - a.dps);
  md += `\n### Strongest winning builds by damage per second\n\n`;
  for (const b of T.best.slice(0, 8)) md += `- ${b.dps} per second, level ${b.lvl}, ${b.style} drafter, ${b.map}, seed ${b.seed}: ${Object.entries(b.c).map(([k, v]) => CARD[k]?.name + (v > 1 ? ` x${v}` : '')).join(', ')}. Damage from ${Object.entries(b.by).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} ${v}%`).join(', ')}.\n`;
  short[mode] = { top: rows.slice(0, 14).map((r) => `${r.id} ${(100 * r.lift).toFixed(1)}`), bottom: rows.slice(-18).map((r) => `${r.id} ${(100 * r.lift).toFixed(1)}`), pairs: pr.slice(0, 10).map((p) => `${p.k} ${(100 * p.syn).toFixed(1)} z${p.z.toFixed(1)}`), worst: pr.slice(-6).map((p) => `${p.k} ${(100 * p.syn).toFixed(1)}`), styles: T.styles, dps: T.best.slice(0, 4).map((b) => b.dps) };
}
fs.writeFileSync(out, md); console.log(JSON.stringify(short, null, 1));
