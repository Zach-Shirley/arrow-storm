// Siege mode: one archer against waves of living practice targets.
import { DT, TAU, angDiff, spawnArrow, hurt, heal, freeSpot, clamp, mkUnit, unseen, enterRoom } from './world.js';
import { groundAt, WATER, TERRAIN, ROOMS } from './maps.js';

export const SIEGE_DIFF = {
  easy: { name: 'Calm', hp: 0.72, dmg: 0.6, text: 'Enemies have 28% less health and deal 40% less damage.' },
  medium: { name: 'Steady', hp: 1, dmg: 1, text: 'Enemies at full strength.' },
  hard: { name: 'Fierce', hp: 1.5, dmg: 1.6, text: 'Enemies have 50% more health and deal 60% more damage.' },
};
export const LAST_WAVE = 15;
export const WAVE_MAX = 80;
const anger = (w) => 1 + Math.max(0, w.waveT - 100) * 0.03;
export const MOBS = {
  straw: { name: 'Strawman', cost: 1, hp: 30, r: 17, spd: 92, dmg: 9, xp: 7, from: 1 },
  crow: { name: 'Crow', cost: 1, hp: 15, r: 12, spd: 185, dmg: 6, xp: 6, from: 2, flies: true },
  needle: { name: 'Scarecrow', cost: 2.2, hp: 40, r: 18, spd: 75, dmg: 9, xp: 13, from: 3 },
  roller: { name: 'Rolling Target', cost: 2.6, hp: 65, r: 22, spd: 60, dmg: 15, xp: 16, from: 4 },
  lantern: { name: 'Lantern', cost: 1.6, hp: 26, r: 15, spd: 120, dmg: 20, xp: 11, from: 6 },
  bale: { name: 'Hay Bale', cost: 4, hp: 170, r: 32, spd: 48, dmg: 18, xp: 25, from: 7 },
  shield: { name: 'Wicker Shield', cost: 3, hp: 75, r: 21, spd: 72, dmg: 13, xp: 20, from: 8 },
  bell: { name: 'Bell Ringer', cost: 3.4, hp: 80, r: 19, spd: 64, dmg: 8, xp: 23, from: 9 },
};
export const BOSSES = {
  bullseye: { name: 'The Bullseye', hp: 1100, r: 62, spd: 66, dmg: 17, xp: 170 },
  crowmother: { name: 'The Crowmother', hp: 5500, r: 50, spd: 170, dmg: 20, xp: 300, flies: true },
  king: { name: 'The Wicker King', hp: 19000, r: 72, spd: 62, dmg: 26, xp: 500 },
};
const bossFor = (n) => (n % 5 ? null : ['king', 'bullseye', 'crowmother'][(n / 5) % 3]);
// Endless gets harder in five ways at once, not only by health: health, damage, speed (with a ceiling you can still outrun),
// numbers, and three new tricks that each announce themselves first.
export const waveScale = (n) => (1 + (n - 1) * 0.14 + Math.max(0, n - 4) ** 1.8 * 0.05) * 1.125 ** Math.max(0, n - LAST_WAVE) * 1.1 ** Math.max(0, n - 38); // past wave 38 it pulls away from even the best build
export const dmgScale = (n) => (1 + (n - 1) * 0.075 + Math.max(0, n - LAST_WAVE) ** 1.8 * 0.035) * 1.07 ** Math.max(0, n - 25); // late waves end runs by hitting hard, not by taking forever to fall
export const speedScale = (n) => 1 + Math.min(0.75, (n - 1) * 0.01 + Math.max(0, n - LAST_WAVE) * 0.017);
export const TOP_SPEED = { walk: 178, fly: 250 }; // you run at 225 and dodge at 820
export const TRICKS = { elite: 8, leap: 18, volley: 23 }; // first wave of each
export const ELITE = { hp: 3.2, dmg: 1.35, r: 1.32, xp: 4 };

export function startSiege(w) {
  w.wave = 0; w.gap = 1.6; w.queue = []; w.spawnT = 0; w.tele = []; w.won = false; w.endless = false; w.boss = null; w.waveT = 0; w.waveLog = []; w.volleyT = 6;
}
export const ROOM = 0.85; // a journey room holds fewer enemies than a siege wave, and they are worth more
export function waveList(n, rng, k = 1) {
  const out = []; let budget = 6 + n * 2.3 + Math.max(0, n - LAST_WAVE) * 2; const boss = bossFor(n); budget *= k; if (boss) budget *= 0.42;
  const kinds = Object.keys(MOBS).filter((k) => MOBS[k].from <= n);
  const fresh = kinds.filter((k) => MOBS[k].from === n);
  for (const k of fresh) for (let i = 0; i < 2; i++) { out.push(k); budget -= MOBS[k].cost; }
  let guard = 0;
  while (budget > 0.9 && guard++ < 200) {
    const k = rng() < 0.38 ? 'straw' : rng.pick(kinds); const c = MOBS[k];
    if (c.cost > budget + 0.5) continue;
    if (k === 'bell' && out.filter((x) => x === 'bell').length >= 2) continue;
    const pack = k === 'crow' ? 3 : 1; for (let i = 0; i < pack; i++) out.push(k); budget -= c.cost * (pack === 3 ? 2.2 : 1);
  }
  return { mobs: out, boss };
}
function spawnMob(w, kind, x, y, boss, small) {
  const b = boss ? BOSSES[kind] : MOBS[kind], D = SIEGE_DIFF[w.diff], sc = waveScale(w.wave), T = w.tune.mobHp || 1;
  const cyc = boss && w.wave > LAST_WAVE ? 1 + (w.wave - LAST_WAVE) * 0.05 : 1;
  const hp = b.hp * D.hp * T * (boss ? cyc * (w.wave > LAST_WAVE ? waveScale(w.wave) / waveScale(LAST_WAVE) : 1) : sc);
  const el = !boss && !small && w.wave >= TRICKS.elite && w.rng() < Math.min(0.16, 0.05 + (w.wave - TRICKS.elite) * 0.006), E = el ? ELITE : { hp: 1, dmg: 1, r: 1, xp: 1 }, sp = b.spd * (0.92 + w.rng() * 0.16) * speedScale(w.wave);
  const u = mkUnit(w, { kind: 'mob', mob: kind, boss: !!boss, elite: el, name: b.name, x, y, r: b.r * E.r, hp: hp * E.hp, maxHp: hp * E.hp,
    spd: boss ? b.spd * Math.min(1.35, speedScale(w.wave)) : Math.min(sp, b.flies ? TOP_SPEED.fly : TOP_SPEED.walk), dmg: b.dmg * D.dmg * dmgScale(w.wave) * E.dmg, xp: b.xp * (1 + w.wave * 0.03) * E.xp / (w.journey && !boss ? ROOM : 1), flies: !!b.flies, ang: 0, st8: 0, stT: 0.6 + w.rng() * 1.4, hitT: 0, haste: 0, seed: w.rng() * 10 });
  if (kind === 'shield') u.shieldAng = 0;
  if (!u.flies) freeSpot(w, u);
  w.units.push(u); if (boss) w.boss = u;
  if (w.fx) w.ev.push({ t: 'spawn', u });
  return u;
}
function edge(w) {
  const p = w.archers[0], m = w.map; let x, y, k = 0;
  if (w.journey) { do { const s = w.rng.int(4); x = s === 0 ? 34 : s === 1 ? m.W - 34 : w.rng.range(50, m.W - 50); y = s < 2 ? w.rng.range(40, m.H * 0.6) : 34; } while (Math.hypot(x - p.x, y - p.y) < 330 && k++ < 12); return [x, y]; } // they come from ahead and the sides
  do { const s = w.rng.int(4); x = s === 0 ? 30 : s === 1 ? m.W - 30 : w.rng.range(40, m.W - 40); y = s === 2 ? 30 : s === 3 ? m.H - 30 : w.rng.range(40, m.H - 40); if (s < 2) y = w.rng.range(40, m.H - 40); }
  while (Math.hypot(x - p.x, y - p.y) < 420 && k++ < 12);
  return [x, y];
}
export const STORM_AT = 150; // seconds into a boss wave before the storm closes in on the archer
export function stepSiege(w) {
  const p = w.archers[0]; w.waveT += DT;
  if (w.waveT > STORM_AT && w.gap <= 0 && w.tick % 30 === 0) {
    if (!w.stormOn) { w.stormOn = true; if (w.fx) w.ev.push({ t: 'late' }); }
    hurt(w, p, p.maxHp * 0.004 * (1 + (w.waveT - STORM_AT) / 12), null, 'storm');
  } else if (w.waveT < 1) w.stormOn = false;
  if (w.gap > 0) {
    if ((w.gap -= DT) <= 0) {
      w.wave++; w.waveT = 0; if (w.journey && w.map.room !== w.wave) enterRoom(w, w.wave); const l = waveList(w.wave, w.rng, w.journey ? ROOM : 1); w.queue = l.mobs; w.spawnT = 0;
      if (w.fx) w.ev.push({ t: 'wave', n: w.wave, boss: l.boss });
      if (l.boss) { const [x, y] = edge(w); spawnMob(w, l.boss, x, y, true); }
    }
  } else {
    let mobs = 0; for (const u of w.units) if (u.kind === 'mob' && u.alive) mobs++;
    if (w.queue.length && (w.spawnT -= DT) <= 0 && mobs < (w.journey ? 5 + w.wave * 0.7 : 70)) {
      w.spawnT = mobs < 4 || w.journey ? 0.15 : Math.max(0.22, 1.0 - w.wave * 0.045); 
      for (let g = Math.min(5, 1 + (Math.max(0, w.wave - LAST_WAVE) / 7 | 0)); g > 0 && w.queue.length; g--) { const k = w.queue.shift(); // late waves arrive from several sides at once
      const [x, y] = edge(w); for (let i = 0; i < 1 + (k === 'crow' ? 2 : 0) && (i === 0 || w.queue[0] === 'crow'); i++) { if (i) w.queue.shift(); spawnMob(w, k, x + i * 26, y + i * 18); } }
    }
    // Stalling is not a plan: slow waves overlap, and the last one gets angrier.
    if (!w.queue.length && mobs && !w.journey && w.waveT > WAVE_MAX && w.wave % 5 && (w.wave + 1) % 5) { w.waveLog.push({ n: w.wave, t: w.waveT, hp: p.hp / p.maxHp }); w.gap = 0.01; return; }
    if (!w.queue.length && !mobs) {
      w.waveLog.push({ n: w.wave, t: w.waveT, hp: p.hp / p.maxHp }); w.boss = null; heal(p, p.maxHp * (w.journey && w.wave % ROOMS === 0 ? 0.6 : 0.12), 'wave');
      if (w.fx) w.ev.push({ t: 'clear', n: w.wave });
      if (w.wave === LAST_WAVE && !w.endless) { w.won = true; w.over = true; w.winner = p; return; }
      w.gap = w.journey ? 1.7 : 2.2;
    }
  }
  // From wave 23, volleys drop out of the sky. Every one is marked on the ground for a full second first.
  if (w.wave >= TRICKS.volley && w.gap <= 0 && p.alive && (w.volleyT -= DT) <= 0) {
    w.volleyT = Math.max(2.6, 7 - (w.wave - TRICKS.volley) * 0.18); const n = Math.min(8, 3 + ((w.wave - TRICKS.volley) / 5 | 0)), D = 12 * SIEGE_DIFF[w.diff].dmg * dmgScale(w.wave);
    for (let i = 0; i < n; i++) { const a = w.rng() * TAU, d = i ? 90 + w.rng() * 190 : 0; w.tele.push({ x: clamp(p.x + p.vx * 0.5 + Math.cos(a) * d, 30, w.map.W - 30), y: clamp(p.y + p.vy * 0.5 + Math.sin(a) * d, 30, w.map.H - 30), r: 74, dmg: D, by: null, sky: true, t: 1.05 + i * 0.09, t0: 1.05 + i * 0.09 }); }
  }
  for (const z of w.tele) {
    z.t -= DT;
    if (z.t <= 0 && z.r) { for (const a of w.units) if (a.team === 1 && a.alive && Math.hypot(a.x - z.x, a.y - z.y) < z.r + a.r) hurt(w, a, z.dmg, z.by, 'slam'); if (w.fx) w.ev.push({ t: z.sky ? 'skyhit' : 'blast', x: z.x, y: z.y, r: z.r, own: z.by || { team: 0 } }); }
  }
  if (w.tele.length) w.tele = w.tele.filter((z) => z.t > 0);
}
export function mobDied(w, u) {
  if (u.kind !== 'mob') return;
  if (u.mob === 'bale') for (let i = 0; i < 3; i++) { const m = spawnMob(w, 'straw', u.x + Math.cos(i * 2.1) * 22, u.y + Math.sin(i * 2.1) * 22, false, true); m.xp *= 0.4; }
  if (u.mob === 'lantern') { // lanterns burst for everyone, including their own side
    if (w.fx) w.ev.push({ t: 'blast', x: u.x, y: u.y, r: 85, own: u });
    const by = u.lastBy;
    for (const v of w.units.slice()) if (v.alive && v !== u && Math.hypot(v.x - u.x, v.y - u.y) < 85 + v.r) hurt(w, v, v.team === 1 ? u.dmg : u.dmg * 2.2, v.team === 1 ? u : by, 'blast', 2);
  }
  if (u.boss) { w.boss = null; for (const v of w.units) if (v.kind === 'mob' && v !== u && v.alive && !v.boss) v.hp = Math.min(v.hp, v.maxHp * 0.5); }
}
function target(w, u) {
  let best = null, bd = 1e12;
  for (const t of w.units) if (t.kind === 'decoy' && t.alive) { const d = (t.x - u.x) ** 2 + (t.y - u.y) ** 2; if (d < bd && d < 620 * 620) { bd = d; best = t; } }
  if (best) return best;
  const p = w.archers[0]; if (!p.alive) return null;
  if (p.hidden > 0 || (!u.boss && u.seen && unseen(p, u.x, u.y))) return u.seen || p; u.seen = { x: p.x, y: p.y, r: p.r, vx: 0, vy: 0, ghost: true }; return p;
}
const shoot = (w, u, ang, dmg, sp = 300, size = 7, range = 900) => spawnArrow(w, u, { x: u.x + Math.cos(ang) * u.r, y: u.y + Math.sin(ang) * u.r, ang, dmg: dmg * anger(w), speed: sp, range, size, team: 0, plain: true, kind: 1 });
export function stepMobs(w) {
  const units = w.units, n = units.length;
  for (let q = 0; q < n; q++) {
    const u = units[q]; if (u.kind !== 'mob' || !u.alive) continue;
    u.px = u.x; u.py = u.y; u.hitT -= DT; u.haste -= DT; if (u.frozen > 0 || u.stun > 0) continue;
    const t = target(w, u); if (!t) continue;
    const slow = (1 - u.chill * 0.07 * (u.boss ? 0.5 : 1)) * (u.haste > 0 ? 1.4 : 1), dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy) || 1, to = Math.atan2(dy, dx), wade = !u.flies && !u.boss && groundAt(w.map, u.x, u.y) & WATER ? 1 - TERRAIN.slow : 1;
    u.stT -= DT * slow; let v = u.spd * slow * wade, go = to;
    if (u.boss) { boss(w, u, t, d, to, slow); }
    else {
      if (u.mob === 'crow') { go = to + Math.sin(w.t * 2.6 + u.seed * 3) * 0.9; }
      else if (u.mob === 'straw' && w.wave >= TRICKS.leap) { // crouch, then leap along a marked line
        if (u.st8 === 1) { v = 0; if (u.stT <= 0) { u.st8 = 2; u.stT = 0.36; } }
        else if (u.st8 === 2) { v = 560 * slow * wade; go = u.ang; if (u.stT <= 0) { u.st8 = 0; u.stT = 2.4 + w.rng() * 2; } }
        else if (u.stT <= 0 && d < 240 && d > 90) { u.st8 = 1; u.stT = 0.5; u.ang = to; w.tele.push({ x: u.x, y: u.y, ang: to, len: 215, w: u.r, t: 0.5, t0: 0.5 }); }
      } else if (u.mob === 'needle') {
        if (u.st8 === 1) { v = 0; if (u.stT <= 0) { for (let i = -1; i <= 1; i++) if (w.wave > 8 || i === 0) shoot(w, u, u.ang + i * 0.2, u.dmg, Math.min(450, 340 * speedScale(w.wave) ** 0.6)); u.st8 = 0; u.stT = 1.7 + w.rng(); if (w.fx) w.ev.push({ t: 'mobshot', u }); } }
        else { if (d < 300) go = to + Math.PI; else if (d < 420) go = to + (u.seed > 5 ? 1.5 : -1.5); if (u.stT <= 0 && d < 560) { u.st8 = 1; u.stT = 0.55; u.ang = to; } }
      } else if (u.mob === 'roller') {
        if (u.st8 === 1) { v = 0; if (u.stT <= 0) { u.st8 = 2; u.stT = 0.95; } }
        else if (u.st8 === 2) { v = 440 * slow * wade; go = u.ang; if (u.stT <= 0) { u.st8 = 3; u.stT = 0.8; } }
        else if (u.st8 === 3) { v = 0; if (u.stT <= 0) { u.st8 = 0; u.stT = 0.8 + w.rng(); } }
        else if (u.stT <= 0 && d < 430) { u.st8 = 1; u.stT = 0.6; u.ang = to; w.tele.push({ x: u.x, y: u.y, ang: to, len: 420, w: u.r, t: 0.6, t0: 0.6 }); }
      } else if (u.mob === 'lantern') {
        if (u.st8 === 1) { v = 40; if (u.stT <= 0) { u.lastBy = null; hurt(w, u, u.hp + 1, null, 'fuse'); continue; } }
        else if (d < 95) { u.st8 = 1; u.stT = 0.6; }
      } else if (u.mob === 'shield') { u.shieldAng += clamp(angDiff(u.shieldAng, to), -1.5 * DT, 1.5 * DT); }
      else if (u.mob === 'bell') {
        if (d < 380) go = to + Math.PI; if (u.stT <= 0) { u.stT = 3; for (const m of units) if (m.kind === 'mob' && m !== u && Math.hypot(m.x - u.x, m.y - u.y) < 260) m.haste = 2.2; if (w.fx) w.ev.push({ t: 'ring', x: u.x, y: u.y, r: 260 }); }
      }
      if (u.st8 !== 1 && u.st8 !== 2) u.ang = to;
      // slide round obstacles: if we barely moved last step, veer to one side for a moment
      if (!u.flies && u.st8 !== 2) {
        if ((w.tick + u.id) % 20 === 0) { if (v > 0 && u.lx !== undefined && Math.hypot(u.x - u.lx, u.y - u.ly) < v * 0.12) u.veer = 0.7; u.lx = u.x; u.ly = u.y; }
        if (u.veer > 0) { u.veer -= DT; go += u.seed > 5 ? 1.35 : -1.35; }
      }
      u.x += Math.cos(go) * v * DT; u.y += Math.sin(go) * v * DT;
    }
    if (d < u.r + t.r + 3 && u.hitT <= 0 && !t.ghost && u.mob !== 'lantern' && u.st8 !== 3) { u.hitT = 0.7; hurt(w, t, u.dmg * anger(w), u, 'touch'); }
  }
}
function boss(w, u, t, d, to, slow) {
  const D = u.dmg, low = u.hp < u.maxHp * 0.5; let v = u.spd * slow * (low ? 1.2 : 1), go = to;
  if (u.mob === 'bullseye') {
    if (u.st8 === 0) { if (u.stT <= 0) { u.phase++; if (u.phase % 3 === 0) { u.st8 = 3; u.stT = 0.7; } else { u.st8 = 1; u.stT = 0.75; u.ang = to; w.tele.push({ x: u.x, y: u.y, ang: to, len: 700, w: u.r, t: 0.75, t0: 0.75 }); } } }
    else if (u.st8 === 1) { v = 0; if (u.stT <= 0) { u.st8 = 2; u.stT = 1.2; } }
    else if (u.st8 === 2) { v = 560 * slow; go = u.ang; const m = w.map; if (u.x < u.r + 4 || u.x > m.W - u.r - 4 || u.y < u.r + 4 || u.y > m.H - u.r - 4 || u.stT <= 0) { u.st8 = 0; u.stT = 1.5; if (low) ring(w, u, 12, D * 0.6); } }
    else { v = 0; if (u.stT <= 0) { ring(w, u, low ? 22 : 16, D * 0.6); u.st8 = 0; u.stT = 1.3; } }
  } else if (u.mob === 'crowmother') {
    if (u.st8 === 0) { go = d > 380 ? to : d < 250 ? to + Math.PI : to + 1.5; if (u.stT <= 0) { u.phase++; u.st8 = 1 + (u.phase % 3); u.stT = 0.7; u.ang = to; if (u.st8 === 3) w.tele.push({ x: u.x, y: u.y, ang: to, len: 640, w: u.r, t: 0.7, t0: 0.7 }); } }
    else if (u.st8 === 1) { v = 30; if (u.stT <= 0) { for (let i = -4; i <= 4; i++) shoot(w, u, to + i * 0.16, D * 0.55, 330, 7); u.st8 = 0; u.stT = low ? 0.9 : 1.5; } }
    else if (u.st8 === 2) { v = 30; if (u.stT <= 0) { for (let i = 0; i < (low ? 5 : 4); i++) { const m = spawnMob(w, 'crow', u.x + Math.cos(i * 1.3) * 60, u.y + Math.sin(i * 1.3) * 60); m.xp *= 0.3; } u.st8 = 0; u.stT = 1.6; } }
    else if (u.st8 === 3) { v = 0; if (u.stT <= 0) { u.st8 = 4; u.stT = 0.95; } }
    else { v = 680 * slow; go = u.ang; if (u.stT <= 0) { u.st8 = 0; u.stT = 1.1; } }
  } else {
    if (u.st8 === 0) { if (u.stT <= 0) { u.phase++; u.st8 = 1 + (u.phase % 4); u.stT = u.st8 === 4 ? 2.4 : 0.7; u.ang = to; u.sp = 0;
      if (u.st8 === 2) for (let i = 0; i < (low ? 7 : 5); i++) w.tele.push({ x: t.x + (i ? (w.rng() - 0.5) * 420 : 0), y: t.y + (i ? (w.rng() - 0.5) * 420 : 0), r: 85, dmg: D, by: u, t: 0.95 + i * 0.12, t0: 0.95 + i * 0.12 }); } }
    else { v = u.st8 === 4 ? 0 : 25;
      if (u.st8 === 4) { u.sp -= DT; if (u.sp <= 0) { u.sp = 0.11; u.spA = (u.spA || 0) + 0.36; shoot(w, u, u.spA, D * 0.5, 270); shoot(w, u, u.spA + Math.PI, D * 0.5, 270); if (low) shoot(w, u, -u.spA, D * 0.5, 230); } }
      if (u.stT <= 0) { if (u.st8 === 1) for (let i = -5; i <= 5; i++) shoot(w, u, to + i * 0.13, D * 0.55, 360); if (u.st8 === 3) for (const k of low ? ['lantern', 'lantern', 'shield'] : ['straw', 'straw', 'lantern']) { const m = spawnMob(w, k, u.x + (w.rng() - 0.5) * 160, u.y + (w.rng() - 0.5) * 160); m.xp *= 0.3; } u.st8 = 0; u.stT = low ? 0.7 : 1.3; } }
  }
  if (u.st8 !== 1 && u.st8 !== 2 && u.st8 !== 4 && u.st8 !== 3) u.ang = to;
  u.x += Math.cos(go) * v * DT; u.y += Math.sin(go) * v * DT;
}
function ring(w, u, n, dmg) { const o = w.rng() * TAU; for (let i = 0; i < n; i++) shoot(w, u, o + (i / n) * TAU, dmg, 290, 8); if (w.fx) w.ev.push({ t: 'mobshot', u }); }
