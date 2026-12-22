// Takes pictures of extreme builds for a readability check: node tools/shots.js [url]
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const req = createRequire(import.meta.url), pw = process.env.PLAYWRIGHT ? req(path.resolve(process.env.PLAYWRIGHT)) : req('playwright'), url = process.argv[2] || 'http://localhost:8377/'; fs.mkdirSync('test-shots', { recursive: true });
const b = await pw.chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
const X = (o) => Object.entries(o).flatMap(([k, n]) => Array(n).fill(k));
const B = { splinter: X({ twin: 4, quick: 4, split: 3, burn: 2, echo: 2, bounce: 2, homing: 1, blast: 2 }), storm: X({ spark: 4, conduct: 3, overload: 1, chill: 3, twin: 3, quick: 4, eye: 2 }), orbit: X({ ret: 2, orbit: 2, pierce: 3, twin: 4, sentry: 1, scorch: 2 }) };
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on('pageerror', (e) => console.log('ERR', e.stack)); await p.goto(url); await p.waitForFunction(() => window.__storm);
  for (const [n, build] of Object.entries(B)) {
    await p.evaluate((q) => { const S = __storm; S.start({ mode: 'siege', diff: 'medium', map: 'stones', seed: 12 }); S.w.wave = 11; S.w.gap = 0.1; for (const c of q) S.giveCard(c); S.bot(); S.me.lvl = 30; for (let i = 0; i < 5; i++) { S.run(1.2, 0); S.me.hp = S.me.maxHp; } S.me.pending = 0; }, build);
    const t = await p.evaluate(() => new Promise((res) => { const T = []; let l = performance.now(), n = 0; const f = (x) => { T.push(x - l); l = x; __storm.me.hp = __storm.me.maxHp; __storm.me.xp = 0; if (++n < 100) requestAnimationFrame(f); else { T.sort((a, b) => a - b); res([T[50].toFixed(1), T[95].toFixed(1), __storm.w.arrows.length, __storm.w.units.length, __storm.state]); } }; requestAnimationFrame(f); }));
    await p.screenshot({ path: `test-shots/build-${n}.png` }); console.log(n, 'frame ms typical / 95%:', t.join(' '));
  }
} finally { await b.close(); }
