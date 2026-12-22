// Balance simulator: plays full rounds with the real rules and records every draft.
//   node tools/sim.js --mode siege --n 200 --seed 1 --styles random --out .tmp/a.json
import fs from 'node:fs'; import os from 'node:os';
import { createWorld, step } from '../src/rules/world.js';
import { CARDS } from '../src/rules/cards.js';
import { LAST_WAVE } from '../src/rules/siege.js';
const A = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((x) => { const [k, ...v] = x.trim().split(' '); return [k, v.join(' ')]; }));
if ('low' in A) try { os.setPriority(10); } catch {} // below normal: polite, but crawls on a busy PC
const mode = A.mode || 'siege', n = +(A.n || 50), seed0 = +(A.seed || 1), styles = (A.styles || 'random').split(','), skill = A.skill || 'hard', diff = A.diff || 'medium', maxSec = +(A.sec || 55);
const maps = (A.maps || 'field,stones,mill,fen').split(',');
const R = { mode, skill, diff, runs: 0, rounds: 0, cards: {}, pairs: {}, styles: {}, best: [], bows: {}, time: 0, perf: { drops: 0, merged: 0, maxArrows: 0 }, stuck: 0, waves: {} };
for (const c of CARDS) R.cards[c.id] = { offered: 0, picked: 0, take: [0, 0, 0], skip: [0, 0, 0], by: {} };
const add = (arr, s, win) => { arr[0]++; arr[1] += s; arr[2] += win; };
const t0 = Date.now();
for (let k = 0; k < n && (Date.now() - t0) / 1000 < maxSec; k++) {
  const seed = seed0 + k, map = maps[seed % maps.length];
  const archers = mode === 'arena' ? Array.from({ length: 24 }, (_, i) => ({ bot: true, skill, style: styles[(i + seed) % styles.length], bow: A.bows ? A.bows.split(',')[(i + seed) % A.bows.split(',').length] : 'long' })) : [{ bot: true, skill, style: styles[seed % styles.length], bow: A.bows ? A.bows.split(',')[seed % A.bows.split(',').length] : 'long' }];
  const w = createWorld({ mode, map, seed, diff, archers, log: true });
  while (!w.over && w.t < 1200) step(w);
  if (!w.over) R.stuck++;
  R.rounds++; R.time += w.t;
  R.perf.drops += w.perf.drops; R.perf.merged += w.perf.merged; R.perf.maxArrows = Math.max(R.perf.maxArrows, w.perf.maxArrows);
  const score = {}, wins = {};
  for (const a of w.archers) {
    const win = mode === 'arena' ? +(a === w.winner) : +w.won;
    const s = mode === 'arena' ? (24 - (a.place || 1)) / 23 : w.won ? 1 : Math.max(0, w.wave - 1) / LAST_WAVE;
    score[a.idx] = s; wins[a.idx] = win; R.runs++;
    if (mode === 'siege') R.waves[w.won ? 'win' : w.wave] = (R.waves[w.won ? 'win' : w.wave] || 0) + 1;
    const st = (R.styles[a.style] ||= [0, 0, 0, 0]); add(st, s, win); st[3] += a.lvl;
    add((R.bows[a.bow] ||= [0, 0, 0]), s, win);
    const dps = a.dealt / Math.max(20, a.diedAt || w.t);
    if (win) R.best.push({ style: a.style, bow: a.bow, map, lvl: a.lvl, kills: a.kills, dps: Math.round(dps), hp: +(a.hp / a.maxHp).toFixed(2), t: Math.round(w.t), seed, c: a.c, by: Object.fromEntries(Object.entries(a.by).map(([q, v]) => [q, Math.round((100 * v) / a.dealt)])) });
  }
  for (const d of w.draftLog) {
    const s = score[d.a], win = wins[d.a];
    for (const id of d.offer) {
      const c = R.cards[id], took = id === d.pick; c.offered++; if (took) c.picked++;
      const b = (c.by[d.style] ||= [0, 0]); b[0]++; if (took) b[1]++;
      if (d.style !== 'random') continue; // only coin-flip drafters give an unbiased reading
      add(took ? c.take : c.skip, s, win);
      for (const o of d.own) if (o !== id) { const p = (R.pairs[o + '>' + id] ||= [0, 0, 0, 0]); if (took) { p[0]++; p[1] += s; } else { p[2]++; p[3] += s; } }
    }
  }
}
R.best.sort((a, b) => b.dps - a.dps); R.best = R.best.slice(0, 60); R.ms = Date.now() - t0;
if (A.out) fs.writeFileSync(A.out, JSON.stringify(R)); 
console.log(mode, skill, diff, 'rounds', R.rounds, 'avg', (R.time / R.rounds).toFixed(0) + 's', 'stuck', R.stuck, JSON.stringify(R.perf), 'ms', R.ms, JSON.stringify(R.waves), Object.entries(R.styles).map(([k, v]) => `${k}: score ${(v[1] / v[0]).toFixed(3)} win ${((100 * v[2]) / v[0]).toFixed(1)}% L${(v[3] / v[0]).toFixed(1)}`).join(' | '));
