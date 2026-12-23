// How smooth is the worst crowd? node tools/frames.js [url] [weapons, e.g. long,beam,orb,glaive]
// Same crowd, same cards, attack held down, enemies that cannot die, so two versions can be compared fairly.
import { createRequire } from 'node:module'; import path from 'node:path';
const req = createRequire(import.meta.url), pw = process.env.PLAYWRIGHT ? req(path.resolve(process.env.PLAYWRIGHT)) : req('playwright'), url = process.argv[2] || 'http://localhost:8377/', bows = (process.argv[3] || 'long').split(',');
const L = 'twin:4 quick:5 split:3 burn:4 blast:3 spark:4 bounce:3 crit:3 side:2 echo:2 chill:2 kindling:2'.split(' ').flatMap((q) => { const [i, n] = q.split(':'); return Array(+n).fill(i); });
const b = await pw.chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const bow of bows) {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await p.goto(url); await p.waitForFunction(() => window.__storm);
    await p.evaluate(([bow, L]) => { const S = __storm; S.save.bow = bow; S.start({ mode: 'siege', diff: 'medium', map: 'stones', seed: 21 }); for (const c of L) if (S.CARDS.some((q) => q.id === c)) S.giveCard(c); S.me.pending = 0; S.w.wave = 39; S.w.gap = 0.05; S.w.endless = true; setInterval(() => { S.me.hp = S.me.maxHp; S.me.xp = 0; for (const u of S.w.units) if (u.kind === 'mob') { u.hp = u.maxHp = 1e8; } }, 30); }, [bow, L]);
    await p.mouse.move(900, 250); await p.mouse.down(); await p.waitForTimeout(9000);
    // time between frames the game really drew (it aims for about 62 a second)
    const r = await p.evaluate(() => new Promise((res) => { const T = [], P = CanvasRenderingContext2D.prototype, set = P.setTransform; let drew = false, l = 0; P.setTransform = function (...a) { drew = true; return set.apply(this, a); }; const f = (t) => { if (drew) { if (l) T.push(t - l); l = t; } drew = false; if (T.length < 400) requestAnimationFrame(f); else { P.setTransform = set; T.sort((a, b) => a - b); const c = document.createElement('canvas').getContext('webgl'), e = c && c.getExtension('WEBGL_debug_renderer_info'); res({ typical: +T[200].toFixed(1), p95: +T[380].toFixed(1), p99: +T[396].toFixed(1), most: __storm.w.perf.maxArrows, units: __storm.w.units.length, gpu: e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL).slice(0, 60) : '' }); } }; requestAnimationFrame(f); }));
    console.log(bow, JSON.stringify(r)); await p.close();
  }
} finally { await b.close(); }
