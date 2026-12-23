import { makeRng } from './rng.js';
// obs: solid things, circles {x,y,r} or boxes {x,y,hw,hh}. `low` ones stop feet but not arrows, and a dodge clears them. `kind` only picks the drawing.
// water, grass: {x,y,r} or {x,y,hw,hh}. dry: boxes cut out of the water (bridges, boardwalks). fires: {x,y,r}. paths and decor are drawing only.
export const MAPS = {
  field: { name: 'Harvest Field', blurb: 'Tall wheat to hide in, low fences, two barns and a great fire in the middle.' },
  stones: { name: 'Standing Stones', blurb: 'Rings of round stones, good for bounces. A moat with four crossings guards the altar.' },
  mill: { name: 'Broken Mill', blurb: 'Ruined walls and doorways around a windmill, with a stream running through.', lock: 'mill' },
  fen: { name: 'Lantern Fen', blurb: 'Dark shallows, boardwalks and reeds. Lanterns light every arrow that crosses them.' },
};
export const WATER = 1, GRASS = 2, AREA = 16;
export const TERRAIN = { slow: 0.3, bolt: 0.25, quench: 4, see: 190, quiet: 1, lit: 0.4 };
const TAU = Math.PI * 2;
// The journey: small rooms, five to a chapter, the fifth with a boss. Each chapter has its own ground.
export const CHAPTERS = ['field', 'fen', 'stones', 'mill'];
export const ROOMS = 5;
export const roomMap = (n) => CHAPTERS[Math.floor((n - 1) / ROOMS) % CHAPTERS.length];
export function buildMap(id, mode, room = 0, seed = 1) {
  const arena = mode === 'arena', W = arena ? 3400 : room ? 1240 : 1600, H = arena ? 3400 : room ? 880 : 1200, cx = W / 2, cy = H / 2;
  const m = { id, W, H, obs: [], water: [], grass: [], dry: [], fires: [], paths: [], marks: [] };
  const box = (x, y, hw, hh, kind = 'wall', low = false) => m.obs.push({ x, y, hw, hh, kind, low });
  const cir = (x, y, r, kind = 'stone', low = false) => m.obs.push({ x, y, r, kind, low });
  const turn = (n, R, a0, f) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; f(cx + Math.cos(a) * R, cy + Math.sin(a) * R, a, i); } };
  const clash = (x, y, pad) => m.obs.some((o) => Math.abs(o.x - x) < (o.r || o.hw) + pad && Math.abs(o.y - y) < (o.r || o.hh) + pad) || m.fires.some((f) => Math.hypot(f.x - x, f.y - y) < f.r + pad)
    || m.grass.some((g) => Math.abs(g.x - x) < (g.r || g.hw) + pad * 0.6 && Math.abs(g.y - y) < (g.r || g.hh) + pad * 0.6) || m.water.some((g) => Math.hypot(g.x - x, g.y - y) < g.r + pad * 0.5);
  const scatter = (n, seed, gap, clear, f) => { const rng = makeRng(seed); let k = 0, g = 0; while (k < n && g++ < 5000) { const x = rng.range(120, W - 120), y = rng.range(120, H - 120); if (Math.hypot(x - cx, y - cy) < clear || clash(x, y, gap)) continue; f(x, y, rng, k++); } };
  const stream = (pts, r) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) / (r * 0.6)); for (let k = 0; k <= n; k++) m.water.push({ x: ax + ((bx - ax) * k) / n, y: ay + ((by - ay) * k) / n, r }); } };
  const fire = (x, y, r = 30, solid = 0) => { m.fires.push({ x, y, r }); if (solid) cir(x, y, solid, 'brazier'); };

  if (room) {
    m.room = room; const rng = makeRng(seed * 977 + room * 131), boss = room % ROOMS === 0, solid = { field: 'hay', fen: 'stump', stones: 'stone', mill: 'wall' }[id], low = { field: 'fence', fen: 'log', stones: 'crate', mill: 'crate' }[id];
    const block = (x, y, r) => (id === 'mill' ? box(x, y, r * 1.5, 16) : cir(x, y, r, solid)), pair = (x, y, r) => { block(cx - x, cy + y, r); block(cx + x, cy + y, r); }, bar = (x, y, l, up) => { for (const s of [-1, 1]) box(cx + s * x, cy + y, up ? 9 : l, up ? l : 9, low, true); };
    const pool = (x, y) => m.water.push({ x, y, r: 74 }, { x: x + 62, y: y + 22, r: 58 }, { x: x - 54, y: y + 26, r: 52 }), tuft = (x, y) => m.grass.push({ x, y, r: 72 }, { x: x + 58, y: y + 20, r: 54 });
    m.paths.push([[cx, H], [cx - 40, H * 0.66], [cx + 30, H * 0.33], [cx, 0]]);
    if (boss) { pair(370, -230, 40); pair(370, 210, 40); for (const s of [-1, 1]) fire(cx + s * 520, 80, 28, 11); }
    else [ // six ways to lay out a room, mirrored left to right so neither side is the wrong one
      () => { pair(250, -190, 42); pair(250, 110, 42); bar(440, -40, 80, true); },
      () => { pair(150, -90, 38); pair(330, -210, 34); bar(330, 90, 90); },
      () => { block(cx, cy - 60, 58); pair(330, 60, 36); bar(210, -230, 80); },
      () => { bar(210, -30, 110); pair(420, -190, 40); pair(420, 170, 34); },
      () => { pair(190, -230, 34); pair(330, -90, 34); pair(450, 60, 34); },
      () => { pair(110, -170, 32); pair(110, 40, 32); bar(380, -70, 90, true); },
    ][rng.int(6)]();
    const spots = [[130, 130], [W - 150, 130], [130, H - 150], [W - 150, H - 150]].filter(([x, y]) => !clash(x, y, 96)), want = { field: ['g', 'g'], fen: ['w', 'w', 'g'], stones: ['w', 'g'], mill: ['g', 'w'] }[id];
    for (const k of want) { if (!spots.length) break; const [x, y] = spots.splice(rng.int(spots.length), 1)[0]; k === 'w' ? pool(x, y) : tuft(x, y); }
    if (!boss) { const s = rng() < 0.5 ? -1 : 1; if (!clash(cx + s * 560, cy, 40)) fire(cx + s * 540, cy + 20, 26, 11); }
  } else if (id === 'field') {
    if (arena) {
      fire(cx, cy, 104, 58); m.obs[m.obs.length - 1].kind = 'pyre';
      m.paths.push([[0, cy - 60], [700, cy + 30], [cx, cy], [2700, cy - 40], [W, cy + 50]], [[cx + 40, 0], [cx - 50, 800], [cx, cy], [cx + 50, 2600], [cx - 40, H]]);
      box(2560, 860, 165, 105, 'barn'); box(840, 2540, 165, 105, 'barn');
      for (const [x, y, w, h] of [[1090, 1130, 190, 130], [2310, 2270, 190, 130], [2290, 1180, 130, 180], [1110, 2220, 130, 180], [640, 760, 220, 150], [2760, 2640, 220, 150], [1700, 520, 240, 105], [1700, 2880, 240, 105], [420, 1420, 110, 190], [2980, 1980, 110, 190]]) {
        m.grass.push({ x, y, hw: w, hh: h });
        const s = x < cx ? -1 : 1, v = y < cy ? -1 : 1; box(x, y + v * (h + 24), w * 0.72, 9, 'fence', true); box(x + s * (w + 24), y, 9, h * 0.62, 'fence', true);
      }
      for (const [x, y] of [[2660, 1380], [740, 2020]]) m.water.push({ x, y, r: 120 }, { x: x + 90, y: y + 50, r: 95 }, { x: x - 80, y: y + 40, r: 80 });
      turn(4, 620, 0.78, (x, y) => fire(x, y, 34, 15));
      scatter(30, 77, 105, 260, (x, y, rng) => (rng() < 0.28 ? (rng() < 0.5 ? box(x, y, 70, 24, 'cart') : box(x, y, 24, 70, 'cart')) : cir(x, y, rng.range(34, 54), 'hay')));
    } else {
      fire(cx, 210, 74, 40); m.obs[m.obs.length - 1].kind = 'pyre';
      m.paths.push([[0, cy + 30], [500, cy - 20], [1100, cy + 30], [W, cy - 10]]);
      box(1335, 235, 125, 82, 'barn');
      for (const [x, y, w, h] of [[330, 290, 150, 105], [1250, 920, 170, 105]]) { m.grass.push({ x, y, hw: w, hh: h }); const v = y < cy ? 1 : -1; box(x, y + v * (h + 22), w * 0.7, 9, 'fence', true); }
      m.water.push({ x: 370, y: 900, r: 85 }, { x: 440, y: 930, r: 70 }, { x: 310, y: 935, r: 62 });
      fire(cx, 1000, 32, 14); scatter(7, 41, 100, 210, (x, y, rng) => cir(x, y, rng.range(32, 48), 'hay'));
    }
  } else if (id === 'stones') {
    const s = arena ? 1 : 0.92, ex = arena ? 1 : 1.28, ey = arena ? 1 : 0.9;
    for (let k = 0; k < 4; k++) m.marks.push({ kind: 'circle', x: cx, y: cy, r: (arena ? [150, 330, 760, 1230] : [120, 270, 420, 500])[k] * 1, ex, ey });
    if (arena) {
      cir(cx, cy, 62, 'altar', true); turn(4, 172, 0.785, (x, y) => fire(x, y, 30, 13));
      for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU, off = Math.abs(((a / TAU) * 4) % 1 - 0.5); if (off > 0.4) continue; m.water.push({ x: cx + Math.cos(a) * 545, y: cy + Math.sin(a) * 545, r: 58 }); }
      m.paths.push([[0, cy], [cx, cy], [W, cy]], [[cx, 0], [cx, cy], [cx, H]]);
      turn(4, 1010, 0.785, (x, y) => m.grass.push({ x, y, r: 135 }, { x: x + 120, y: y + 40, r: 95 }, { x: x - 110, y: y + 60, r: 90 }));
      turn(4, 1480, 0, (x, y) => m.grass.push({ x, y, r: 120 })); turn(4, 1500, 0.785, (x, y) => fire(x, y, 34, 15));
      // four gateways: two uprights with a stone laid across the top
      turn(4, 1010, 0, (x, y, a) => { const px = -Math.sin(a), py = Math.cos(a); cir(x + px * 78, y + py * 78, 34, 'stone'); cir(x - px * 78, y - py * 78, 34, 'stone'); m.marks.push({ kind: 'lintel', x, y, a: a + Math.PI / 2, L: 118 }); });
    } else {
      m.water.push({ x: 250, y: 940, r: 90 }, { x: 330, y: 990, r: 80 }, { x: 180, y: 1010, r: 85 }); m.grass.push({ x: 1330, y: 250, r: 110 }, { x: 1420, y: 310, r: 85 });
      fire(cx - 260, 160, 30, 13); fire(cx + 260, H - 160, 30, 13); m.marks.push({ kind: 'lintel', x: cx, y: 150, a: 0, L: 108 }); cir(cx - 72, 150, 32); cir(cx + 72, 150, 32);
    }
    (arena ? [[330, 6], [760, 12], [1230, 16]] : [[270, 5], [500, 8]]).forEach(([R, n], k) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + k * 0.4, x = cx + Math.cos(a) * R * ex, y = cy + Math.sin(a) * R * ey, r = (34 + ((i * 7 + k * 5) % 4) * 7) * s;
        if (m.fires.some((f) => Math.hypot(f.x - x, f.y - y) < r + 60) || m.obs.some((o) => Math.hypot(o.x - x, o.y - y) < r + (o.r || 0) + 44)) continue;
        cir(x, y, r, 'stone');
      }
    });
  } else if (id === 'mill') {
    const rooms = arena ? [[800, 800], [2600, 800], [800, 2600], [2600, 2600], [1700, 620], [1700, 2780], [620, 1700], [2780, 1700], [1190, 1240], [2210, 2160], [2210, 1240], [1190, 2160]] : [[430, 340], [1170, 860], [1170, 340], [430, 860]];
    const s = arena ? 1 : 0.62, L = 190 * s;
    rooms.forEach(([x, y], i) => {
      m.marks.push({ kind: 'floor', x, y, hw: L * 0.95, hh: L * 0.95 });
      if (i % 2 === 0) { box(x - L * 0.55, y - L, L * 0.45, 16); box(x + L * 0.75, y - L, L * 0.25, 16); box(x - L, y, 16, L * 0.6); box(x + L, y + L * 0.4, 16, L * 0.6); box(x, y + L, L * 0.5, 16); }
      else { box(x, y - L * 0.7, L * 0.7, 16); box(x - L * 0.7, y + L * 0.3, 16, L * 0.6); box(x + L * 0.6, y + L * 0.5, 16, L * 0.4, 'wall', true); }
    });
    if (arena) {
      cir(cx, cy, 92, 'mill'); m.marks.push({ kind: 'sails', x: cx, y: cy, r: 330 });
      const east = [[cx + 150, cy + 95], [2130, 1810], [2470, 1730], [2560, 1420], [2960, 1260], [W + 60, 1180]];
      stream(east, 54); stream(east.map(([x, y]) => [W - x, H - y]), 54);
      m.dry.push({ x: 2300, y: 1770, hw: 46, hh: 110 }, { x: W - 2300, y: H - 1770, hw: 46, hh: 110 }, { x: 2760, y: 1340, hw: 46, hh: 120 }, { x: W - 2760, y: H - 1340, hw: 46, hh: 120 });
      m.paths.push([[cx, 0], [cx + 180, 900], [cx + 130, cy - 140]], [[cx, H], [cx - 180, 2500], [cx - 130, cy + 140]]);
      for (const [x, y] of [[1190, 1240], [2210, 2160], [2210, 1240], [1190, 2160]]) fire(x, y, 30, 13);
      for (const [x, y] of [[800, 800], [2600, 2600], [2600, 800], [800, 2600]]) m.grass.push({ x, y, hw: 120, hh: 95 });
      for (const [x, y] of [[1700, 1080], [1700, 2320], [1420, 700], [1980, 2700], [420, 420], [2980, 2980], [2980, 420], [420, 2980]]) { box(x, y, 60, 13, 'crate', true); cir(x + 96, y + 34, 24, 'barrel'); }
    } else {
      stream([[-60, 640], [300, 590], [620, 650], [800, 600], [1000, 560], [1320, 620], [W + 60, 580]], 40); m.dry.push({ x: 800, y: 600, hw: 150, hh: 90 }, { x: 300, y: 590, hw: 40, hh: 80 }, { x: 1320, y: 620, hw: 40, hh: 80 });
      cir(cx, 200, 62, 'mill'); m.marks.push({ kind: 'sails', x: cx, y: 200, r: 215 }); fire(cx, 1010, 30, 13); m.grass.push({ x: 1170, y: 340, hw: 72, hh: 60 }, { x: 430, y: 860, hw: 72, hh: 60 });
      box(560, 600, 48, 12, 'crate', true); box(1060, 610, 48, 12, 'crate', true);
    }
  } else {
    if (arena) {
      cir(cx, cy, 76, 'willow'); m.marks.push({ kind: 'canopy', x: cx, y: cy, r: 250 });
      const rng = makeRng(5); // two mirrored halves, so no side starts wetter
      for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI + 0.2, R = [520, 1010, 1350][i % 3] + rng.range(-60, 60), x = Math.cos(a) * R, y = Math.sin(a) * R; for (const q of [1, -1]) for (let k = 0; k < 5; k++) { const b = k * 1.256 + i, d = k ? 105 : 0; m.water.push({ x: cx + q * (x + Math.cos(b) * d), y: cy + q * (y + Math.sin(b) * d), r: 120 - k * 7 }); } }
      m.dry.push({ x: cx, y: cy, hw: 1480, hh: 44 }, { x: cx, y: cy, hw: 44, hh: 1480 }, { x: cx, y: cy - 900, hw: 700, hh: 38 }, { x: cx, y: cy + 900, hw: 700, hh: 38 }, { x: cx - 900, y: cy, hw: 38, hh: 700 }, { x: cx + 900, y: cy, hw: 38, hh: 700 });
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { fire(cx + sx * 900, cy + sy * 900, 34, 15); fire(cx + sx * 300, cy + sy * 74, 28, 11); fire(cx + sx * 900 + sx * 74, cy + sy * 300, 28, 11); fire(cx + sx * 300, cy + sy * 974, 28, 11); m.grass.push({ x: cx + sx * 620, y: cy + sy * 430, r: 110 }, { x: cx + sx * 700, y: cy + sy * 510, r: 85 }, { x: cx + sx * 1210, y: cy + sy * 640, r: 115 }, { x: cx + sx * 420, y: cy + sy * 1230, r: 115 }, { x: cx + sx * 330, y: cy + sy * 1290, r: 80 }); }
      scatter(26, 91, 80, 280, (x, y, r) => { if (m.dry.some((d) => Math.abs(x - d.x) < d.hw + 60 && Math.abs(y - d.y) < d.hh + 60)) return; r() < 0.55 ? cir(x, y, r.range(26, 44), 'stump') : cir(x, y, r.range(30, 46), 'stone'); });
      for (const [x, y, w, h] of [[cx - 560, cy - 640, 90, 16], [cx + 560, cy + 640, 90, 16], [cx + 640, cy - 560, 16, 90], [cx - 640, cy + 560, 16, 90]]) box(x, y, w, h, 'log', true);
    } else {
      for (const [x, y] of [[330, 330], [1270, 870]]) for (let k = 0; k < 5; k++) m.water.push({ x: x + (k ? Math.cos(k * 1.57) * 100 : 0), y: y + (k ? Math.sin(k * 1.57) * 70 : 0), r: 105 });
      m.dry.push({ x: cx, y: cy, hw: 560, hh: 34 }, { x: 330, y: 330, hw: 34, hh: 230 }, { x: 1270, y: 870, hw: 34, hh: 230 });
      cir(1240, 300, 52, 'willow'); m.marks.push({ kind: 'canopy', x: 1240, y: 300, r: 165 }); m.grass.push({ x: 380, y: 890, r: 100 }, { x: 460, y: 930, r: 80 });
      fire(560, 520, 28, 11); fire(1040, 680, 28, 11); fire(cx, 1040, 30, 13); scatter(5, 23, 95, 200, (x, y, r) => cir(x, y, r.range(28, 42), 'stump')); box(cx, 260, 80, 15, 'log', true);
    }
  }
  // what the ground is, looked up by position
  m.gw = Math.ceil(W / AREA); m.gh = Math.ceil(H / AREA); m.kind = new Uint8Array(m.gw * m.gh);
  const mark = (s, f, pad = 0) => { const ex = (s.r || s.hw) + pad, ey = (s.r || s.hh) + pad; for (let j = Math.max(0, ((s.y - ey) / AREA) | 0); j < m.gh && j * AREA < s.y + ey; j++) for (let i = Math.max(0, ((s.x - ex) / AREA) | 0); i < m.gw && i * AREA < s.x + ex; i++) { const x = (i + 0.5) * AREA - s.x, y = (j + 0.5) * AREA - s.y; if (s.r ? x * x + y * y < s.r * s.r : Math.abs(x) < s.hw && Math.abs(y) < s.hh) m.kind[j * m.gw + i] = f(m.kind[j * m.gw + i]); } };
  for (const s of m.water) mark(s, (v) => v | WATER); for (const s of m.dry) mark(s, (v) => v & ~WATER); for (const s of m.grass) mark(s, (v) => (v & ~WATER) | GRASS);
  return m;
}
export const groundAt = (m, x, y) => { const i = (x / AREA) | 0, j = (y / AREA) | 0; return i < 0 || j < 0 || i >= m.gw || j >= m.gh ? 0 : m.kind[j * m.gw + i]; };
