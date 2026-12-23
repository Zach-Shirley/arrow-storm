// The ground and everything fixed to it. Painted once into tiles, then only copied.
import { GRASS, groundAt } from '../rules/maps.js';
const TAU = Math.PI * 2, T = 256, KEEP = 150;
export const LOOK = {
  field: { base: '#4a3f24', light: '#665629', dark: '#33301d', path: '#7b613d', water: '#2f6675', shine: '#86c3c4', bank: '#2a2a18', grass: ['#8f6c22', '#c79a38', '#ecca6c'], edge: '#6a4a26', fleck: ['#a88a44', '#7d7034', '#c9a958'] },
  stones: { base: '#22403c', light: '#33594d', dark: '#172c2e', path: '#56685a', water: '#25607e', shine: '#8fcbe6', bank: '#142628', grass: ['#51386a', '#8a62a8', '#c79ad6'], edge: '#5a6a6c', fleck: ['#5f8a6a', '#7f9f86', '#4a7466'] },
  mill: { base: '#573a2c', light: '#6f4d38', dark: '#3d2822', path: '#8c6a4c', water: '#2c6670', shine: '#8accc6', bank: '#33211b', grass: ['#3f5a2a', '#668a3c', '#a4bf62'], edge: '#8a6048', fleck: ['#95715a', '#7d8a4a', '#b08a68'] },
  fen: { base: '#33422a', light: '#495a31', dark: '#212e22', path: '#7a6644', water: '#143f46', shine: '#6fb9a8', bank: '#1a251c', grass: ['#4c6428', '#83993e', '#c2c86c'], edge: '#5a5a34', fleck: ['#7f8f48', '#5f7a40', '#a6a860'] },
};
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const rnd = (seed) => { let s = (seed % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
let tiles = new Map(), cur = null, scale = 1, stamp = 0, grassCv = new Map();
export function resetGround() { tiles.clear(); grassCv.clear(); cur = null; }

function paint(m, ti, tj) {
  const L = LOOK[m.id], c = mk(T * scale + 2, T * scale + 2), g = c.getContext('2d'), X0 = ti * T, Y0 = tj * T; g.scale(scale, scale); g.fillStyle = L.base; g.fillRect(0, 0, T + 2, T + 2); g.translate(-X0, -Y0); g.lineCap = g.lineJoin = 'round';
  const near = (s, pad) => s.x + (s.r || s.hw) + pad > X0 && s.x - (s.r || s.hw) - pad < X0 + T && s.y + (s.r || s.hh) + pad > Y0 && s.y - (s.r || s.hh) - pad < Y0 + T;
  // Anything random is seeded by its own cell and drawn by every tile it reaches, so no seams show.
  const cells = (size, reach, f) => { for (let j = Math.floor((Y0 - reach) / size); j * size < Y0 + T + reach; j++) for (let i = Math.floor((X0 - reach) / size); i * size < X0 + T + reach; i++) { const r = rnd(i * 7919 + j * 104729 + size * 31 + 5e6); r(); r(); f((i + r()) * size, (j + r()) * size, r); } };
  const blob = (x, y, R, col, al) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = al; g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); };
  cells(230, 230, (x, y, r) => blob(x, y, 110 + r() * 120, r() < 0.55 ? L.light : L.dark, 0.75));
  // ploughed rows, moor rings, cobbles
  if (m.id === 'field') { cells(560, 330, (x, y, r) => { const a = r() < 0.5 ? 0.12 : 1.69, w = 170 + r() * 90, h = 120 + r() * 60; g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 0.3; g.lineWidth = 6; for (let k = -h; k <= h; k += 17) { g.strokeStyle = L.dark; g.beginPath(); g.moveTo(-w, k); g.quadraticCurveTo(0, k + 7, w, k); g.stroke(); g.strokeStyle = L.fleck[0]; g.lineWidth = 2; g.beginPath(); g.moveTo(-w, k + 6); g.quadraticCurveTo(0, k + 13, w, k + 6); g.stroke(); g.lineWidth = 6; } g.restore(); }); }
  for (const k of m.marks) if (k.kind === 'circle') { g.save(); g.translate(k.x, k.y); g.scale(k.ex, k.ey); g.globalAlpha = 0.34; g.strokeStyle = L.path; g.lineWidth = 20; g.beginPath(); g.arc(0, 0, k.r, 0, TAU); g.stroke(); g.globalAlpha = 0.5; g.strokeStyle = L.dark; g.lineWidth = 2.5; for (const d of [-13, 13]) { g.beginPath(); g.arc(0, 0, k.r + d, 0, TAU); g.stroke(); } g.restore(); }
  for (const p of m.paths) for (const [w, col, al] of [[96, L.dark, 0.35], [78, L.path, 0.55], [46, L.path, 0.45]]) { g.globalAlpha = al; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(...p[p.length - 1]); g.stroke(); }
  for (const k of m.marks) if (k.kind === 'floor' && near(k, 10)) { const s = 38; for (let y = k.y - k.hh; y < k.y + k.hh - 4; y += s) for (let x = k.x - k.hw; x < k.x + k.hw - 4; x += s) { const r = rnd(x * 13 + y * 7919 + 9e5); r(); if (r() < 0.16) continue; g.globalAlpha = 0.55 + r() * 0.3; g.fillStyle = r() < 0.5 ? L.path : L.edge; g.beginPath(); g.roundRect(x + 2, y + 2, s - 4, s - 4, 5); g.fill(); g.globalAlpha = 0.16; g.fillStyle = '#fff'; g.fillRect(x + 5, y + 3, s - 12, 2.5); } }
  // small ground cover
  // short grass in drifts, with bare earth between: each drift leans one way and catches the light on its tips
  cells(74, 60, (x, y, r) => { if (r() < 0.3) return; const n = 9 + r() * 20, lean = (r() - 0.5) * 7, R = 18 + r() * 34, col = L.fleck[(r() * 3) | 0], pts = []; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7, h = 5 + r() * 8 * (1.2 - d / R), q = r(); if (!groundAt(m, px, py)) pts.push([px, py, h, lean + (q - 0.5) * 5]); }
    pts.sort((a, b) => a[1] - b[1]); for (const [lw, c2, al, k] of [[2.6, L.dark, 0.5, 0.9], [1.5, col, 0.62, 1]]) { g.globalAlpha = al; g.strokeStyle = c2; g.lineWidth = lw; g.beginPath(); for (const [px, py, h, b] of pts) { g.moveTo(px, py + (lw > 2 ? 1.5 : 0)); g.quadraticCurveTo(px, py - h * 0.6, px + b * k, py - h * k); } g.stroke(); } });
  cells(46, 12, (x, y, r) => { if (groundAt(m, x, y) || r() < 0.55) return; const s = 1.6 + r() * 4.2, a = r() * 3; g.globalAlpha = 0.45; g.fillStyle = '#0a0608'; g.beginPath(); g.ellipse(x + 1.2, y + 1.8, s * 1.1, s * 0.75, a, 0, TAU); g.fill(); g.globalAlpha = 0.6; g.fillStyle = L.path; g.beginPath(); g.ellipse(x, y, s, s * 0.68, a, 0, TAU); g.fill(); g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - s * 0.3, y - s * 0.25, s * 0.4, s * 0.2, a, 0, TAU); g.fill(); });
  cells(410, 260, (x, y, r) => { const q = 120 + r() * 130; g.globalCompositeOperation = 'soft-light'; blob(x, y, q, r() < 0.5 ? '#ffe2a8' : '#10081e', 0.55); g.globalCompositeOperation = 'source-over'; });
  cells(150, 24, (x, y, r) => { if (groundAt(m, x, y) || r() < 0.4) return; const col = { field: '#d8584a', stones: '#d6c8f0', mill: '#e0a24a', fen: '#e8e2b0' }[m.id]; for (let i = 0; i < 6; i++) { const a = r() * TAU, d = r() * 20; g.globalAlpha = 0.75; g.fillStyle = col; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.7 + r() * 1.3, 0, TAU); g.fill(); } });
  // water, drawn as one joined shape
  const wet = m.water.filter((s) => near(s, 20));
  if (wet.length) {
    const all = (pad, col, al = 1, dx = 0, dy = 0) => { g.globalAlpha = al; g.fillStyle = col; g.beginPath(); for (const s of wet) { g.moveTo(s.x + dx + s.r + pad, s.y + dy); g.arc(s.x + dx, s.y + dy, Math.max(1, s.r + pad), 0, TAU); } g.fill(); };
    all(11, L.bank, 0.75); all(3, L.shine, 0.55); all(0, L.water); all(-9, L.bank, 0.16); all(-26, L.bank, 0.2);
    g.save(); g.beginPath(); for (const s of wet) { g.moveTo(s.x + s.r - 5, s.y); g.arc(s.x, s.y, s.r - 5, 0, TAU); } g.clip(); g.strokeStyle = L.shine; g.lineWidth = 2;
    cells(58, 24, (x, y, r) => { g.globalAlpha = 0.16 + r() * 0.24; const l = 7 + r() * 14; g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x, y - 5, x + l, y); g.stroke(); });
    if (m.id === 'fen' || m.id === 'field') cells(120, 24, (x, y, r) => { if (r() < 0.45) return; for (let i = 0; i < 3; i++) { const px = x + r() * 40 - 20, py = y + r() * 30 - 15, q = 6 + r() * 6, a = r() * TAU; g.globalAlpha = 0.9; g.fillStyle = r() < 0.5 ? '#5c8a45' : '#4a7340'; g.beginPath(); g.moveTo(px, py); g.arc(px, py, q, a, a + 5.6); g.fill(); if (r() < 0.25) { g.fillStyle = '#f0c8d4'; g.beginPath(); g.arc(px, py, 3, 0, TAU); g.fill(); } } });
    g.restore();
  }
  for (const d of m.dry) if (near(d, 14)) { // planks
    const hor = d.hw > d.hh, len = hor ? d.hw : d.hh, wid = hor ? d.hh : d.hw; g.save(); g.translate(d.x, d.y); if (!hor) g.rotate(Math.PI / 2);
    g.globalAlpha = 0.4; g.fillStyle = '#0a0806'; g.fillRect(-len, -wid + 6, len * 2, wid * 2);
    const u0 = Math.max(-len, (hor ? X0 - d.x : Y0 - d.y) - 24), u1 = Math.min(len, (hor ? X0 - d.x : Y0 - d.y) + T + 24); g.globalAlpha = 1;
    for (let k = Math.floor((u0 + len) / 18); k * 18 - len < u1; k++) { const x = k * 18 - len, r = rnd(k * 97 + d.x * 3 + d.y); r(); const e = r() * 5; if (x + 16 > len) break; g.fillStyle = ['#7a5c3c', '#87684a', '#6b5136'][(r() * 3) | 0]; g.fillRect(x, -wid - e, 16, wid * 2 + e + r() * 5); g.fillStyle = 'rgba(255,235,200,.13)'; g.fillRect(x, -wid - e, 3, wid * 2 + e); }
    g.fillStyle = 'rgba(40,24,14,.55)'; g.fillRect(u0, -wid + 7, u1 - u0, 3); g.fillRect(u0, wid - 10, u1 - u0, 3); g.restore();
  }
  for (const s of m.grass) if (near(s, 16)) { g.globalAlpha = 0.6; g.fillStyle = L.dark; g.beginPath(); s.r ? g.arc(s.x, s.y + 4, s.r + 4, 0, TAU) : g.roundRect(s.x - s.hw - 4, s.y - s.hh, s.hw * 2 + 8, s.hh * 2 + 8, 22); g.fill(); }
  for (const f of m.fires) if (near(f, f.r * 2)) { blob(f.x, f.y, f.r * 1.5, '#120a08', 0.9); g.globalAlpha = 0.8; for (let i = 0; i < 18; i++) { const a = i * 0.35, R = f.r * 1.12; g.fillStyle = i % 2 ? '#6d625c' : '#857870'; g.beginPath(); g.ellipse(f.x + Math.cos(a) * R, f.y + Math.sin(a) * R, 5 + f.r * 0.06, 4 + f.r * 0.05, a, 0, TAU); g.fill(); } }
  g.globalAlpha = 1; return c;
}
export function drawGround(g, m, cam, vw, vh, dpr, rush) {
  const want = Math.min(1.5, Math.max(0.6, cam.s * dpr)); if (cur !== m || Math.abs(want - scale) > 0.12) { tiles.clear(); if (cur !== m) grassCv.clear(); cur = m; scale = want; }
  if (rush) for (const q of m.grass) if (!grassCv.has(q)) grassCv.set(q, tuft(m, q)); // while the screen is changing anyway
  stamp++; const i0 = Math.max(0, Math.floor((cam.x - vw / 2) / T)), i1 = Math.min(Math.ceil(m.W / T) - 1, Math.floor((cam.x + vw / 2) / T)), j0 = Math.max(0, Math.floor((cam.y - vh / 2) / T)), j1 = Math.min(Math.ceil(m.H / T) - 1, Math.floor((cam.y + vh / 2) / T));
  let made = 0; const get = (i, j) => { const k = j * 64 + i; let t = tiles.get(k); if (!t) { made++; t = { c: paint(m, i, j), n: 0 }; tiles.set(k, t); } t.n = stamp; return t.c; };
  g.save(); g.beginPath(); g.rect(0, 0, m.W, m.H); g.clip();
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = get(i, j); g.drawImage(c, i * T, j * T, c.width / scale, c.height / scale); }
  g.restore();
  // paint one tile ahead of the camera on quiet frames, so walking never hitches
  if (!made && !rush) out: for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) if (i >= 0 && j >= 0 && i * T < m.W && j * T < m.H && !tiles.has(j * 64 + i)) { get(i, j); break out; }
  if (tiles.size > KEEP) { let old = null, n = Infinity; for (const [k, t] of tiles) if (t.n < n) { n = t.n; old = k; } tiles.delete(old); }
}
// Tall growth stands above people. It thins out around you so you can see yourself.
function tuft(m, s) {
  const L = LOOK[m.id], ex = (s.r || s.hw) + 26, ey = (s.r || s.hh) + 34, q = Math.min(1.25, scale), c = mk(ex * 2 * q, ey * 2 * q), g = c.getContext('2d'), r = rnd((s.x * 31 + s.y * 17) | 0); g.scale(q, q); g.translate(ex, ey); g.lineCap = 'round';
  const list = []; const n = ((s.r ? 3.14 * s.r * s.r : 4 * s.hw * s.hh) / 74) | 0; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()); list.push(s.r ? [Math.cos(a) * d * s.r, Math.sin(a) * d * s.r] : [(r() * 2 - 1) * s.hw, (r() * 2 - 1) * s.hh]); }
  list.sort((a, b) => a[1] - b[1]);
  for (const [x, y] of list) { const h = 17 + r() * 11, b = (r() - 0.4) * 9, k = r(); g.strokeStyle = L.grass[0]; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + 6); g.quadraticCurveTo(x, y - h * 0.5, x + b, y - h); g.stroke(); g.strokeStyle = L.grass[k < 0.6 ? 1 : 2]; g.lineWidth = 1.7; g.stroke(); if (m.id !== 'mill') { g.strokeStyle = L.grass[2]; g.lineWidth = m.id === 'fen' ? 4.4 : 3.4; if (m.id === 'fen') g.strokeStyle = k < 0.3 ? '#8a5a34' : L.grass[1]; g.beginPath(); g.moveTo(x + b * 0.8, y - h * 0.8); g.lineTo(x + b * 1.05, y - h - 3); g.stroke(); } }
  c.ex = ex; c.ey = ey; return c;
}
export function drawGrass(g, m, me, inView, t, thin) {
  const inside = groundAt(m, me.x, me.y) & GRASS;
  for (const s of m.grass) {
    const ex = (s.r || s.hw) + 40; if (!inView(s.x, s.y, ex)) continue; let c = grassCv.get(s); if (!c) grassCv.set(s, (c = tuft(m, s)));
    const near = inside && Math.abs(me.x - s.x) < ex && Math.abs(me.y - s.y) < (s.r || s.hh) + 40; g.globalAlpha = near ? 0.55 : thin ? 0.78 : 0.94; g.drawImage(c, s.x - c.ex + Math.sin(t * 1.3 + s.x) * 1.6, s.y - c.ey, c.ex * 2, c.ey * 2);
  }
  g.globalAlpha = 1;
}
