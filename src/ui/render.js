// Canvas drawing. Costly gradients and sprites are painted once and reused.
import { CLOAKS, save } from './save.js';
import { MAPS } from '../rules/maps.js';
import { THEMES } from '../rules/cards.js';
import { TAU, angDiff } from '../rules/world.js';
let cv, g, W = 0, H = 0, dpr = 1, sprites = {}, ground = null, groundId = '', vig = null;
export const cam = { x: 0, y: 0, s: 1, shake: 0 };
const parts = [], nums = [], rings = [], zaps = [], MAXP = 340;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export function initRender(canvas) { cv = canvas; g = cv.getContext('2d', { alpha: false }); resize(); }
export function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.3e6 / (W * H))); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cam.s = Math.sqrt((W * H) / (Math.min(W, H) < 520 ? 500000 : 800000)); vig = null;
}
export const toWorld = (sx, sy) => ({ x: (sx - W / 2) / cam.s + cam.x, y: (sy - H / 2) / cam.s + cam.y });
export const viewSize = () => ({ w: W / cam.s, h: H / cam.s });
export function resetFx() { parts.length = nums.length = rings.length = zaps.length = 0; cam.shake = 0; }

// ------------------------------------------------------------------ sprites
const SS = 3;
function sprite(key, size, draw) { let s = sprites[key]; if (!s) { s = sprites[key] = mk(size * SS, size * SS); s.size = size; const c = s.getContext('2d'); c.scale(SS, SS); c.translate(size / 2, size / 2); c.lineCap = c.lineJoin = 'round'; draw(c); } return s; }
const put = (s, x, y, a = 0, k = 1) => { g.save(); g.translate(x, y); if (a) g.rotate(a); if (k !== 1) g.scale(k, k); g.drawImage(s, -s.size / 2, -s.size / 2, s.size, s.size); g.restore(); };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), q = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return `rgb(${q(n >> 16)},${q((n >> 8) & 255)},${q(n & 255)})`; };
const ball = (c, x, y, r, col, hi = 0.35, lo = -0.45) => { const gr = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gr.addColorStop(0, shade(col, hi)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, lo)); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const archerSprite = (i) => sprite('a' + i, 64, (c) => {
  const col = CLOAKS[i % CLOAKS.length].c;
  // cloak trails behind the archer (facing right)
  const gr = c.createLinearGradient(-28, 0, 14, 0); gr.addColorStop(0, shade(col, -0.62)); gr.addColorStop(1, shade(col, -0.08)); c.fillStyle = gr;
  c.beginPath(); c.moveTo(9, -14); c.bezierCurveTo(-4, -21, -20, -17, -27, -10); c.quadraticCurveTo(-23, -5, -28, 0); c.quadraticCurveTo(-23, 5, -27, 10); c.bezierCurveTo(-20, 17, -4, 21, 9, 14); c.quadraticCurveTo(15, 0, 9, -14); c.fill();
  c.strokeStyle = shade(col, -0.7); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4, -9); c.lineTo(-22, -6); c.moveTo(-4, 9); c.lineTo(-22, 6); c.stroke();
  // quiver
  c.save(); c.rotate(0.5); c.fillStyle = '#4a2c1c'; c.beginPath(); c.roundRect(-20, -6, 13, 7, 3); c.fill(); c.strokeStyle = '#e8dcc0'; c.lineWidth = 1.4; for (const y of [-4.5, -2.5, -0.5]) { c.beginPath(); c.moveTo(-20, y); c.lineTo(-25, y - 0.6); c.stroke(); } c.restore();
  ball(c, 1, 0, 11, col, 0.32, -0.4);
  c.fillStyle = '#1a0f12'; c.beginPath(); c.ellipse(6, 0, 4.6, 6.8, 0, 0, TAU); c.fill(); c.fillStyle = '#e8b78e'; c.beginPath(); c.ellipse(7.2, 0, 2.7, 4.4, 0, 0, TAU); c.fill();
});
const straw = (c, r, n, col = '#c79a4b') => { c.strokeStyle = shade(col, -0.35); c.lineWidth = 2.4; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (i % 3) * 0.12, l = r * (1.02 + (i % 4) * 0.07); c.beginPath(); c.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); } };
const hay = (c, r) => MOB.hay_(c, r);
const MOB = {
  dummy: (c, r) => { straw(c, r, 20); ball(c, 0, 0, r * 0.88, '#d3ab5c'); c.lineWidth = 2; for (const [k, q] of [[0.6, '#a5343a'], [0.32, '#efe2c4']]) { c.fillStyle = q; c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.fill(); } c.fillStyle = '#a5343a'; c.beginPath(); c.arc(0, 0, r * 0.12, 0, TAU); c.fill(); },
  straw: (c, r) => { straw(c, r, 18); c.strokeStyle = '#8a6330'; c.lineWidth = 5; c.beginPath(); c.moveTo(r * 0.3, -r * 1.05); c.lineTo(r * 0.3, r * 1.05); c.stroke(); ball(c, 0, 0, r * 0.8, '#cda257'); c.fillStyle = '#2a1510'; for (const y of [-5, 5]) { c.beginPath(); c.ellipse(r * 0.42, y, 2, 3, 0, 0, TAU); c.fill(); } c.strokeStyle = '#2a1510'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(r * 0.68, -4); c.lineTo(r * 0.68, 4); c.stroke(); },
  crow: (c, r) => { c.fillStyle = '#17121c'; c.beginPath(); c.moveTo(r, 0); c.quadraticCurveTo(0, -r * 0.5, -r * 0.5, -r * 1.9); c.quadraticCurveTo(-r * 0.9, -r * 0.6, -r * 1.3, 0); c.quadraticCurveTo(-r * 0.9, r * 0.6, -r * 0.5, r * 1.9); c.quadraticCurveTo(0, r * 0.5, r, 0); c.fill(); c.strokeStyle = '#6d5a80'; c.lineWidth = 1.4; c.stroke(); c.fillStyle = '#e8a33d'; c.beginPath(); c.moveTo(r * 0.8, -3); c.lineTo(r * 1.45, 0); c.lineTo(r * 0.8, 3); c.fill(); c.fillStyle = '#ff5748'; for (const y of [-3, 3]) { c.beginPath(); c.arc(r * 0.45, y, 1.4, 0, TAU); c.fill(); } },
  needle: (c, r) => { straw(c, r * 0.8, 14); ball(c, -2, 0, r * 0.86, '#6b4a78'); ball(c, 0, 0, r * 0.52, '#caa25a'); c.strokeStyle = '#3a2430'; c.lineWidth = 2; c.beginPath(); c.ellipse(-1, 0, r * 0.62, r * 0.66, 0, 0, TAU); c.stroke(); c.strokeStyle = '#d9d2c8'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(4, 6); c.lineTo(r * 1.35, 4); c.stroke(); },
  roller: (c, r) => { ball(c, 0, 0, r, '#e6d8b8', 0.3, -0.35); for (const [k, q] of [[0.82, '#b03039'], [0.6, '#e9dcc0'], [0.4, '#b03039'], [0.18, '#f0c659']]) { c.fillStyle = q; c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.fill(); } c.strokeStyle = '#4a2218'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r - 1, 0, TAU); c.stroke(); },
  lantern: (c, r) => { const gr = c.createRadialGradient(0, 0, 1, 0, 0, r * 2); gr.addColorStop(0, 'rgba(255,190,90,.7)'); gr.addColorStop(1, 'rgba(255,110,40,0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, r * 2, 0, TAU); c.fill(); ball(c, 0, 0, r * 0.9, '#e07a2e', 0.6, -0.4); c.strokeStyle = '#3a1c14'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, r * 0.95, 0, TAU); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke(); },
  bale: (c, r) => { hay(c, r); c.strokeStyle = '#9c2f38'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, r * 0.8, 0, TAU); c.stroke(); c.fillStyle = '#1c0d10'; for (const y of [-r * 0.3, r * 0.3]) { c.beginPath(); c.ellipse(r * 0.45, y, 5, 7, 0, 0, TAU); c.fill(); } c.fillStyle = '#ff6a3a'; for (const y of [-r * 0.3, r * 0.3]) { c.beginPath(); c.arc(r * 0.48, y, 2.4, 0, TAU); c.fill(); } },
  hay_: (c, r) => { straw(c, r * 0.98, 30, '#b98d42'); ball(c, 0, 0, r, '#c59a4c', 0.22, -0.4); c.strokeStyle = 'rgba(92,58,22,.75)'; c.lineWidth = 2; c.beginPath(); for (let a = 0; a < 17; a += 0.2) { const q = (a / 17) * r * 0.86; c[a ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.stroke(); },
  shield: (c, r) => { straw(c, r * 0.8, 14); ball(c, -3, 0, r * 0.8, '#b48a48'); c.fillStyle = '#6e4522'; c.beginPath(); c.ellipse(r * 0.75, 0, 6, r * 1.12, 0, 0, TAU); c.fill(); c.strokeStyle = '#c08c4c'; c.lineWidth = 1.6; for (let y = -r; y <= r; y += 6) { c.beginPath(); c.moveTo(r * 0.75 - 4, y); c.lineTo(r * 0.75 + 4, y + 4); c.stroke(); } },
  bell: (c, r) => { straw(c, r * 0.9, 14); ball(c, -2, 0, r * 0.86, '#8c5a3a'); ball(c, 5, 0, r * 0.55, '#e0b64c', 0.55, -0.45); c.fillStyle = '#5a3a14'; c.beginPath(); c.arc(9, 0, 3, 0, TAU); c.fill(); },
  bullseye: (c, r) => { straw(c, r, 40); MOB.roller(c, r * 0.96); c.fillStyle = '#1c0d10'; for (const y of [-r * 0.3, r * 0.3]) { c.beginPath(); c.ellipse(r * 0.5, y, 5, 8, 0, 0, TAU); c.fill(); } c.fillStyle = '#ff6a3a'; for (const y of [-r * 0.3, r * 0.3]) { c.beginPath(); c.arc(r * 0.53, y, 2.6, 0, TAU); c.fill(); } },
  crowmother: (c, r) => { c.save(); c.scale(1.05, 0.85); MOB.crow(c, r); c.restore(); c.strokeStyle = '#8f6cae'; c.lineWidth = 2; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-r * 0.3, s * r * (0.4 + i * 0.22)); c.lineTo(-r * (1 - i * 0.07), s * r * (0.45 + i * 0.24)); c.stroke(); } },
  king: (c, r) => { straw(c, r, 44, '#a97c3a'); ball(c, 0, 0, r * 0.94, '#8e6330', 0.25, -0.5); c.strokeStyle = 'rgba(58,32,14,.8)'; c.lineWidth = 3; for (let k = -3; k <= 3; k++) { c.beginPath(); c.ellipse(0, 0, r * 0.9, Math.abs(k) * r * 0.28 + 1, k > 0 ? 0.6 : -0.6, 0, TAU); c.stroke(); } c.fillStyle = '#f0c659'; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; c.beginPath(); c.moveTo(Math.cos(a - 0.16) * r * 0.5, Math.sin(a - 0.16) * r * 0.5); c.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82); c.lineTo(Math.cos(a + 0.16) * r * 0.5, Math.sin(a + 0.16) * r * 0.5); c.fill(); } ball(c, 0, 0, r * 0.5, '#7a4f26'); c.fillStyle = '#ff5b2e'; for (const y of [-r * 0.18, r * 0.18]) { c.beginPath(); c.ellipse(r * 0.26, y, 7, 5, y > 0 ? -0.4 : 0.4, 0, TAU); c.fill(); } },
};
const shadowS = () => sprite('sh', 64, (c) => { const gr = c.createRadialGradient(0, 0, 4, 0, 0, 30); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(-32, -32, 64, 64); });
const glowS = (col) => sprite('g' + col, 64, (c) => { const gr = c.createRadialGradient(0, 0, 1, 0, 0, 31); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(-32, -32, 64, 64); });

function makeGround(id) {
  groundId = id; const S = 640, c = mk(S, S), x = c.getContext('2d'), [a, b] = MAPS[id].tint; let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.fillStyle = a; x.fillRect(0, 0, S, S);
  const wrap = (px, py, R, f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (px + ox > -R && px + ox < S + R && py + oy > -R && py + oy < S + R) f(px + ox, py + oy); };
  for (let i = 0; i < 26; i++) { const px = r() * S, py = r() * S, R = 50 + r() * 110; wrap(px, py, R, (X, Y) => { const gr = x.createRadialGradient(X, Y, 0, X, Y, R); gr.addColorStop(0, b); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.5; x.fillStyle = gr; x.fillRect(X - R, Y - R, 2 * R, 2 * R); }); }
  x.lineCap = 'round';
  for (let i = 0; i < 420; i++) { const px = r() * S, py = r() * S, l = 4 + r() * 9, d = r() * 0.8 - 0.4; x.globalAlpha = 0.16 + r() * 0.2; x.strokeStyle = r() < 0.75 ? shade(b, 0.14) : '#8d5a38'; x.lineWidth = 1.4; wrap(px, py, 12, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.lineTo(X + d * l, Y - l); x.stroke(); }); }
  if (id !== 'field') for (let i = 0; i < 50; i++) { const px = r() * S, py = r() * S, q = 2 + r() * 5; x.globalAlpha = 0.25; x.fillStyle = shade(b, 0.2); wrap(px, py, 8, (X, Y) => { x.beginPath(); x.ellipse(X, Y, q, q * 0.7, r(), 0, TAU); x.fill(); }); }
  x.globalAlpha = 1; ground = c; ground.pat = null;
}
function obstacle(o, id) {
  if (o.r) {
    const R = o.r, key = `o${id}${R | 0}`; const s = sprite(key, R * 2.7, (c) => {
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(5, 8, R * 1.08, R * 1.04, 0, 0, TAU); c.fill();
      if (id === 'field') hay(c, R); else { ball(c, 0, 0, R, id === 'mill' ? '#6d5146' : '#71666e', 0.28, -0.55); c.strokeStyle = 'rgba(20,10,14,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-R * 0.5, -R * 0.2); c.lineTo(-R * 0.1, R * 0.1); c.lineTo(R * 0.1, R * 0.55); c.moveTo(R * 0.2, -R * 0.6); c.lineTo(R * 0.4, -R * 0.15); c.stroke(); c.fillStyle = 'rgba(120,140,80,.25)'; c.beginPath(); c.ellipse(-R * 0.35, R * 0.4, R * 0.35, R * 0.22, 0.5, 0, TAU); c.fill(); }
    });
    put(s, o.x, o.y);
  } else {
    const w = o.hw * 2, h = o.hh * 2, key = `b${id}${w | 0}x${h | 0}`, m = Math.max(w, h) + 30;
    const s = sprite(key, m, (c) => {
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(-o.hw + 4, -o.hh + 7, w, h, 9); c.fill(); const gr = c.createLinearGradient(0, -o.hh, 0, o.hh), col = id === 'field' ? '#7a4d2c' : id === 'mill' ? '#7b5a4a' : '#6b6068'; gr.addColorStop(0, shade(col, 0.22)); gr.addColorStop(1, shade(col, -0.4)); c.fillStyle = gr; c.beginPath(); c.roundRect(-o.hw, -o.hh, w, h, 9); c.fill();
      c.strokeStyle = 'rgba(20,8,8,.45)'; c.lineWidth = 1.6; const hor = w > h, n = Math.round(Math.max(w, h) / 30); for (let i = 1; i < n; i++) { const p = -Math.max(o.hw, o.hh) + i * 30 + (i % 2) * 4; c.beginPath(); if (hor) { c.moveTo(p, -o.hh + 3); c.lineTo(p, o.hh - 3); } else { c.moveTo(-o.hw + 3, p); c.lineTo(o.hw - 3, p); } c.stroke(); }
    });
    put(s, o.x, o.y);
  }
}

// ------------------------------------------------------------------ effects
export function puff(x, y, n, col, sp = 120, life = 0.4, size = 3) { for (let i = 0; i < n && parts.length < MAXP; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life * (0.6 + Math.random() * 0.6), l: life, col, s: size * (0.6 + Math.random() * 0.8) }); } }
export function ringFx(x, y, r, col, t = 0.3, fill = 0) { if (rings.length < 70) rings.push({ x, y, r, col, t, l: t, fill }); }
export function zapFx(e) { if (zaps.length < 46) { const p = []; const n = 6, dx = e.x1 - e.x0, dy = e.y1 - e.y0, L = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const j = i && i < n ? (Math.random() - 0.5) * L * 0.16 : 0; p.push(e.x0 + (dx * i) / n - (dy / L) * j, e.y0 + (dy * i) / n + (dx / L) * j); } zaps.push({ p, t: 0.14 }); } }
export function numFx(u, d, crit, mine) {
  for (const n of nums) if (n.u === u && n.t > 0.35 && n.mine === mine) { n.d += d; n.t = Math.max(n.t, 0.55); n.crit ||= crit; return; } // stack hits on one target into one number
  if (nums.length < 40) nums.push({ u, x: u.x, y: u.y - u.r - 6, d, crit, mine, t: 0.7 });
}
export const inView = (x, y, m = 60) => Math.abs(x - cam.x) < W / cam.s / 2 + m && Math.abs(y - cam.y) < H / cam.s / 2 + m;

// ------------------------------------------------------------------ frame
export function draw(w, me, al, dt, o) {
  const lx = (u) => u.px + (u.x - u.px) * al, ly = (u) => u.py + (u.y - u.py) * al;
  const f = o.follow || me; let tx = lx(f), ty = ly(f);
  if (o.look) { tx += Math.cos(me.ang) * 46; ty += Math.sin(me.ang) * 46; }
  const vw = W / cam.s, vh = H / cam.s, m = w.map, pad = 90, cl = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
  tx = cl(tx, vw / 2 - pad, m.W - vw / 2 + pad); ty = cl(ty, vh / 2 - pad, m.H - vh / 2 + pad);
  if (o.snap) { cam.x = tx; cam.y = ty; } else { const k = 1 - Math.exp(-dt * 11); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; }
  cam.shake *= Math.exp(-dt * 9); const sh = save.set.shake ? cam.shake : 0;
  if (groundId !== m.id) makeGround(m.id);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#120a0c'; g.fillRect(0, 0, W, H);
  g.translate(W / 2 + (Math.random() - 0.5) * sh, H / 2 + (Math.random() - 0.5) * sh); g.scale(cam.s, cam.s); g.translate(-cam.x, -cam.y);
  g.lineCap = g.lineJoin = 'round';
  const x0 = Math.max(0, cam.x - vw / 2 - 20), y0 = Math.max(0, cam.y - vh / 2 - 20), x1 = Math.min(m.W, cam.x + vw / 2 + 20), y1 = Math.min(m.H, cam.y + vh / 2 + 20);
  ground.pat ||= g.createPattern(ground, 'repeat'); g.fillStyle = ground.pat; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.strokeStyle = '#5b2a22'; g.lineWidth = 16; g.beginPath(); g.roundRect(-8, -8, m.W + 16, m.H + 16, 16); g.stroke(); g.strokeStyle = '#8a4a34'; g.lineWidth = 3; g.stroke();

  for (const z of w.zones) if (inView(z.x, z.y)) { g.globalAlpha = Math.min(0.75, z.t); put(glowS('rgba(255,104,40,.9)'), z.x, z.y, 0, z.r / 24); if (Math.random() < 0.2) puff(z.x + (Math.random() - 0.5) * z.r, z.y + (Math.random() - 0.5) * z.r, 1, '#ffb05c', 30, 0.5, 2.4); } g.globalAlpha = 1;
  for (const t of w.traps) if (inView(t.x, t.y)) { g.strokeStyle = t.own === me ? '#c9b98a' : '#d84a42'; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.moveTo(t.x + Math.cos(a) * 4, t.y + Math.sin(a) * 4); g.lineTo(t.x + Math.cos(a + 0.4) * 13, t.y + Math.sin(a + 0.4) * 13); } g.stroke(); }
  for (const a of w.archers) for (const k of a.sticks) if (inView(k.x, k.y)) { g.strokeStyle = a === me ? 'rgba(232,214,170,.75)' : 'rgba(216,90,80,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(k.x - Math.cos(k.ang) * 15, k.y - Math.sin(k.ang) * 15); g.stroke(); }
  for (const q of w.quivers) if (inView(q.x, q.y)) { const b = Math.sin(w.t * 4) * 2; put(glowS('rgba(240,198,89,.7)'), q.x, q.y, 0, 1.2 + b * 0.05); g.fillStyle = '#7a4524'; g.beginPath(); g.roundRect(q.x - 7, q.y - 9 + b, 14, 22, 5); g.fill(); g.strokeStyle = '#f0dcae'; g.lineWidth = 2; g.beginPath(); for (const d of [-4, 0, 4]) { g.moveTo(q.x + d, q.y - 8 + b); g.lineTo(q.x + d * 1.4, q.y - 17 + b); } g.stroke(); }
  if (w.tele) for (const z of w.tele) { const p = 1 - z.t / z.t0; if (z.r) { g.fillStyle = 'rgba(230,60,50,.16)'; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill(); g.fillStyle = 'rgba(240,70,50,.3)'; g.beginPath(); g.arc(z.x, z.y, z.r * p, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,110,90,.85)'; g.lineWidth = 2; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); } else { g.save(); g.translate(z.x, z.y); g.rotate(z.ang); g.fillStyle = 'rgba(230,60,50,.14)'; g.fillRect(0, -z.w, z.len, z.w * 2); g.fillStyle = 'rgba(240,70,50,.26)'; g.fillRect(0, -z.w, z.len * p, z.w * 2); g.restore(); } }
  for (const ob of m.obs) if (inView(ob.x, ob.y, 200)) obstacle(ob, m.id);
  for (const s of w.stands) if (inView(s.x, s.y)) { g.strokeStyle = '#8a6236'; g.lineWidth = 4; g.beginPath(); for (const a of [0.5, 2.6, 4.7]) { g.moveTo(s.x, s.y); g.lineTo(s.x + Math.cos(a) * 14, s.y + Math.sin(a) * 14); } g.stroke(); bow(s.x, s.y, s.ang, 13, 1 - s.cd, s.own === me ? '#e8c88a' : '#e0685a'); }

  // ---- units, ground first then fliers
  const seen = w.units.filter((u) => u.alive && inView(u.x, u.y, 110));
  for (const pass of [0, 1]) for (const u of seen) {
    if (!!u.flies !== !!pass) continue; const x = lx(u), y = ly(u);
    if (u.flies) { g.globalAlpha = 0.5; put(shadowS(), x + 12, y + 24, 0, u.r / 17); g.globalAlpha = 1; } else put(shadowS(), x + 3, y + 6, 0, (u.r * 1.35) / 24);
    if (u.kind === 'archer' || u.kind === 'decoy') drawArcher(w, u, me, x, y);
    else {
      const key = u.kind === 'dummy' ? 'dummy' : u.mob; let a = u.kind === 'dummy' ? 0 : u.shieldAng ?? u.ang, k = 1, r = u.r;
      if (key === 'roller' || key === 'bullseye') { k = u.st8 === 2 ? 1 + Math.sin(w.t * 40) * 0.03 : 1; }
      if (key === 'crow' || key === 'crowmother') k = 1 + Math.sin(w.t * 13 + u.seed) * 0.07;
      if (key === 'lantern' && u.st8 === 1) k = 1.1 + Math.sin(w.t * 45) * 0.14;
      if (key === 'straw' || key === 'shield' || key === 'needle') a += Math.sin(w.t * 9 + u.seed * 5) * 0.1;
      put(sprite(key + r, r * 4.4, (c) => MOB[key](c, r)), x, y, a, k);
      if (key === 'needle') bow(x, y, u.ang, 15, u.st8 === 1 ? 1 - u.stT / 0.55 : 0, '#e0685a');
      if (u.haste > 0) { g.strokeStyle = 'rgba(240,198,89,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, u.r + 5, 0, TAU); g.stroke(); }
      if (u.hp < u.maxHp && !u.boss) bar(x, y - u.r - 9, Math.max(26, u.r * 1.5), u.hp / u.maxHp, '#d8a54a');
    }
    if (u.chill > 0 || u.frozen > 0) { g.globalAlpha = u.frozen > 0 ? 0.75 : 0.1 + u.chill * 0.045; g.fillStyle = '#a8dcff'; g.beginPath(); g.arc(x, y, u.r + (u.frozen > 0 ? 6 : 2), 0, TAU); g.fill(); g.globalAlpha = 1; }
    if (u.burn > 1 && Math.random() < 0.35) puff(x + (Math.random() - 0.5) * u.r, y + (Math.random() - 0.5) * u.r, 1, Math.random() < 0.5 ? '#ff8a3c' : '#ffd07a', 40, 0.45, 3.4);
    if (u.flash > 0) { g.globalAlpha = Math.min(0.6, u.flash * 7); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, u.r * 0.95, 0, TAU); g.fill(); g.globalAlpha = 1; }
  }
  arrows(w, me, al);
  for (const a of w.archers) if (a.alive && a.orb.length) for (const k of a.orb) if (k.x !== undefined && inView(k.x, k.y)) shaft(k.x, k.y, k.an + Math.PI / 2, 13, a === me ? '#ffe2a0' : '#ff6a58', 2.2);
  fx(dt);
  if (w.storm) stormEdge(w, vw, vh);
  if (o.aimLine && me.alive) { const R = me.s.range, a = me.ang, x = lx(me), y = ly(me); g.strokeStyle = 'rgba(255,230,190,.17)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!vig) { vig = mk(W / 4, H / 4); const c = vig.getContext('2d'), q = c.createRadialGradient(vig.width / 2, vig.height / 2, Math.min(vig.width, vig.height) * 0.35, vig.width / 2, vig.height / 2, Math.hypot(vig.width, vig.height) * 0.56); q.addColorStop(0, 'rgba(10,2,4,0)'); q.addColorStop(1, 'rgba(10,2,4,.62)'); c.fillStyle = q; c.fillRect(0, 0, vig.width, vig.height); }
  g.drawImage(vig, 0, 0, W, H);
  const lowHp = me.alive ? Math.max(0, 0.35 - me.hp / me.maxHp) * 1.1 : 0, hurtA = me.alive ? Math.max(0, 0.22 - me.hurtT) * 1.2 : 0;
  if (lowHp + hurtA > 0.01) { g.globalAlpha = Math.min(0.5, lowHp + hurtA); g.fillStyle = '#c0202c'; const b = Math.min(W, H) * 0.05; g.fillRect(0, 0, W, b); g.fillRect(0, H - b, W, b); g.fillRect(0, b, b, H - 2 * b); g.fillRect(W - b, b, b, H - 2 * b); g.globalAlpha = 1; }
  if (w.storm) minimap(w, me, o.mapBottom || 14);
}
const bar = (x, y, w, f, col) => { g.fillStyle = 'rgba(10,4,6,.7)'; g.beginPath(); g.roundRect(x - w / 2 - 1, y - 1, w + 2, 6, 3); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y, Math.max(2, w * Math.max(0, f)), 4, 2); g.fill(); };
function bow(x, y, a, R, pull, col) {
  pull = Math.max(0, Math.min(1, pull)); g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#2a1410'; g.lineWidth = 4.6; const bx = R + 4, by = R * (1.05 - pull * 0.12), tip = R * 0.45 - pull * 3;
  g.beginPath(); g.moveTo(tip, -by); g.quadraticCurveTo(bx + 5, 0, tip, by); g.stroke(); g.strokeStyle = col; g.lineWidth = 2.6; g.stroke();
  g.strokeStyle = 'rgba(245,235,220,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(tip, -by); g.lineTo(tip - pull * R * 0.75, 0); g.lineTo(tip, by); g.stroke();
  if (pull > 0.05) { g.strokeStyle = '#efe0bd'; g.lineWidth = 2; g.beginPath(); g.moveTo(tip - pull * R * 0.75, 0); g.lineTo(bx + 6 - pull * 3, 0); g.stroke(); } g.restore();
}
function drawArcher(w, a, me, x, y) {
  const mine = a === me || a.own === me, k = a.r / 17; if (a.hidden > 0) g.globalAlpha = mine ? 0.45 : 0.07;
  if (a.dashT > 0) { g.globalAlpha *= 0.35; for (const q of [0.5, 1]) put(archerSprite(a.cloak), x - Math.cos(a.dashA) * 26 * q, y - Math.sin(a.dashA) * 26 * q, a.ang, k); g.globalAlpha = a.hidden > 0 ? 0.45 : 1; }
  if (mine && a.kind !== 'decoy') { g.strokeStyle = 'rgba(255,226,170,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, a.r + 7, 0, TAU); g.stroke(); }
  put(archerSprite(a.cloak), x, y, a.ang, k);
  bow(x, y, a.ang, 16 * k, a.draw || 0, mine ? '#e8c88a' : '#d9756a');
  if (a.kind === 'decoy') { g.globalAlpha = 0.5; put(sprite('dc', 50, (c) => straw(c, 16, 16)), x, y); g.globalAlpha = 1; bar(x, y - a.r - 12, 30, a.hp / a.maxHp, '#c9b98a'); return; }
  if (a.shell) { g.strokeStyle = 'rgba(170,220,255,.85)'; g.lineWidth = 2.5; g.fillStyle = 'rgba(150,210,255,.13)'; g.beginPath(); for (let i = 0; i <= 6; i++) { const q = (i / 6) * TAU + w.t * 0.3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * (a.r + 10), y + Math.sin(q) * (a.r + 10)); } g.fill(); g.stroke(); }
  if (mine) {
    if (a.draw > 0.02) { g.strokeStyle = 'rgba(20,8,8,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, a.r + 13, a.ang - 0.75, a.ang + 0.75); g.stroke(); g.strokeStyle = a.stepT > 0 ? '#c9a6ff' : '#ffd98c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, a.r + 13, a.ang - 0.75, a.ang - 0.75 + 1.5 * Math.min(1, a.draw)); g.stroke(); }
    const n = a.s.dashes; for (let i = 0; i < n; i++) { const px = x + (i - (n - 1) / 2) * 12, py = y + a.r + 15, full = i < a.dashes, p = full ? 1 : i === a.dashes ? 1 - Math.max(0, a.dashCd) / a.s.dashCd : 0; g.fillStyle = 'rgba(20,8,8,.7)'; g.beginPath(); g.roundRect(px - 5, py, 10, 4, 2); g.fill(); g.fillStyle = full ? '#f3e2c2' : '#8a6a5c'; g.beginPath(); g.roundRect(px - 5, py, Math.max(1, 10 * p), 4, 2); g.fill(); }
  } else if (a.hidden <= 0) {
    bar(x, y - a.r - 14, 38, a.hp / a.maxHp, '#d8484a'); g.font = '600 11px "Segoe UI",system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(10,4,6,.6)'; g.fillText(`${a.name}  ${a.lvl}`, x + 1, y - a.r - 18); g.fillStyle = '#f0dcd0'; g.fillText(`${a.name}  ${a.lvl}`, x, y - a.r - 19);
  }
  g.globalAlpha = 1;
}
const shaft = (x, y, a, L, col, w) => { const c = Math.cos(a), s = Math.sin(a); g.strokeStyle = 'rgba(16,5,6,.7)'; g.lineWidth = w + 2; g.beginPath(); g.moveTo(x - c * L, y - s * L); g.lineTo(x + c * 3, y + s * 3); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
// The arrow's trail shows what it carries.
export function trailColor(c) { let r = 0, gg = 0, b = 0, n = 0; for (const [k, id] of [['burn', 'ember'], ['blast', 'ember'], ['chill', 'frost'], ['spark', 'storm'], ['thunder', 'storm'], ['split', 'splinter'], ['ghost', 'flight']]) if (c[k]) { const v = parseInt(THEMES[id].color.slice(1), 16), q = c[k]; r += (v >> 16) * q; gg += ((v >> 8) & 255) * q; b += (v & 255) * q; n += q; } return n ? `rgb(${(r / n) | 0},${(gg / n) | 0},${(b / n) | 0})` : '#d9b98c'; }
let tc = '#d9b98c', tcN = -1;
function arrows(w, me, al) {
  if (tcN !== me.order.length) { tcN = me.order.length; tc = trailColor(me.c); }
  const mine = [], bad = []; for (const a of w.arrows) if (inView(a.x, a.y, 40)) (a.team === me.team ? mine : bad).push(a);
  const busy = Math.min(1, 46 / Math.max(46, mine.length)); // fade your own arrows as the screen fills, never the dangerous ones
  const batch = (list, trail, col, head, alpha, scale) => {
    if (!list.length) return;
    for (const pass of [0, 1, 2]) for (const gen of [0, 1]) {
      g.beginPath(); let any = false, rw = 0, n = 0;
      for (const a of list) {
        if ((a.gen > 0) !== !!gen) continue; any = true; rw += a.r; n++; const x = a.px + (a.x - a.px) * al, y = a.py + (a.y - a.py) * al, v = Math.hypot(a.vx, a.vy) || 1, c = a.vx / v, s = a.vy / v, L = (gen ? 11 : 17) * (0.7 + a.r * 0.06) * scale;
        if (pass === 0) { const T = L + Math.min(50, v * 0.045, a.age * v); g.moveTo(x - c * L, y - s * L); g.lineTo(x - c * T, y - s * T); }
        else if (pass === 1) { g.moveTo(x - c * L, y - s * L); g.lineTo(x, y); }
        else { const h = 3 + a.r * 0.75; g.moveTo(x + c * h, y + s * h); g.lineTo(x - c * h * 0.7 - s * h * 0.62, y - s * h * 0.7 + c * h * 0.62); g.lineTo(x - c * h * 0.7 + s * h * 0.62, y - s * h * 0.7 - c * h * 0.62); g.closePath(); }
      }
      if (!any) continue; const avg = rw / n;
      if (pass === 0) { g.globalAlpha = alpha * 0.32; g.strokeStyle = trail; g.lineWidth = Math.min(9, avg * (gen ? 0.8 : 1)); g.stroke(); }
      else if (pass === 1) { g.globalAlpha = alpha * (gen ? 0.8 : 1); g.strokeStyle = col; g.lineWidth = Math.max(1.8, avg * 0.45); g.stroke(); }
      else { g.globalAlpha = alpha * (gen ? 0.85 : 1); g.fillStyle = head; g.fill(); }
    }
    g.globalAlpha = 1;
  };
  batch(mine, tc, '#e9d3a4', '#fff3d6', 0.35 + 0.65 * busy, 1);
  if (bad.length) { g.globalAlpha = 0.5; g.fillStyle = '#1c0508'; g.beginPath(); for (const a of bad) { const x = a.px + (a.x - a.px) * al, y = a.py + (a.y - a.py) * al; g.moveTo(x + a.r + 5, y); g.arc(x, y, a.r + 5, 0, TAU); } g.fill(); g.globalAlpha = 1; batch(bad, '#ff3b30', '#ff8a70', '#ff4a3a', 1, 1); }
}
function fx(dt) {
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t -= dt; if (r.t <= 0) { rings.splice(i, 1); continue; } const p = 1 - r.t / r.l, R = r.r * (0.35 + 0.65 * Math.sqrt(p)); g.globalAlpha = (1 - p) * 0.8; if (r.fill) { g.fillStyle = r.col; g.globalAlpha = (1 - p) * r.fill; g.beginPath(); g.arc(r.x, r.y, R, 0, TAU); g.fill(); g.globalAlpha = (1 - p) * 0.6; } g.strokeStyle = r.col; g.lineWidth = 3 * (1 - p) + 1; g.beginPath(); g.arc(r.x, r.y, R, 0, TAU); g.stroke(); }
  for (let i = zaps.length - 1; i >= 0; i--) { const z = zaps[i]; z.t -= dt; if (z.t <= 0) { zaps.splice(i, 1); continue; } g.globalAlpha = Math.min(1, z.t * 9); g.beginPath(); for (let k = 0; k < z.p.length; k += 2) g[k ? 'lineTo' : 'moveTo'](z.p[k], z.p[k + 1]); g.strokeStyle = 'rgba(180,130,255,.6)'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#f4ecff'; g.lineWidth = 2; g.stroke(); }
  g.globalAlpha = 1;
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; g.globalAlpha = Math.min(1, (p.t / p.l) * 1.3); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.s * Math.min(1, p.t / p.l + 0.3), 0, TAU); g.fill(); }
  g.globalAlpha = 1; g.textAlign = 'center';
  for (let i = nums.length - 1; i >= 0; i--) { const n = nums[i]; n.t -= dt; if (n.t <= 0) { nums.splice(i, 1); continue; } n.y -= 34 * dt; const s = Math.min(30, (n.mine ? 13 : 15) + Math.log10(Math.max(1, n.d)) * 3 + (n.crit ? 4 : 0)), tx = n.d < 1 ? '1' : n.d >= 10000 ? (n.d / 1000).toFixed(1) + 'k' : Math.round(n.d) + ''; g.globalAlpha = Math.min(1, n.t * 3); g.font = `700 ${s}px "Segoe UI",system-ui,sans-serif`; g.fillStyle = 'rgba(16,4,6,.75)'; g.fillText(tx, n.x + 1.5, n.y + 1.5); g.fillStyle = n.mine ? (n.crit ? '#ffd35c' : '#fff0dc') : '#ff7a6a'; g.fillText(tx, n.x, n.y); }
  g.globalAlpha = 1;
}
function stormEdge(w, vw, vh) {
  const s = w.storm, far = Math.hypot(Math.abs(cam.x - s.x) + vw / 2, Math.abs(cam.y - s.y) + vh / 2); if (far < s.r) return;
  const a = cam.x - vw / 2 - 30, b = cam.y - vh / 2 - 30;
  g.fillStyle = 'rgba(96,14,24,.42)'; g.beginPath(); g.rect(a, b, vw + 60, vh + 60); g.arc(s.x, s.y, Math.max(0, s.r), 0, TAU, true); g.fill('evenodd');
  g.strokeStyle = 'rgba(255,92,74,.85)'; g.lineWidth = 4; g.beginPath(); g.arc(s.x, s.y, Math.max(0, s.r), 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(255,176,150,.5)'; g.lineWidth = 2; g.beginPath(); // the storm itself: raining arrows
  for (let i = 0; i < 90; i++) { const cx = Math.floor((cam.x - vw / 2) / 90), cy = Math.floor((cam.y - vh / 2) / 90), nx = Math.ceil(vw / 90) + 1, ix = cx + (i % nx), iy = cy + Math.floor(i / nx), h = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5, q = h - Math.floor(h), p = (w.t * 1.7 + q) % 1, x = (ix + q) * 90, y = (iy + ((q * 7) % 1)) * 90; if ((x - s.x) ** 2 + (y - s.y) ** 2 < s.r * s.r) continue; const up = (1 - p) * 130; g.moveTo(x + up * 0.3, y - up); g.lineTo(x + up * 0.3 + 5, y - up - 18); } g.stroke();
}
function minimap(w, me, bottom) {
  const S = Math.min(W, H) < 520 ? 84 : 132, x = W - S - 14, y = H - S - bottom, k = S / w.map.W; g.save(); g.fillStyle = 'rgba(18,7,10,.72)'; g.strokeStyle = 'rgba(190,90,80,.5)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y, S, S, 12); g.fill(); g.stroke(); g.clip();
  g.fillStyle = 'rgba(160,30,40,.45)'; g.beginPath(); g.rect(x, y, S, S); g.arc(x + w.storm.x * k, y + w.storm.y * k, Math.max(0, w.storm.r * k), 0, TAU, true); g.fill('evenodd');
  g.fillStyle = 'rgba(220,190,170,.28)'; for (const o of w.map.obs) g.fillRect(x + (o.x - (o.r || o.hw)) * k, y + (o.y - (o.r || o.hh)) * k, (o.r || o.hw) * 2 * k, (o.r || o.hh) * 2 * k);
  g.fillStyle = '#f0c659'; for (const q of w.quivers) g.fillRect(x + q.x * k - 1.5, y + q.y * k - 1.5, 3, 3);
  for (const a of w.archers) if (a.alive && a !== me && Math.hypot(a.x - me.x, a.y - me.y) < 900) { g.fillStyle = '#ff5d50'; g.beginPath(); g.arc(x + a.x * k, y + a.y * k, 2.6, 0, TAU); g.fill(); }
  g.fillStyle = '#ffe9c0'; g.beginPath(); g.arc(x + me.x * k, y + me.y * k, 3.4, 0, TAU); g.fill(); g.restore();
}
