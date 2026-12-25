// Browser check. Needs Playwright: set PLAYWRIGHT to its folder if it is not installed here.
//   node tools/browser.js [url] [desk|phone|land]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const req = createRequire(import.meta.url);
const pw = process.env.PLAYWRIGHT ? req(path.resolve(process.env.PLAYWRIGHT)) : req('playwright');
const url = process.argv[2] || 'http://localhost:8377/', only = process.argv[3], out = 'test-shots';
fs.mkdirSync(out, { recursive: true });
// BROWSER=firefox or webkit tests those instead. Windows WebKit has no sound at all.
const B = process.env.BROWSER || 'chromium';
const b = await pw[B].launch(B === 'chromium' ? { channel: process.env.CHANNEL || 'chrome', args: ['--mute-audio'] } : B === 'firefox' ? { firefoxUserPrefs: { 'media.volume_scale': '0.0' } } : {});
const problems = [];
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) problems.push(m); };
const views = [
  { n: 'desk', o: { viewport: { width: 1366, height: 768 } } },
  { n: 'phone', o: { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
  { n: 'land', o: { viewport: { width: 812, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
].filter((v) => !only || v.n === only);
try {
  for (const v of views) {
    const ctx = await b.newContext(B === 'firefox' ? { ...v.o, isMobile: undefined } : v.o), p = await ctx.newPage();
    p.on('pageerror', (e) => { problems.push(`${v.n}: ${e.message}`); console.log('ERR', e.stack); });
    p.on('console', (m) => { if (m.type() === 'error') problems.push(`${v.n} console: ${m.text()}`); });
    const shot = (n) => p.screenshot({ path: `${out}/${v.n}-${n}.png` });
    const tap = (s) => (v.o.hasTouch ? p.tap(s) : p.click(s));
    await p.goto(url);
    await p.waitForFunction(() => window.__storm);
    await p.waitForTimeout(900);
    await shot('menu');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#ov').scrollWidth <= innerWidth), `${v.n}: no sideways scrolling`);
    ok(await p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect().bottom; return q('.home .go') <= innerHeight && q('.home .weapons') <= innerHeight && ![...document.querySelectorAll('.home button')].some((b) => /locked/.test(b.textContent)); }), `${v.n}: Play, mode and weapon are all on the first screen`);
    ok(!!(await p.$('[data-a=full]')) === (v.n === 'desk'), `${v.n}: the menu ${v.n === 'desk' ? 'offers full screen' : 'has no full screen button'}`);
    await tap('[data-mode=siege]');
    await tap('[data-a=play]');
    await p.waitForSelector('.card'); await p.waitForTimeout(500); await shot('first'); ok((await p.$$('.card')).length === 3, `${v.n}: a free first upgrade`);
    ok(await p.evaluate(() => [...document.querySelectorAll('.card canvas')].every((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 400) n += d[i] + d[i + 1] + d[i + 2] > 60; return n > 40; })), `${v.n}: every card has its picture`);
    ok(await p.evaluate(() => [...document.querySelectorAll('.card')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && c.scrollHeight <= c.clientHeight + 2; }) && document.querySelector('#ov').scrollHeight <= innerHeight + 2), `${v.n}: the cards fit the screen`);
    const plain = await p.textContent('.card'); await tap('[data-a=exact]'); await p.waitForTimeout(150); ok((await p.textContent('.card')) !== plain, `${v.n}: numbers can be shown`); await tap('[data-a=exact]');
    await tap('.card >> nth=0'); await p.waitForTimeout(250);
    // real input
    const x0 = await p.evaluate(() => __storm.me.x);
    if (v.n === 'desk') {
      await p.keyboard.down('KeyD'); await p.mouse.move(900, 300); await p.mouse.down();
      await p.waitForTimeout(1500);
      const n0 = await p.evaluate(() => __storm.me.dashes); await p.mouse.down({ button: 'right' }); await p.waitForFunction((n) => __storm.me.dashes < n, n0, { timeout: 1500 }).catch(() => {});
      ok(await p.evaluate((n) => __storm.me.dashes < n, n0), 'desk: right click dodges while shooting'); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(200);
      await p.keyboard.up('KeyD'); await p.mouse.up();
    } else {
      const c = B === 'chromium' && await ctx.newCDPSession(p), W = v.o.viewport.width, H = v.o.viewport.height;
      // Only Chrome takes real multi-touch from a script; elsewhere the page gets made-up touch pointers.
      const held = new Map(), fake = (type, id, x, y) => p.evaluate(([type, id, x, y]) => (window.__q ||= new Map(), type === 'pointerdown' && __q.set(id, document.elementFromPoint(x, y)), __q.get(id)).dispatchEvent(new PointerEvent(type, { pointerId: 900 + id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true })), [type, id, x, y]);
      const T = async (type, pts) => { if (!c) { for (const [x, y, id] of pts) { await fake(held.has(id) ? 'pointermove' : 'pointerdown', id, x, y); held.set(id, [x, y]); } if (type === 'touchEnd') for (const [id, q] of held) await fake('pointerup', id, ...q); return; } return c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }); };
      const L0 = [W * 0.2, H * 0.6, 1], L1 = [W * 0.2 + 50, H * 0.6, 1];
      await T('touchStart', [L0]); await T('touchMove', [L1]);
      await T('touchStart', [L1, [W * 0.62, H * 0.55, 2]]); await T('touchMove', [L1, [W * 0.62 + 40, H * 0.5, 2]]);
      await p.waitForTimeout(1500); await shot('sticks');
      await T('touchEnd', []); await tap('#bDash'); await p.waitForTimeout(120);
    }
    const s = await p.evaluate(() => ({ x: __storm.me.x, shots: __storm.me.shots }));
    ok(Math.abs(s.x - x0) > 30, `${v.n}: moved ${Math.round(s.x - x0)}`);
    ok(s.shots > 0, `${v.n}: shot ${s.shots} times`);
    // leaving for another window pauses with a mouse; touch play carries on. Scripts can't take real focus away, so the page gets the same event.
    const state = () => p.evaluate(() => __storm.state), leave = () => p.evaluate(() => { dispatchEvent(new Event('blur')); return __storm.state; });
    if (v.n === 'desk') {
      await p.keyboard.down('KeyD'); await p.mouse.down(); ok(await leave() === 'pause', 'desk: losing focus pauses'); await p.keyboard.up('KeyD'); await p.mouse.up();
      const t = await p.evaluate(() => __storm.w.t); await p.waitForTimeout(500); ok(await p.evaluate((t) => __storm.w.t === t, t), 'desk: time stands still while away'); await shot('away');
      await p.mouse.click(30, 400); await p.waitForTimeout(300); ok(await state() === 'play' && await p.evaluate((t) => __storm.w.t > t && !__storm.me.in.mx, t), 'desk: one click anywhere carries on, with no key stuck');
      await leave(); await p.click('[data-a=pausemenu]'); ok(await state() === 'pause' && await p.isVisible('[data-a=full]'), 'desk: the pause menu offers full screen');
      const full = () => p.evaluate(() => !!document.fullscreenElement);
      await p.click('[data-a=full]'); await p.waitForFunction(() => document.fullscreenElement, null, { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(300);
      ok(await full() && await p.textContent('[data-a=full]') === 'Leave full screen', 'desk: full screen opens'); await shot('full');
      await p.click('[data-a=resumeplay]'); await p.waitForTimeout(300); ok(await state() === 'play' && await full(), 'desk: play goes on in full screen');
      await p.evaluate(() => document.exitFullscreen()); await p.waitForTimeout(900); ok(await state() === 'pause' && !(await full()), 'desk: leaving full screen pauses');
      await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(await state() === 'play', 'desk: Esc still resumes');
    } else ok(await leave() === 'play' && !(await p.$('[data-a=full]')), `${v.n}: touch play is left alone`);
    // a draft, answered with a real click
    await p.evaluate(() => { __storm.me.pending = 1; });
    await p.waitForSelector('.card'); await p.waitForTimeout(400); await shot('draft');
    ok((await p.$$('.card')).length === 3, `${v.n}: three cards offered`);
    await tap('.card >> nth=1'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => __storm.state === 'play' && __storm.me.order.length === 2), `${v.n}: card taken`);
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
    ok(await p.evaluate(() => ['play', 'draft'].includes(__storm.state) && __storm.w.t < 2), `${v.n}: instant restart`);
    // every weapon starts from the menu and hurts something
    for (const bow of ['beam', 'orb', 'glaive']) { const d = await p.evaluate((bow) => { const S = __storm; S.save.bow = bow; S.start({ mode: 'siege', diff: 'easy', map: 'field', seed: 5 }); S.bot(); S.run(20, 0); return [S.me.bow, S.me.dealt]; }, bow); ok(d[0] === bow && d[1] > 100, `${v.n}: ${bow} dealt ${Math.round(d[1])} damage in 20 s`); }
    // a journey: walk through rooms, reload, carry on in the next one
    const j = await p.evaluate(() => { const S = __storm; S.save.bow = 'long'; S.start({ mode: 'journey', diff: 'easy', seed: 8 }); S.bot(); let g = 0; while (S.w.map.room < 3 && g++ < 200) { S.me.hp = S.me.maxHp; S.run(1, 0); } return [S.w.map.room, S.save.siegeRun?.wave, S.save.siegeRun?.journey]; });
    await p.reload(); await p.waitForFunction(() => window.__storm); await tap('[data-a=resume]'); await p.waitForTimeout(300);
    ok(j[0] === 3 && j[1] >= 2 && j[2] && await p.evaluate((r) => __storm.w.journey && __storm.w.map.room === r + 1, j[1]), `${v.n}: a journey moves room to room and resumes`);
    ok(await p.evaluate(() => { const a = document.querySelector('#goal').getBoundingClientRect(), b = document.querySelector('#bMute').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(document.querySelector('#goal')); const t = r.getBoundingClientRect(); return t.right <= b.left || t.top > b.bottom; }), `${v.n}: the title stays clear of the buttons`);
    // a siege saved by the version before the rework, holding cards that no longer exist
    await p.evaluate(() => { const old = { v: 1, feats: { first: 1 }, bow: 'long', cloak: 0, mode: 'siege', diff: 'medium', map: 'field', best: {}, runs: 3, seen: {}, combos: {}, siegeRun: { wave: 6, order: ['twin', 'twin', 'rear', 'eye', 'eye', 'bellows', 'dandelion', 'fan', 'warm', 'fresh', 'burn'], lvl: 12, xp: 4, rerolls: 1, hp: 80, breath: 0, by: { arrow: 900 }, t: 140, map: 'field', diff: 'medium', bow: 'long', st: { pending: 0, kills: 80, straw: 80, dealt: 4000, best: 90 } }, set: { mute: true, vol: 0.7, shake: true, nums: true, auto: null } }; addEventListener('pagehide', () => localStorage.setItem('arrow-storm:v1', JSON.stringify(old))); localStorage.setItem('arrow-storm:v1', JSON.stringify(old)); });
    await p.reload(); await p.waitForFunction(() => window.__storm); await tap('[data-a=resume]'); await p.waitForTimeout(300);
    const old = await p.evaluate(() => { const S = __storm, m = S.me, known = m.order.every((id) => S.CARDS.some((c) => c.id === id)); return { known, n: m.order.length, pending: m.pending, lvl: m.lvl, wave: S.w.wave, order: m.order.join(' '), dmg: m.s.dmg }; });
    ok(old.known && old.lvl === 12 && old.wave >= 6 && old.n + old.pending >= 11 && old.dmg > 0, `${v.n}: an old saved siege carries on (${old.order}, ${old.pending} free picks)`); await shot('oldsave');
    await ctx.close();
  }
} finally { await b.close(); }
console.log(problems.length ? 'PROBLEMS\n' + problems.join('\n') : 'All browser checks passed');
process.exit(problems.length ? 1 : 0);
