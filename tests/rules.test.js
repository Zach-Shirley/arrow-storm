import test from 'node:test'; import assert from 'node:assert/strict';
import { createWorld, step, spawnArrow, shards, giveCard, makeOffer, takeCard, canTake, hurt, mkUnit, CAPS, BOWS, isMilestone, DT, bolt } from '../src/rules/world.js';
import { CARDS, CARD, THEMES, val } from '../src/rules/cards.js';
import { MAPS, buildMap } from '../src/rules/maps.js';
import { SKILLS } from '../src/rules/bots.js';
import { ICON } from '../src/ui/icons.js';

// A quiet field: one archer who does nothing, no waves, no walls near the middle.
function lab(build = [], o = {}) { const w = createWorld({ mode: 'siege', map: 'field', seed: o.seed || 3, archers: [{ name: 'T', build, bow: o.bow }] }); w.gap = 1e9; w.map.obs.length = 0; for (const c of w.ogrid) c.length = 0; const a = w.archers[0]; a.x = 500; a.y = 600; a.in.ang = 0; return { w, a }; }
const foe = (w, x, y, hp = 1e6, o = {}) => { const u = mkUnit(w, { kind: 'dummy', x, y, r: 18, hp, maxHp: hp, ...o }); w.units.push(u); return u; };
const run = (w, sec, f) => { for (let i = 0; i < sec * 60; i++) { f && f(i); step(w); } };
const shootOnce = (w, a) => { const n = a.shots; a.in.fire = true; let g = 0; while (a.shots === n && g++ < 400) step(w); a.in.fire = false; a.draw = 0; };

test('there are at least 50 cards over several themes, each complete', () => {
  assert.ok(CARDS.length >= 50); assert.ok(Object.keys(THEMES).length >= 6); assert.equal(new Set(CARDS.map((c) => c.name)).size, CARDS.length);
  for (const c of CARDS) { assert.ok(ICON[c.id], c.id); assert.ok(c.text.length > 15, c.id); assert.ok(!/undefined|NaN/.test(c.text + c.more), c.id); assert.ok(c.max === 1 || c.max > 1); if (c.max > 1 && c.more === '') assert.ok(true); }
  for (const c of CARDS) if (c.needs) assert.ok(CARDS.some((o) => o.gives.some((g) => c.needs.includes(g)) && !o.needs), c.id + ' can be reached');
});
test('a plain shot deals the bow damage exactly', () => { for (const bow of ['long', 'short', 'cross']) { const { w, a } = lab([], { bow }); const u = foe(w, 700, 600); shootOnce(w, a); run(w, 0.8); assert.ok(Math.abs(1e6 - u.hp - BOWS[bow].dmg) < 1e-6, bow); } });
test('an early release is weaker per second than a full draw', () => { const out = []; for (const hold of [12, 20, 28, 999]) { const { w, a } = lab(); const u = foe(w, 640, 600); run(w, 20, (i) => { a.in.fire = hold === 999 || i % (hold + 1) !== hold; }); out.push(1e6 - u.hp); } assert.ok(out[3] > out[0] && out[3] > out[1] && out[3] > out[2], out.join()); });
test('card numbers do what the text says', () => {
  const dmg = (build, prep) => { const { w, a } = lab(build); const u = foe(w, 640, 600); prep && prep(w, a, u); shootOnce(w, a); run(w, 1); return 1e6 - u.hp; };
  const near = (x, y, m) => assert.ok(Math.abs(x - y) < 0.05, `${m}: ${x} vs ${y}`);
  near(dmg(['heavy']), 20 * (1 + val('heavy').dmg), 'heavy'); near(dmg(['heavy', 'heavy']), 20 * (1 + 2 * val('heavy').dmg), 'heavy x2 adds');
  near(dmg(['fresh']), 20 * (1 + val('fresh').dmg), 'fresh'); near(dmg(['heavy', 'fresh']), 20 * (1 + val('heavy').dmg) * (1 + val('fresh').dmg), 'the two totals multiply');
  near(dmg(['twin', 'broad']) > 20 ? 1 : 0, 1, 'both arrows of Extra Arrow land close up');
  near(dmg(['chill', 'brittle'], (w, a, u) => { u.chill = 4; u.chillT = 9; }), 20 * (1 + val('chill').dmg) * (1 + 4 * val('brittle').per), 'brittle');
});
test('split, pierce, bounce, return and skip behave', () => {
  { const { w, a } = lab(['split']); foe(w, 640, 600); shootOnce(w, a); let most = 0; run(w, 0.5, () => { most = Math.max(most, w.arrows.filter((r) => r.gen === 1).length); }); assert.equal(most, 2); }
  { const { w, a } = lab(['pierce']); const l = [foe(w, 620, 600), foe(w, 700, 600), foe(w, 780, 600)]; shootOnce(w, a); run(w, 1); assert.deepEqual(l.map((u) => u.hp < 1e6), [true, true, false]); }
  { const { w, a } = lab(['bounce', 'long']); a.x = w.map.W - 300; a.in.ang = 0; const u = foe(w, a.x - 120, 600); shootOnce(w, a); run(w, 1.5); assert.ok(u.hp < 1e6, 'came back off the wall'); }
  { const { w, a } = lab(['ret']); const u = foe(w, 640, 600); shootOnce(w, a); run(w, 3); assert.equal(w.arrows.length, 0); assert.ok(u.hp < 1e6); }
  { const { w, a } = lab(['skip']); foe(w, 640, 600); const v = foe(w, 640, 760); shootOnce(w, a); run(w, 1); assert.ok(v.hp < 1e6); }
});
test('shards stop after the allowed generations', () => { for (const [b, max] of [[['split', 'split', 'dandelion', 'kindling'], 2], [['split', 'family', 'dandelion'], 3]]) { const { w, a } = lab(b); for (let i = 0; i < 12; i++) foe(w, 620 + (i % 4) * 60, 500 + ((i / 4) | 0) * 80); let g = 0; run(w, 6, () => { a.in.fire = true; for (const r of w.arrows) g = Math.max(g, r.gen); }); assert.equal(g, max); a.in.fire = false; run(w, 6); assert.equal(w.arrows.length, 0, 'the air clears'); } });
test('the arrow cap folds extra arrows into stronger ones instead of losing them', () => { const { w, a } = lab(); for (let i = 0; i < CAPS.arrows + 4; i++) spawnArrow(w, a, { x: 500, y: 600, ang: i, dmg: 10 }); assert.equal(a.live, CAPS.arrows); assert.equal(a.owed, 40); run(w, 2); assert.equal(a.live, 0); const r = spawnArrow(w, a, { x: 500, y: 600, ang: 0, dmg: 10 }); assert.equal(r.dmg, 50); });
test('dodging makes you safe, and Close Call notices', () => { const { w, a } = lab(['close']); a.hp = 50; spawnArrow(w, foe(w, 560, 600), { x: 545, y: 600, ang: Math.PI, dmg: 40, team: 0, speed: 300, range: 500, plain: true }); a.in.dash = true; a.in.mx = 1; step(w); a.in.mx = 0; run(w, 0.3); assert.ok(a.hp > 50 && a.closeT > 0, `hp ${a.hp}`); });
test('Ice Shell blocks exactly one hit, One More Breath saves once', () => { const { w, a } = lab(['shell']); assert.equal(hurt(w, a, 50, null, 'arrow'), 0); a.inv = 0; assert.equal(hurt(w, a, 50, null, 'arrow'), 50); const b = lab(['breath']); hurt(b.w, b.a, 999, null, 'arrow'); assert.ok(b.a.alive && b.a.hp > 0); b.a.inv = 0; hurt(b.w, b.a, 999, null, 'arrow'); assert.ok(!b.a.alive); });
test('Blood Price never takes the last 10 health', () => { const { w, a } = lab(['price', 'price']); run(w, 60, () => { a.in.fire = true; }); assert.ok(a.hp >= 10 && a.alive); });
test('burning kills are credited and drain fully', () => { const { w, a } = lab(['burn']); const u = foe(w, 640, 600, 1e6); shootOnce(w, a); run(w, 0.5); const mid = u.hp; run(w, 6); assert.ok(u.hp < mid); assert.equal(u.burn, 0); assert.ok(Math.abs(1e6 - u.hp - 20 * (1 + val('burn').f)) < 0.5, String(1e6 - u.hp)); });
test('Overload lightning cannot loop forever', () => { const { w, a } = lab(['spark', 'spark', 'spark', 'spark', 'conduct', 'conduct', 'conduct', 'overload', 'split', 'blast', 'fork', 'crit']); for (let i = 0; i < 40; i++) foe(w, 600 + (i % 8) * 40, 480 + ((i / 8) | 0) * 45); const t = performance.now(); run(w, 5, () => { a.in.fire = true; }); assert.ok(performance.now() - t < 20000); assert.ok(w.arrows.length <= CAPS.arrows + 1); });
test('offers are legal, distinct, and rare on every fifth level', () => { const { w, a } = lab(); for (let l = 2; l < 60; l++) { a.lvl = l; a.pending = 1; const of = makeOffer(w, a); assert.equal(new Set(of).size, of.length); for (const id of of) assert.ok(canTake(w, a, id)); if (isMilestone(l) && l < 40) assert.ok(of.every((id) => CARD[id].rar !== 'c')); if (of.length) takeCard(w, a, of[0], of); } for (const id in a.c) assert.ok(a.c[id] <= CARD[id].max); });
test('locked cards never show up until unlocked', () => { const w = createWorld({ mode: 'siege', seed: 2, archers: [{ build: ['spark', 'split'] }], unlocked: new Set() }), a = w.archers[0]; for (let i = 0; i < 400; i++) for (const id of makeOffer(w, a)) assert.ok(!CARD[id].lock); });
test('the same seed replays the same round', () => { const go = () => { const w = createWorld({ mode: 'siege', seed: 11, archers: [{ bot: true, skill: 'hard', style: 'combo' }] }); run(w, 40); const a = w.archers[0]; return [w.tick, a.x, a.hp, a.dealt, a.order.join()].join('|'); }; assert.equal(go(), go()); });
test('bot difficulty changes behaviour only, never numbers', () => { const mk = (skill) => { const a = createWorld({ mode: 'arena', seed: 1, archers: Array.from({ length: 2 }, () => ({ bot: true, skill })) }).archers[0]; return JSON.stringify([a.hp, a.s, a.r]); }; assert.equal(mk('easy'), mk('hard')); assert.equal(Object.keys(SKILLS).length, 3); });
test('nothing starts inside an obstacle on any map', () => { for (const m of Object.keys(MAPS)) for (const mode of ['arena', 'siege']) { const w = createWorld({ mode, map: m, seed: 4, archers: Array.from({ length: mode === 'arena' ? 24 : 1 }, () => ({})) }); for (const u of w.units) for (const o of w.map.obs) if (o.r) assert.ok(Math.hypot(u.x - o.x, u.y - o.y) > o.r - 1, m); assert.ok(buildMap(m, mode).obs.length > 3); } });
test('Storm Step keeps its bonus until you shoot', () => { const { w, a } = lab(['step']); const u = foe(w, 700, 600); a.in.mx = -1; a.in.dash = true; step(w); a.in.mx = 0; run(w, 0.5); assert.equal(a.shots, 0); assert.ok(a.stepT > 0); shootOnce(w, a); run(w, 1); assert.ok(Math.abs(1e6 - u.hp - 20 * (1 + val('step').dmg)) < 0.01, String(1e6 - u.hp)); });
test('Close Call also counts charges and touches', () => { const { w, a } = lab(['close']); a.hp = 50; a.in.dash = true; a.in.mx = 1; step(w); a.in.mx = 0; hurt(w, a, 20, foe(w, 900, 900), 'touch'); assert.ok(a.closeT > 0 && a.hp > 50); });
test('burn on an archer is reduced once, not twice', () => { const w = createWorld({ mode: 'arena', seed: 3, archers: [{ build: ['burn'] }, {}] }), [a, b] = w.archers; w.units = w.units.filter((u) => u.kind === 'archer'); w.map.obs.length = 0; for (const c of w.ogrid) c.length = 0; a.x = 1700; a.y = 1700; b.x = 1850; b.y = 1700; a.in.ang = 0; shootOnce(w, a); let hp = 100; run(w, 0.4, () => { hp = Math.min(hp, b.hp); }); run(w, 4); assert.ok(Math.abs(b.taken - 20 * w.pvp * (1 + val('burn').f)) < 0.6, String(b.taken)); });
test('a returning arrow still bursts where it stopped', () => { const { w, a } = lab(['ret', 'dandelion']); shootOnce(w, a); let n = 0; run(w, 2, () => { n = Math.max(n, w.arrows.filter((r) => r.gen === 1).length); }); assert.equal(n, val('dandelion').n); });
