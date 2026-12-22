// Browser check. Needs Playwright: set PLAYWRIGHT to its folder if it is not installed here.
//   node tools/browser.js [url] [desk|phone|land]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const req = createRequire(import.meta.url);
const pw = process.env.PLAYWRIGHT ? req(path.resolve(process.env.PLAYWRIGHT)) : req('playwright');
const url = process.argv[2] || 'http://localhost:8377/', only = process.argv[3], out = 'test-shots';
fs.mkdirSync(out, { recursive: true });
const b = await pw.chromium.launch({ channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] });
const problems = [];
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) problems.push(m); };
const views = [
  { n: 'desk', o: { viewport: { width: 1366, height: 768 } } },
  { n: 'phone', o: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
  { n: 'land', o: { viewport: { width: 812, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
].filter((v) => !only || v.n === only);
try {
  for (const v of views) {
    const ctx = await b.newContext(v.o), p = await ctx.newPage();
    p.on('pageerror', (e) => { problems.push(`${v.n}: ${e.message}`); console.log('ERR', e.stack); });
    p.on('console', (m) => { if (m.type() === 'error') problems.push(`${v.n} console: ${m.text()}`); });
    const shot = (n) => p.screenshot({ path: `${out}/${v.n}-${n}.png` });
    const tap = (s) => (v.o.hasTouch ? p.tap(s) : p.click(s));
    await p.goto(url);
    await p.waitForFunction(() => window.__storm);
    await p.waitForTimeout(900);
    await shot('menu');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#ov').scrollWidth <= innerWidth), `${v.n}: no sideways scrolling`);
    await tap('[data-mode=siege]');
    await tap('[data-a=play]');
    await p.waitForTimeout(400);
    // real input
    const x0 = await p.evaluate(() => __storm.me.x);
    if (v.n === 'desk') {
      await p.keyboard.down('KeyD'); await p.mouse.move(900, 300); await p.mouse.down();
      await p.waitForTimeout(1500);
      const n0 = await p.evaluate(() => __storm.me.dashes); await p.mouse.down({ button: 'right' }); await p.waitForTimeout(60);
      ok(await p.evaluate((n) => __storm.me.dashes < n, n0), 'desk: right click dodges while shooting'); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(200);
      await p.keyboard.up('KeyD'); await p.mouse.up();
    } else {
      const c = await ctx.newCDPSession(p), W = v.o.viewport.width, H = v.o.viewport.height;
      const T = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
      const L0 = [W * 0.2, H * 0.6, 1], L1 = [W * 0.2 + 50, H * 0.6, 1];
      await T('touchStart', [L0]); await T('touchMove', [L1]);
      await T('touchStart', [L1, [W * 0.62, H * 0.55, 2]]); await T('touchMove', [L1, [W * 0.62 + 40, H * 0.5, 2]]);
      await p.waitForTimeout(1500); await shot('sticks');
      await T('touchEnd', []); await tap('#bDash'); await p.waitForTimeout(120);
    }
    const s = await p.evaluate(() => ({ x: __storm.me.x, shots: __storm.me.shots }));
    ok(Math.abs(s.x - x0) > 30, `${v.n}: moved ${Math.round(s.x - x0)}`);
    ok(s.shots > 0, `${v.n}: shot ${s.shots} times`);
    // a draft, answered with a real click
    await p.evaluate(() => { __storm.me.pending = 1; });
    await p.waitForSelector('.card'); await p.waitForTimeout(400); await shot('draft');
    ok((await p.$$('.card')).length === 3, `${v.n}: three cards offered`);
    await tap('.card >> nth=1'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => __storm.state === 'play' && __storm.me.order.length === 1), `${v.n}: card taken`);
    await p.evaluate(() => { __storm.bot(); return __storm.run(75, 1); });
    await p.waitForTimeout(700); await shot('siege');
    // pause, reload, continue
    await tap('#bPause').catch(() => {}); await p.waitForTimeout(200);
    const paused = await p.evaluate(() => __storm.state); await shot('pause');
    const sv = await p.evaluate(() => __storm.save.siegeRun);
    ok(paused === 'pause' || !(await p.evaluate(() => __storm.me.alive)), `${v.n}: pause works (${paused})`);
    await p.reload(); await p.waitForFunction(() => window.__storm);
    if (sv && paused === 'pause') {
      await tap('[data-a=resume]'); await p.waitForTimeout(200);
      ok(await p.evaluate((q) => __storm.w.wave >= q.wave && __storm.me.lvl === q.lvl && __storm.me.order.length === q.order.length, sv), `${v.n}: siege resumes at wave ${sv.wave + 1} after a reload`);
    }
    // arena with a heavy build
    await p.evaluate(() => {
      __storm.start({ mode: 'arena', diff: 'medium', map: 'stones', seed: 7 }); __storm.bot(); __storm.run(35, 0);
      for (const c of ['twin', 'twin', 'split', 'burn', 'bounce', 'chill', 'spark', 'orbit']) if (__storm.me.alive) __storm.giveCard(c);
      __storm.run(8, 0);
    });
    await p.waitForTimeout(700); await shot('arena');
    await p.evaluate(() => { __storm.run(400, 0); });
    await p.waitForFunction(() => __storm.state === 'end', null, { timeout: 9000 }).catch(() => {});
    await p.waitForTimeout(200); await shot('end');
    ok(await p.evaluate(() => __storm.state === 'end'), `${v.n}: run summary appears`);
    await tap('[data-a=again]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => __storm.state === 'play' && __storm.w.t < 2), `${v.n}: instant restart`);
    await ctx.close();
  }
} finally { await b.close(); }
console.log(problems.length ? 'PROBLEMS\n' + problems.join('\n') : 'All browser checks passed');
process.exit(problems.length ? 1 : 0);
