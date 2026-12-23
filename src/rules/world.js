// Arrow Storm rules engine. No page code: the game, the tests and the balance
// simulator all run exactly this file.
import { makeRng } from './rng.js';
import { CARD, CARDS, RARITY, SHARD_BASE, SHARD_RANGE, val, synergies } from './cards.js';
import { buildMap, roomMap, groundAt, WATER, GRASS, TERRAIN } from './maps.js';
import { thinkBot, draftPick } from './bots.js';
import { stepMobs, startSiege, stepSiege, mobDied, SIEGE_DIFF } from './siege.js';

export const DT = 1 / 60;
export const TAU = Math.PI * 2;
// soft: with this many of your arrows in the air, new ones start folding together. arrows: never more than this.
export const CAPS = { arrows: 64, soft: 30, volley: 7, zones: 10, sticks: 18, traps: 12, bolts: 40, merge: 14 };

// type: how the weapon behaves. unit: what "a normal hit" is worth compared with one shot, so effects suit fast and slow weapons alike.
export const BOWS = {
  long: { type: 'bow', name: 'Longbow', text: 'Balanced and accurate. The all-rounder.', dmg: 20, draw: 0.6, speed: 780, range: 640, pvp: 1.1 },
  short: { type: 'bow', name: 'Shortbow', text: 'Fast and light. Shorter reach, and you run faster.', dmg: 14, draw: 0.37, speed: 740, range: 560, mv: 1.08, unit: 1.4, lock: 'short' },
  cross: { type: 'bow', name: 'Crossbow', text: 'Slow and heavy. Bolts pass through one enemy.', dmg: 33, draw: 1.1, speed: 980, range: 680, pierce: 1, unit: 0.65, pvp: 0.68, lock: 'cross' },
  twin: { type: 'bow', name: 'Twin Bow', text: 'Two lighter arrows side by side.', dmg: 13, draw: 0.66, speed: 740, range: 600, arrows: 1, unit: 1.5, lock: 'twin' },
  curve: { type: 'bow', name: 'Curved Bow', text: 'Arrows fly back to you. Shorter reach.', dmg: 19, draw: 0.6, speed: 740, range: 540, ret: 1, pvp: 0.8, lock: 'curve' },
  beam: { type: 'beam', name: 'Sun Staff', text: 'Hold a beam on an enemy and it gets hotter and hotter. Best against big targets.', dmg: 5.2, draw: 0.16, speed: 760, range: 430, pierce: 1, unit: 3.8, pvp: 0.98 },
  orb: { type: 'orb', name: 'Orb Wand', text: 'Slow orbs roll through everyone, then explode. Best against crowds.', dmg: 11, draw: 1.05, speed: 215, range: 470, unit: 1.8, pvp: 2.7 },
  glaive: { type: 'glaive', name: 'Glaive', text: 'Wide swings that hit everyone close and cut shots out of the air. You are tougher.', dmg: 26, draw: 0.5, speed: 760, range: 112, unit: 0.85, hp: 1.4, guard: 0.25, pvp: 2.1 },
};
export const HEAT = { t: 1.5, max: 1.3 }; // a beam held on one enemy
export const ORB = { r: 25, every: 0.24, end: 2, endR: 92 };
export const SWING = { arc: 118, wide: 12 }; // degrees

// Archers take less damage from each other than straw does, so fights last long enough to dodge in.
export const PVP = 0.19; // a weapon's own `pvp` evens out how hard it is to land on someone who dodges
const pvpOf = (w, a) => (w.pvp * (BOWS[a.bow].pvp || 1)) / (1 + Math.max(0, a.lvl - 5) * 0.09); // builds grow faster than health does, so duels stay duels late on
export const REST = { after: 5, rate: 0.03 }; // arena only: recover when left alone
const need = (lvl) => (16 + lvl * 10) * 1.045 ** Math.max(0, lvl - 30); // past level 30 each one takes longer, so endless can't run away
export const LEVEL = { hp: 5, dmg: 0.03 }; // every level, on top of the card
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export { clamp, angDiff, need };

// ------------------------------------------------------------------ setup
export function createWorld(o) {
  const w = {
    mode: o.mode || 'arena', seed: o.seed || 1, rng: makeRng(o.seed || 1), t: 0, tick: 0, fx: !!o.fx, ev: [],
    map: null, units: [], archers: [], arrows: [], pool: [], zones: [], traps: [], stands: [], rains: [], quivers: [], echoes: [],
    nextId: 1, over: false, winner: null, unlocked: o.unlocked || null, draftLog: o.log ? [] : null,
    storm: null, wave: 0, diff: o.diff || 'medium', pvp: o.pvp || PVP, perf: { drops: 0, merged: 0, maxArrows: 0 }, tune: { ...(o.tune || {}) },
  };
  w.journey = !!o.journey; w.map = w.journey ? buildMap(roomMap(o.room || 1), w.mode, o.room || 1, w.seed) : buildMap(o.map || 'field', w.mode);
  buildGrid(w);
  const n = o.archers.length;
  o.archers.forEach((cfg, i) => {
    const a = makeArcher(w, cfg, i);
    if (w.mode === 'arena') {
      const an = (i / n) * TAU + w.rng() * 0.12, R = w.map.W * (i % 3 === 2 ? 0.2 : 0.42);
      a.x = w.map.W / 2 + Math.cos(an) * R; a.y = w.map.H / 2 + Math.sin(an) * R;
    } else { a.x = w.map.W / 2 + i * 60; a.y = w.journey ? w.map.H - 130 : w.map.H / 2; }
    freeSpot(w, a);
    a.px = a.x; a.py = a.y;
    w.units.push(a); w.archers.push(a);
    for (const id of cfg.build || []) giveCard(w, a, id);
    a.hp = a.maxHp;
    if (!cfg.build) { a.pending = 1; if (a.bot) { const of = makeOffer(w, a); takeCard(w, a, draftPick(w, a, of), of); } } // everyone starts with one pick
  });
  if (w.mode === 'arena') {
    w.storm = { x: w.map.W / 2, y: w.map.H / 2, r: w.map.W * 0.72, r0: w.map.W * 0.72 };
    for (let i = 0; i < 64; i++) spawnDummy(w);
  } else startSiege(w, o);
  return w;
}

// Dummies, enemies and decoys share one object shape, which keeps the engine fast.
export function mkUnit(w, o) {
  const u = { id: w.nextId++, kind: '', team: 0, x: 0, y: 0, px: 0, py: 0, r: 10, hp: 1, maxHp: 1, alive: true, inv: 0, dashT: 0, kx: 0, ky: 0, burn: 0, burnBy: null, chill: 0, chillT: 0, frozen: 0, frzImm: 0, stun: 0, stunImm: 0, elite: false, st: 0, flash: 0, hidden: 0, shell: false, breath: false, lastBy: null,
    c: null, s: null, flies: false, boss: false, big: false, mob: '', name: '', shieldAng: undefined, ang: 0, xp: 0, wt: 0, go: false, own: null, t: 0, cloak: 0, spd: 0, dmg: 0, st8: 0, stT: 0, hitT: 0, haste: 0, seed: 0, phase: 0, seen: null, lx: undefined, ly: 0, veer: 0, sp: 0, spA: 0 };
  for (const k in o) u[k] = o[k];
  u.px = u.x; u.py = u.y; return u;
}

function makeArcher(w, cfg, i) {
  const a = {
    id: w.nextId++, kind: 'archer', idx: i, name: cfg.name || `Archer ${i + 1}`, bot: cfg.bot || null, style: cfg.style || 'random', skill: cfg.skill || 'medium',
    bow: cfg.bow || 'long', cloak: cfg.cloak ?? i, team: w.mode === 'arena' ? i + 1 : 1, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, kx: 0, ky: 0, r: 17,
    ang: 0, hp: 100, maxHp: 100, alive: true, c: {}, order: [], lvl: 1, xp: 0, pending: 0, rerolls: 2, spoils: [], place: 0,
    in: { mx: 0, my: 0, ang: 0, fire: false, dash: false }, draw: 0, dashT: 0, dashes: 1, dashCd: 0, inv: 0, still: 0,
    burn: 0, burnBy: null, chill: 0, chillT: 0, frozen: 0, frzImm: 0, stun: 0, stunImm: 0, elite: false, st: 0, flash: 0, lastBy: null, flies: false, boss: false, big: false, mob: '', shieldAng: undefined, hurtT: 9, dashA: 0,
    shots: 0, stepT: 0, closeT: 0, hidden: 0, cloudT: 1, rainT: 2.5, wandT: 1, rayT: 1.5, rayOn: 0, rayTick: 0, rayAng: 0, hawks: [], heat: 0, heatId: 0, beamT: 0, swing: 0, leechRaw: 0, healBy: {}, noPow: 0, shellT: 0, shell: false, brambleT: 0, trapT: 0, standT: 3, breath: false,
    orb: [], orbA: 0, sticks: [], live: 0, owed: 0, boltsNow: 0, dashHits: [],
    ground: 0, quiet: 9, kills: 0, straw: 0, dealt: 0, taken: 0, healed: 0, by: {}, best: 0, diedTo: null, s: null, ai: null, extraLife: 0,
  };
  recompute(a);
  a.dashes = a.s.dashes; a.bank = 0; a.held = false;
  return a;
}

// Turn owned cards into numbers. Called only when a card is gained.
// Helpers attack faster when you do, and each different one makes all of them stronger.
export const AID = { rate: 0.8, each: 0.25 }, HELPERS = ['hawk', 'wand', 'ray', 'trap', 'sentry', 'thunder', 'rain'];
// Filling every pip of a card masters it, which pays for sticking to a plan.
export const MASTER = 0.15, MASTERS = 5, REGEN = 0.006;
export const mastered = (c) => Math.min(MASTERS, Object.keys(c).filter((id) => CARD[id] && CARD[id].max > 2 && c[id] >= CARD[id].max).length);
export function recompute(a) {
  const c = a.c, n = (id) => c[id] || 0, b = BOWS[a.bow];
  const s = (a.s = {});
  const type = (s.type = b.type), longM = 1 + n('long') * val('long').range;
  const add = n('heavy') * val('heavy').dmg + n('pierce') * val('pierce').dmg + n('broad') * val('broad').dmg + n('undertow') * val('undertow').dmg + n('glass') * val('glass').dmg + n('giant') * val('giant').dmg + n('chill') * val('chill').dmg + n('price') * val('price').dmg;
  const cut = (s.cut = Math.pow(1 - val('twin').cut, n('twin'))); let mul = (n('siege') ? 1 + val('siege').dmg : 1) * cut * (1 + (a.lvl - 1) * LEVEL.dmg) * (1 + mastered(c) * MASTER);
  let fwd = 1 + (b.arrows || 0) + n('twin') * val('twin').n + n('price') * val('price').n;
  s.scatter = n('stormbow') > 0;
  if (s.scatter) fwd *= val('stormbow').mult;
  s.pierce = (b.pierce || 0) + n('pierce') * val('pierce').n + n('siege') * val('siege').pierce;
  if (n('single')) { mul *= 1 + val('single').dmg + (fwd - 1) * val('single').per; fwd = 1; s.pierce += val('single').pierce; }
  if (n('flame')) mul *= 1 - val('flame').dmg;
  s.fwd = fwd;
  s.dmg = b.dmg * (1 + add) * mul;
  s.unit = (s.dmg / cut) * (b.unit || 1); // "a normal hit": Extra Shot splits your shots, not this
  s.ev = b.unit || 1; // shards made by events, not by hits
  s.bowMul = n('family') ? 1 - val('family').dmg : 1;
  s.rate = 1 + n('quick') * val('quick').spd + n('tail') * val('tail').dr;
  s.aid = s.unit * s.rate ** AID.rate * (1 + AID.each * Math.max(0, HELPERS.reduce((k, id) => k + (n(id) ? 1 : 0), 0) - 1)); // what helpers and storms hit with
  s.draw = b.draw * (1 + n('siege') * val('siege').slow);
  s.speed = Math.min(1700, b.speed * longM);
  s.range = b.range * (type === 'glaive' ? 1 + n('long') * 0.15 : longM);
  s.shardSpeed = type === 'bow' ? s.speed : Math.min(1700, 740 * longM);
  s.size = 5 * (1 + n('broad') * val('broad').size + n('siege') * val('siege').size);
  if (type === 'glaive') s.range *= 1 + (s.size / 5 - 1) * 0.3;
  s.orbR = ORB.r * (1 + (s.size / 5 - 1) * 0.6);
  s.arc = ((SWING.arc + (fwd - 1) * SWING.wide + n('parry') * val('parry').arc) * Math.PI) / 180;
  s.heat = HEAT.max + n('focus') * val('focus').heat;
  s.bounce = n('bounce') * val('bounce').n + n('kindling') * val('kindling').b;
  s.bounceDmg = n('bounce') * val('bounce').dmg;
  s.skip = n('skip') * val('skip').n;
  s.home = n('homing') * val('homing').turn;
  s.shardHome = s.home + n('swarm') * val('swarm').turn;
  s.ret = n('ret') + (b.ret || 0);
  s.shard = SHARD_BASE + n('sharp') * val('sharp').add + n('family') * val('family').add;
  s.spark = n('spark') * val('spark').ch + n('overload') * val('overload').ch;
  s.shardLen = (type === 'bow' ? s.range : 600 * longM) * SHARD_RANGE * (1 + n('swarm') * val('swarm').range);
  s.maxGen = 2 + n('family');
  s.crit = n('crit') * val('crit').ch + n('critd') * val('critd').ch + n('fork') * val('fork').ch;
  s.critMul = 2 + n('critd') * val('critd').d;
  s.move = 225 * (b.mv || 1) * (1 + n('tail') * val('tail').mv + n('boots') * val('boots').mv) * (n('giant') ? 1 - val('giant').slow : 1) * (n('stand') ? 1 - val('stand').slow : 1);
  s.dashes = 1 + n('wind') * val('wind').n;
  s.dashCd = 2.3 / (1 + n('boots') * val('boots').cd);
  s.burn = n('burn') * val('burn').f;
  s.fire = n('flame') ? 1 + val('flame').burn : 1;
  s.guard = b.guard || 0;
  s.bolts = val('spark').n + n('conduct') * val('conduct').n;
  s.boltMul = 1 + n('conduct') * val('conduct').dmg;
  a.r = 17 * (n('giant') ? 1 + val('giant').size : 1);
  const mh = (100 + (a.lvl - 1) * LEVEL.hp) * (1 + mastered(c) * MASTER) * (b.hp || 1) * (1 + n('hide') * val('hide').hp) * Math.pow(1 - val('glass').hp, n('glass')) * (n('giant') ? 1 + val('giant').hp : 1);
  a.maxHp = Math.max(20, Math.round(mh));
  a.hp = Math.min(a.hp, a.maxHp);
}

export function giveCard(w, a, id) {
  if (!CARD[id]) throw new Error('No such card: ' + id);
  const before = a.maxHp;
  a.c[id] = (a.c[id] || 0) + 1;
  a.order.push(id);
  recompute(a);
  if (a.maxHp > before) a.hp = Math.min(a.maxHp, a.hp + a.maxHp - before);
  if (id === 'wind') a.dashes++;
  if (id === 'breath') a.breath = true;
  if (id === 'shell' && a.c.shell === 1) a.shell = true;
}

// ------------------------------------------------------------------ drafting
export function canTake(w, a, id) {
  const c = CARD[id];
  if ((a.c[id] || 0) >= c.max) return false;
  if (c.not && c.not.some((x) => a.c[x])) return false;
  const type = BOWS[a.bow].type; if ((c.no && c.no.includes(type)) || (c.only && !c.only.includes(type))) return false;
  if (c.lock && w.unlocked && !w.unlocked.has(c.lock)) return false;
  if (c.needs) {
    let ok = false;
    for (const id2 in a.c) if (CARD[id2].gives.some((g) => c.needs.includes(g))) { ok = true; break; }
    if (!ok) return false;
  }
  return true;
}
export const isMilestone = (lvl) => lvl % 5 === 0;
// The first three picks change how you attack. After that every offer leans one card towards what you hold,
// and you are never kept waiting for plain damage.
export function makeOffer(w, a) {
  const milestone = isMilestone(a.lvl - a.pending + 1), nth = a.order.length, size = 3 + (a.c.choice || 0), offer = [], themes = {}, used = new Set();
  for (const id in a.c) themes[CARD[id].theme] = (themes[CARD[id].theme] || 0) + a.c[id];
  const pick = (ok, lean) => {
    let tot = 0; const list = [];
    for (const c of CARDS) {
      if (offer.includes(c.id) || !canTake(w, a, c.id) || !ok(c)) continue;
      let wt = RARITY[c.rar].weight * (c.only ? 2.2 : 1);
      if (lean) wt *= 1 + Math.min(3, themes[c.theme] || 0) * 0.8 + (nth && synergies(c.id, a.c).length ? 1.5 : 0);
      tot += wt; list.push([c.id, wt]);
    }
    let r = w.rng() * tot; for (const [id, wt] of list) if ((r -= wt) <= 0) { offer.push(id); used.add(CARD[id].theme); return; }
  };
  const rar = (c) => !milestone || c.rar !== 'c';
  for (let k = 0; k < size; k++) {
    if (nth === 0) pick((c) => c.start && !used.has(c.theme) && (k || !BOWS[a.bow].type || BOWS[a.bow].type === 'bow' || c.only), false);
    else if (nth < 3 && k === 1) pick((c) => c.start && rar(c), false);
    else if (k === size - 1 && a.noPow >= 2 && !offer.some((id) => CARD[id].pow)) pick((c) => c.pow && rar(c), false);
    else if (nth > 3 && k === 1 && w.rng() < 0.75) { const n = offer.length; pick((c) => a.c[c.id] && rar(c), true); if (offer.length === n) pick(rar, true); } // usually more of something you have started
    else pick(rar, k === 0);
  }
  // Fall back to anything legal if a milestone ran out of rares.
  if (offer.length < size) for (const c of CARDS) if (offer.length < size && !offer.includes(c.id) && canTake(w, a, c.id)) offer.push(c.id);
  while (a.spoils.length) { const s = a.spoils.shift(); if (offer.includes(s)) { offer.spoil = s; break; } if (canTake(w, a, s)) { offer.push(s); offer.spoil = s; break; } }
  return offer;
}
export function takeCard(w, a, id, offer) {
  if (w.draftLog) w.draftLog.push({ a: a.idx, lvl: a.lvl - a.pending + 1, offer: [...offer], pick: id, style: a.style, own: Object.keys(a.c) });
  a.pending = Math.max(0, a.pending - 1); a.noPow = CARD[id].pow ? 0 : a.noPow + 1;
  giveCard(w, a, id);
}
export function gainXp(w, a, n) {
  if (!a || !a.alive || a.kind !== 'archer') return;
  a.xp += n;
  while (a.xp >= need(a.lvl)) {
    a.xp -= need(a.lvl); a.lvl++; a.pending++;
    recompute(a); heal(a, a.maxHp * 0.14 * Math.min(1, 25 / a.lvl), 'level');
    if (w.fx) w.ev.push({ t: 'level', a });
    if (a.bot) { const of = makeOffer(w, a); if (of.length) takeCard(w, a, draftPick(w, a, of), of); else a.pending--; }
  }
}
export function heal(a, n, src = 'other') { const h = Math.min(n, a.maxHp - a.hp); if (h > 0) { a.hp += h; a.healed += h; a.healBy[src] = (a.healBy[src] || 0) + h; } }

// ------------------------------------------------------------------ space
const CELL = 128;
function buildGrid(w) {
  const m = w.map; w.gw = Math.ceil(m.W / CELL) + 2; w.gh = Math.ceil(m.H / CELL) + 2;
  w.used = []; w.grid = Array.from({ length: w.gw * w.gh }, () => []);
  w.ogrid = Array.from({ length: w.gw * w.gh }, () => []);
  for (const o of m.obs) {
    const ex = (o.r || o.hw) + 24, ey = (o.r || o.hh) + 24;
    eachCell(w, o.x - ex, o.y - ey, o.x + ex, o.y + ey, (k) => w.ogrid[k].push(o));
  }
}
// Journey: leave everything behind and walk into the next room.
export function enterRoom(w, n) {
  w.map = buildMap(roomMap(n), w.mode, n, w.seed); buildGrid(w); w.boss = null; w.tele.length = 0;
  for (const ar of w.arrows) ar.dead = true; for (const l of [w.zones, w.traps, w.stands, w.rains, w.echoes]) l.length = 0;
  const a = w.archers[0]; w.units = w.archers.slice(); a.sticks.length = 0; a.x = w.map.W / 2; a.y = w.map.H - 130; a.kx = a.ky = 0; freeSpot(w, a); a.px = a.x; a.py = a.y; a.inv = Math.max(a.inv, 1); a.dashes = a.s.dashes;
  for (const h of a.hawks) { h.x = h.px = a.x; h.y = h.py = a.y; h.tgt = null; }
  if (w.fx) w.ev.push({ t: 'room', n });
}
function cx(w, x) { const c = (x / CELL + 1) | 0; return c < 0 ? 0 : c >= w.gw ? w.gw - 1 : c; }
function cy(w, y) { const c = (y / CELL + 1) | 0; return c < 0 ? 0 : c >= w.gh ? w.gh - 1 : c; }
function eachCell(w, x0, y0, x1, y1, f) {
  const a = cx(w, x0), b = cx(w, x1), c = cy(w, y0), d = cy(w, y1);
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * w.gw + i);
}
function fillGrid(w) {
  const g = w.grid, used = w.used;
  for (let i = 0; i < used.length; i++) used[i].length = 0;
  used.length = 0;
  for (const u of w.units) {
    if (!u.alive) continue;
    const a = cx(w, u.x - u.r), b = cx(w, u.x + u.r), c = cy(w, u.y - u.r), d = cy(w, u.y + u.r);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const cell = g[j * w.gw + i]; if (!cell.length) used.push(cell); cell.push(u); }
  }
}
let stamp = 1;
export function near(w, x, y, r, team, f) {
  const st = ++stamp, a = cx(w, x - r), b = cx(w, x + r), c = cy(w, y - r), d = cy(w, y + r);
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
    const cell = w.grid[j * w.gw + i];
    for (let k = 0; k < cell.length; k++) {
      const u = cell[k];
      if (u.st === st || !u.alive || u.team === team) continue;
      u.st = st;
      const dx = u.x - x, dy = u.y - y, rr = r + u.r;
      if (dx * dx + dy * dy <= rr * rr) f(u, dx, dy);
    }
  }
}
export function nearest(w, x, y, r, team, skipIds) {
  let best = null, bd = Infinity;
  near(w, x, y, r, team, (u, dx, dy) => {
    if (skipIds && skipIds.includes(u.id)) return;
    const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = u; }
  });
  return best;
}
// Push a round thing out of obstacles and walls. Returns true if it touched something.
export function pushOut(w, u, flies) {
  let hit = false; const m = w.map, r = u.r;
  if (!flies) {
    const cell = w.ogrid[cy(w, u.y) * w.gw + cx(w, u.x)];
    for (const o of cell) {
      if (o.low && u.dashT > 0) continue; // a dodge clears low things
      if (o.r) {
        const dx = u.x - o.x, dy = u.y - o.y, d = Math.hypot(dx, dy) || 0.01, rr = r + o.r;
        if (d < rr) { u.x = o.x + (dx / d) * rr; u.y = o.y + (dy / d) * rr; hit = true; }
      } else {
        const nx = clamp(u.x, o.x - o.hw, o.x + o.hw), ny = clamp(u.y, o.y - o.hh, o.y + o.hh), dx = u.x - nx, dy = u.y - ny, d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          hit = true;
          if (d2 > 0.0001) { const d = Math.sqrt(d2); u.x = nx + (dx / d) * r; u.y = ny + (dy / d) * r; }
          else { const ox = o.hw + r - Math.abs(u.x - o.x), oy = o.hh + r - Math.abs(u.y - o.y); if (ox < oy) u.x += u.x > o.x ? ox : -ox; else u.y += u.y > o.y ? oy : -oy; }
        }
      }
    }
  }
  if (u.x < r) { u.x = r; hit = true; } else if (u.x > m.W - r) { u.x = m.W - r; hit = true; }
  if (u.y < r) { u.y = r; hit = true; } else if (u.y > m.H - r) { u.y = m.H - r; hit = true; }
  return hit;
}
// Tall growth hides an archer from anyone further off, until they shoot.
export const unseen = (u, x, y) => (u.ground & GRASS) > 0 && u.quiet > TERRAIN.quiet && (u.x - x) ** 2 + (u.y - y) ** 2 > TERRAIN.see * TERRAIN.see;
export function freeSpot(w, u) { for (let i = 0; i < 6; i++) if (!pushOut(w, u)) break; }
// Is the straight line blocked? For arrows by default; pass walk for feet, which low things also stop.
export function blocked(w, x0, y0, x1, y1, pad = 4, walk = false) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
  const ax = Math.min(x0, x1) - pad, bx = Math.max(x0, x1) + pad, ay = Math.min(y0, y1) - pad, by = Math.max(y0, y1) + pad;
  for (const o of w.map.obs) {
    if (o.low && !walk) continue; const ex0 = o.r || o.hw, ey0 = o.r || o.hh; if (o.x + ex0 < ax || o.x - ex0 > bx || o.y + ey0 < ay || o.y - ey0 > by) continue;
    if (o.r) {
      const t = clamp(((o.x - x0) * dx + (o.y - y0) * dy) / L2, 0, 1), ex = x0 + dx * t - o.x, ey = y0 + dy * t - o.y, r = o.r + pad;
      if (ex * ex + ey * ey < r * r) return true;
    } else {
      let a = 0, b = 1, ok = true;
      for (let k = 0; k < 2; k++) {
        const p = k ? y0 : x0, d = k ? dy : dx, lo = (k ? o.y - o.hh : o.x - o.hw) - pad, hi = (k ? o.y + o.hh : o.x + o.hw) + pad;
        if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) { ok = false; break; } } else {
          let t1 = (lo - p) / d, t2 = (hi - p) / d; if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
          if (t1 > a) a = t1; if (t2 < b) b = t2; if (a > b) { ok = false; break; }
        }
      }
      if (ok) return true;
    }
  }
  return false;
}

// How far a straight line runs from (x, y) before it meets something solid, and which way that surface faces.
const RAY = { d: 0, nx: 0, ny: 0 };
export function rayWall(w, x, y, cx0, sy0, ghost) {
  const m = w.map; let d = 1e9, nx = 0, ny = 0;
  if (cx0 > 1e-9) { const t = (m.W - 4 - x) / cx0; if (t < d) { d = t; nx = -1; ny = 0; } } else if (cx0 < -1e-9) { const t = (4 - x) / cx0; if (t < d) { d = t; nx = 1; ny = 0; } }
  if (sy0 > 1e-9) { const t = (m.H - 4 - y) / sy0; if (t < d) { d = t; nx = 0; ny = -1; } } else if (sy0 < -1e-9) { const t = (4 - y) / sy0; if (t < d) { d = t; nx = 0; ny = 1; } }
  if (!ghost) for (const o of m.obs) {
    if (o.low) continue;
    if (o.r) {
      const ox = x - o.x, oy = y - o.y, b = ox * cx0 + oy * sy0, c = ox * ox + oy * oy - o.r * o.r; if (c <= 0 || b >= 0) continue; const q = b * b - c; if (q <= 0) continue;
      const t = -b - Math.sqrt(q); if (t > 0 && t < d) { d = t; nx = (x + cx0 * t - o.x) / o.r; ny = (y + sy0 * t - o.y) / o.r; }
    } else {
      let a = -1e9, b = 1e9, ax = 0, ok = true;
      for (let k = 0; k < 2; k++) { const p = k ? y - o.y : x - o.x, v = k ? sy0 : cx0, h = k ? o.hh : o.hw; if (Math.abs(v) < 1e-9) { if (Math.abs(p) > h) { ok = false; break; } } else { let t1 = (-h - p) / v, t2 = (h - p) / v; if (t1 > t2) { const q = t1; t1 = t2; t2 = q; } if (t1 > a) { a = t1; ax = k; } if (t2 < b) b = t2; if (a > b) { ok = false; break; } } }
      if (ok && a > 0 && a < d) { d = a; nx = ax ? 0 : -Math.sign(cx0); ny = ax ? -Math.sign(sy0) : 0; }
    }
  }
  RAY.d = Math.max(0, d); RAY.nx = nx; RAY.ny = ny; return RAY;
}
// A bounce turns towards an enemy it could plausibly have reached: in front, and in plain sight.
function bounceAim(w, x, y, ang, team) {
  let best = null, bd = 1e12; near(w, x, y, 460, team, (u, dx, dy) => { const d = dx * dx + dy * dy; if (d < bd && d > 400 && Math.abs(angDiff(ang, Math.atan2(dy, dx))) < 0.75 && !blocked(w, x, y, u.x, u.y, 0)) { bd = d; best = u; } });
  return best ? Math.atan2(best.y - y, best.x - x) : ang;
}

// ------------------------------------------------------------------ arrows
// o: {x,y,ang,dmg,gen,range,team,speed,size, plus flags}
export function spawnArrow(w, own, o) {
  let mult = 1;
  if (own && own.kind === 'archer') {
    if (own.live >= CAPS.arrows) { own.owed += o.dmg; w.perf.merged++; return null; }
    if (own.owed > 0) { const extra = Math.min(own.owed, o.dmg * (CAPS.merge - 1)); own.owed -= extra; mult = 1 + extra / o.dmg; } // nothing is lost: what doesn't fit waits for the next one
    own.live++;
  }
  const ar = w.pool.pop() || { hits: [] };
  const s = own && own.s ? own.s : null, sp = o.speed || (s ? (o.gen ? s.shardSpeed : s.speed) : 400), big = mult * (o.fold || 1);
  ar.id = w.nextId++; ar.own = own; ar.team = o.team ?? own.team; ar.x = ar.px = o.x; ar.y = ar.py = o.y;
  ar.vx = Math.cos(o.ang) * sp; ar.vy = Math.sin(o.ang) * sp; ar.sp = sp;
  ar.dmg = o.dmg * mult; ar.base = ar.dmg; ar.gen = o.gen || 0; ar.left = ar.range = o.range || (s ? s.range : 500);
  ar.r = (o.size || (s ? s.size * (ar.gen ? 0.75 : 1) : 5)) * Math.min(2.6, Math.sqrt(big)); ar.fold = big; ar.orb = !!o.orb; ar.wave = !!o.wave; ar.tickT = 0; ar.seedT = 0.2; ar.bounced = 0;
  ar.pierce = o.pierce ?? (s ? s.pierce : 0); ar.bounce = s && !o.plain ? s.bounce : 0; ar.skip = s && !o.plain && !o.orb ? s.skip : 0;
  ar.home = s && !o.plain ? (ar.gen ? s.shardHome : s.home) : 0; ar.canRet = !!(s && s.ret && !o.recalled); ar.ret = !!o.recalled; ar.recalled = !!o.recalled;
  ar.tgt = null; ar.hitAny = false; ar.hits.length = 0; ar.age = 0; ar.passed = false; ar.ghost = !!(own && own.c && own.c.ghost); ar.kind = o.kind || 0; ar.unseen = !!o.unseen;
  ar.lit = false; ar.dead = false; ar.stopped = !!o.recalled; ar.owned = own && own.kind === 'archer';
  if (o.skipId) ar.hits.push(o.skipId);
  if (ar.bounce > 0 && !ar.gen) ar.left = Math.max(ar.left, rayWall(w, ar.x, ar.y, Math.cos(o.ang), Math.sin(o.ang), ar.ghost).d + 60); // a bouncing shot never drops short of the wall
  w.arrows.push(ar);
  return ar;
}
// Shards: n arrows made by an effect. gen is the generation they belong to.
export function shards(w, a, n, x, y, ang, spreadA, gen, o = {}) {
  if (gen > a.s.maxGen || n <= 0) return;
  const s = a.s, full = spreadA >= TAU - 0.01, room = Math.max(0, CAPS.soft - a.live), k = n <= room ? n : Math.max(1, Math.round(room + (n - room) * 0.25)), fold = n / k; // a full sky gets fewer, heavier shards
  const dmg = s.dmg * Math.pow(s.shard, gen) * (o.mul || 1) * fold; if (k < n) w.perf.merged += n - k;
  for (let i = 0; i < k; i++) {
    const an = full ? ang + (i / k) * TAU : ang + (k === 1 ? 0 : (i / (k - 1) - 0.5) * spreadA);
    spawnArrow(w, a, { x, y, ang: an, dmg, gen, fold, range: (o.range || s.shardLen), skipId: o.skipId });
  }
  if (w.fx) w.ev.push({ t: 'shards', x, y, n, own: a });
}

function loose(w, a, power) {
  const s = a.s, c = a.c, beam = s.type === 'beam', f = beam ? 1 : 0.15 + 0.85 * power * power;
  let mul = f * s.bowMul;
  if (c.price) { const cost = c.price * val('price').hp * a.maxHp * (beam ? 0.27 : 1); if (a.hp > a.maxHp * 0.1) a.hp = Math.max(a.maxHp * 0.1, a.hp - cost); }
  a.shots++; a.quiet = 0;
  volley(w, a, a.x, a.y, a.ang, mul, 0, power, true);
  if (c.echo) for (let i = 1; i <= c.echo; i++) w.echoes.push({ a, at: w.t + i * val('echo').gap, mul: mul * val('echo').dmg, power });
  if (c.circle && a.shots % (val('circle').every * (beam ? 4 : 1)) === 0) shards(w, a, c.circle * val('circle').n, a.x, a.y, a.ang + 0.2, TAU, 1, { mul: s.ev });
  if (w.fx) w.ev.push({ t: 'shot', a, power });
}
// One attack, whatever the weapon: forward shots, then the extra directions.
function volley(w, a, x, y, ang, mul, gen, power, extras, asBow = false) {
  const s = a.s, c = a.c, type = asBow ? 'bow' : s.type, unseen = a.hidden > 0, D = (asBow ? s.aid * s.cut : s.dmg) * mul;
  const range = (type === 'bow' && s.type !== 'bow' ? 620 : s.range) * (0.5 + 0.5 * power), sp = (type === 'bow' ? s.shardSpeed : s.speed) * (0.55 + 0.45 * power), base = { gen, range, speed: sp, unseen };
  const sb = c.shatterbow && type === 'bow' ? val('shatterbow').n : 0, cone = (val('stormbow').cone * Math.PI) / 180;
  let n = s.fwd, d0 = D, fold = 1; if (n > CAPS.volley) { fold = n / CAPS.volley; d0 *= fold; n = CAPS.volley; }
  const fan = type === 'orb' ? Math.min(0.42 * (n - 1), 1.5) : type === 'beam' ? Math.min(0.2 * (n - 1), 0.9) : Math.min(0.085 * (n - 1), 0.7);
  const one = (an, d, main) => {
    if (type === 'glaive') return slash(w, a, x, y, an, d, main, unseen);
    if (type === 'beam') return castRay(w, a, x, y, an, d, { gen, unseen, main });
    const ox = x + Math.cos(an) * a.r, oy = y + Math.sin(an) * a.r;
    if (type === 'orb') return spawnArrow(w, a, { ...base, x: ox, y: oy, ang: an, dmg: d, orb: true, size: s.orbR, pierce: 999, fold });
    if (sb && gen + 1 <= s.maxGen) { const k = a.live > CAPS.soft ? 2 : sb; for (let i = 0; i < k; i++) spawnArrow(w, a, { ...base, gen: gen + 1, x: ox, y: oy, ang: an + (i / (k - 1) - 0.5) * 0.42, dmg: (d * s.shard * sb) / k, fold: (fold * sb) / k }); }
    else spawnArrow(w, a, { ...base, x: ox, y: oy, ang: an, dmg: d, fold });
  };
  if (type === 'glaive') one(ang, D * s.fwd, true);
  else for (let i = 0; i < n; i++) one(s.scatter && type === 'bow' ? ang + (w.rng() - 0.5) * cone : ang + (n === 1 ? 0 : (i / (n - 1) - 0.5) * fan), d0, i === (n >> 1));
  if (extras && c.side) { const e = D * val('side').dmg; for (const o of [Math.PI / 2, -Math.PI / 2]) one(ang + o, e, false); if (c.side > 1) one(ang + Math.PI, e, false); if (c.side > 2) for (const o of [0.785, -0.785, 2.356, -2.356]) one(ang + o, e, false); }
}

// ------------------------------------------------------------------ beams and swings
// Where a beam goes: straight, off walls, bent a little towards whoever it should find. Used for hits and for drawing.
export function traceBeam(w, a, x, y, ang, o = {}) {
  const s = a.s, pts = [[x, y]], hits = []; let left = o.range || s.range, bounce = o.plain ? 0 : s.bounce, pierce = o.pierce ?? s.pierce, skip = o.plain ? 0 : s.skip, gone = 0; const seen = o.skip ? [o.skip] : [];
  if (s.home && !o.plain) { const t = nearestIn(w, x, y, left, a.team, ang, 0.1 + s.home * 0.09); if (t) ang = Math.atan2(t.y - y, t.x - x); }
  for (let leg = 0; leg < 9 && left > 2; leg++) {
    const cx1 = Math.cos(ang), sy1 = Math.sin(ang), h = rayWall(w, x, y, cx1, sy1, !!a.c.ghost), d = Math.min(h.d, left), nx = h.nx, ny = h.ny, wall = h.d <= left, wide = s.size + (o.wide || 0), on = [];
    for (const u of w.units) { if (!u.alive || u.team === a.team || seen.includes(u.id) || (u.kind === 'archer' && u.inv > 0)) continue; const px = u.x - x, py = u.y - y, t = px * cx1 + py * sy1; if (t < -u.r || t > d + u.r) continue; const e = Math.abs(px * sy1 - py * cx1); if (e < u.r + wide) on.push([Math.max(0, Math.min(d, t)), u]); }
    on.sort((p, q) => p[0] - q[0]); let end = null;
    for (const [t, u] of on) { hits.push([u, gone + t, x + cx1 * t, y + sy1 * t, ang, leg]); seen.push(u.id); if (pierce-- <= 0) { end = [t, u]; break; } }
    if (end) { x += cx1 * end[0]; y += sy1 * end[0]; pts.push([x, y]); gone += end[0]; const t = skip > 0 ? nearest(w, x, y, 260, a.team, seen) : null; if (!t) break; skip--; pierce = 0; ang = Math.atan2(t.y - y, t.x - x); left = 280; continue; }
    x += cx1 * d; y += sy1 * d; gone += d; left -= d; pts.push([x, y]);
    if (!wall || bounce <= 0) break;
    bounce--; const v = cx1 * nx + sy1 * ny; ang = bounceAim(w, x + nx * 2, y + ny * 2, Math.atan2(sy1 - 2 * v * ny, cx1 - 2 * v * nx), a.team); x += nx; y += ny; seen.length = 0; left = Math.max(left, rayWall(w, x, y, Math.cos(ang), Math.sin(ang), !!a.c.ghost).d + 5); left = Math.min(left, 900);
  }
  return { pts, hits, x, y, ang };
}
function nearestIn(w, x, y, r, team, ang, half) { let best = null, bd = 1e12; near(w, x, y, r, team, (u, dx, dy) => { const d = dx * dx + dy * dy; if (d < bd && Math.abs(angDiff(ang, Math.atan2(dy, dx))) < half) { bd = d; best = u; } }); return best; }
function castRay(w, a, x, y, ang, dmg, o = {}) {
  const s = a.s, c = a.c, T = traceBeam(w, a, x, y, ang, o), first = T.hits[0];
  if (o.main) { const id = first ? first[0].id : 0; if (id && id === a.heatId) a.heat = Math.min(HEAT.t, a.heat + s.draw / s.rate); else { a.heat *= id ? 0.35 : 0.8; a.heatId = id; } }
  const hot = o.main || !o.gen ? 1 + (a.heat / HEAT.t) * s.heat * (o.gen ? 0 : 1) : 1;
  let k = 0; for (const [u, dist, hx, hy, an, leg] of T.hits) {
    if (!u.alive) continue; let d = dmg * (k === 0 ? hot : 1) * Math.pow(0.9, k) * (1 + leg * s.bounceDmg); k++;
    if (u.shieldAng !== undefined && s.pierce < 2 && Math.abs(angDiff(u.shieldAng, an + Math.PI)) < 1.05) d *= 0.4;
    arrowHit(w, a, u, d, o.gen || 0, hx, hy, an, { gen: o.gen || 0, age: dist, sp: 1, len: s.range, unseen: o.unseen, lit: false, passed: !!c.ghost && dist > 60 }, o.kind || 'beam');
  }
  if (c.scorch && a.shots % 3 === 0) addZone(w, a, T.x, T.y);
  if (c.kindling && T.pts.length > 2 && a.shots % 3 === 0) for (let i = 1; i < T.pts.length - 1; i++) { const [bx, by] = T.pts[i], t = nearest(w, bx, by, 420, a.team); shards(w, a, c.kindling * val('kindling').n, bx, by, t ? Math.atan2(t.y - by, t.x - bx) : ang, 0.4, (o.gen || 0) + 1, { mul: 2 }); }
  if (c.prism && first && !o.gen) { const seen = [first[0].id]; for (let i = 0; i < c.prism * val('prism').n; i++) { const t = nearest(w, first[2], first[3], val('prism').r, a.team, seen); if (!t) break; seen.push(t.id); const an = Math.atan2(t.y - first[3], t.x - first[2]); castRay(w, a, first[2], first[3], an, dmg * val('prism').f, { gen: 1, plain: true, pierce: 0, range: val('prism').r + 20, skip: first[0].id }); if (w.fx) w.ev.push({ t: 'fork', x0: first[2], y0: first[3], x1: t.x, y1: t.y, own: a }); } }
  return T;
}
function slash(w, a, x, y, ang, dmg, main, unseen) {
  const s = a.s, c = a.c, R = s.range + a.r, half = s.arc / 2, list = [];
  near(w, x, y, R, a.team, (u, dx, dy) => { if (u.inv > 0 && u.kind === 'archer') return; if (Math.hypot(dx, dy) < a.r + u.r + 4 || Math.abs(angDiff(ang, Math.atan2(dy, dx))) < half + 0.12) list.push(u); });
  for (const u of list) if (u.alive) { const an = Math.atan2(u.y - y, u.x - x), d = Math.hypot(u.x - x, u.y - y); if (!u.boss) { u.kx += Math.cos(an) * 90; u.ky += Math.sin(an) * 90; } arrowHit(w, a, u, dmg, 0, u.x - Math.cos(an) * u.r * 0.6, u.y - Math.sin(an) * u.r * 0.6, an, { gen: 0, age: d, sp: 1, len: s.range, unseen, lit: false, passed: false }, 'blade'); }
  for (const ar of w.arrows) if (!ar.dead && ar.team !== a.team && !ar.orb) { const dx = ar.x - x, dy = ar.y - y; if (dx * dx + dy * dy < (R + 14) ** 2 && Math.abs(angDiff(ang, Math.atan2(dy, dx))) < half + 0.2) { ar.dead = true; if (w.fx) w.ev.push({ t: 'parry', x: ar.x, y: ar.y, own: a }); if (c.parry) spawnArrow(w, a, { x: ar.x, y: ar.y, ang: Math.atan2(-ar.vy, -ar.vx), dmg: s.unit * val('parry').back * c.parry, gen: 1, range: 600 }); } }
  if (c.wave && main) spawnArrow(w, a, { x: x + Math.cos(ang) * 40, y: y + Math.sin(ang) * 40, ang, dmg: dmg * val('wave').f * c.wave, gen: 0, wave: true, size: 30 + s.size, speed: 560, range: val('wave').range * (s.range / 112), pierce: 999, unseen });
  if (main) { a.swing = 0.2; a.swingN = -(a.swingN || 1); }
  if (w.fx) w.ev.push({ t: 'slash', x, y, ang, R, arc: s.arc, own: a, dir: a.swingN || 1, main });
}

function endArrow(w, ar, why) {
  const a = ar.own;
  if (ar.owned && a.alive && !ar.wave) {
    const c = a.c, x = ar.x, y = ar.y;
    if (!ar.stopped && why !== 'caught') { // what happens where it first stops
      ar.stopped = true;
      if (ar.orb) blast(w, a, x, y, ORB.endR * (ar.r / ORB.r) ** 0.5 + (c.core || 0) * val('core').r, ar.dmg * (ORB.end + (c.core || 0) * val('core').f), ar.gen + 1, 'orb');
      if (c.scorch) addZone(w, a, x, y);
    }
    if (ar.canRet && !ar.ret) {
      ar.ret = true; ar.left = 1600; ar.tgt = null; const last = why === 'hit' ? ar.hits[ar.hits.length - 1] : 0; ar.hits.length = 0; if (last) ar.hits.push(last);
      ar.dmg *= val('ret').back + Math.max(0, a.s.ret - 1) * val('ret').dmg;
      ar.pierce = Math.max(ar.pierce, 1 + a.s.pierce);
      return false;
    }
    if (!ar.recalled) {
      if (c.orbit && a.orb.length < c.orbit * val('orbit').n) a.orb.push({ ang: Math.atan2(y - a.y, x - a.x), t: val('orbit').t, dmg: ar.dmg * val('orbit').dmg, gen: ar.gen + 1, r: ar.orb ? 14 : ar.r, orb: ar.orb, cd: 0 });
      else if (c.recall && why !== 'caught' && a.sticks.length < CAPS.sticks) a.sticks.push({ x, y, fold: ar.fold, t: val('recall').t, ang: Math.atan2(ar.vy, ar.vx), gen: Math.max(1, ar.gen) });
    }
  }
  if (w.fx && why !== 'caught') w.ev.push({ t: 'end', x: ar.x, y: ar.y, why, own: a });
  ar.dead = true;
  return true;
}
function addZone(w, a, x, y) {
  let mine = 0, old = null;
  for (const z of w.zones) if (z.own === a) {
    mine++; if (!old || z.t < old.t) old = z;
    if (Math.hypot(z.x - x, z.y - y) < z.r * 0.6) { z.t = val('scorch').t; return; } // refresh instead of stacking on one spot
  }
  if (mine >= CAPS.zones) { old.x = x; old.y = y; old.t = val('scorch').t; return; }
  w.zones.push({ own: a, team: a.team, x, y, r: val('scorch').r, t: val('scorch').t, tick: 0 });
}

function stepArrows(w) {
  const list = w.arrows; if (list.length > w.perf.maxArrows) w.perf.maxArrows = list.length;
  for (let i = 0; i < list.length; i++) {
    const ar = list[i];
    if (ar.dead) continue;
    ar.px = ar.x; ar.py = ar.y; ar.age += DT;
    const a = ar.own;
    if (ar.ret) {
      if (!a.alive) { ar.dead = true; continue; }
      const dx = a.x - ar.x, dy = a.y - ar.y, d = Math.hypot(dx, dy) || 1;
      if (d < a.r + 16) { if (!ar.recalled || a.s.ret) a.bank = Math.min(0.9, a.bank + (ar.gen ? 0.3 : 1) * val('ret').catch); endArrow(w, ar, 'caught'); ar.dead = true; continue; }
      const sp = ar.sp * 0.95; ar.vx += (dx / d * sp - ar.vx) * 0.16; ar.vy += (dy / d * sp - ar.vy) * 0.16;
    } else if (ar.home > 0) {
      if (((w.tick + ar.id) & 3) === 0) { ar.tgt = null; let bd = 1e9; near(w, ar.x + ar.vx * 0.16, ar.y + ar.vy * 0.16, 170, ar.team, (u, dx, dy) => { if (ar.hits.includes(u.id) || u.dashT > 0) return; const d = dx * dx + dy * dy; if (d < bd) { bd = d; ar.tgt = u; } }); }
      const t = ar.tgt;
      if (t && t.alive) {
        const an = Math.atan2(ar.vy, ar.vx), dd = angDiff(an, Math.atan2(t.y - ar.y, t.x - ar.x)), k = ar.home * DT;
        const na = an + clamp(dd, -k, k), sp = Math.hypot(ar.vx, ar.vy); ar.vx = Math.cos(na) * sp; ar.vy = Math.sin(na) * sp;
      }
    }
    ar.x += ar.vx * DT; ar.y += ar.vy * DT;
    ar.left -= ar.sp * DT;
    if (ar.orb) { if (stepOrb(w, ar, a)) continue; if (!(ar.ret && ar.canRet) && hitWalls(w, ar)) continue; if (ar.left <= 0) endArrow(w, ar, 'range'); continue; }
    if (ar.owned && a.c.undertow && ((w.tick + ar.id) & 1)) pullIn(w, ar, a);
    if (ar.owned && !ar.lit) for (const f of w.map.fires) { const dx = ar.x - f.x, dy = ar.y - f.y; if (dx * dx + dy * dy < f.r * f.r) { ar.lit = true; if (w.fx) w.ev.push({ t: 'lit', x: ar.x, y: ar.y, own: a }); break; } }
    // units first, so a target against a wall still gets hit
    if (hitUnits(w, ar)) continue;
    if (!ar.recalled && !(ar.ret && ar.canRet)) { if (hitWalls(w, ar)) continue; }
    if (ar.left <= 0) endArrow(w, ar, 'range');
  }
  let j = 0;
  for (let i = 0; i < list.length; i++) {
    const ar = list[i];
    if (ar.dead) { if (ar.owned) ar.own.live--; ar.own = null; ar.tgt = null; w.pool.push(ar); } else list[j++] = ar;
  }
  list.length = j;
}
function pullIn(w, ar, a) { const p = val('undertow').pull * a.c.undertow * DT * 2; near(w, ar.x, ar.y, val('undertow').r + (ar.orb ? 30 : 0), ar.team, (u, dx, dy) => { if (u.boss) return; const d = Math.hypot(dx, dy) || 1; u.kx = clamp(u.kx - (dx / d) * p * 6, -220, 220); u.ky = clamp(u.ky - (dy / d) * p * 6, -220, 220); }); }
// An orb hurts everyone it is touching, several times a second, and never stops for them.
function stepOrb(w, ar, a) {
  if (ar.owned && a.c.undertow && ((w.tick + ar.id) & 1)) pullIn(w, ar, a);
  if (ar.owned && !ar.lit) for (const f of w.map.fires) if ((ar.x - f.x) ** 2 + (ar.y - f.y) ** 2 < f.r * f.r) ar.lit = true;
  if (ar.owned && a.c.seeds && (ar.seedT -= DT) <= 0) { ar.seedT = val('seeds').every; const t = nearest(w, ar.x, ar.y, 340, ar.team); if (t) shards(w, a, a.c.seeds, ar.x, ar.y, Math.atan2(t.y - ar.y, t.x - ar.x), 0.4, ar.gen + 1, { mul: 1.4 }); }
  if ((ar.tickT -= DT) > 0) return false; ar.tickT = ORB.every; const list = [];
  near(w, ar.x, ar.y, ar.r, ar.team, (u) => { if (!(u.inv > 0)) list.push(u); else if (u.dashT > 0) closeCall(w, u, ar.id); });
  for (const u of list) if (u.alive && a.alive) { ar.hitAny = true; arrowHit(w, a, u, ar.dmg, ar.gen, (u.x + ar.x) / 2, (u.y + ar.y) / 2, Math.atan2(u.y - ar.y, u.x - ar.x), ar, 'orb'); }
  return false;
}
function hitWalls(w, ar) {
  const m = w.map; let nx = 0, ny = 0;
  if (ar.x < 4) { nx = 1; ar.x = 4; } else if (ar.x > m.W - 4) { nx = -1; ar.x = m.W - 4; }
  if (ar.y < 4) { ny = 1; ar.y = 4; } else if (ar.y > m.H - 4) { ny = -1; ar.y = m.H - 4; }
  let outer = nx || ny;
  if (!outer) {
    for (const o of w.ogrid[cy(w, ar.y) * w.gw + cx(w, ar.x)]) {
      if (o.low) continue;
      if (o.r) { const dx = ar.x - o.x, dy = ar.y - o.y, d2 = dx * dx + dy * dy; if (d2 < o.r * o.r) { if (ar.ghost) { ar.passed = true; break; } const d = Math.sqrt(d2) || 1; nx = dx / d; ny = dy / d; ar.x = o.x + nx * (o.r + 1); ar.y = o.y + ny * (o.r + 1); break; } }
      else { const dx = ar.x - o.x, dy = ar.y - o.y, ox = o.hw - Math.abs(dx), oy = o.hh - Math.abs(dy); if (ox > 0 && oy > 0) { if (ar.ghost) { ar.passed = true; break; }
        // use the side it came from
        const pox = o.hw - Math.abs(ar.px - o.x), poy = o.hh - Math.abs(ar.py - o.y);
        if (pox <= 0 && poy > 0 || (pox <= 0) === (poy <= 0) && ox < oy) { nx = dx > 0 ? 1 : -1; ar.x = o.x + nx * (o.hw + 1); } else { ny = dy > 0 ? 1 : -1; ar.y = o.y + ny * (o.hh + 1); } break; } }
    }
    if (!nx && !ny) return false;
  }
  if (ar.bounce > 0) {
    const L = Math.hypot(nx, ny); nx /= L; ny /= L;
    const d = ar.vx * nx + ar.vy * ny; if (d < 0) { ar.vx -= 2 * d * nx; ar.vy -= 2 * d * ny; }
    ar.bounce--; ar.bounced++; ar.hits.length = 0; ar.tgt = null; const a = ar.own; ar.dmg += ar.base * a.s.bounceDmg; ar.x += nx; ar.y += ny;
    const an = bounceAim(w, ar.x, ar.y, Math.atan2(ar.vy, ar.vx), ar.team), v = Math.hypot(ar.vx, ar.vy); ar.vx = Math.cos(an) * v; ar.vy = Math.sin(an) * v;
    ar.left = Math.max(ar.left, rayWall(w, ar.x, ar.y, Math.cos(an), Math.sin(an), ar.ghost).d + 60); // always enough flight for the next wall
    if (a.c.kindling && ar.gen < a.s.maxGen) {
      const t = nearest(w, ar.x, ar.y, 420, ar.team);
      shards(w, a, a.c.kindling * val('kindling').n, ar.x, ar.y, t ? Math.atan2(t.y - ar.y, t.x - ar.x) : Math.atan2(ar.vy, ar.vx) + 0.35, 0.3, ar.gen + 1);
    }
    if (w.fx) w.ev.push({ t: 'bounce', x: ar.x, y: ar.y, own: a, nx, ny, n: ar.bounced });
    return false;
  }
  if (endArrow(w, ar, 'wall')) return true;
  return true; // it turned round and will fly home next step
}
function hitUnits(w, ar) {
  const cell = w.grid[cy(w, ar.y) * w.gw + cx(w, ar.x)];
  const cell2 = w.grid[cy(w, ar.py) * w.gw + cx(w, ar.px)];
  if (cell.length && scan(w, ar, cell)) return true;
  if (cell2 !== cell && cell2.length && scan(w, ar, cell2)) return true;
  return false;
}
function scan(w, ar, cell) {
  const dx = ar.x - ar.px, dy = ar.y - ar.py, L2 = dx * dx + dy * dy || 1;
  for (let k = 0; k < cell.length; k++) {
    const u = cell[k];
    if (u.team === ar.team || !u.alive) continue;
    const t = clamp(((u.x - ar.px) * dx + (u.y - ar.py) * dy) / L2, 0, 1), ex = ar.px + dx * t - u.x, ey = ar.py + dy * t - u.y, rr = u.r + ar.r;
    if (ex * ex + ey * ey > rr * rr || ar.hits.includes(u.id)) continue;
    if (u.inv > 0) { if (u.dashT > 0) closeCall(w, u, ar.id); continue; }
    // wicker shields stop arrows from the front, unless they pierce
    if (u.shieldAng !== undefined && !ar.ret && ar.pierce <= 0 && Math.abs(angDiff(u.shieldAng, Math.atan2(-ar.vy, -ar.vx))) < 1.05) { ar.hits.push(u.id); if (w.fx) w.ev.push({ t: 'block', x: ar.x, y: ar.y }); endArrow(w, ar, 'hit'); return true; }
    ar.hits.push(u.id); ar.hitAny = true;
    if (!ar.owned) { hurt(w, u, ar.dmg, ar.own, 'arrow'); ar.dead = true; return true; }
    ar.x = ar.px + dx * t; ar.y = ar.py + dy * t;
    arrowHit(w, ar.own, u, ar.dmg, ar.gen, ar.x, ar.y, Math.atan2(ar.vy, ar.vx), ar);
    if (ar.pierce > 0) { ar.pierce--; if (!ar.recalled && !ar.wave) ar.dmg *= 0.9; continue; }
    if (ar.recalled) continue;
    if (ar.skip > 0) {
      const n = nearest(w, ar.x, ar.y, 260, ar.team, ar.hits);
      if (n) { ar.skip--; ar.dmg *= 1 - val('skip').cut; const an = Math.atan2(n.y - ar.y, n.x - ar.x); ar.vx = Math.cos(an) * ar.sp; ar.vy = Math.sin(an) * ar.sp; ar.left = Math.max(ar.left, 300); ar.tgt = n; return false; }
    }
    endArrow(w, ar, 'hit');
    return true;
  }
  return false;
}
function closeCall(w, u, id) {
  if (!u.c || !u.c.close || u.dashHits.includes(id)) return;
  u.dashHits.push(id);
  if (u.closeT <= 0) { u.closeT = 0.3; heal(u, u.c.close * val('close').heal * u.maxHp, 'close'); if (u.dashes < u.s.dashes) u.dashCd -= u.s.dashCd * val('close').back * u.c.close; if (w.fx) w.ev.push({ t: 'close', a: u }); }
}

// ------------------------------------------------------------------ damage
// Situational bonuses for a hit by archer a on unit u.
function situational(a, u, ar) {
  const c = a.c; let k = 0;
  if (c.brittle && u.chill > 0) k += c.brittle * val('brittle').per * u.chill;
  if (c.freeze && u.frozen > 0) k += val('freeze').dmg;
  if (c.finish && (u.boss || u.kind === 'archer') && u.hp < u.maxHp * 0.5) k += c.finish * val('finish').boss;
  if (c.rage) k += c.rage * val('rage').f * (1 - a.hp / a.maxHp);
  if (c.run) k += a.still > 0.12 ? -c.run * val('run').still : c.run * val('run').dmg;
  if (c.step && a.stepT > 0) k += c.step * val('step').dmg;
  if (ar) {
    if (c.long) k += c.long * val('long').dmg * clamp((ar.age * ar.sp) / (ar.len || a.s.range), 0, 1);
    if (c.stormbow && !ar.gen) k += val('stormbow').near * clamp(1 - (ar.age * ar.sp) / a.s.range, 0, 1);
    if (c.ghost) k += val('ghost').dmg;
  }
  return Math.max(0.2, 1 + k);
}
// A full arrow hit with every on-hit card. Lightning also uses this with Overload.
function arrowHit(w, a, u, base, gen, x, y, ang, ar, kind) {
  const c = a.c, s = a.s;
  let d = base * situational(a, u, ar), crit = false;
  if ((s.crit > 0 && w.rng() < s.crit) || (c.vanish && ar && ar.unseen)) { crit = true; d *= s.critMul; }
  const k = kind || (ar && ar.gen ? 'shard' : 'arrow'), burning = u.burn;
  const done = hurt(w, u, d, a, k, gen, crit);
  if (done <= 0) return;
  if (c.finish && u.alive && !u.boss && u.kind !== 'archer' && u.hp < u.maxHp * val('finish').at * c.finish) { if (w.fx) w.ev.push({ t: 'execute', x: u.x, y: u.y, own: a }); hurt(w, u, u.hp + 1, a, k, gen); }
  if (c.flash) flash(w, a, u);
  const raw = u.kind === 'archer' ? done / pvpOf(w, a) : done; // follow-up damage gets the archer-against-archer cut once, not twice
  if (c.siege && !u.boss) { u.kx += Math.cos(ang) * 200; u.ky += Math.sin(ang) * 200; }
  if (c.broad && !u.boss && k !== 'bolt') { const p = (c.broad * val('broad').push * (s.type === 'beam' || (ar && ar.orb) ? 0.25 : 1)) / (gen + 1); u.kx = clamp(u.kx + Math.cos(ang) * p, -420, 420); u.ky = clamp(u.ky + Math.sin(ang) * p, -420, 420); }
  const fire = s.burn + (ar && ar.lit ? TERRAIN.lit : 0); if (fire) { u.burn += raw * fire * s.fire; u.burnBy = a; }
  if (c.chill) addChill(w, a, u, c.chill * val('chill').n);
  const more = gen < s.maxGen; // the last generation only deals its hit
  if (more) {
    if (c.split) shards(w, a, c.split * val('split').n, x, y, ang, 0.5 + c.split * 0.25, gen + 1, { skipId: u.id });
    if (crit && c.fork) {
      const seen = [u.id];
      for (let i = 0; i < c.fork * val('fork').n; i++) { const t = nearest(w, x, y, 340, a.team, seen); if (t) seen.push(t.id); shards(w, a, 1, x, y, t ? Math.atan2(t.y - y, t.x - x) : ang + (w.rng() - 0.5) * 2, 0, gen + 1, { skipId: u.id }); }
    }
    if (s.spark && w.rng() < s.spark) {
      const seen = [u.id];
      for (let i = 0; i < s.bolts; i++) { const t = nearest(w, u.x, u.y, val('spark').r, a.team, seen); if (!t) { if (u.alive) bolt(w, a, null, u, base * val('spark').f, gen + 1); break; } seen.push(t.id); bolt(w, a, u, t, base * val('spark').f, gen + 1); } // nobody else near: it strikes the same enemy
    }
    if (c.blast) blast(w, a, x, y, val('blast').r + (c.blast - 1) * val('blast').dr, raw * c.blast * val('blast').f, gen + 1);
  }

}
function flash(w, a, u) {
  if (!u.alive || u.burn < a.s.unit * a.s.cut * val('flash').at) return;
  const d = u.burn * (1 + a.c.flash * val('flash').mult); u.burn = 0.4;
  if (w.fx) w.ev.push({ t: 'flash', x: u.x, y: u.y, own: a });
  hurt(w, u, d, a, 'fire', 1); u.burn = 0;
}
export function addChill(w, a, u, n) {
  if (!u.alive || u.inv > 0) return;
  u.chill = Math.min(val('chill').cap, u.chill + n); u.chillT = val('chill').t;
  if (a.c.freeze && u.chill >= val('freeze').at && u.frzImm <= 0) {
    u.frozen = val('freeze').t * a.c.freeze * (u.boss ? 0.4 : 1); u.frzImm = val('freeze').imm + u.frozen; if (w.fx) w.ev.push({ t: 'freeze', u });
  }
}
export function bolt(w, a, from, u, dmg, gen) {
  if (a.boltsNow >= CAPS.bolts) { w.perf.drops++; return; } // per step, per archer
  a.boltsNow++;
  if (a.c.stun && u.stunImm <= 0) { u.stun = val('stun').t * a.c.stun * (u.boss || u.kind === 'archer' ? 0.3 : 1); u.stunImm = val('stun').imm + u.stun; if (w.fx) w.ev.push({ t: 'stun', u }); }
  const d = dmg * a.s.boltMul * (!u.flies && groundAt(w.map, u.x, u.y) & WATER ? 1 + TERRAIN.bolt : 1);
  if (w.fx) w.ev.push({ t: 'bolt', x0: from ? from.x : u.x + 30, y0: from ? from.y : u.y - 260, x1: u.x, y1: u.y, own: a });
  if (a.c.overload && gen <= a.s.maxGen) arrowHit(w, a, u, d, gen, u.x, u.y, from ? Math.atan2(u.y - from.y, u.x - from.x) : w.rng() * TAU, null, 'bolt');
  else hurt(w, u, d, a, 'bolt', gen);
}
export function blast(w, a, x, y, r, dmg, gen, kind = 'blast') {
  if (w.fx) w.ev.push({ t: 'blast', x, y, r, own: a });
  near(w, x, y, r, a.team, (u) => { w.q.push(u); });
  const list = w.q.splice(0);
  for (const u of list) { if (!u.alive) continue; hurt(w, u, dmg, a, kind, gen); }
}
export function hurt(w, u, d, by, kind, gen = 0, crit = false) {
  if (!u.alive || d <= 0) return 0;
  if (u.inv > 0) { if (u.dashT > 0 && by && (kind === 'touch' || kind === 'slam')) closeCall(w, u, 'b' + by.id); return 0; }
  if (u.shell && kind !== 'storm' && kind !== 'fire') {
    u.shell = false; u.shellT = val('shell').cd - (u.c.shell - 1) * val('shell').cut; u.inv = 0.25;
    near(w, u.x, u.y, val('shell').r, u.team, (e) => addChill(w, u, e, 4));
    if (w.fx) w.ev.push({ t: 'shell', a: u });
    return 0;
  }
  if (u.kind === 'archer' && by && by.kind === 'archer') d *= pvpOf(w, by);
  if (u.c && u.c.stand && u.still > val('stand').wait && kind !== 'storm') d *= 1 - val('stand').guard;
  if (u.s && u.s.guard && kind !== 'storm') d *= 1 - u.s.guard;
  if (by && by !== u && by.chill > 0) d *= 1 - by.chill * val('chill').soft; // cold hands hit softer
  const real = Math.min(d, u.hp); u.hp -= d; u.flash = 0.09; u.lastBy = by || u.lastBy;
  if (u.kind === 'archer') { u.taken += real; u.hurtT = 0; }
  if (by && by.kind === 'archer') { by.dealt += real; if (by.c.leech) by.leechRaw += real * val('leech').f * by.c.leech; by.by[kind] = (by.by[kind] || 0) + real; if (d > by.best) by.best = d; }
  if (w.fx) w.ev.push({ t: 'hit', x: u.x, y: u.y, d, u, by, kind, crit });
  if (u.c && u.c.bramble && u.brambleT <= 0 && kind !== 'storm' && u.hp > 0) { u.brambleT = val('bramble').cd; shards(w, u, u.c.bramble * val('bramble').n, u.x, u.y, w.rng() * 6, TAU, 1, { mul: u.s.ev * (u.maxHp / 100) ** val('bramble').grow }); }
  if (u.hp <= 0) die(w, u, by || (kind === 'storm' ? null : u.lastBy), kind, gen);
  return real;
}
function die(w, u, by, kind, gen) {
  if (u.breath) {
    u.breath = false; u.hp = u.maxHp * val('breath').hp; u.inv = val('breath').t; if (w.fx) w.ev.push({ t: 'breath', a: u }); return;
  }
  u.alive = false; u.hp = 0;
  if (w.fx) w.ev.push({ t: 'die', u, by });
  const a = by && by.kind === 'archer' && by.alive ? by : null;
  if (u.kind === 'archer') {
    u.place = w.archers.filter((x) => x.alive).length + 1; u.diedTo = by ? by.name : 'the storm'; u.diedAt = w.t; u.diedKind = kind;
    if (w.mode === 'arena') { const own = u.order.filter((id, i) => u.order.indexOf(id) === i); w.quivers.push({ x: u.x, y: u.y, cards: own, from: u.name, t: 40 }); }
    if (a) { a.kills++; gainXp(w, a, 30 + u.lvl * 7); }
  } else if (u.kind === 'decoy') { popDecoy(w, u); return; }
  else { if (a) { a.straw++; gainXp(w, a, u.xp || 0); } mobDied(w, u, a); }
  if (a) {
    const c = a.c, g = Math.max(1, gen + 1);
    if (c.pod) shards(w, a, c.pod * val('pod').n, u.x, u.y, w.rng() * 6, TAU, g, { skipId: u.id, mul: a.s.ev * val('pod').mul });
    if (c.shatter && u.chill > 0) { if (w.fx) w.ev.push({ t: 'iceburst', x: u.x, y: u.y, r: val('shatter').r, own: a }); blast(w, a, u.x, u.y, val('shatter').r, u.maxHp * val('shatter').f * c.shatter * (u.kind === 'archer' ? 0.5 : 1), g, 'frost'); }
    if (c.wildfire && u.burn > 0) {
      const add = u.burn * 0.5 + a.s.unit * val('wildfire').f * c.wildfire * a.s.fire;
      near(w, u.x, u.y, val('wildfire').r, a.team, (e) => { e.burn += add; e.burnBy = a; });
      if (w.fx) w.ev.push({ t: 'wildfire', x: u.x, y: u.y, r: val('wildfire').r });
    }
  }
}
function popDecoy(w, u) { const a = u.own; if (a.alive) shards(w, a, a.c.double * val('double').n, u.x, u.y, 0, TAU, 1, { mul: a.s.ev }); u.alive = false; if (w.fx) w.ev.push({ t: 'end', x: u.x, y: u.y, why: 'wall', own: a }); }

// ------------------------------------------------------------------ archers
function startDash(w, a) {
  const c = a.c, i = a.in; a.dashes--; if (a.dashCd <= 0) a.dashCd = a.s.dashCd;
  const mv = Math.hypot(i.mx, i.my) > 0.1, an = mv ? Math.atan2(i.my, i.mx) : a.ang + Math.PI;
  a.dashA = an; a.dashT = 0.17; a.inv = Math.max(a.inv, 0.24); a.dashHits.length = 0;
  if (w.fx) w.ev.push({ t: 'dash', a });
  if (c.step) { a.stepT = val('step').t; a.draw = 1; }
  if (c.vanish) a.hidden = c.vanish * val('vanish').t;
  if (c.snap) { near(w, a.x, a.y, val('snap').r, a.team, (u) => w.q.push(u)); for (const u of w.q.splice(0)) { hurt(w, u, a.s.unit * val('snap').dmg * c.snap, a, 'frost', 1); addChill(w, a, u, val('snap').n * c.snap); } if (w.fx) w.ev.push({ t: 'snap', x: a.x, y: a.y, r: val('snap').r }); }
  if (c.recall && a.sticks.length) {
    const mul = 1 + (c.recall - 1) * val('recall').dmg;
    for (const k of a.sticks) spawnArrow(w, a, { x: k.x, y: k.y, ang: Math.atan2(a.y - k.y, a.x - k.x), dmg: a.s.dmg * Math.pow(a.s.shard, k.gen) * mul * (k.fold || 1), fold: k.fold, gen: k.gen, range: 1600, pierce: 99, recalled: true });
    a.sticks.length = 0;
  }
  if (c.double) {
    const hp = val('double').hp * c.double * a.maxHp;
    w.units.push(mkUnit(w, { kind: 'decoy', own: a, team: a.team, x: a.x, y: a.y, r: a.r, hp, maxHp: hp, t: val('double').t, ang: a.ang, cloak: a.cloak }));
  }
}
function stepArcher(w, a) {
  const c = a.c, s = a.s, i = a.in; a.px = a.x; a.py = a.y; a.boltsNow = 0;
  a.stepT -= DT; a.closeT -= DT; a.hidden -= DT; a.brambleT -= DT; a.inv -= DT; a.hurtT = (a.hurtT || 0) + DT;
  if (a.swing > 0) a.swing -= DT;
  if (a.leechRaw > 0 && w.tick % 15 === 0) { const cap = a.maxHp * (val('leech').base + val('leech').cap * c.leech) * 0.25; heal(a, cap * (1 - Math.exp(-a.leechRaw / cap)), 'leech'); a.leechRaw = 0; } // the more it heals, the less each extra bit adds
  if (a.dashes < s.dashes) { a.dashCd -= DT; if (a.dashCd <= 0) { a.dashes++; a.dashCd = a.dashes < s.dashes ? s.dashCd : 0; } } else a.dashCd = 0;
  if (w.mode === 'siege') heal(a, REGEN * a.maxHp * DT, 'rest'); // everyone mends a little, so healing cards help without being required
  if (c.herb) heal(a, c.herb * val('herb').r * a.maxHp * DT, 'herb');
  if (w.mode === 'arena' && a.hurtT > REST.after) heal(a, a.maxHp * REST.rate * DT, 'rest');
  if (c.shell && !a.shell && (a.shellT -= DT) <= 0) { a.shell = true; if (w.fx) w.ev.push({ t: 'shellup', a }); }
  const ice = a.frozen > 0 || a.stun > 0; a.ground = groundAt(w.map, a.x, a.y); a.quiet += DT;
  a.ang = i.ang;
  // movement
  let mx = i.mx, my = i.my; const L = Math.hypot(mx, my); if (L > 1) { mx /= L; my /= L; }
  if (i.dash && a.dashes > 0 && a.dashT <= 0 && !ice) startDash(w, a);
  i.dash = false;
  if (a.dashT > 0) {
    a.dashT -= DT; const v = Math.max(820, s.move * 3.2); a.x += Math.cos(a.dashA) * v * DT; a.y += Math.sin(a.dashA) * v * DT; a.still = 0;
    if (c.blade) near(w, a.x, a.y, a.r + 6, a.team, (u) => { if (!a.dashHits.includes(u.id)) w.q.push(u); });
    if (w.q.length) for (const u of w.q.splice(0)) { a.dashHits.push(u.id); hurt(w, u, s.unit * val('blade').f * c.blade, a, 'blade', 1); a.inv = Math.max(a.inv, val('blade').safe); a.dashCd -= s.dashCd * 0.5; }
  } else if (!ice) {
    const v = s.move * (1 - a.chill * val('chill').slow) * (a.draw > 0 ? 0.92 : 1) * (a.ground & WATER ? 1 - TERRAIN.slow : 1);
    a.vx += (mx * v - a.vx) * 0.3; a.vy += (my * v - a.vy) * 0.3; a.x += a.vx * DT; a.y += a.vy * DT;
    if (L > 0.1) a.still = 0; else a.still += DT;
  } else { a.vx = a.vy = 0; }
  // drawing and shooting
  if (!ice) {
    let rate = s.rate;
    if (c.stand && a.still > val('stand').wait) rate *= 1 + val('stand').spd;
    if (i.fire) {
      a.draw += (DT * rate) / s.draw + a.bank; a.bank = 0;
      if (a.draw >= 1) { const over = Math.min(0.9, a.draw - 1); loose(w, a, 1); a.draw = over; } a.beamT = s.type === 'beam' ? 0.12 : 0;
    } else if (a.held && a.draw > 0.28 && s.type !== 'beam') { loose(w, a, Math.min(1, a.draw)); a.draw = 0; } else if (a.stepT <= 0) a.draw = 0;
    a.held = i.fire;
    if (!i.fire) { a.beamT -= DT; a.heat *= 0.94; }
  }
  // things that belong to this archer
  if (c.thunder && (a.cloudT -= DT) <= 0) { // the toughest enemy in reach
    let t = null; near(w, a.x, a.y, val('thunder').r, a.team, (u) => { if (u.kind !== 'decoy' && (!t || u.hp > t.hp)) t = u; });
    if (t) { a.cloudT = val('thunder').every; bolt(w, a, null, t, s.aid * val('thunder').f * c.thunder, 1); } else a.cloudT = 0.2;
  }
  if (c.rain && (a.rainT -= DT) <= 0) {
    let best = null, bn = 0; near(w, a.x, a.y, 480, a.team, (u) => { let n = 1 + (u.boss ? 3 : 0); for (const v of w.units) if (v !== u && v.alive && v.team === u.team && v.kind === u.kind && Math.abs(v.x - u.x) < 105 && Math.abs(v.y - u.y) < 105) n++; if (n > bn) { bn = n; best = u; } });
    if (best) { a.rainT = val('rain').every; w.rains.push({ own: a, x: best.x, y: best.y, r: val('rain').r, t: 0.45, n: val('rain').n, dmg: s.aid * val('rain').f * c.rain }); } else a.rainT = 0.3;
  }
  if (c.wand && (a.wandT -= DT) <= 0) {
    const t = nearest(w, a.x, a.y, 460, a.team); if (t) { a.wandT = val('wand').every / (1 + (c.wand - 1) * 0.6); spawnArrow(w, a, { x: a.x, y: a.y, ang: Math.atan2(t.y - a.y, t.x - a.x), dmg: s.aid * val('wand').f, gen: 1, orb: true, size: val('wand').r, speed: 230, range: 430, pierce: 999 }); if (w.fx) w.ev.push({ t: 'orb', a }); } else a.wandT = 0.2;
  }
  if (c.ray) {
    if (a.rayOn > 0) {
      a.rayOn -= DT; const t = nearest(w, a.x, a.y, 470, a.team); if (t) a.rayAng += clamp(angDiff(a.rayAng, Math.atan2(t.y - a.y, t.x - a.x)), -5 * DT, 5 * DT);
      if ((a.rayTick -= DT) <= 0) { a.rayTick = 1 / 6; castRay(w, a, a.x, a.y, a.rayAng, s.aid * val('ray').f * c.ray, { gen: 1, plain: true, pierce: 99, range: 470 }); }
    } else if ((a.rayT -= DT) <= 0) { const t = nearest(w, a.x, a.y, 440, a.team); if (t) { a.rayAng = Math.atan2(t.y - a.y, t.x - a.x); a.rayOn = val('ray').t; a.rayTick = 0; a.rayT = val('ray').every; if (w.fx) w.ev.push({ t: 'ray', a }); } else a.rayT = 0.2; }
  }
  if (c.hawk) hawks(w, a);
  if (c.trap && a.still < 0.1 && (a.trapT -= DT) <= 0) {
    a.trapT = val('trap').every / (1 + (c.trap - 1) * 0.6);
    let mine = w.traps.filter((t) => t.own === a); if (mine.length >= CAPS.traps) mine[0].t = 0;
    w.traps.push({ own: a, x: a.x, y: a.y, t: val('trap').t, arm: 0.4 });
  }
  if (c.sentry && (a.standT -= DT) <= 0) {
    a.standT = val('sentry').every;
    for (let k = 0; k < c.sentry; k++) { const st = { own: a, x: a.x + (k ? 44 : -22 * (c.sentry - 1)), y: a.y, r: 14, t: val('sentry').t, cd: 0.3, ang: a.ang }; freeSpot(w, st); w.stands.push(st); }
  }
  if (a.orb.length) {
    a.orbA += DT * 3.4 * (s.move / 225); const n = a.orb.length;
    for (let k = 0; k < n; k++) {
      const o = a.orb[k]; o.t -= DT; o.cd -= DT; const an = a.orbA + (k / n) * TAU, R = a.r + 58; o.x = a.x + Math.cos(an) * R; o.y = a.y + Math.sin(an) * R; o.an = an;
      if (o.cd <= 0) { let hit = null; near(w, o.x, o.y, o.r + 5, a.team, (u) => (hit = u)); if (hit) { o.cd = 0.45; arrowHit(w, a, hit, o.dmg, o.gen, o.x, o.y, an + Math.PI / 2, null, 'orbit'); } }
    }
    a.orb = a.orb.filter((o) => o.t > 0);
  }
  if (a.sticks.length) { for (const k of a.sticks) k.t -= DT; if (a.sticks[0].t <= 0) a.sticks = a.sticks.filter((k) => k.t > 0); }
}
function hawks(w, a) {
  const n = a.c.hawk, v = val('hawk'); while (a.hawks.length < n) a.hawks.push({ x: a.x, y: a.y, px: a.x, py: a.y, t: v.every * (0.4 + a.hawks.length * 0.3), tgt: null, ang: 0 });
  a.hawks.forEach((h, i) => {
    h.px = h.x; h.py = h.y; let tx, ty, sp;
    if (h.tgt && !h.tgt.alive) h.tgt = null;
    if (!h.tgt && (h.t -= DT) <= 0) { let bd = 1e12; near(w, a.x, a.y, v.r, a.team, (u, dx, dy) => { if (u.inv > 0 || u.kind === 'decoy' || a.hawks.some((q) => q !== h && q.tgt === u)) return; const d = dx * dx + dy * dy - (u.mob === 'needle' || u.mob === 'bell' ? 90000 : 0); if (d < bd) { bd = d; h.tgt = u; } }); if (!h.tgt) h.t = 0.2; else if (w.fx) w.ev.push({ t: 'dive', x: h.x, y: h.y, own: a }); }
    if (h.tgt) { tx = h.tgt.x; ty = h.tgt.y; sp = 760; } else { const q = w.t * 2.1 + (i / n) * TAU; tx = a.x + Math.cos(q) * 78; ty = a.y + Math.sin(q) * 60; sp = 430; }
    const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy) || 1, s = Math.min(d, sp * DT); h.x += (dx / d) * s; h.y += (dy / d) * s; h.ang += clamp(angDiff(h.ang, d > 4 ? Math.atan2(dy, dx) : h.ang), -0.25, 0.25);
    if (h.tgt && d < h.tgt.r + 12) { const u = h.tgt; h.tgt = null; h.t = v.every; arrowHit(w, a, u, a.s.aid * v.f, 1, h.x, h.y, h.ang, null, 'hawk'); }
  });
}
function stepCommon(w, u) {
  if (u.flash > 0) u.flash -= DT;
  if (u.frzImm > 0) u.frzImm -= DT; if (u.stunImm > 0) u.stunImm -= DT; if (u.stun > 0) u.stun -= DT;
  if (u.frozen > 0) u.frozen -= DT;
  if (u.chillT > 0 && (u.chillT -= DT) <= 0) u.chill = 0;
  if (u.kx || u.ky) { u.x += u.kx * DT; u.y += u.ky * DT; u.kx *= 0.86; u.ky *= 0.86; if (Math.abs(u.kx) + Math.abs(u.ky) < 2) u.kx = u.ky = 0; }
  if (u.burn > 0 && ((w.tick + u.id) & 7) === 0) { // burn loses a steady share, so any size of burn is mostly gone after 3 seconds
    const d = Math.min(u.burn, Math.max(u.burn * 0.9, 4) * 8 * DT); u.burn -= d * (!u.flies && groundAt(w.map, u.x, u.y) & WATER ? TERRAIN.quench : 1); if (u.burn < 0.3) u.burn = 0; hurt(w, u, d, u.burnBy, 'fire', 1);
  }
}

// ------------------------------------------------------------------ arena
function spawnDummy(w) {
  const st = w.storm, R = Math.min(w.map.W * 0.47, st ? st.r * 0.92 : 1e9);
  for (let k = 0; k < 12; k++) {
    const an = w.rng() * TAU, d = Math.sqrt(w.rng()) * R, x = clamp(w.map.W / 2 + Math.cos(an) * d, 40, w.map.W - 40), y = clamp(w.map.H / 2 + Math.sin(an) * d, 40, w.map.H - 40);
    if (w.archers.some((a) => a.alive && Math.hypot(a.x - x, a.y - y) < 260) || groundAt(w.map, x, y)) continue;
    const big = w.rng() < 0.12 + Math.min(0.3, w.t / 600), hp = (big ? 90 : 26) * (1 + w.t / 110);
    const u = mkUnit(w, { kind: 'dummy', big, x, y, r: big ? 27 : 18, hp, maxHp: hp, xp: big ? 48 : 17, ang: w.rng() * TAU });
    freeSpot(w, u); w.units.push(u); return;
  }
}
export function stormTarget(t) { // share of the starting radius
  if (t < 40) return 1; if (t < 270) return 1 - 0.87 * ((t - 40) / 230); if (t < 320) return 0.13 * (1 - (t - 270) / 50); return 0;
}
function stepArena(w) {
  const st = w.storm; st.r = st.r0 * stormTarget(w.t);
  if (w.tick % 30 === 0) {
    let n = 0; for (const u of w.units) if (u.kind === 'dummy') n++;
    const want = Math.max(8, 64 * Math.min(1, (st.r / 1300) ** 1.4)); if (n < want) { spawnDummy(w); if (n < want - 8) spawnDummy(w); }
    for (const u of w.units) if (u.alive && u.kind !== 'decoy' && Math.hypot(u.x - st.x, u.y - st.y) > st.r) { if (u.kind === 'dummy') { if (w.rng() < 0.12) u.alive = false; } else hurt(w, u, u.maxHp * (0.025 + w.t * 0.00016), null, 'storm'); }
  }
  for (const u of w.units) if (u.kind === 'dummy' && u.alive) {
    u.px = u.x; u.py = u.y; u.wt -= DT; if (u.wt <= 0) { u.wt = 1 + w.rng() * 3; u.ang = w.rng() * TAU; u.go = w.rng() < 0.6; }
    if (u.go && u.frozen <= 0) { u.x += Math.cos(u.ang) * 26 * DT; u.y += Math.sin(u.ang) * 26 * DT; }
  }
  for (const q of w.quivers) {
    q.t -= DT;
    for (const a of w.archers) if (a.alive && Math.hypot(a.x - q.x, a.y - q.y) < a.r + 24) {
      q.t = 0; heal(a, a.maxHp * 0.25, 'quiver');
      const ok = q.cards.filter((id) => canTake(w, a, id)); if (ok.length) a.spoils.push(w.rng.pick(ok));
      if (w.fx) w.ev.push({ t: 'quiver', a, from: q.from, card: a.spoils[a.spoils.length - 1] }); break;
    }
  }
  w.quivers = w.quivers.filter((q) => q.t > 0);
  const live = w.archers.filter((a) => a.alive);
  if (live.length <= 1) { w.over = true; w.winner = live[0] || w.archers.reduce((m, a) => (a.place < m.place ? a : m)); w.winner.place = 1; }
}

// ------------------------------------------------------------------ step
export function step(w) {
  if (w.over) return;
  w.q = w.q || []; w.t += DT; w.tick++;
  for (const a of w.archers) if (a.alive && a.bot) thinkBot(w, a);
  for (const a of w.archers) if (a.alive) stepArcher(w, a);
  if (w.mode === 'siege') { stepSiege(w); stepMobs(w); } else stepArena(w);
  for (const u of w.units) if (u.alive) {
    stepCommon(w, u); if (!u.alive) continue;
    pushOut(w, u, u.flies);
    if (u.kind === 'decoy' && (u.t -= DT) <= 0) popDecoy(w, u);
  }
  fillGrid(w);
  separate(w);
  for (let i = 0; i < w.echoes.length; i++) { const e = w.echoes[i]; if (e.at <= w.t) { if (e.a.alive) { volley(w, e.a, e.a.x, e.a.y, e.a.ang, e.mul, 0, e.power, false); if (w.fx) w.ev.push({ t: 'echo', a: e.a }); } e.at = Infinity; } }
  if (w.echoes.length && (w.tick & 15) === 0) w.echoes = w.echoes.filter((e) => e.at < Infinity);
  stepArrows(w);
  if (w.zones.length) {
    for (const z of w.zones) { z.t -= DT; z.tick -= DT; if (z.tick <= 0) { z.tick = 0.25; const a = z.own; if (!a.alive) { z.t = 0; continue; } near(w, z.x, z.y, z.r, z.team, (u) => w.q.push(u)); for (const u of w.q.splice(0)) { hurt(w, u, a.s.unit * val('scorch').f * a.c.scorch * 0.25 * a.s.fire, a, 'fire', 1); if (a.s.burn && u.alive) { u.burn += a.s.unit * a.s.burn * 0.05 * a.s.fire; u.burnBy = a; } } } }
    w.zones = w.zones.filter((z) => z.t > 0);
  }
  if (w.traps.length) {
    for (const t of w.traps) { t.t -= DT; t.arm -= DT; const a = t.own; if (!a.alive) t.t = 0; if (t.arm > 0 || t.t <= 0) continue; let hit = null; near(w, t.x, t.y, 14, a.team, (u) => { if (!u.flies && !(u.inv > 0)) hit = u; }); if (hit) { t.t = 0; hurt(w, hit, a.s.aid * val('trap').f, a, 'trap', 1); shards(w, a, val('trap').n, t.x, t.y, w.rng() * 6, TAU, 1, { skipId: hit.id, mul: a.s.ev }); } }
    w.traps = w.traps.filter((t) => t.t > 0);
  }
  if (w.rains.length) {
    for (const q of w.rains) if ((q.t -= DT) <= 0) { q.t = 0.13; q.n--; near(w, q.x, q.y, q.r, q.own.team, (u) => w.q.push(u)); for (const u of w.q.splice(0)) if (u.alive && q.own.alive) arrowHit(w, q.own, u, q.dmg, 1, u.x, u.y, w.rng() * TAU, null, 'rain'); if (w.fx) w.ev.push({ t: 'rainhit', x: q.x, y: q.y, r: q.r, own: q.own }); }
    w.rains = w.rains.filter((q) => q.n > 0 && q.own.alive);
  }
  if (w.stands.length) {
    for (const s of w.stands) { s.t -= DT; s.cd -= DT; const a = s.own; if (!a.alive) { s.t = 0; continue; } if (s.cd <= 0) { const t = nearest(w, s.x, s.y, Math.min(560, a.s.range), a.team); if (t) { s.ang = Math.atan2(t.y - s.y, t.x - s.x); s.cd = val('sentry').rate; volley(w, a, s.x, s.y, s.ang, val('sentry').f, 1, 1, false, true); if (w.fx) w.ev.push({ t: 'stand', x: s.x, y: s.y, own: a }); } else s.cd = 0.15; } }
    w.stands = w.stands.filter((s) => s.t > 0);
  }
  let j = 0; for (let i = 0; i < w.units.length; i++) { const u = w.units[i]; if (u.alive || u.kind === 'archer') w.units[j++] = u; } w.units.length = j;
  if (w.mode === 'siege' && !w.archers.some((a) => a.alive)) w.over = true;
}
function separate(w) { // keep walkers from standing inside each other
  for (const u of w.units) {
    if (!u.alive || u.kind === 'dummy' || u.kind === 'decoy' || u.dashT > 0 || (u.kind === 'mob' && ((w.tick + u.id) & 1))) continue;
    near(w, u.x, u.y, u.r, -1, (v, dx, dy) => {
      if (v === u || v.dashT > 0 || !!v.flies !== !!u.flies || v.kind === 'decoy') return;
      const d = Math.hypot(dx, dy) || 0.1, o = (u.r + v.r - d) * 0.35; if (o > 0 && !u.boss) { u.x -= (dx / d) * o; u.y -= (dy / d) * o; }
    });
  }
}
export { SIEGE_DIFF };
