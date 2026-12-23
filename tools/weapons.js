// Pictures of each weapon mid-fight with small and large builds, for looking at by eye: node tools/weapons.js [url]
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const req = createRequire(import.meta.url), pw = process.env.PLAYWRIGHT ? req(path.resolve(process.env.PLAYWRIGHT)) : req('playwright'); fs.mkdirSync('test-shots', { recursive: true });
const X = (s) => s.split(' ').flatMap((q) => { const [id, n] = q.split(':'); return Array(+(n || 1)).fill(id); });
const B = { 'long-small': ['long', 'twin burn'], 'long-big': ['long', 'twin:4 burn:4 blast:2 bounce:3 kindling:2 split:2 heavy:6 quick:3'], 'beam-small': ['beam', 'focus'], 'beam-big': ['beam', 'focus:3 prism:2 twin:3 burn:3 spark:3 bounce:2 heavy:5 side:2'], 'orb-small': ['orb', 'twin'], 'orb-big': ['orb', 'core:3 seeds:2 twin:3 chill:3 freeze:2 shatter:2 undertow broad:2 heavy:4'], 'glaive-small': ['glaive', 'quick'], 'glaive-big': ['glaive', 'wave:3 parry:2 burn:3 chill:3 spark:2 side:2 heavy:5 leech:2 hide:3 hawk:3 rain:2'] };
const b = await pw.chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on('pageerror', (e) => console.log('ERR', e.stack)); await p.goto(process.argv[2] || 'http://localhost:8377/'); await p.waitForFunction(() => window.__storm); const maps = ['field', 'stones', 'fen', 'mill']; let k = 0;
  for (const [n, [bow, list]] of Object.entries(B)) {
    await p.evaluate(([bow, list, map]) => { const S = __storm; S.save.bow = bow; S.start({ mode: 'siege', diff: 'medium', map, seed: 21 }); for (const c of list) S.giveCard(c); const w = S.w, m = S.me; m.pending = 0; w.wave = list.length > 8 ? 21 : 9; w.gap = 0.05; w.endless = true; S.bot(); clearInterval(window.__k); window.__k = setInterval(() => { S.me.hp = S.me.maxHp; S.me.xp = 0; }, 30); for (const t of ['toast', 'streak']) document.getElementById(t).style.visibility = 'hidden'; }, [bow, X(list), maps[k++ % 4]]);
    await p.waitForTimeout(4500); // freeze on a busy moment
    await p.evaluate(() => new Promise((res) => { let n = 0; const f = () => { const m = __storm.me, w = __storm.w, near = w.units.filter((u) => u.kind === 'mob' && Math.hypot(u.x - m.x, u.y - m.y) < 380).length, t = m.s.type, ok = near > 2 && (t === 'glaive' ? m.swing > 0.04 && m.swing < 0.12 : t === 'beam' ? m.beamT > 0 && m.heat > 0.4 : w.arrows.filter((a) => a.team === 1).length > 2); if (ok || n++ > 500) res(); else requestAnimationFrame(f); }; f(); }));
    await p.screenshot({ path: `test-shots/w-${n}.png` });
    const t = await p.evaluate(() => new Promise((res) => { const T = []; let l = performance.now(); const f = (x) => { T.push(x - l); l = x; if (T.length < 240) requestAnimationFrame(f); else { T.sort((a, b) => a - b); res([T[120].toFixed(1), T[228].toFixed(1), T[238].toFixed(1), __storm.w.perf.maxArrows, __storm.w.units.length].join(' ')); } }; requestAnimationFrame(f); })); console.log(n, 'frame ms middle / 95% / worst, most arrows, units:', t);
  }
} finally { await b.close(); }
