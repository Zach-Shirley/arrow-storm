// Card laboratory: a steady test fight that isolates what a card, or a pair of cards, is worth.
// The archer can't die here. We record damage dealt and damage taken per second.
//   node tools/lab.js cards out.json [part/parts] [reps] [id,id]   each card alone (2 copies) on top of random builds
//   node tools/lab.js pairs out.json [part/parts] [reps]     each pair (2 copies each) on a bare archer
import fs from 'node:fs'; import { createWorld, step, giveCard, canTake } from '../src/rules/world.js'; import { CARDS, CARD } from '../src/rules/cards.js'; import { makeRng } from '../src/rules/rng.js';
const [kind, out, part = '1/1', repsS, ids] = process.argv.slice(2), [pi, pn] = part.split('/').map(Number);
const SEC = 24;
export function fight(build, seed, sec = SEC) {
  const w = createWorld({ mode: 'siege', map: ['field', 'stones', 'mill', 'fen'][seed % 4], seed, archers: [{ bot: true, skill: 'medium', style: 'random', build }], tune: { mobHp: 2.5 } }), a = w.archers[0];
  w.wave = 8; w.gap = 0; w.queue = []; const kinds = ['straw', 'straw', 'straw', 'needle', 'crow', 'roller', 'bale', 'shield', 'lantern'], r = makeRng(seed * 31 + 7); let taken = 0, last = 0, healed0 = 0;
  for (let i = 0; i < sec * 60; i++) { while (w.queue.length < 3) w.queue.push(r.pick(kinds)); w.waveT = 0; if (w.spawnT > 0.3) w.spawnT = 0.3; const mobs = w.units.length; if (mobs > 26) w.spawnT = 0.3; const h = a.healed; step(w); a.xp = 0; if (a.hp < a.maxHp * 0.45) { last += a.maxHp * 0.65 - a.hp; a.hp = a.maxHp * 0.65; a.healed = h; } if (!a.alive) { a.alive = true; a.hp = a.maxHp * 0.65; last += a.maxHp * 0.65; } }
  return { d: a.dealt / sec, t: (last + (a.maxHp * 0.65 - a.hp)) / a.maxHp / sec }; // t: share of a full health bar lost each second after healing
}
const copies = (id, n = 2) => Array(Math.min(n, CARD[id].max)).fill(id), HOST = { 'shard': ['split'], 'burn': ['burn'], 'burnsrc': ['burn'], 'chill': ['chill'], 'bolt': ['spark'], 'crit': ['crit'] };
if (kind === 'cards') {
  const reps = +(repsS || 30), R = {}, base = [];
  for (let k = 0; k < reps; k++) { if (k % pn !== pi - 1) continue; const r = makeRng(9000 + k), b = []; const w = createWorld({ mode: 'siege', seed: 1, archers: [{}] }), a = w.archers[0]; while (b.length < 9) { const c = r.pick(CARDS); if ((c.rar === 'c' || r() < 0.3) && canTake(w, a, c.id)) { giveCard(w, a, c.id); b.push(c.id); } }
    for (const h of ['split', 'burn', 'chill', 'spark', 'crit']) if (r() < 0.35) b.push(h); base.push([k, b, a]); }
  for (const [k, b] of base) { const B = [fight(b, 500 + k * 3), fight(b, 501 + k * 3)], b0 = { d: Math.sqrt(Math.max(1, B[0].d) * Math.max(1, B[1].d)), t: (B[0].t + B[1].t) / 2 };
    for (const c of CARDS) { if (ids && !ids.split(',').includes(c.id)) continue; const have = b.filter((x) => x === c.id).length; if (have + 1 > c.max || (c.not && c.not.some((x) => b.includes(x)))) continue; let bb = [...b]; if (c.needs && !b.some((x) => CARD[x].gives.some((g) => c.needs.includes(g)))) continue; const bc = [...bb, ...copies(c.id, Math.min(2, c.max - have))], F = [fight(bc, 500 + k * 3), fight(bc, 501 + k * 3)], fd = Math.sqrt(Math.max(1, F[0].d) * Math.max(1, F[1].d)); (R[c.id] ||= []).push([Math.log(fd / Math.max(1, b0.d)), (F[0].t + F[1].t) / 2 - b0.t, b0.t]); } }
  fs.writeFileSync(out, JSON.stringify(R));
} else if (kind === 'pairs') {
  const reps = +(repsS || 4), R = {}; let n = 0; const solo = (id) => [...(CARD[id].needs ? HOST[CARD[id].needs[0]].filter((h) => h !== id) : []), ...copies(id)];
  for (let i = 0; i < CARDS.length; i++) for (let j = i; j < CARDS.length; j++) { if (n++ % pn !== pi - 1) continue; const a = CARDS[i].id, b = CARDS[j].id; if (CARD[a].not?.includes(b)) continue; const s = []; for (let k = 0; k < reps; k++) { const f = fight(i === j ? solo(a) : [...new Set([...solo(a), ...solo(b)])].flatMap((x) => (x === a || x === b ? copies(x) : [x])), 40 + k, 16); s.push([f.d, f.t]); } R[`${a}+${b}`] = [s.reduce((q, x) => q + x[0], 0) / reps, s.reduce((q, x) => q + x[1], 0) / reps]; }
  fs.writeFileSync(out, JSON.stringify(R));
}
