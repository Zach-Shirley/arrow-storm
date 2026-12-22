// How does each map play? node tools/maps.js siege|arena [seconds] [seed] [maps]
import { createWorld, step } from '../src/rules/world.js';
const [mode = 'siege', sec = 55, seed0 = 1, maps = 'field,stones,mill,fen'] = process.argv.slice(2), t0 = Date.now(), R = {};
for (let k = 0; (Date.now() - t0) / 1000 < +sec; k++) for (const map of maps.split(',')) {
  const bot = () => ({ bot: true, skill: 'medium', style: 'random' }), w = createWorld({ mode, map, diff: 'medium', seed: +seed0 + k, archers: mode === 'arena' ? Array.from({ length: 24 }, bot) : [bot()] }), r = (R[map] ||= { n: 0, t: 0, win: 0, wave: 0, wet: 0, hid: 0, at: 0, still: 0, lit: 0, shot: 0 });
  let last = null; while (!w.over && w.t < 1200) { step(w); if (w.tick % 60) continue; for (const a of w.archers) if (a.alive) { r.at++; if (a.ground & 1) r.wet++; if (a.ground & 2) r.hid++; if (last && last[a.idx] && Math.hypot(a.x - last[a.idx][0], a.y - last[a.idx][1]) < 12) r.still++; } for (const q of w.arrows) { r.shot++; if (q.lit) r.lit++; } last = w.archers.map((a) => [a.x, a.y]); }
  r.n++; r.t += w.t; r.win += +!!w.won; r.wave += w.won ? 15 : w.wave - 1;
}
const pc = (a, b) => ((100 * a) / Math.max(1, b)).toFixed(0) + '%';
for (const [m, r] of Object.entries(R)) console.log(`| ${m} | ${r.n} | ${(r.t / r.n).toFixed(0)} s | ${mode === 'siege' ? `${pc(r.win, r.n)} | ${(r.wave / r.n).toFixed(1)}` : '- | -'} | ${pc(r.wet, r.at)} | ${pc(r.hid, r.at)} | ${pc(r.lit, r.shot)} | ${pc(r.still, r.at)} |`);
