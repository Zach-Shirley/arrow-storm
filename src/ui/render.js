// Canvas drawing. Costly gradients and sprites are painted once and reused.
import { CLOAKS, save } from './save.js';
import { groundAt, WATER } from '../rules/maps.js';
import { LOOK, drawGround, drawGrass } from './ground.js';
import { THEMES } from '../rules/cards.js';
import { TAU, angDiff, unseen } from '../rules/world.js';
import { combosOf } from '../rules/combos.js';
let cv, g, W = 0, H = 0, dpr = 1, sprites = {}, vig = null;
export const cam = { x: 0, y: 0, s: 1, shake: 0 };
const parts = [], nums = [], rings = [], zaps = [], scars = [], MAXP = 420;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export function initRender(canvas) { cv = canvas; g = cv.getContext('2d', { alpha: false }); resize(); }
export function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.3e6 / (W * H))); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cam.s = Math.sqrt((W * H) / (Math.min(W, H) < 520 ? 500000 : 800000)); vig = null;
}
export const toWorld = (sx, sy) => ({ x: (sx - W / 2) / cam.s + cam.x, y: (sy - H / 2) / cam.s + cam.y });
export const viewSize = () => ({ w: W / cam.s, h: H / cam.s });
export function resetFx() { parts.length = nums.length = rings.length = zaps.length = scars.length = 0; lookN = -1; cam.shake = 0; }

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

// Fixed things. Each kind is painted once per size, then copied. Low ones have no tall shadow, so they read as "shoot over me".
const wood = (c, x, y, w, h, col, step = 14) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, 4); c.fill(); c.strokeStyle = 'rgba(24,12,8,.4)'; c.lineWidth = 1.5; c.beginPath(); if (w > h) for (let k = x + step; k < x + w - 3; k += step) { c.moveTo(k, y + 2); c.lineTo(k, y + h - 2); } else for (let k = y + step; k < y + h - 3; k += step) { c.moveTo(x + 2, k); c.lineTo(x + w - 2, k); } c.stroke(); c.fillStyle = 'rgba(255,236,200,.16)'; c.fillRect(x + 2, y + 1.5, w - 4, 2.5); };
const OBS = {
  hay: (c, R) => hay(c, R),
  stone: (c, R, id) => { const col = { stones: '#7d8a90', mill: '#8a6c5c', fen: '#6f7a62' }[id] || '#8a8078'; ball(c, 0, 0, R, col, 0.36, -0.5); c.strokeStyle = 'rgba(16,14,20,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-R * 0.5, -R * 0.2); c.lineTo(-R * 0.1, R * 0.1); c.lineTo(R * 0.1, R * 0.55); c.moveTo(R * 0.2, -R * 0.6); c.lineTo(R * 0.4, -R * 0.15); c.stroke(); c.fillStyle = 'rgba(120,170,96,.45)'; for (const [x, y, a, b] of [[-0.35, 0.42, 0.38, 0.22], [0.42, 0.3, 0.2, 0.14], [-0.1, -0.62, 0.24, 0.12]]) { c.beginPath(); c.ellipse(x * R, y * R, a * R, b * R, 0.4, 0, TAU); c.fill(); } if (id === 'stones') { c.strokeStyle = 'rgba(160,220,240,.55)'; c.lineWidth = 2.2; c.beginPath(); c.arc(R * 0.08, R * 0.02, R * 0.26, 0.4, 5.2); c.moveTo(R * 0.08, -R * 0.24); c.lineTo(R * 0.08, R * 0.3); c.stroke(); } },
  altar: (c, R) => { ball(c, 0, 0, R, '#6d7c84', 0.2, -0.3); c.strokeStyle = '#a9dcea'; c.lineWidth = 3; c.globalAlpha = 0.75; for (const k of [0.82, 0.5]) { c.beginPath(); c.arc(0, 0, R * k, 0, TAU); c.stroke(); } for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); c.lineTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82); c.stroke(); } c.globalAlpha = 1; },
  brazier: (c, R) => { ball(c, 0, 0, R, '#4c3a34', 0.3, -0.4); c.fillStyle = '#ff9a3c'; c.beginPath(); c.arc(0, 0, R * 0.62, 0, TAU); c.fill(); c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(0, 0, R * 0.32, 0, TAU); c.fill(); },
  pyre: (c, R) => { for (let i = 0; i < 9; i++) { c.save(); c.rotate((i / 9) * TAU + 0.2); wood(c, R * 0.12, -7, R * 0.95, 14, i % 2 ? '#5c3c24' : '#6e4a2c', 22); c.restore(); } ball(c, 0, 0, R * 0.42, '#f08a34', 0.7, -0.2); },
  barrel: (c, R) => { ball(c, 0, 0, R, '#8a5c34', 0.25, -0.4); c.strokeStyle = '#3a2618'; c.lineWidth = 2.4; for (const k of [0.95, 0.66]) { c.beginPath(); c.arc(0, 0, R * k, 0, TAU); c.stroke(); } },
  stump: (c, R) => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; c.fillStyle = '#4c3826'; c.beginPath(); c.ellipse(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, R * 0.34, R * 0.17, a, 0, TAU); c.fill(); } ball(c, 0, 0, R * 0.94, '#5e4630', 0.1, -0.4); c.fillStyle = '#b08c5c'; c.beginPath(); c.arc(0, 0, R * 0.72, 0, TAU); c.fill(); c.strokeStyle = 'rgba(80,50,26,.6)'; c.lineWidth = 1.6; for (const k of [0.56, 0.4, 0.22]) { c.beginPath(); c.arc(R * 0.04, 0, R * k, 0, TAU); c.stroke(); } },
  willow: (c, R) => { for (let i = 0; i < 9; i++) { const a = i * 0.7; c.fillStyle = '#46341f'; c.beginPath(); c.ellipse(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, R * 0.36, R * 0.15, a, 0, TAU); c.fill(); } ball(c, 0, 0, R * 0.92, '#6a4f30', 0.25, -0.45); },
  mill: (c, R) => { ball(c, 0, 0, R, '#a8836a', 0.25, -0.45); c.strokeStyle = 'rgba(50,28,20,.5)'; c.lineWidth = 2; for (const k of [0.9, 0.72]) { c.beginPath(); c.arc(0, 0, R * k, 0, TAU); c.stroke(); } for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, b = i % 2 ? 0.9 : 0.72; c.beginPath(); c.moveTo(Math.cos(a) * R * b, Math.sin(a) * R * b); c.lineTo(Math.cos(a) * R * (b + 0.1), Math.sin(a) * R * (b + 0.1)); c.stroke(); } c.fillStyle = '#8c3a34'; c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66); } c.fill(); c.strokeStyle = '#5c2422'; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66); c.stroke(); } },
  wall: (c, w, h, id) => { const col = id === 'mill' ? '#a27c66' : '#7a7a78', hor = w > h, n = Math.max(1, Math.round(Math.max(w, h) / 27)), L = Math.max(w, h) / n; c.fillStyle = shade(col, -0.55); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 5); c.fill(); for (let i = 0; i < n; i++) for (const k of [0, 1]) { const q = -Math.max(w, h) / 2 + i * L + (k ? L * 0.45 : 0), t = Math.min(w, h), l = Math.min(L - 2.5, Math.max(w, h) / 2 - q - 1); if (l < 4) continue; c.fillStyle = shade(col, ((i * 7 + k * 3) % 5) * 0.06 - 0.1); c.beginPath(); hor ? c.roundRect(q + 1, -t / 2 + 1 + (k * t) / 2, l, t / 2 - 2, 3) : c.roundRect(-t / 2 + 1 + (k * t) / 2, q + 1, t / 2 - 2, l, 3); c.fill(); } c.fillStyle = 'rgba(255,240,215,.2)'; c.fillRect(-w / 2 + 2, -h / 2 + 1, w - 4, 2.5); },
  fence: (c, w, h) => { const hor = w > h, l = Math.max(w, h); c.save(); if (!hor) c.rotate(Math.PI / 2); wood(c, -l / 2, -6, l, 4.5, '#9a7446', 60); wood(c, -l / 2, 2.5, l, 4.5, '#87633a', 60); for (let x = -l / 2 + 5; x < l / 2; x += 38) { ball(c, x, 0, 6.5, '#a98352', 0.3, -0.4); } c.restore(); },
  crate: (c, w, h) => { const hor = w > h, l = Math.max(w, h), t = Math.min(w, h); c.save(); if (!hor) c.rotate(Math.PI / 2); for (let x = -l / 2; x < l / 2 - 8; x += 30) { wood(c, x + 1, -t / 2, 28, t, '#94683c', 9); } c.restore(); },
  log: (c, w, h) => { const hor = w > h, l = Math.max(w, h), t = Math.min(w, h); c.save(); if (!hor) c.rotate(Math.PI / 2); const q = c.createLinearGradient(0, -t / 2, 0, t / 2); q.addColorStop(0, '#83684a'); q.addColorStop(1, '#3e2f20'); c.fillStyle = q; c.beginPath(); c.roundRect(-l / 2, -t / 2, l, t, t / 2); c.fill(); c.fillStyle = 'rgba(120,160,70,.6)'; for (let x = -l / 2 + 16; x < l / 2 - 8; x += 34) { c.beginPath(); c.ellipse(x, -t * 0.22, 13, 5, 0, 0, TAU); c.fill(); } c.fillStyle = '#c09a66'; c.beginPath(); c.ellipse(l / 2 - 5, 0, 5, t * 0.42, 0, 0, TAU); c.fill(); c.restore(); },
  cart: (c, w, h) => { const hor = w > h, l = Math.max(w, h), t = Math.min(w, h); c.save(); if (!hor) c.rotate(Math.PI / 2); c.fillStyle = '#2e1e14'; for (const x of [-l * 0.3, l * 0.3]) for (const y of [-t / 2 - 4, t / 2 - 4]) { c.beginPath(); c.roundRect(x - 13, y, 26, 8, 3); c.fill(); } wood(c, -l / 2, -t / 2, l, t, '#85603a', 16); c.fillStyle = '#d0a448'; c.beginPath(); c.roundRect(-l / 2 + 8, -t / 2 + 7, l - 16, t - 14, 6); c.fill(); c.strokeStyle = '#9a7430'; c.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = -l / 2 + 12 + ((i * 37) % (l - 26)), y = -t / 2 + 11 + ((i * 23) % Math.max(6, t - 22)); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 9, y + ((i % 3) - 1) * 5); c.stroke(); } c.restore(); },
  barn: (c, w, h) => { wood(c, -w / 2, -h / 2, w, h, '#6e2f2a', 1e4); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { c.fillStyle = shade('#a8443a', (s < 0 ? 0.14 : -0.2) - i * 0.045); c.fillRect(-w / 2 - 7, s < 0 ? -h / 2 - 7 + i * (h / 2 + 7) / 5 : (h / 2 + 7) - (i + 1) * (h / 2 + 7) / 5, w + 14, (h / 2 + 7) / 5 + 0.6); } c.strokeStyle = 'rgba(40,10,10,.35)'; c.lineWidth = 1.6; for (let x = -w / 2; x < w / 2; x += 17) { c.beginPath(); c.moveTo(x, -h / 2 - 7); c.lineTo(x, h / 2 + 7); c.stroke(); } wood(c, -w / 2 - 10, -5, w + 20, 10, '#d8c4a0', 40); c.strokeStyle = '#ecdcc0'; c.lineWidth = 4; c.strokeRect(-w / 2 - 7, -h / 2 - 7, w + 14, h + 14); c.fillStyle = '#d8c4a0'; c.fillRect(-15, -h * 0.36, 30, 22); c.fillStyle = '#3a1814'; c.fillRect(-11, -h * 0.36 + 4, 22, 14); },
};
function obstacle(o, id) {
  const w = o.r ? o.r * 2 : o.hw * 2, h = o.r ? w : o.hh * 2, key = `o${id}${o.kind}${w | 0}x${h | 0}`, m = Math.max(w, h) + 60;
  put(sprite(key, m, (c) => { // shadow length shows height
    const k = o.low ? 0.45 : 1; c.fillStyle = 'rgba(6,6,14,.36)'; c.beginPath(); if (o.r) for (const d of [0.4, 1]) c.ellipse(9 * k * d, 13 * k * d, o.r * 1.03, o.r * 1.01, 0, 0, TAU); else c.roundRect(-o.hw + 6 * k, -o.hh + 2, w + 6 * k, h + 13 * k, 8); c.fill(); c.save(); o.r ? OBS[o.kind](c, o.r, id) : OBS[o.kind](c, w, h, id); c.restore();
  }), o.x, o.y);
}
const flameS = () => sprite('flame', 64, (c) => { for (const [k, col] of [[1, '#ff6a26'], [0.7, '#ffa63c'], [0.4, '#fff0a8']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 24); c.bezierCurveTo(-18 * k, 22, -15 * k, 2, -2, -26 * k + 8 * (1 - k)); c.bezierCurveTo(3 * k, -8 * k, 19 * k, 0, 0, 24); c.fill(); } });
function flames(m, t) {
  for (const f of m.fires) if (inView(f.x, f.y, f.r * 4)) {
    const k = 1 + Math.sin(t * 9 + f.x) * 0.06; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.34; put(glowS('rgba(255,140,50,.9)'), f.x, f.y, 0, (f.r / 32) * 3.6 * k); g.globalCompositeOperation = 'source-over';
    const n = f.r > 60 ? 11 : 4; g.globalAlpha = 0.88; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.5, R = f.r * (i % 2 ? 0.62 : 0.34), w = Math.sin(t * (7 + i) + i * 2.1); put(flameS(), f.x + Math.cos(a) * R + w * 1.5, f.y + Math.sin(a) * R * 0.9 - 5, w * 0.12, (f.r / 60) * (0.62 + 0.14 * w) * (n > 4 ? 0.62 : 1.05)); }
    if (Math.random() < 0.12) puff(f.x + (Math.random() - 0.5) * f.r, f.y - 8, 1, '#ffb45c', 46, 0.9, 2, 1);
  } g.globalAlpha = 1;
}
function overhead(m, t, me) { // things above everyone's head: thin out when you are underneath
  for (const k of m.marks) {
    if (k.kind === 'sails' && inView(k.x, k.y, k.r + 20)) { const c = sprite(`sails${k.r}`, k.r * 2 + 30, (c) => { for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * TAU) / 4); wood(c, 0, -5, k.r, 10, '#6e4a2e', 40); c.globalAlpha = 0.9; c.fillStyle = '#d9c7a4'; c.beginPath(); c.moveTo(k.r * 0.26, 6); c.lineTo(k.r * 0.98, 6); c.lineTo(k.r * 0.98, k.r * 0.24); c.lineTo(k.r * 0.7, k.r * 0.27); c.lineTo(k.r * 0.26, k.r * 0.18); c.fill(); c.strokeStyle = 'rgba(94,60,36,.75)'; c.lineWidth = 3; for (let x = 0.26; x < 1; x += 0.144) { c.beginPath(); c.moveTo(k.r * x, 4); c.lineTo(k.r * x, k.r * 0.21); c.stroke(); } c.restore(); } ball(c, 0, 0, 20, '#8c5c38'); }), d = Math.hypot(me.x - k.x, me.y - k.y);
      g.globalAlpha = 0.16; g.filter = 'none'; put(sprite(`sailsh${k.r}`, k.r * 2 + 30, (q) => { q.fillStyle = '#0a0610'; for (let i = 0; i < 4; i++) { q.save(); q.rotate((i * TAU) / 4); q.fillRect(0, -5, k.r, k.r * 0.24); q.restore(); } }), k.x + 26, k.y + 38, t * 0.22); g.globalAlpha = d < k.r ? 0.3 : 0.72; put(c, k.x, k.y, t * 0.22); g.globalAlpha = 1; }
    else if (k.kind === 'canopy' && inView(k.x, k.y, k.r + 20)) { const d = Math.hypot(me.x - k.x, me.y - k.y); g.globalAlpha = d < k.r + 20 ? 0.26 : 0.8; put(sprite(`can${k.r}`, k.r * 2 + 40, (c) => { for (let i = 0; i < 120; i++) { const a = i * 2.4, R = Math.sqrt(i / 120) * k.r * 0.92, q = 24 + ((i * 7) % 5) * 5; c.fillStyle = ['#4f6b30', '#5f7f38', '#76964a', '#3f5828'][i % 4]; c.globalAlpha = 0.75; c.beginPath(); c.ellipse(Math.cos(a) * R, Math.sin(a) * R, q, q * 0.42, a, 0, TAU); c.fill(); } }), k.x + Math.sin(t * 0.7) * 3, k.y, Math.sin(t * 0.5) * 0.02); g.globalAlpha = 1; }
    else if (k.kind === 'lintel' && inView(k.x, k.y, k.L)) { const d = Math.hypot(me.x - k.x, me.y - k.y); g.globalAlpha = 0.25; g.fillStyle = '#05060c'; g.save(); g.translate(k.x + 14, k.y + 22); g.rotate(k.a); g.fillRect(-k.L, -20, k.L * 2, 40); g.restore(); g.globalAlpha = d < 90 ? 0.4 : 1; put(sprite(`lin${k.L}`, k.L * 2 + 12, (c) => { const q = c.createLinearGradient(0, -22, 0, 22); q.addColorStop(0, '#a9b6ba'); q.addColorStop(1, '#4f5c64'); c.fillStyle = q; c.beginPath(); c.roundRect(-k.L, -21, k.L * 2, 42, 11); c.fill(); c.strokeStyle = 'rgba(160,226,244,.7)'; c.lineWidth = 2.4; for (let x = -k.L + 26; x < k.L - 14; x += 32) { c.beginPath(); c.moveTo(x, -8); c.lineTo(x + 9, 7); c.lineTo(x + 14, -8); c.stroke(); } c.fillStyle = 'rgba(120,170,96,.5)'; c.beginPath(); c.ellipse(-k.L * 0.5, 13, 32, 7, 0, 0, TAU); c.fill(); }), k.x, k.y, k.a); g.globalAlpha = 1; }
  }
}
// How the player's build looks: colours from its cards and named combos, strength from its size.
let lookN = -1, look = { cols: [], main: '#d9b98c', power: 0, combos: [] };
export function buildLook(me) {
  if (lookN === me.order.length) return look; lookN = me.order.length; const combos = combosOf(me.c), T = {};
  for (const id of ['burn', 'flame', 'blast', 'flash', 'wildfire', 'scorch']) if (me.c[id]) T.ember = (T.ember || 0) + me.c[id]; for (const id of ['chill', 'freeze', 'shatter', 'brittle', 'snap']) if (me.c[id]) T.frost = (T.frost || 0) + me.c[id]; for (const id of ['spark', 'thunder', 'eye', 'overload', 'conduct']) if (me.c[id]) T.storm = (T.storm || 0) + me.c[id];
  for (const id of ['split', 'swarm', 'dandelion', 'pod', 'kindling']) if (me.c[id]) T.splinter = (T.splinter || 0) + me.c[id] * 0.7; for (const id of ['price', 'leech', 'rage']) if (me.c[id]) T.blood = (T.blood || 0) + me.c[id] * 0.7; for (const id of ['vanish', 'step', 'close', 'double']) if (me.c[id]) T.shadow = (T.shadow || 0) + me.c[id] * 0.6;
  for (const c of combos) T[c.theme] = (T[c.theme] || 0) + 3; const top = Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  look = { combos, themes: top, cols: top.slice(0, 3).map((k) => GLOW[k] || THEMES[k].color), main: trailColor(me.c), power: Math.min(1, me.order.length / 34 + combos.length * 0.16) }; return look;
}
const GLOW = { ember: '#ff7a2c', frost: '#6fc4ff', storm: '#b07cff', splinter: '#a8e05c', blood: '#ff3c56', shadow: '#9a78d0', flight: '#7fe0c8', hunter: '#ffd890', volley: '#ffc04a' };

// ------------------------------------------------------------------ effects
// add: 1 glows, 2 is a glowing streak
export function puff(x, y, n, col, sp = 120, life = 0.4, size = 3, add = 0) { for (let i = 0; i < n && parts.length < MAXP; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life * (0.6 + Math.random() * 0.6), l: life, col, add, s: size * (0.6 + Math.random() * 0.8) }); } }
export function ringFx(x, y, r, col, t = 0.3, fill = 0, core = 0) { if (rings.length < 70) rings.push({ x, y, r, col, t, l: t, fill, core }); }
// Marks left on the ground: burnt, frosted or struck.
export function scarFx(x, y, r, col, t = 7) { for (const s of scars) if (s.col === col && Math.hypot(s.x - x, s.y - y) < r * 0.5) { s.t = t; return; } if (scars.length > 54) scars.shift(); scars.push({ x, y, r, col, t, l: t, a: Math.random() * 6 }); }
export function zapFx(e) { if (zaps.length < 46) { const p = []; const n = 6, dx = e.x1 - e.x0, dy = e.y1 - e.y0, L = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const j = i && i < n ? (Math.random() - 0.5) * L * 0.16 : 0; p.push(e.x0 + (dx * i) / n - (dy / L) * j, e.y0 + (dy * i) / n + (dx / L) * j); } const b = []; for (let q = 0; q < 2; q++) { const i = 2 * (1 + ((Math.random() * (n - 2)) | 0)), a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 2.2, l = Math.min(70, L * 0.35); b.push(p[i], p[i + 1], p[i] + Math.cos(a) * l * 0.5 + Math.random() * 8, p[i + 1] + Math.sin(a) * l * 0.5, p[i] + Math.cos(a + 0.3) * l, p[i + 1] + Math.sin(a + 0.3) * l); } zaps.push({ p, b, t: 0.18, mine: e.mine }); } }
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
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0e0c10'; g.fillRect(0, 0, W, H);
  g.translate(W / 2 + (Math.random() - 0.5) * sh, H / 2 + (Math.random() - 0.5) * sh); g.scale(cam.s, cam.s); g.translate(-cam.x, -cam.y);
  g.lineCap = g.lineJoin = 'round';
  const L = LOOK[m.id], B = buildLook(me); drawGround(g, m, cam, vw, vh, dpr, o.snap);
  g.strokeStyle = '#1a1210'; g.lineWidth = 26; g.beginPath(); g.roundRect(-13, -13, m.W + 26, m.H + 26, 18); g.stroke(); g.strokeStyle = L.edge; g.lineWidth = 18; g.stroke(); g.strokeStyle = 'rgba(255,236,200,.28)'; g.lineWidth = 3; g.stroke();
  g.strokeStyle = L.shine; g.lineWidth = 2; g.beginPath(); for (const s of m.water) if (inView(s.x, s.y, s.r)) { const q = (w.t * 0.5 + s.x * 0.013 + s.y * 0.007) % 1, y = s.y + (q - 0.5) * s.r * 0.9, l = s.r * 0.26 * Math.sin(q * 3.14); if (s.x < 30 || s.x > m.W - 30 || !(groundAt(m, s.x - l, y) & groundAt(m, s.x + l, y) & WATER)) continue; g.moveTo(s.x - l, y); g.quadraticCurveTo(s.x, y - 5, s.x + l, y); } g.globalAlpha = 0.4; g.stroke(); g.globalAlpha = 1;
  for (let i = scars.length - 1; i >= 0; i--) { const s = scars[i]; s.t -= dt; if (s.t <= 0) { scars.splice(i, 1); continue; } if (!inView(s.x, s.y, s.r)) continue; g.globalAlpha = Math.min(0.5, (s.t / s.l) * 0.7); put(glowS(s.col), s.x, s.y, s.a, s.r / 29); } g.globalAlpha = 1;

  for (const z of w.zones) if (inView(z.x, z.y)) { g.globalAlpha = Math.min(0.75, z.t); put(glowS('rgba(255,104,40,.9)'), z.x, z.y, 0, z.r / 24); if (Math.random() < 0.2) puff(z.x + (Math.random() - 0.5) * z.r, z.y + (Math.random() - 0.5) * z.r, 1, '#ffb05c', 30, 0.5, 2.4); } g.globalAlpha = 1;
  for (const t of w.traps) if (inView(t.x, t.y)) { g.strokeStyle = t.own === me ? '#c9b98a' : '#d84a42'; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.moveTo(t.x + Math.cos(a) * 4, t.y + Math.sin(a) * 4); g.lineTo(t.x + Math.cos(a + 0.4) * 13, t.y + Math.sin(a + 0.4) * 13); } g.stroke(); }
  for (const a of w.archers) for (const k of a.sticks) if (inView(k.x, k.y)) { g.strokeStyle = a === me ? 'rgba(232,214,170,.75)' : 'rgba(216,90,80,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(k.x - Math.cos(k.ang) * 15, k.y - Math.sin(k.ang) * 15); g.stroke(); }
  for (const q of w.quivers) if (inView(q.x, q.y)) { const b = Math.sin(w.t * 4) * 2; put(glowS('rgba(240,198,89,.7)'), q.x, q.y, 0, 1.2 + b * 0.05); g.fillStyle = '#7a4524'; g.beginPath(); g.roundRect(q.x - 7, q.y - 9 + b, 14, 22, 5); g.fill(); g.strokeStyle = '#f0dcae'; g.lineWidth = 2; g.beginPath(); for (const d of [-4, 0, 4]) { g.moveTo(q.x + d, q.y - 8 + b); g.lineTo(q.x + d * 1.4, q.y - 17 + b); } g.stroke(); }
  if (w.tele) for (const z of w.tele) { const p = 1 - z.t / z.t0; if (z.r) { g.fillStyle = 'rgba(230,60,50,.16)'; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill(); g.fillStyle = 'rgba(240,70,50,.3)'; g.beginPath(); g.arc(z.x, z.y, z.r * p, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,110,90,.85)'; g.lineWidth = 2; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); } else { g.save(); g.translate(z.x, z.y); g.rotate(z.ang); g.fillStyle = 'rgba(230,60,50,.14)'; g.fillRect(0, -z.w, z.len, z.w * 2); g.fillStyle = 'rgba(240,70,50,.26)'; g.fillRect(0, -z.w, z.len * p, z.w * 2); g.restore(); } }
  for (const ob of m.obs) if (inView(ob.x, ob.y, 200)) obstacle(ob, m.id);
  flames(m, w.t);
  for (const s of w.stands) if (inView(s.x, s.y)) { g.strokeStyle = '#8a6236'; g.lineWidth = 4; g.beginPath(); for (const a of [0.5, 2.6, 4.7]) { g.moveTo(s.x, s.y); g.lineTo(s.x + Math.cos(a) * 14, s.y + Math.sin(a) * 14); } g.stroke(); bow(s.x, s.y, s.ang, 13, 1 - s.cd, s.own === me ? '#e8c88a' : '#e0685a'); }

  // ---- units, ground first then fliers
  for (const u of w.units) u.veiled = u.kind === 'archer' && u !== me && me.alive && unseen(u, me.x, me.y);
  aura(me, lx(me), ly(me), B, w.t);
  const seen = w.units.filter((u) => u.alive && !u.veiled && inView(u.x, u.y, 110));
  if (w.tick % 5 === 0 && dt) for (const u of seen) if (!u.flies && (u.x !== u.px || u.y !== u.py) && groundAt(m, u.x, u.y) & WATER) ringFx(u.x, u.y + 4, u.r + 9, 'rgba(190,232,236,.5)', 0.5);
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
  drawGrass(g, m, me, inView, w.t, w.mode === 'siege');
  if (dt) shed(w, me, B); arrows(w, me, al, B);
  for (const a of w.archers) if (a.alive && a.orb.length) for (const k of a.orb) if (k.x !== undefined && inView(k.x, k.y)) shaft(k.x, k.y, k.an + Math.PI / 2, 13, a === me ? '#ffe2a0' : '#ff6a58', 2.2);
  fx(dt); overhead(m, w.t, me);
  if (w.storm) stormEdge(w, vw, vh);
  if (o.aimLine && me.alive) { const R = me.s.range, a = me.ang, x = lx(me), y = ly(me); g.strokeStyle = 'rgba(255,230,190,.17)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!vig) { vig = mk(W / 4, H / 4); const c = vig.getContext('2d'), q = c.createRadialGradient(vig.width / 2, vig.height / 2, Math.min(vig.width, vig.height) * 0.35, vig.width / 2, vig.height / 2, Math.hypot(vig.width, vig.height) * 0.56); q.addColorStop(0, 'rgba(10,2,4,0)'); q.addColorStop(1, 'rgba(8,4,10,.44)'); c.fillStyle = q; c.fillRect(0, 0, vig.width, vig.height); }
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
    bar(x, y - a.r - 14, 38, a.hp / a.maxHp, '#d8484a'); g.font = '600 11px "Segoe UI",system-ui,sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(10,4,6,.6)'; g.fillText(`${a.name}  ${a.lvl}`, x + 1, y - a.r - 18); g.fillStyle = '#f0dcd0'; g.fillText(`${a.name}  ${a.lvl}`, x, y - a.r - 19); if (a.combo) { const col = THEMES[a.combo.theme].color; g.fillStyle = 'rgba(10,4,6,.7)'; g.fillText(a.combo.name, x + 1, y - a.r - 31); g.fillStyle = col; g.fillText(a.combo.name, x, y - a.r - 32); g.globalAlpha = 0.6; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(x, y, a.r + 7, w.t * 1.5, w.t * 1.5 + 4.2); g.stroke(); g.globalAlpha = 1; }
  }
  g.globalAlpha = 1;
}
const shaft = (x, y, a, L, col, w) => { const c = Math.cos(a), s = Math.sin(a); g.strokeStyle = 'rgba(16,5,6,.7)'; g.lineWidth = w + 2; g.beginPath(); g.moveTo(x - c * L, y - s * L); g.lineTo(x + c * 3, y + s * 3); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
// The arrow's trail shows what it carries.
export function trailColor(c) { let r = 0, gg = 0, b = 0, n = 0; for (const [k, id] of [['burn', 'ember'], ['blast', 'ember'], ['chill', 'frost'], ['spark', 'storm'], ['thunder', 'storm'], ['split', 'splinter'], ['ghost', 'flight']]) if (c[k]) { const v = parseInt(THEMES[id].color.slice(1), 16), q = c[k]; r += (v >> 16) * q; gg += ((v >> 8) & 255) * q; b += (v & 255) * q; n += q; } return n ? `rgb(${(r / n) | 0},${(gg / n) | 0},${(b / n) | 0})` : '#d9b98c'; }
// Colour under your feet and around you, one ring of motes for each named combo.
function aura(me, x, y, B, t) {
  if (!me.alive || !B.cols.length || me.hidden > 0) return; g.globalCompositeOperation = 'lighter';
  B.cols.forEach((c, i) => { g.globalAlpha = (0.1 + 0.2 * B.power) * (1 - i * 0.22) * (1 + Math.sin(t * 3 + i * 2) * 0.15); put(glowS(c), x + Math.cos(t * 0.9 + i * 2.1) * 10 * (B.cols.length - 1), y + Math.sin(t * 0.9 + i * 2.1) * 10 * (B.cols.length - 1), 0, 1.5 + B.power * 2.1); });
  B.combos.slice(0, 3).forEach((c, i) => { const col = GLOW[c.theme], R = 40 + i * 13, n = 5; g.fillStyle = g.strokeStyle = col; g.globalAlpha = 0.5; g.lineWidth = 2; for (let k = 0; k < n; k++) { const a = t * (1.1 - i * 0.7 || 0.4) + (k / n) * TAU; g.beginPath(); g.arc(x, y, R, a, a + 0.55); g.stroke(); g.beginPath(); g.arc(x + Math.cos(a + 0.55) * R, y + Math.sin(a + 0.55) * R, 2.6, 0, TAU); g.fill(); } });
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
// Flying arrows drop sparks, frost or flickers. Fewer each when there are many.
function shed(w, me, B) {
  let n = 0; for (const a of w.arrows) if (a.team === me.team) n++; if (!n) return; const p = Math.min(0.5, 7 / n) * (0.35 + B.power);
  for (const a of w.arrows) { if (a.team !== me.team || Math.random() > p || !inView(a.x, a.y, 20)) continue; if (a.lit) { puff(a.x, a.y, 1, '#ff9a3c', 36, 0.4, 3, 1); continue; } if (!B.cols.length) continue; const c = B.cols[(Math.random() * B.cols.length) | 0]; puff(a.x - a.vx * 0.012, a.y - a.vy * 0.012, 1, c, c === GLOW.storm ? 120 : 34, c === GLOW.storm ? 0.18 : 0.42, 2.6 + B.power * 1.4, c === GLOW.storm ? 2 : 1); }
}
function arrows(w, me, al, B) {
  const tc = B.main;
  const mine = [], bad = []; for (const a of w.arrows) if (inView(a.x, a.y, 40)) (a.team === me.team ? mine : bad).push(a);
  const busy = Math.min(1, 46 / Math.max(46, mine.length)); // fade your own arrows as the screen fills, never the dangerous ones
  const batch = (list, trail, col, head, alpha, scale) => {
    if (!list.length) return;
    for (const pass of [0, 1, 2]) for (const gen of [0, 1]) {
      g.beginPath(); let any = false, rw = 0, n = 0;
      for (const a of list) {
        if ((a.gen > 0) !== !!gen) continue; any = true; rw += a.r; n++; const x = a.px + (a.x - a.px) * al, y = a.py + (a.y - a.py) * al, v = Math.hypot(a.vx, a.vy) || 1, c = a.vx / v, s = a.vy / v, L = (gen ? 11 : 17) * (0.7 + a.r * 0.06) * scale;
        if (pass === 0) { const T = L + Math.min(50, v * 0.045, a.age * v); g.moveTo(x - c * L, y - s * L); if (list === mine && any) { const T2 = L + Math.min(70 + 90 * B.power, v * (0.06 + 0.09 * B.power), a.age * v); g.lineTo(x - c * T2, y - s * T2); } else g.lineTo(x - c * T, y - s * T); }
        else if (pass === 1) { g.moveTo(x - c * L, y - s * L); g.lineTo(x, y); }
        else { const h = 3 + a.r * 0.75; g.moveTo(x + c * h, y + s * h); g.lineTo(x - c * h * 0.7 - s * h * 0.62, y - s * h * 0.7 + c * h * 0.62); g.lineTo(x - c * h * 0.7 + s * h * 0.62, y - s * h * 0.7 - c * h * 0.62); g.closePath(); }
      }
      if (!any) continue; const avg = rw / n;
      if (pass === 0) { const own = list === mine; if (own) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (0.16 + 0.1 * B.power); g.strokeStyle = B.cols[gen && B.cols[1] ? 1 : 0] || trail; g.lineWidth = Math.min(20, avg * (1.7 + 1.5 * B.power)); g.stroke(); } g.globalAlpha = alpha * (own ? 0.42 : 0.32); g.strokeStyle = trail; g.lineWidth = Math.min(9, avg * (gen ? 0.8 : 1)); g.stroke(); g.globalCompositeOperation = 'source-over'; }
      else if (pass === 1) { if (list === mine) { g.globalAlpha = alpha * 0.55; g.strokeStyle = '#1a0f10'; g.lineWidth = Math.max(1.8, avg * 0.45) + 2.4; g.stroke(); } g.globalAlpha = alpha * (gen ? 0.8 : 1); g.strokeStyle = col; g.lineWidth = Math.max(1.8, avg * 0.45); g.stroke(); }
      else { g.globalAlpha = alpha * (gen ? 0.85 : 1); g.fillStyle = head; g.fill(); }
    }
    g.globalAlpha = 1;
  };
  batch(mine, tc, '#e9d3a4', '#fff3d6', 0.35 + 0.65 * busy, 1);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; for (const a of mine) if (a.lit) put(glowS('rgba(255,130,40,.9)'), a.px + (a.x - a.px) * al, a.py + (a.y - a.py) * al, 0, 0.5); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (bad.length) { g.globalAlpha = 0.5; g.fillStyle = '#1c0508'; g.beginPath(); for (const a of bad) { const x = a.px + (a.x - a.px) * al, y = a.py + (a.y - a.py) * al; g.moveTo(x + a.r + 5, y); g.arc(x, y, a.r + 5, 0, TAU); } g.fill(); g.globalAlpha = 1; batch(bad, '#ff3b30', '#ff8a70', '#ff4a3a', 1, 1); }
}
function fx(dt) {
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t -= dt; if (r.t <= 0) { rings.splice(i, 1); continue; } const p = 1 - r.t / r.l, R = r.r * (0.35 + 0.65 * Math.sqrt(p)); g.globalAlpha = (1 - p) * 0.8; if (r.fill) { g.fillStyle = r.col; g.globalAlpha = (1 - p) * r.fill; g.beginPath(); g.arc(r.x, r.y, R, 0, TAU); g.fill(); g.globalAlpha = (1 - p) * 0.6; } g.strokeStyle = r.col; g.lineWidth = 3 * (1 - p) + 1; g.beginPath(); g.arc(r.x, r.y, R, 0, TAU); g.stroke(); }
  g.globalCompositeOperation = 'lighter'; for (const r of rings) if (r.core) { const p = r.t / r.l; g.globalAlpha = p * p * r.core; put(glowS(r.col), r.x, r.y, 0, (r.r / 30) * (1.25 - p * 0.35)); } g.globalCompositeOperation = 'source-over';
  for (let i = zaps.length - 1; i >= 0; i--) { const z = zaps[i]; z.t -= dt; if (z.t <= 0) { zaps.splice(i, 1); continue; } g.globalAlpha = Math.min(1, z.t * 9); g.beginPath(); for (let k = 0; k < z.p.length; k += 2) g[k ? 'lineTo' : 'moveTo'](z.p[k], z.p[k + 1]); for (let k = 0; k < z.b.length; k += 6) { g.moveTo(z.b[k], z.b[k + 1]); g.lineTo(z.b[k + 2], z.b[k + 3]); g.lineTo(z.b[k + 4], z.b[k + 5]); } g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(130,80,255,.34)'; g.lineWidth = 13; g.stroke(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(180,130,255,.8)'; g.lineWidth = 4.5; g.stroke(); g.strokeStyle = '#f8f2ff'; g.lineWidth = 1.8; g.stroke(); }
  g.globalAlpha = 1;
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; g.globalAlpha = Math.min(1, (p.t / p.l) * 1.3); if (p.add) continue; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.s * Math.min(1, p.t / p.l + 0.3), 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'lighter'; for (const p of parts) if (p.add) { const k = p.t / p.l; g.globalAlpha = Math.min(1, k * 1.3); if (p.add === 2) { g.strokeStyle = p.col; g.lineWidth = p.s * 0.7; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09); g.stroke(); } else put(glowS(p.col), p.x, p.y, 0, (p.s * (0.5 + k)) / 15); } g.globalCompositeOperation = 'source-over';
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
  g.fillStyle = 'rgba(90,170,190,.5)'; for (const o of w.map.water) g.fillRect(x + (o.x - o.r * 0.8) * k, y + (o.y - o.r * 0.8) * k, o.r * 1.6 * k, o.r * 1.6 * k);
  g.fillStyle = 'rgba(170,190,90,.45)'; for (const o of w.map.grass) g.fillRect(x + (o.x - (o.r || o.hw) * 0.9) * k, y + (o.y - (o.r || o.hh) * 0.9) * k, (o.r || o.hw) * 1.8 * k, (o.r || o.hh) * 1.8 * k);
  g.fillStyle = '#ffa040'; for (const f of w.map.fires) g.fillRect(x + f.x * k - 1.5, y + f.y * k - 1.5, 3, 3);
  g.fillStyle = 'rgba(232,214,194,.42)'; for (const o of w.map.obs) g.fillRect(x + (o.x - (o.r || o.hw)) * k, y + (o.y - (o.r || o.hh)) * k, (o.r || o.hw) * 2 * k, (o.r || o.hh) * 2 * k);
  g.fillStyle = '#f0c659'; for (const q of w.quivers) g.fillRect(x + q.x * k - 1.5, y + q.y * k - 1.5, 3, 3);
  for (const a of w.archers) if (a.alive && a !== me && !a.veiled && Math.hypot(a.x - me.x, a.y - me.y) < 900) { g.fillStyle = '#ff5d50'; g.beginPath(); g.arc(x + a.x * k, y + a.y * k, 2.6, 0, TAU); g.fill(); }
  g.fillStyle = '#ffe9c0'; g.beginPath(); g.arc(x + me.x * k, y + me.y * k, 3.4, 0, TAU); g.fill(); g.restore();
}
