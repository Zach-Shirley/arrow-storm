// Pictures of every map and of wild builds, for looking at by eye: node tools/look.js [maps|builds|all] [url]
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const req = createRequire(import.meta.url), pw = process.env.PLAYWRIGHT ? req(path.resolve(process.env.PLAYWRIGHT)) : req('playwright'), what = process.argv[2] || 'all', url = process.argv[3] || 'http://localhost:8377/'; fs.mkdirSync('test-shots', { recursive: true });
const b = await pw.chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
const X = (o) => Object.entries(o).flatMap(([k, n]) => Array(n).fill(k));
const B = { splinter: X({ twin: 4, quick: 4, split: 3, burn: 2, echo: 2, bounce: 2, homing: 1, blast: 2 }), storm: X({ spark: 4, conduct: 3, overload: 1, chill: 3, twin: 3, quick: 4, eye: 2 }), orbit: X({ ret: 2, orbit: 2, pierce: 3, twin: 4, sentry: 1, scorch: 2 }), giant: X({ single: 1, siege: 1, broad: 3, heavy: 4, crit: 3, critd: 2, blast: 3 }), frost: X({ chill: 3, freeze: 1, shatter: 3, twin: 4, split: 3, pod: 3, quick: 3 }), fire: X({ burn: 3, flash: 1, blast: 3, wildfire: 2, bellows: 3, twin: 4, quick: 4, scorch: 1 }) };
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on('pageerror', (e) => console.log('ERR', e.stack)); await p.goto(url); await p.waitForFunction(() => window.__storm);
  const maps = await p.evaluate(() => __storm.maps || ['field', 'stones', 'mill']);
  if (what !== 'builds') for (const m of maps) for (const mode of ['arena', 'siege']) {
    await p.evaluate(([m, mode]) => { const S = __storm; S.start({ mode, diff: 'medium', map: m, seed: 12 }); if (mode === 'arena') { S.me.x = S.w.map.W / 2; S.me.y = S.w.map.H / 2 + 330; } S.bot(); S.run(mode === 'arena' ? 1.5 : 5, 0); S.me.hp = S.me.maxHp; }, [m, mode]);
    await p.waitForTimeout(500); await p.screenshot({ path: `test-shots/map-${m}-${mode}.png` });
  }
  if (what !== 'maps') for (const [n, build] of Object.entries(B)) {
    await p.evaluate((q) => { const S = __storm; S.start({ mode: 'siege', diff: 'medium', map: ['stones', 'field', 'fen', 'mill'][q.length % 4], seed: 12 }); S.w.wave = 12; S.w.gap = 0.1; for (const c of q) S.giveCard(c); S.bot(); S.me.lvl = 30; for (let i = 0; i < 5; i++) { S.run(1.2, 0); S.me.hp = S.me.maxHp; } S.me.pending = 0; for (const k of ['toast', 'streak']) document.getElementById(k).style.visibility = k === 'toast' ? 'hidden' : ''; }, build);
    const t = await p.evaluate(() => new Promise((res) => { const T = []; let l = performance.now(), n = 0; const f = (x) => { T.push(x - l); l = x; __storm.me.hp = __storm.me.maxHp; __storm.me.xp = 0; if (++n < 100) requestAnimationFrame(f); else { T.sort((a, b) => a - b); res([T[50].toFixed(1), T[95].toFixed(1), __storm.w.arrows.length, __storm.w.units.length, __storm.state]); } }; requestAnimationFrame(f); }));
    await p.screenshot({ path: `test-shots/build-${n}.png` }); console.log(n, 'frame ms typical / 95%:', t.join(' '));
  }
} finally { await b.close(); }
