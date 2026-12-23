// Bot archers. Difficulty changes only how well they see, aim, dodge and draft.
// They have the same health, damage, speed and cards as the player.
import { DT, TAU, clamp, angDiff, blocked, unseen } from './world.js';
import { CARD, CARDS, synergies, THEMES } from './cards.js';

export const SKILLS = {
  easy: { name: 'Easy', aim: 0.32, turn: 4, lead: 0, dodge: 0.05, think: 0.42, see: 520, retreat: 0.15, idle: 0.35, styles: ['random'], text: 'Slow to react, aim wide, rarely dodge, and pick cards at random.' },
  medium: { name: 'Medium', aim: 0.115, turn: 8, lead: 0.6, dodge: 0.36, think: 0.2, see: 620, retreat: 0.28, idle: 0.12, styles: ['random', 'themed', 'greedy'], text: 'Decent aim, dodge about one shot in three, and usually follow a theme.' },
  hard: { name: 'Hard', aim: 0.05, turn: 14, lead: 1, dodge: 0.72, think: 0.11, see: 660, retreat: 0.36, idle: 0, styles: ['combo', 'greedy', 'themed'], text: 'Lead their shots, dodge most of them, and look for card combinations.' },
};
// Known-good directions. Combo drafters lean towards whichever one their cards already suit.
export const PLANS = {
  'No plan (random)': '', 'Splinter storm': 'family.shatterbow.split.swarm.sharp.twin.echo.pod.kindling.quick.circle.heavy', 'Firestorm': 'flame.burn.flash.blast.scorch.wildfire.twin.heavy.quick.echo.core', 'Lightning web': 'overload.spark.conduct.thunder.stun.quick.twin.heavy.crit.split', 'One big shot': 'single.siege.pierce.ret.heavy.crit.critd.broad.glass.focus.core.long',
  'Boomerang ring': 'orbit.ret.pierce.twin.undertow.heavy.quick.broad.tail.echo.leech', 'Deep winter': 'stand.freeze.chill.brittle.shatter.heavy.quick.twin.shell.snap', 'Dodge dancer': 'recall.double.wind.boots.step.close.blade.vanish.snap.critd.heavy', 'Blood pact': 'giant.price.leech.rage.herb.hide.bramble.glass.breath.heavy', 'Wall bouncer': 'kindling.bounce.homing.side.twin.heavy.quick.sharp.swarm.split', 'Helpers': 'sentry.hawk.wand.ray.thunder.rain.heavy.trap.crit.twin.quick', 'Close and tough': 'wave.giant.leech.parry.hide.herb.heavy.quick.side.blast.bramble',
};
// Greedy drafters like plain, immediate power. Hand-written, deliberately naive.
const GREEDY = { heavy: 9, quick: 9, glass: 8, twin: 9, siege: 12, giant: 12, single: 10, crit: 8, stormbow: 10, broad: 6, pierce: 6, hide: 6, tail: 6, echo: 9, sentry: 9, orbit: 8, price: 8, focus: 9, core: 8, wave: 9, prism: 8, wand: 7, ray: 7, hawk: 7, blast: 8, burn: 7 };

const PLAN_LISTS = Object.entries(PLANS).filter(([k, v]) => v && !/winter|Dodge|tough/.test(k)).map(([, v]) => v.split('.'));
function planScore(a, id) { // how well a card fits the plan this build is closest to
  let best = 0;
  for (const p of PLAN_LISTS) { const at = p.indexOf(id); if (at < 0) continue; let own = 0; for (const q of p) own += Math.min(2, a.c[q] || 0); best = Math.max(best, (1 + own) * (1.3 - at / p.length)); }
  return best;
}

export function draftPick(w, a, offer) {
  const r = w.rng;
  if (a.style === 'random') return r.pick(offer);
  if (a.style.startsWith('plan:')) { // fixed plans, used by the balance lab
    const want = a.style.slice(5).split('.'); for (const id of want) if (offer.includes(id)) return id; return r.pick(offer);
  }
  let best = offer[0], bs = -1;
  if (a.style === 'themed' && !a.fav) a.fav = r.pick(Object.keys(THEMES));
  for (const id of offer) {
    const c = CARD[id]; let s = r() * 0.9 + { c: 0, r: 0.8, e: 1.6 }[c.rar];
    if (a.style === 'greedy') s += GREEDY[id] || 2;
    else if (a.style === 'themed') s += c.theme === a.fav ? 6 : synergies(id, a.c).length * 0.15;
    else s += planScore(a, id) * 1.5 + (GREEDY[id] || 2) * 0.1;
    if (s > bs) { bs = s; best = id; }
  }
  return best;
}

export function thinkBot(w, a) {
  const k = SKILLS[a.skill], b = a.ai || (a.ai = { t: w.rng() * 0.3, tgt: null, err: 0, errG: 0, dir: w.rng() < 0.5 ? 1 : -1, dirT: 0, goX: 0, goY: 0, rolled: 0, wantAng: 0, fire: false, seen: {}, rest: 0 });
  const i = a.in;
  // A rival who vanishes leaves a memory: keep aiming at the spot where they were, as siege enemies do.
  if (b.tgt && b.tgt.hidden > 0) { const u = b.tgt; b.tgt = { of: u, kind: u.kind, alive: true, x: u.px, y: u.py, px: u.px, py: u.py, r: u.r, hp: u.hp, maxHp: u.maxHp, dashT: 0 }; }
  if ((b.t -= DT) <= 0) { b.t = k.think * (0.8 + w.rng() * 0.4); decide(w, a, k, b); }
  // aim: turn towards where we think the target is, with a drifting error
  b.err += (b.errG - b.err) * 0.06;
  const t = b.tgt;
  if (t && t.alive) {
    const d = Math.hypot(t.x - a.x, t.y - a.y), tt = a.s.type === 'beam' || a.s.type === 'glaive' ? 0 : (d / a.s.speed) * k.lead, vx = (t.x - t.px) / DT, vy = (t.y - t.py) / DT;
    const lim = t.dashT > 0 ? 0 : 1;
    b.wantAng = Math.atan2(t.y + vy * tt * lim - a.y, t.x + vx * tt * lim - a.x) + b.err;
  } else if (i.mx || i.my) b.wantAng = Math.atan2(i.my, i.mx);
  i.ang += clamp(angDiff(i.ang, b.wantAng), -k.turn * DT, k.turn * DT);
  i.fire = b.fire && Math.abs(angDiff(i.ang, b.wantAng)) < 0.35;
}
function decide(w, a, k, b) {
  const arena = w.mode === 'arena', i = a.in, hpf = a.hp / a.maxHp;
  b.errG = (w.rng() + w.rng() - 1) * k.aim * 2;
  if ((b.dirT -= k.think) <= 0) { b.dirT = 0.7 + w.rng() * 1.6; b.dir = w.rng() < 0.5 ? 1 : -1; }
  // look around
  const old = b.tgt && (b.tgt.of || b.tgt), spot = b.tgt && b.tgt.of && b.tgt.of.alive && b.tgt.of.hidden > 0 ? b.tgt : null;
  let foe = null, fs = -1e9, prey = null, ps = -1e9, crowd = 0, cx = 0, cy = 0;
  for (const u of w.units) {
    if (!u.alive || u.team === a.team || u.hidden > 0) continue;
    const dx = u.x - a.x, dy = u.y - a.y, d = Math.hypot(dx, dy); if (d > k.see || (u.kind === 'archer' && unseen(u, a.x, a.y))) continue;
    const isDummy = u.kind === 'dummy';
    let s = -d / 100 + (u === old ? 1.2 : 0) + (isDummy ? 0 : (1 - u.hp / u.maxHp) * 2.5);
    if (d < 520 && !a.c.ghost && (u.kind !== 'mob' || !u.flies) && blocked(w, a.x, a.y, u.x, u.y)) s -= 5;
    if (u.shieldAng !== undefined && a.s.pierce < 1) s -= 1.5; if (u.mob === 'bell') s += 1.5;
    if (isDummy) { if (s > ps) { ps = s; prey = u; } } else { if (s > fs) { fs = s; foe = u; } if (d < 300) { const f = (300 - d) / 300 * (u.boss ? 2.5 : 1); crowd += f; cx -= (dx / d) * f; cy -= (dy / d) * f; } }
  }
  if (spot) { const s = 1.2 - Math.hypot(spot.x - a.x, spot.y - a.y) / 100 + (1 - spot.hp / spot.maxHp) * 2.5; if (s > fs) { fs = s; foe = spot; } }
  const type = a.s.type, range = Math.min(a.s.range * (a.s.ret ? 0.9 : 0.95), k.see), t = foe && (!prey || !arena || fs > ps - (a.lvl < 5 ? 0.5 : 2.4) || Math.hypot(foe.x - a.x, foe.y - a.y) < (a.lvl < 5 ? 300 : 420)) ? foe : prey || foe;
  b.tgt = t; b.fire = false;
  let mx = 0, my = 0;
  if (t) {
    const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    b.fire = d < range + t.r && (a.c.ghost || a.s.bounce > 1 || type === 'glaive' || !blocked(w, a.x, a.y, t.x, t.y, 2) || d < 90);
    const dummy = t.kind === 'dummy', want = type === 'glaive' ? a.r + t.r + a.s.range * (t.boss ? 0.75 : 0.45) : dummy || a.s.scatter ? Math.min(170, range * 0.6) : Math.min(420, range * 0.68), flee = !dummy && hpf < k.retreat;
    const f = flee ? -1 : clamp((d - want) / 90, -1, 1);
    mx = nx * f - ny * b.dir * (dummy ? 0.35 : 0.85); my = ny * f + nx * b.dir * (dummy ? 0.35 : 0.85);
    if (!b.fire && !flee && d > 60) { mx = nx - ny * b.dir * 0.5; my = ny + nx * b.dir * 0.5; }
    if (!arena) { const q = type === 'glaive' ? (hpf < 0.4 ? 1 : 0.12) : 1.3; mx = mx * 0.6 + cx * q; my = my * 0.6 + cy * q; }
    if (a.c.stand && crowd < 0.5 && b.fire && hpf > 0.55) mx = my = 0;
    if (a.c.blade && a.dashes > 0 && d < 130 && !dummy && hpf > 0.4 && k.dodge > 0.3 && w.rng() < 0.15) { i.mx = nx; i.my = ny; i.dash = true; return; }
  } else {
    if (Math.hypot(b.goX - a.x, b.goY - a.y) < 90 || !b.goX || w.rng() < 0.02) { const R = arena ? w.storm.r * 0.75 : 420, an = w.rng() * TAU, m = w.map; b.goX = clamp(m.W / 2 + Math.cos(an) * R * w.rng(), 80, m.W - 80); b.goY = clamp(m.H / 2 + Math.sin(an) * R * w.rng(), 80, m.H - 80); }
    mx = b.goX - a.x; my = b.goY - a.y; const L = Math.hypot(mx, my) || 1; mx /= L; my /= L;
  }
  if (arena) {
    for (const q of w.quivers) { const d = Math.hypot(q.x - a.x, q.y - a.y); if (d < 330 && (hpf < 0.75 || crowd < 1)) { mx += ((q.x - a.x) / (d || 1)) * 1.3; my += ((q.y - a.y) / (d || 1)) * 1.3; break; } }
    const st = w.storm, dx = st.x - a.x, dy = st.y - a.y, d = Math.hypot(dx, dy) || 1, edge = st.r - d;
    if (edge < 170) { const f = edge < 40 ? 4 : 1.6; mx += (dx / d) * f; my += (dy / d) * f; }
  }
  const m = w.map, pad = arena ? 70 : 170; // stay off the outer wall
  if (a.x < pad) mx += 1.4; if (a.x > m.W - pad) mx -= 1.4; if (a.y < pad) my += 1.4; if (a.y > m.H - pad) my -= 1.4;
  let L = Math.hypot(mx, my);
  if (L > 0.15) {
    let an = Math.atan2(my, mx);
    for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) if (!blocked(w, a.x, a.y, a.x + Math.cos(an + o * b.dir) * 75, a.y + Math.sin(an + o * b.dir) * 75, a.r, true)) { an += o * b.dir; break; }
    i.mx = Math.cos(an); i.my = Math.sin(an);
    if (k.idle && w.rng() < k.idle * 0.5) i.mx = i.my = 0;
  } else i.mx = i.my = 0;
  // dodge: notice shots that are about to connect. One roll per shot.
  if (a.dashes > 0 && a.dashT <= 0) {
    let danger = null;
    for (const ar of w.arrows) {
      if (ar.team === a.team || ar.dead) continue;
      const dx = a.x - ar.x, dy = a.y - ar.y; if (dx * dx + dy * dy > 230 * 230) continue;
      const sp2 = ar.vx * ar.vx + ar.vy * ar.vy, tt = (dx * ar.vx + dy * ar.vy) / sp2; if (tt < 0 || tt > 0.34) continue;
      const ex = dx - ar.vx * tt, ey = dy - ar.vy * tt; if (ex * ex + ey * ey > (a.r + ar.r + 6) ** 2) continue;
      if (b.seen[ar.id]) continue; b.seen[ar.id] = 1; if (w.rng() < k.dodge) { danger = ar; break; }
    }
    if (w.tick % 600 < 12) b.seen = {};
    const hug = !arena && crowd > (type === 'glaive' ? 3.5 : 1.5) && w.rng() < k.dodge;
    let slam = null; if (w.tele) for (const z of w.tele) if (z.t < 0.4 && ((z.r && Math.hypot(a.x - z.x, a.y - z.y) < z.r + a.r) || (z.len && Math.abs(Math.sin(angDiff(z.ang, Math.atan2(a.y - z.y, a.x - z.x)))) * Math.hypot(a.x - z.x, a.y - z.y) < z.w + a.r + 8)) && w.rng() < k.dodge) slam = z;
    if (danger) { const an = Math.atan2(danger.vy, danger.vx) + (Math.PI / 2) * (w.rng() < 0.5 ? 1 : -1); i.mx = Math.cos(an); i.my = Math.sin(an); i.dash = true; }
    else if (slam) { const an = slam.r ? Math.atan2(a.y - slam.y, a.x - slam.x) : slam.ang + (Math.PI / 2) * b.dir; i.mx = Math.cos(an); i.my = Math.sin(an); i.dash = true; }
    else if (hug || (arena && w.storm && Math.hypot(a.x - w.storm.x, a.y - w.storm.y) > w.storm.r + 30)) i.dash = true;
    // hard bots with dodge cards also dodge to use them
    else if (k.dodge > 0.5 && t && b.fire && a.dashes >= a.s.dashes && (a.c.step || a.c.snap || a.c.recall || a.c.vanish || a.c.double) && w.rng() < 0.12) i.dash = true;
  }
}
export { CARDS };
