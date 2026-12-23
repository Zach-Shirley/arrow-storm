// Canvas drawing. Costly gradients and sprites are painted once and reused.
import { CLOAKS, save } from './save.js';
import { groundAt, WATER } from '../rules/maps.js';
import { LOOK, drawGround, drawGrass } from './ground.js';
import { THEMES } from '../rules/cards.js';
import { TAU, angDiff, unseen, traceBeam, CAPS, HEAT, BOWS } from '../rules/world.js';
import { forge } from './shots.js';
import { combosOf } from '../rules/combos.js';
let cv, g, W = 0, H = 0, dpr = 1, sprites = {}, vig = null, redV = null;
export const cam = { x: 0, y: 0, s: 1, shake: 0 };
const parts = [], nums = [], rings = [], zaps = [], scars = [], slashes = [], forks = [], MAXP = 420;
const FL = () => (save.set.flash === false ? 0.35 : 1);
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export function initRender(canvas) { cv = canvas; g = cv.getContext('2d', { alpha: false }); resize(); }
export function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.3e6 / (W * H))); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cam.s = Math.sqrt((W * H) / (Math.min(W, H) < 520 ? 610000 : 800000)); vig = null;
}
export const toWorld = (sx, sy) => ({ x: (sx - W / 2) / cam.s + cam.x, y: (sy - H / 2) / cam.s + cam.y });
export const viewSize = () => ({ w: W / cam.s, h: H / cam.s });
export function resetFx() { parts.length = nums.length = rings.length = zaps.length = scars.length = slashes.length = forks.length = 0; lookN = -1; cam.shake = 0; }

// ------------------------------------------------------------------ sprites
const SS = 3;
function sprite(key, size, draw) { let s = sprites[key]; if (!s) { s = sprites[key] = mk(size * SS, size * SS); s.size = size; const c = s.getContext('2d'); c.scale(SS, SS); c.translate(size / 2, size / 2); c.lineCap = c.lineJoin = 'round'; draw(c); } return s; }
// The same, then given a dark outline and light from the upper left, so figures stand off the ground.
function figure(key, size, draw, tint) {
  let s = sprites[key]; if (s) return s; const raw = mk(size * SS, size * SS), a = raw.getContext('2d'); a.scale(SS, SS); a.translate(size / 2, size / 2); a.lineCap = a.lineJoin = 'round'; draw(a);
  a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-atop'; const W2 = raw.width, q = a.createRadialGradient(W2 * 0.36, W2 * 0.32, W2 * 0.04, W2 * 0.5, W2 * 0.5, W2 * 0.42); q.addColorStop(0, 'rgba(255,240,205,.3)'); q.addColorStop(0.45, 'rgba(255,220,170,0)'); q.addColorStop(1, 'rgba(18,4,22,.52)'); a.fillStyle = q; a.fillRect(0, 0, W2, W2); if (tint) { a.fillStyle = tint; a.fillRect(0, 0, W2, W2); }
  const ink = mk(W2, W2), k = ink.getContext('2d'); k.drawImage(raw, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#12060c'; k.fillRect(0, 0, W2, W2);
  s = sprites[key] = mk(W2, W2); s.size = size; const c = s.getContext('2d'), o = SS * 1.35; for (let i = 0; i < 10; i++) c.drawImage(ink, Math.cos((i / 10) * TAU) * o, Math.sin((i / 10) * TAU) * o); c.drawImage(raw, 0, 0); return s;
}
const put = (s, x, y, a = 0, k = 1) => { g.save(); g.translate(x, y); if (a) g.rotate(a); if (k !== 1) g.scale(k, k); g.drawImage(s, -s.size / 2, -s.size / 2, s.size, s.size); g.restore(); };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), q = (v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return `rgb(${q(n >> 16)},${q((n >> 8) & 255)},${q(n & 255)})`; };
const ball = (c, x, y, r, col, hi = 0.35, lo = -0.45) => { const gr = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gr.addColorStop(0, shade(col, hi)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, lo)); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const archerSprite = (i) => figure('a' + i, 70, (c) => {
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
  straw: (c, r) => { // seen from above: outstretched sleeves, straw hands, a round brown hat
    for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { c.strokeStyle = i % 2 ? '#f0cb70' : '#c79a48'; c.lineWidth = 2; c.beginPath(); c.moveTo(r * 0.02, q * r * 0.95); c.lineTo(r * (-0.3 + i * 0.075), q * r * (1.3 + (i % 3) * 0.08)); c.stroke(); }
    const sh = c.createLinearGradient(r * 0.4, 0, -r * 0.4, 0); sh.addColorStop(0, '#6f93b4'); sh.addColorStop(1, '#2f4660'); c.fillStyle = sh; c.beginPath(); c.moveTo(-r * 0.2, -r * 1.08); c.lineTo(r * 0.24, -r * 1.08); c.quadraticCurveTo(r * 0.5, -r * 0.5, r * 0.5, 0); c.quadraticCurveTo(r * 0.5, r * 0.5, r * 0.24, r * 1.08); c.lineTo(-r * 0.2, r * 1.08); c.quadraticCurveTo(-r * 0.56, r * 0.5, -r * 0.56, 0); c.quadraticCurveTo(-r * 0.56, -r * 0.5, -r * 0.2, -r * 1.08); c.fill(); c.strokeStyle = 'rgba(14,22,40,.5)'; c.lineWidth = 1.2; for (const q of [-0.94, -0.78, 0.78, 0.94]) { c.beginPath(); c.moveTo(-r * 0.24, q * r); c.lineTo(r * 0.28, q * r); c.stroke(); } c.fillStyle = '#a83a40'; c.fillRect(-r * 0.12, r * 0.6, r * 0.26, r * 0.15);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.strokeStyle = '#e6be64'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); c.lineTo(Math.cos(a) * r * (0.76 + (i % 3) * 0.05), Math.sin(a) * r * (0.76 + (i % 3) * 0.05)); c.stroke(); }
    ball(c, 0, 0, r * 0.66, '#7a5230', 0.25, -0.35); c.strokeStyle = 'rgba(255,220,160,.4)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, r * 0.63, 0, TAU); c.stroke(); c.fillStyle = '#8c2432'; c.beginPath(); c.arc(-r * 0.03, 0, r * 0.4, 0, TAU); c.fill(); ball(c, -r * 0.03, 0, r * 0.34, '#8a5e38', 0.35, -0.4); c.strokeStyle = 'rgba(30,12,6,.6)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-r * 0.24, 0); c.lineTo(r * 0.16, 0); c.stroke();
    c.fillStyle = '#ffb03a'; for (const q of [-1, 1]) { c.beginPath(); c.ellipse(r * 0.62, q * r * 0.2, r * 0.1, r * 0.13, 0, 0, TAU); c.fill(); } },
  crow: (c, r) => { for (const s of [-1, 1]) { for (let i = 5; i >= 0; i--) { c.save(); c.translate(-r * 0.05, s * r * 0.2); c.rotate(s * (1.12 + i * 0.2)); c.fillStyle = shade('#3a2c4c', 0.16 - i * 0.07); c.beginPath(); c.ellipse(r * (1 - i * 0.05), 0, r * (1.0 - i * 0.06), r * 0.24, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(170,140,210,.4)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(r * 0.2, 0); c.lineTo(r * 1.8, 0); c.stroke(); c.restore(); } } c.fillStyle = '#241a30'; c.beginPath(); c.moveTo(-r * 0.5, -r * 0.18); c.lineTo(-r * 1.5, -r * 0.42); c.lineTo(-r * 1.35, 0); c.lineTo(-r * 1.5, r * 0.42); c.lineTo(-r * 0.5, r * 0.18); c.fill(); ball(c, -r * 0.05, 0, r * 0.46, '#2e2440', 0.4, -0.4); ball(c, r * 0.58, 0, r * 0.36, '#382a4c', 0.4, -0.4); c.fillStyle = '#f0a83a'; c.beginPath(); c.moveTo(r * 0.84, -r * 0.18); c.lineTo(r * 1.42, 0); c.lineTo(r * 0.84, r * 0.18); c.fill(); c.fillStyle = '#ff4a3a'; for (const y of [-r * 0.2, r * 0.2]) { c.beginPath(); c.arc(r * 0.66, y, Math.max(1.5, r * 0.09), 0, TAU); c.fill(); } },
  needle: (c, r) => { c.fillStyle = '#4c3260'; c.beginPath(); c.moveTo(r * 0.5, -r * 0.8); c.quadraticCurveTo(-r * 0.6, -r * 1.1, -r * 1.3, -r * 0.55); c.lineTo(-r * 1.05, 0); c.lineTo(-r * 1.3, r * 0.55); c.quadraticCurveTo(-r * 0.6, r * 1.1, r * 0.5, r * 0.8); c.fill(); straw(c, r * 0.76, 14); ball(c, 0, 0, r * 0.78, '#6d4688', 0.4, -0.5); c.strokeStyle = 'rgba(24,10,34,.6)'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, r * 0.58, 0, TAU); c.stroke(); c.fillStyle = '#8458a4'; c.beginPath(); c.moveTo(r * 0.3, -r * 0.34); c.quadraticCurveTo(-r * 0.4, -r * 0.44, -r * 0.92, r * 0.16); c.quadraticCurveTo(-r * 0.2, r * 0.44, r * 0.3, r * 0.34); c.fill(); c.strokeStyle = '#e8b64a'; c.lineWidth = 2.6; c.beginPath(); c.arc(r * 0.02, 0, r * 0.4, -1.1, 1.1); c.stroke(); c.fillStyle = '#ffce5a'; for (const y of [-r * 0.24, r * 0.24]) { c.beginPath(); c.ellipse(r * 0.74, y, 2.4, 3.2, 0, 0, TAU); c.fill(); } },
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
let lookN = -1, look = { cols: [], main: '#d9b98c', power: 0, combos: [], shot: null }, baseM = null;
export function buildLook(me) {
  if (lookN === me.order.length) return look; lookN = me.order.length; const combos = combosOf(me.c), T = {};
  for (const id of ['burn', 'flame', 'blast', 'flash', 'wildfire', 'scorch']) if (me.c[id]) T.ember = (T.ember || 0) + me.c[id]; for (const id of ['chill', 'freeze', 'shatter', 'brittle', 'snap']) if (me.c[id]) T.frost = (T.frost || 0) + me.c[id]; for (const id of ['spark', 'thunder', 'stun', 'overload', 'conduct']) if (me.c[id]) T.storm = (T.storm || 0) + me.c[id];
  for (const id of ['split', 'swarm', 'fork', 'pod', 'kindling', 'seeds']) if (me.c[id]) T.splinter = (T.splinter || 0) + me.c[id] * 0.7; for (const id of ['price', 'leech', 'rage']) if (me.c[id]) T.blood = (T.blood || 0) + me.c[id] * 0.7; for (const id of ['vanish', 'step', 'close', 'double']) if (me.c[id]) T.shadow = (T.shadow || 0) + me.c[id] * 0.6;
  for (const c of combos) T[c.theme] = (T[c.theme] || 0) + 3; const top = Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const cols = top.slice(0, 3).map((k) => GLOW[k] || THEMES[k].color), power = Math.min(1, me.order.length / 34 + combos.length * 0.16);
  look = { combos, themes: top, cols, main: trailColor(me.c), power, shot: forge(me.c, { cols, power }) }; return look;
}
// Your own shots never use red: red is only ever something that can hurt you.
const GLOW = { ember: '#ff7a2c', frost: '#6fc4ff', storm: '#b07cff', splinter: '#a8e05c', blood: '#ff9ad8', shadow: '#9a78d0', flight: '#7fe0c8', hunter: '#ffd890', volley: '#ffc04a', allies: '#ffa86a', craft: '#ffd76e' };

// ------------------------------------------------------------------ effects
// add: 1 glows, 2 is a glowing streak
export function puff(x, y, n, col, sp = 120, life = 0.4, size = 3, add = 0) { for (let i = 0; i < n && parts.length < MAXP; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life * (0.6 + Math.random() * 0.6), l: life, col, add, s: size * (0.6 + Math.random() * 0.8) }); } }
export function ringFx(x, y, r, col, t = 0.3, fill = 0, core = 0) { if (rings.length >= 70) return; if (core || fill) { let n = 0; for (const q of rings) if ((q.core || q.fill) && Math.hypot(q.x - x, q.y - y) < (q.r + r) * 0.6) n++; core /= 1 + n; fill /= 1 + n * 0.7; } rings.push({ x, y, r, col, t, l: t, fill, core }); } // overlapping blasts share their light
// Marks left on the ground: burnt, frosted or struck.
export function scarFx(x, y, r, col, t = 7) { for (const s of scars) if (s.col === col && Math.hypot(s.x - x, s.y - y) < r * 0.5) { s.t = t; return; } if (scars.length > 54) scars.shift(); scars.push({ x, y, r, col, t, l: t, a: Math.random() * 6 }); }
export function zapFx(e) { if (zaps.length < 46) { const p = []; const n = 6, dx = e.x1 - e.x0, dy = e.y1 - e.y0, L = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const j = i && i < n ? (Math.random() - 0.5) * L * 0.16 : 0; p.push(e.x0 + (dx * i) / n - (dy / L) * j, e.y0 + (dy * i) / n + (dx / L) * j); } const b = []; for (let q = 0; q < 2; q++) { const i = 2 * (1 + ((Math.random() * (n - 2)) | 0)), a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 2.2, l = Math.min(70, L * 0.35); b.push(p[i], p[i + 1], p[i] + Math.cos(a) * l * 0.5 + Math.random() * 8, p[i + 1] + Math.sin(a) * l * 0.5, p[i] + Math.cos(a + 0.3) * l, p[i + 1] + Math.sin(a + 0.3) * l); } zaps.push({ p, b, t: 0.18, mine: e.mine }); } }
export function numFx(u, d, crit, mine) {
  for (const n of nums) if (n.u === u && n.t > 0.35 && n.mine === mine) { n.d += d; n.t = Math.max(n.t, 0.55); n.crit ||= crit; return; } // stack hits on one target into one number
  if (nums.length < (mine ? (crit ? 15 : 9) : 24)) nums.push({ u, x: u.x, y: u.y - u.r - 6, d, crit, mine, t: 0.7 });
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
  g.lineCap = g.lineJoin = 'round'; baseM = g.getTransform();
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
      if (key === 'straw' && u.st8 === 1) k = 0.86; if (key === 'straw' && u.st8 === 2) k = 1.16; // crouch, then leap
      if (key === 'roller' || key === 'bullseye') { k = u.st8 === 2 ? 1 + Math.sin(w.t * 40) * 0.03 : 1; }
      if (key === 'crow' || key === 'crowmother') k = 1 + Math.sin(w.t * 13 + u.seed) * 0.07;
      if (key === 'lantern' && u.st8 === 1) k = 1.1 + Math.sin(w.t * 45) * 0.14;
      if (key === 'straw' || key === 'shield' || key === 'needle') a += Math.sin(w.t * 9 + u.seed * 5) * 0.1;
      const over = u.flies && !u.boss && me.alive && Math.abs(u.x - me.x) < 34 && Math.abs(u.y - me.y) < 34; if (over) g.globalAlpha = 0.5; // never lose yourself under a flock
      if (u.elite) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + Math.sin(w.t * 5 + u.seed) * 0.14; put(glowS('rgba(255,70,60,.9)'), x, y, 0, u.r / 15); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      put(figure(key + r + (u.elite ? 'e' : ''), r * 4.4, (c) => { if (u.elite) { c.fillStyle = '#e8c890'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(r * 0.3, s * r * 0.62); c.quadraticCurveTo(r * 1.1, s * r * 1.25, r * 1.5, s * r * 0.7); c.quadraticCurveTo(r * 1.0, s * r * 0.8, r * 0.62, s * r * 0.4); c.fill(); } } MOB[key](c, r); }, u.elite ? 'rgba(190,20,30,.3)' : null), x, y, a, k); if (over) g.globalAlpha = 1;
      if (key === 'needle') bow(x, y, u.ang, 15, u.st8 === 1 ? 1 - u.stT / 0.55 : 0, '#e0685a');
      if (u.haste > 0) { g.strokeStyle = 'rgba(240,198,89,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, u.r + 5, 0, TAU); g.stroke(); }
      if (u.hp < u.maxHp && !u.boss) bar(x, y - u.r - 9, Math.max(26, u.r * 1.5), u.hp / u.maxHp, '#d8a54a');
    }
    if (u.chill > 0 || u.frozen > 0) { g.globalAlpha = u.frozen > 0 ? 0.75 : 0.1 + u.chill * 0.045; g.fillStyle = '#a8dcff'; g.beginPath(); g.arc(x, y, u.r + (u.frozen > 0 ? 6 : 2), 0, TAU); g.fill(); g.globalAlpha = 1; }
    if (u.burn > 1 && Math.random() < 0.35) puff(x + (Math.random() - 0.5) * u.r, y + (Math.random() - 0.5) * u.r, 1, Math.random() < 0.5 ? '#ff8a3c' : '#ffd07a', 40, 0.45, 3.4);
    if (u.stun > 0) { g.strokeStyle = '#e4d2ff'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 3; i++) { const q = w.t * 9 + i * 2.1; g.moveTo(x + Math.cos(q) * (u.r + 5), y + Math.sin(q) * (u.r + 5)); g.lineTo(x + Math.cos(q + 0.4) * (u.r + 10), y + Math.sin(q + 0.4) * (u.r + 10)); g.lineTo(x + Math.cos(q + 0.8) * (u.r + 4), y + Math.sin(q + 0.8) * (u.r + 4)); } g.stroke(); }
    if (u.flash > 0) { g.globalAlpha = Math.min(0.6, u.flash * 7) * FL(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, u.r * 0.95, 0, TAU); g.fill(); g.globalAlpha = 1; }
  }
  if (me.alive && !(me.hidden > 0)) ring(lx(me), ly(me), me.r + 7);
  drawGrass(g, m, me, inView, w.t, w.mode === 'siege');
  beams(w, me, al, B, dt); swings(dt, me, B); if (dt) shed(w, me, B); arrows(w, me, al, B); allies(w, me, al, B, lx(me), ly(me));
  for (const a of w.archers) if (a.alive && a.orb.length) for (const k of a.orb) if (k.x !== undefined && inView(k.x, k.y)) { if (a !== me) shaft(k.x, k.y, k.an + Math.PI / 2, 13, '#ff6a58', 2.2); else if (k.orb) stamp(B.shot.orb, k.x, k.y, w.t * 3, (k.r / 27) * 0.9, 0.5, 0.5); else { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; stamp(B.shot.trail, k.x, k.y, k.an + Math.PI / 2, 0.28 + k.r * 0.016, 0.92, 0.5); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; stamp(B.shot.body, k.x, k.y, k.an + Math.PI / 2, 0.42 + k.r * 0.03, 0.8, 0.5); } g.setTransform(baseM); }
  fx(dt); arrows(w, me, al, B, true);
  // What can hurt you, and where you are, go on top of your own effects.
  if (w.tele) { g.strokeStyle = 'rgba(255,120,96,.9)'; g.lineWidth = 2.4; g.beginPath(); for (const z of w.tele) if (z.r) { g.moveTo(z.x + z.r, z.y); g.arc(z.x, z.y, z.r, 0, TAU); } else { const c = Math.cos(z.ang), q = Math.sin(z.ang); for (const k of [-1, 1]) { g.moveTo(z.x - q * z.w * k, z.y + c * z.w * k); g.lineTo(z.x - q * z.w * k + c * z.len, z.y + c * z.w * k + q * z.len); } } g.stroke(); }
  if (me.alive && !(me.hidden > 0)) { const x = lx(me), y = ly(me); ring(x, y, me.r + 7); if (w.units.length > 22) { const Y = y - me.r - 20 + Math.sin(w.t * 5) * 2; g.fillStyle = '#ffe8b8'; g.strokeStyle = '#1c0a0c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, Y + 11); g.lineTo(x - 10, Y - 3); g.lineTo(x, Y + 1); g.lineTo(x + 10, Y - 3); g.closePath(); g.stroke(); g.fill(); } }
  overhead(m, w.t, me);
  if (w.storm) stormEdge(w, vw, vh);
  if (o.aimLine && me.alive && me.s.type !== 'glaive' && !(me.s.type === 'beam' && me.beamT > 0)) { const R = me.s.range, a = me.ang, x = lx(me), y = ly(me); g.strokeStyle = 'rgba(255,230,190,.17)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!vig) { vig = mk(W / 4, H / 4); const c = vig.getContext('2d'), q = c.createRadialGradient(vig.width / 2, vig.height / 2, Math.min(vig.width, vig.height) * 0.35, vig.width / 2, vig.height / 2, Math.hypot(vig.width, vig.height) * 0.56); q.addColorStop(0, 'rgba(10,2,4,0)'); q.addColorStop(1, 'rgba(8,4,10,.44)'); c.fillStyle = q; c.fillRect(0, 0, vig.width, vig.height); }
  g.drawImage(vig, 0, 0, W, H);
  const lowHp = me.alive ? Math.max(0, 0.35 - me.hp / me.maxHp) * 1.1 : 0, hurtA = me.alive ? Math.max(0, 0.22 - me.hurtT) * 1.2 : 0;
  if (lowHp + hurtA > 0.01) { if (!redV) { redV = mk(160, 90); const q = redV.getContext('2d'), gr = q.createRadialGradient(80, 45, 46, 80, 45, 92); gr.addColorStop(0, 'rgba(190,20,36,0)'); gr.addColorStop(1, 'rgba(200,20,36,1)'); q.fillStyle = gr; q.fillRect(0, 0, 160, 90); } g.globalAlpha = Math.min(0.8, (lowHp + hurtA) * 1.7); g.drawImage(redV, 0, 0, W, H); g.globalAlpha = 1; }
  if (w.storm) minimap(w, me, o.mapBottom || 14);
}
const bar = (x, y, w, f, col) => { g.fillStyle = 'rgba(10,4,6,.7)'; g.beginPath(); g.roundRect(x - w / 2 - 1, y - 1, w + 2, 6, 3); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y, Math.max(2, w * Math.max(0, f)), 4, 2); g.fill(); };
function bow(x, y, a, R, pull, col) {
  pull = Math.max(0, Math.min(1, pull)); g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#2a1410'; g.lineWidth = 4.6; const bx = R + 4, by = R * (1.05 - pull * 0.12), tip = R * 0.45 - pull * 3;
  g.beginPath(); g.moveTo(tip, -by); g.quadraticCurveTo(bx + 5, 0, tip, by); g.stroke(); g.strokeStyle = col; g.lineWidth = 2.6; g.stroke();
  g.strokeStyle = 'rgba(245,235,220,.85)'; g.lineWidth = 1; g.beginPath(); g.moveTo(tip, -by); g.lineTo(tip - pull * R * 0.75, 0); g.lineTo(tip, by); g.stroke();
  if (pull > 0.05) { g.strokeStyle = '#efe0bd'; g.lineWidth = 2; g.beginPath(); g.moveTo(tip - pull * R * 0.75, 0); g.lineTo(bx + 6 - pull * 3, 0); g.stroke(); } g.restore();
}
// Staffs and glaives in the hand. A glaive follows its own swing.
function held(a, type, x, y, k, col, mine) {
  const sw = type === 'glaive' ? (a.swing > 0 ? (a.swingN || 1) * (0.5 - (1 - a.swing / 0.2)) * -a.s.arc * 0.9 : (a.swingN || 1) * a.s.arc * 0.42 - (a.draw || 0) * 0.3 * (a.swingN || 1)) : 0.12, L = type === 'glaive' ? Math.max(44, a.s.range * 0.62) : 34;
  g.save(); g.translate(x, y); g.rotate(a.ang + sw); g.scale(k, k); g.strokeStyle = '#1c0d0c'; g.lineWidth = 6; g.beginPath(); g.moveTo(-10, 9); g.lineTo(L * 0.62, 5); g.stroke(); g.strokeStyle = '#9a6640'; g.lineWidth = 3.2; g.stroke();
  if (type === 'glaive') { g.fillStyle = '#12070c'; g.beginPath(); g.moveTo(L * 0.55, 11); g.lineTo(L * 0.55, -3); g.quadraticCurveTo(L * 0.8, -12, L * 1.12, -1); g.quadraticCurveTo(L * 0.86, 13, L * 0.55, 11); g.fill(); const q = g.createLinearGradient(0, -8, 0, 11); q.addColorStop(0, '#ffffff'); q.addColorStop(0.5, '#b4c0ce'); q.addColorStop(1, '#5a6474'); g.fillStyle = q; g.beginPath(); g.moveTo(L * 0.58, 8.5); g.lineTo(L * 0.58, -1); g.quadraticCurveTo(L * 0.8, -9, L * 1.06, -0.5); g.quadraticCurveTo(L * 0.84, 10, L * 0.58, 8.5); g.fill(); }
  else { const c = mine ? look.cols[0] || (type === 'beam' ? '#ffc23c' : '#c08aff') : col, p = type === 'beam' ? (a.beamT > 0 ? 1 : 0.35) : a.draw || 0; g.strokeStyle = '#e9c069'; g.lineWidth = 2.6; g.beginPath(); g.arc(L * 0.72, 4.6, 6, 0.9, 5.4); g.stroke(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.5 * p; const G2 = glowS(c); g.drawImage(G2, L * 0.72 - 12 - p * 8, 4.6 - 12 - p * 8, 24 + p * 16, 24 + p * 16); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(L * 0.72, 4.6, 2 + p * 2.4, 0, TAU); g.fill(); }
  g.restore();
}
function drawArcher(w, a, me, x, y) {
  const mine = a === me || a.own === me, k = a.r / 17; if (a.hidden > 0) g.globalAlpha = mine ? 0.45 : 0.07;
  if (a.dashT > 0) { g.globalAlpha *= 0.35; for (const q of [0.5, 1]) put(archerSprite(a.cloak), x - Math.cos(a.dashA) * 26 * q, y - Math.sin(a.dashA) * 26 * q, a.ang, k); g.globalAlpha = a.hidden > 0 ? 0.45 : 1; }
  if (mine && a.kind !== 'decoy') { g.strokeStyle = 'rgba(255,226,170,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, a.r + 7, 0, TAU); g.stroke(); }
  put(archerSprite(a.cloak), x, y, a.ang, k);
  const wt = a.s?.type || 'bow', wc = mine ? '#e8c88a' : '#d9756a'; if (wt === 'bow') bow(x, y, a.ang, 16 * k, a.draw || 0, wc); else held(a, wt, x, y, k, wc, mine);
  if (a.kind === 'decoy') { g.globalAlpha = 0.5; put(sprite('dc', 50, (c) => straw(c, 16, 16)), x, y); g.globalAlpha = 1; bar(x, y - a.r - 12, 30, a.hp / a.maxHp, '#c9b98a'); return; }
  if (a.shell) { g.strokeStyle = 'rgba(170,220,255,.85)'; g.lineWidth = 2.5; g.fillStyle = 'rgba(150,210,255,.13)'; g.beginPath(); for (let i = 0; i <= 6; i++) { const q = (i / 6) * TAU + w.t * 0.3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * (a.r + 10), y + Math.sin(q) * (a.r + 10)); } g.fill(); g.stroke(); }
  if (mine) {
    if (a.draw > 0.02 && a.s.type !== 'beam' && a.s.draw / a.s.rate > 0.3) { g.strokeStyle = 'rgba(20,8,8,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, a.r + 13, a.ang - 0.75, a.ang + 0.75); g.stroke(); g.strokeStyle = a.stepT > 0 ? '#c9a6ff' : '#ffd98c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, a.r + 13, a.ang - 0.75, a.ang - 0.75 + 1.5 * Math.min(1, a.draw)); g.stroke(); }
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
// Copy one painted piece with (ax, ay) of it on the point (x, y).
function stamp(c, x, y, a, k, ax, ay, kx = 1) { const q = Math.cos(a) * k, s = Math.sin(a) * k, M = baseM; g.setTransform(M.a * q * kx, M.a * s * kx, -M.a * s, M.a * q, M.a * x + M.e, M.a * y + M.f); g.drawImage(c, -c.w * ax, -c.h * ay, c.w, c.h); }
function foeOrb(a, al) { const x = a.px + (a.x - a.px) * al, y = a.py + (a.y - a.py) * al, big = a.wave ? 1.1 : 1; g.globalAlpha = 0.85; put(glowS('rgba(255,60,44,.95)'), x, y, 0, (a.r * big) / 15); g.fillStyle = '#2a060a'; g.beginPath(); g.arc(x, y, a.r * 0.86, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#ff6a58'; g.lineWidth = 3; g.stroke(); }
// Your shots, in three layers: light, body, extras. Bounces and folded shots make them bigger and hotter.
function mineShots(w, list, al, B, alpha) {
  const S = B.shot; if (!S || !list.length) return; const P = list.map((a) => [a, a.px + (a.x - a.px) * al, a.py + (a.y - a.py) * al, Math.atan2(a.vy, a.vx), Math.hypot(a.vx, a.vy) || 1]);
  g.globalCompositeOperation = 'lighter';
  for (const [a, x, y, an, v] of P) {
    if (a.orb) { g.globalAlpha = 0.22 * alpha; for (const q of [0.24, 0.13]) stamp(S.orb, x - a.vx * q, y - a.vy * q, w.t * 2, (a.r / 27) * (1 - q * 1.6), 0.5, 0.5); continue; }
    if (a.wave) continue;
    if (a.gen) { g.globalAlpha = alpha * 0.9; stamp(S.shard, x, y, an, 0.36 + a.r * 0.075, 0.9, 0.5, Math.min(1, 0.4 + a.age * 5)); continue; }
    const k = 0.34 + a.r * 0.052, hot = Math.min(4, a.bounced || 0); g.globalAlpha = alpha * Math.min(1, 0.7 + hot * 0.1); stamp(S.trail, x, y, an, k * (1 + hot * 0.12), 0.93, 0.5, Math.min(0.75 + B.power * 0.35, 0.2 + (a.age * v) / 190));
    if (hot || a.fold > 1.5) { g.setTransform(baseM); g.globalAlpha = alpha * 0.3; put(glowS(S.a), x, y, 0, (a.r * (1.6 + hot * 0.5)) / 15); }
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, alpha + 0.15);
  for (const [a, x, y, an] of P) {
    if (a.orb) stamp(S.orb, x, y, w.t * (a.id % 2 ? 2.6 : -2.6), (a.r / 27) * (1 + Math.sin(w.t * 11 + a.id) * 0.05), 0.5, 0.5);
    else if (a.wave) stamp(S.wave, x, y, an, a.r / 30, 0.62, 0.5); else if (!a.gen) stamp(S.body, x, y, an, 0.36 + a.r * 0.056, 0.8, 0.5);
  }
  g.setTransform(baseM); g.globalAlpha = 1;
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; for (const [a, x, y] of P) if (a.lit) put(glowS('rgba(255,130,40,.9)'), x, y, 0, 0.5); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
function poly(pts) { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); }
function ribbon(pts, w, a, b, al) { g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round'; for (const [k, col, q] of [[4.6, b, 0.16], [2.7, a, 0.3]]) { g.strokeStyle = col; g.lineWidth = w * k; g.globalAlpha = q * al; poly(pts); g.stroke(); } g.globalCompositeOperation = 'source-over'; for (const [k, col, q] of [[1.7, a, 0.8], [0.62, '#fffbe8', 0.95]]) { g.strokeStyle = col; g.lineWidth = Math.max(1.5, w * k); g.globalAlpha = q * al; g.stroke(); } g.globalAlpha = 1; }
function beams(w, me, al, B, dt) {
  for (const a of w.archers) {
    if (!a.alive || a.s.type !== 'beam' && !(a.c.ray && a.rayOn > 0) || !inView(a.x, a.y, 500)) continue; const mine = a === me, x = a.px + (a.x - a.px) * al, y = a.py + (a.y - a.py) * al, L = B.shot?.L, c1 = mine ? B.cols[0] || '#ffc23c' : '#ff4a3a', c2 = mine ? B.cols[1] || c1 : '#ff4a3a';
    if (a.c.ray && a.rayOn > 0) ribbon(traceBeam(w, a, x, y, a.rayAng, { plain: true, pierce: 99, range: 470 }).pts, 5 * Math.min(1, a.rayOn * 6), mine ? '#ffd76e' : c1, mine ? '#ff9a3c' : c1, 0.85);
    if (a.s.type !== 'beam' || a.beamT <= 0) continue; const n = Math.min(CAPS.volley, a.s.fwd), fan = Math.min(0.2 * (n - 1), 0.9), heat = a.heat / HEAT.t, side = a.c.side || 0, angs = []; for (let i = 0; i < n; i++) angs.push([a.ang + (n === 1 ? 0 : (i / (n - 1) - 0.5) * fan), i === n >> 1 ? 1 : 0.72]); if (side) angs.push([a.ang + 1.571, 0.55], [a.ang - 1.571, 0.55]); if (side > 1) angs.push([a.ang + Math.PI, 0.55]); if (side > 2) for (const o of [0.785, -0.785, 2.356, -2.356]) angs.push([a.ang + o, 0.55]);
    for (const [an, k] of angs) {
      const T = traceBeam(w, a, x + Math.cos(an) * 26, y + Math.sin(an) * 26, an, { range: a.s.range - 26 }), main = k === 1, W0 = (a.s.size * (1.05 + (main ? heat * 0.7 : 0.1)) + a.s.fwd / n - 1) * k * (0.94 + Math.sin(w.t * 34) * 0.08); ribbon(T.pts, W0, c1, c2, mine ? 0.55 + 0.45 * k : 0.8); const e = T.pts[T.pts.length - 1];
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.85; for (let i = 1; i < T.pts.length; i++) { const p = T.pts[i]; put(glowS(c1), p[0], p[1], 0, (W0 * (T.hits.length || i < T.pts.length - 1 ? 5.4 : 2.6)) / 32); }
      if (mine && L) { // each element crawls along the beam
        const seg = (t) => { const i = Math.min(T.pts.length - 2, (t * (T.pts.length - 1)) | 0), f = t * (T.pts.length - 1) - i; return [T.pts[i][0] + (T.pts[i + 1][0] - T.pts[i][0]) * f, T.pts[i][1] + (T.pts[i + 1][1] - T.pts[i][1]) * f]; };
        g.globalAlpha = 0.9 * k; g.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) { const p = seg((w.t * 1.9 + i / 5) % 1); g.beginPath(); g.arc(p[0], p[1], W0 * 0.42, 0, TAU); g.fill(); }
        if (L.storm) { for (const [lw, col] of [[4, 'rgba(170,120,255,.5)'], [1.4, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let i = 0; i <= 14; i++) { const p = seg(Math.min(0.999, i / 14)), j = i && i < 14 ? Math.sin(i * 4.7 + Math.floor(w.t * 22) * 2.3) * (6 + Math.min(10, L.storm * 1.5)) : 0; g[i ? 'lineTo' : 'moveTo'](p[0] - Math.sin(an) * j, p[1] + Math.cos(an) * j); } g.stroke(); } }
        if (dt && L.ember && Math.random() < 0.5) { const p = seg(Math.random()); puff(p[0], p[1], 1, '#ff8a3c', 70, 0.4, 3.4, 1); } if (dt && L.frost && Math.random() < 0.4) { const p = seg(Math.random()); puff(p[0], p[1], 1, '#c4ecff', 60, 0.45, 3, 1); }
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; if (dt && mine && T.hits.length && main && Math.random() < 0.6) puff(e[0], e[1], 2, c1, 220, 0.22, 3, 2);
    }
  }
  for (let i = forks.length - 1; i >= 0; i--) { const f = forks[i]; f.t -= dt; if (f.t <= 0) { forks.splice(i, 1); continue; } ribbon([[f.x0, f.y0], [f.x1, f.y1]], 3.4, B.cols[1] || B.cols[0] || '#ffd76e', B.cols[0] || '#ffc23c', f.t / 0.16); }
}
export function forkFx(e) { if (forks.length < 12) forks.push({ ...e, t: 0.16 }); }
export function slashFx(e, mine) { if (slashes.length < 16) slashes.push({ ...e, mine, t: 0.22, l: 0.22 }); }
function swings(dt, me, B) { // a wide crescent that follows the blade
  for (let i = slashes.length - 1; i >= 0; i--) {
    const s = slashes[i]; s.t -= dt; if (s.t <= 0) { slashes.splice(i, 1); continue; } const p = 1 - s.t / s.l, open = Math.min(1, p * 2.6), half = s.arc / 2, a0 = s.dir > 0 ? -half : half - s.arc * open, a1 = s.dir > 0 ? -half + s.arc * open : half, fade = 1 - Math.max(0, p - 0.35) / 0.65, x = s.own.x, y = s.own.y, c1 = s.mine ? B.cols[0] || '#ffd98c' : '#ff5a48', c2 = s.mine ? B.cols[1] || c1 : c1;
    g.save(); g.translate(x, y); g.rotate(s.ang); g.globalCompositeOperation = 'lighter';
    for (const [ro, ri, col, al] of [[1.04, 0.34, c2, 0.16], [1, 0.6, c1, 0.34], [0.97, 0.8, c1, 0.6], [0.95, 0.89, '#ffffff', 0.85]]) { g.globalAlpha = al * fade; g.fillStyle = col; g.beginPath(); g.arc(0, 0, s.R * ro, a0, a1); const m = (a0 + a1) / 2, q = s.R * (ri * 2 - Math.cos((a1 - a0) / 2) * ro); if (a1 - a0 < 3) g.quadraticCurveTo(Math.cos(m) * Math.max(0, q), Math.sin(m) * Math.max(0, q), Math.cos(a0) * s.R * ro, Math.sin(a0) * s.R * ro); else g.arc(0, 0, s.R * ri, a1, a0, true); g.fill(); }
    g.restore(); g.globalAlpha = 1;
  }
}
// Everything that fights beside you.
const hawkS = () => figure('hawk', 60, (c) => { for (const s of [-1, 1]) for (let i = 4; i >= 0; i--) { c.save(); c.rotate(s * (1.15 + i * 0.22)); c.fillStyle = ['#c98a4e', '#b0733c', '#965e30', '#7c4a26', '#64391e'][i]; c.beginPath(); c.ellipse(14 - i, 0, 13 - i, 3.6, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#8a5a34'; c.beginPath(); c.moveTo(-5, -3); c.lineTo(-19, -6); c.lineTo(-19, 6); c.lineTo(-5, 3); c.fill(); ball(c, 0, 0, 6, '#a8713f'); ball(c, 8, 0, 4.4, '#f0dcb8'); c.fillStyle = '#ffb02e'; c.beginPath(); c.moveTo(11, -2); c.lineTo(17, 0); c.lineTo(11, 2); c.fill(); });
function allies(w, me, al, B, mx, my) {
  for (const a of w.archers) if (a.alive && a.hawks.length) for (const h of a.hawks) { const x = h.px + (h.x - h.px) * al, y = h.py + (h.y - h.py) * al; if (!inView(x, y)) continue; g.globalAlpha = 0.35; put(shadowS(), x + 10, y + 22, 0, 0.42); g.globalAlpha = 1; if (h.tgt) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.strokeStyle = B.cols[0] || '#ffd59a'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(h.ang) * 44, y - Math.sin(h.ang) * 44); g.stroke(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } g.save(); g.translate(x, y); g.rotate(h.ang); g.scale(1, h.tgt ? 0.6 : 0.86 + Math.sin(w.t * 12 + x * 0.01) * 0.2); const s = hawkS(); g.drawImage(s, -30, -30, 60, 60); g.restore(); if (a !== me) { g.strokeStyle = '#ff5a48'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 15, 0, TAU); g.stroke(); } }
  for (const q of w.rains) if (inView(q.x, q.y, q.r)) { const mine = q.own === me, col = mine ? '#ffd98c' : '#ff5a48'; g.globalAlpha = 0.5; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(q.x, q.y, q.r, 0, TAU); g.stroke(); g.fillStyle = col; g.globalAlpha = 0.07; g.fill(); g.globalAlpha = 0.9; g.strokeStyle = mine ? '#fff0c4' : '#ff8a70'; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < 16; i++) { const h = Math.sin(i * 91.7 + q.x) * 43758.5, f = h - Math.floor(h), an = i * 2.4, R = Math.sqrt((i + 0.5) / 16) * q.r, p = (w.t * 3.4 + f) % 1, up = (1 - p) * 190, x = q.x + Math.cos(an) * R + up * 0.24, y = q.y + Math.sin(an) * R - up; g.moveTo(x, y); g.lineTo(x + 6, y - 24); } g.stroke(); g.globalAlpha = 1; }
  if (me.c.thunder && me.alive) { const x = mx - 34 + Math.sin(w.t) * 6, y = my - 74 + Math.cos(w.t * 1.4) * 4; g.globalAlpha = 0.8; put(sprite('cloud', 96, (c) => { for (const [X, Y, R, q] of [[-20, 6, 17, '#3a2e58'], [20, 7, 16, '#352a50'], [0, 8, 20, '#443668'], [-10, -5, 17, '#5c4a88'], [11, -3, 16, '#54437c'], [-5, -9, 11, '#7c68ac']]) ball(c, X, Y, R, q, 0.3, -0.3); }), x, y, 0, 0.62 + me.c.thunder * 0.09); g.globalAlpha = 1; if (me.cloudT > 1.2) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.7 * FL(); put(glowS('#b58cff'), x, y, 0, 1.3); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } }
}
function ring(x, y, r) { g.strokeStyle = 'rgba(20,6,8,.6)'; g.lineWidth = 4.5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,232,184,.95)'; g.lineWidth = 2.2; g.stroke(); }
// foes: false draws your shots, true draws theirs.
function arrows(w, me, al, B, foes = false) {
  const tc = B.main;
  g.setTransform(baseM); const mine = [], bad = []; for (const a of w.arrows) if ((a.team !== me.team) === foes && inView(a.x, a.y, 40)) { if (!foes) mine.push(a); else if (a.orb || a.wave) foeOrb(a, al); else bad.push(a); }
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
  mineShots(w, mine, al, B, 0.45 + 0.55 * busy);
  if (bad.length) { g.globalAlpha = 0.5; g.fillStyle = '#1c0508'; g.beginPath(); for (const a of bad) { const x = a.px + (a.x - a.px) * al, y = a.py + (a.y - a.py) * al; g.moveTo(x + a.r + 5, y); g.arc(x, y, a.r + 5, 0, TAU); } g.fill(); g.globalAlpha = 1; batch(bad, '#ff3b30', '#ff8a70', '#ff4a3a', 1, 1); }
}
function fx(dt) {
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t -= dt; if (r.t <= 0) { rings.splice(i, 1); continue; } const p = 1 - r.t / r.l, R = r.r * (0.35 + 0.65 * Math.sqrt(p)); g.globalAlpha = (1 - p) * 0.8; if (r.fill) { g.fillStyle = r.col; g.globalAlpha = (1 - p) * r.fill; g.beginPath(); g.arc(r.x, r.y, R, 0, TAU); g.fill(); g.globalAlpha = (1 - p) * 0.6; } g.strokeStyle = r.col; g.lineWidth = 3 * (1 - p) + 1; g.beginPath(); g.arc(r.x, r.y, R, 0, TAU); g.stroke(); }
  g.globalCompositeOperation = 'lighter'; let left = 16; for (let i = rings.length - 1; i >= 0 && left; i--) { const r = rings[i]; if (!r.core || !inView(r.x, r.y, r.r)) continue; left--; const p = r.t / r.l; g.globalAlpha = p * p * r.core * FL(); put(glowS(r.col), r.x, r.y, 0, (r.r / 30) * (1.25 - p * 0.35)); } g.globalCompositeOperation = 'source-over';
  for (let i = zaps.length - 1; i >= 0; i--) if ((zaps[i].t -= dt) <= 0) zaps.splice(i, 1);
  for (const old of [0, 1]) { // all lightning goes down in one go, fading bolts first
    let any = false; g.beginPath(); for (const z of zaps) if ((z.t < 0.06) === !old && inView(z.p[0], z.p[1], 260)) { any = true; for (let k = 0; k < z.p.length; k += 2) g[k ? 'lineTo' : 'moveTo'](z.p[k], z.p[k + 1]); for (let k = 0; k < z.b.length; k += 6) { g.moveTo(z.b[k], z.b[k + 1]); g.lineTo(z.b[k + 2], z.b[k + 3]); g.lineTo(z.b[k + 4], z.b[k + 5]); } }
    if (!any) continue; g.globalAlpha = old ? 1 : 0.45; g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(130,80,255,.34)'; g.lineWidth = 13; g.stroke(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(180,130,255,.8)'; g.lineWidth = 4.5; g.stroke(); g.strokeStyle = '#f8f2ff'; g.lineWidth = 1.8; g.stroke();
  }
  g.globalAlpha = 1;
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; if (p.t <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; g.globalAlpha = Math.min(1, (p.t / p.l) * 1.3); if (p.add) continue; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.s * Math.min(1, p.t / p.l + 0.3), 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'lighter'; for (const p of parts) if (p.add) { const k = p.t / p.l; g.globalAlpha = Math.min(1, k * 1.3); if (p.add === 2) { g.strokeStyle = p.col; g.lineWidth = p.s * 0.7; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09); g.stroke(); } else put(glowS(p.col), p.x, p.y, 0, (p.s * (0.5 + k)) / 15); } g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1; g.textAlign = 'center';
  for (let i = nums.length - 1; i >= 0; i--) { const n = nums[i]; n.t -= dt; if (n.t <= 0) { nums.splice(i, 1); continue; } n.y -= 34 * dt; const s = Math.min(30, (n.mine ? 13 : 15) + Math.log10(Math.max(1, n.d)) * 3 + (n.crit ? 4 : 0)), tx = n.d < 1 ? '1' : n.d >= 1e6 ? (n.d / 1e6).toFixed(1) + 'M' : n.d >= 10000 ? (n.d / 1000).toFixed(n.d >= 1e5 ? 0 : 1) + 'k' : Math.round(n.d) + ''; g.globalAlpha = Math.min(1, n.t * 3); g.font = `700 ${s}px "Segoe UI",system-ui,sans-serif`; g.fillStyle = 'rgba(16,4,6,.75)'; g.fillText(tx, n.x + 1.5, n.y + 1.5); g.fillStyle = n.mine ? (n.crit ? '#ffd35c' : '#fff0dc') : '#ff7a6a'; g.fillText(tx, n.x, n.y); }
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
