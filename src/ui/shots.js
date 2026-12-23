// What your shots look like. Every element you carry adds its own layer, and stacks make it bigger:
// fire wraps the shot, frost grows crystals on it, lightning crawls along it, splinters barb it.
// Each look is painted once when your build changes, then only copied.
const TAU = Math.PI * 2, K = 3, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w * K; c.height = h * K; const g = c.getContext('2d'); g.scale(K, K); g.lineCap = g.lineJoin = 'round'; c.w = w; c.h = h; return [c, g]; };
const rgba = (h, a) => { const v = parseInt(h.slice(1), 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
const poly = (g, p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const grad = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
const soft = (g, x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(col, a)); q.addColorStop(0.4, rgba(col, a * 0.4)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
const zig = (g, x0, x1, y, amp, seed) => { g.beginPath(); g.moveTo(x0, y); for (let i = 1; i <= 8; i++) g.lineTo(x0 + ((x1 - x0) * i) / 8, y + (i === 8 ? 0 : Math.sin(i * 5.3 + seed) * amp)); };
const C = { ember: '#ff7a2c', frost: '#7fd0ff', storm: '#b588ff', splinter: '#a8e05c', gold: '#ffd070' };
export function forge(c, B) {
  const n = (...q) => q.reduce((t, id) => t + (c[id] || 0), 0), L = { ember: n('burn', 'blast', 'flame', 'flash'), frost: n('chill', 'freeze', 'brittle', 'shatter'), storm: n('spark', 'thunder', 'overload', 'conduct', 'stun'), splinter: n('split', 'pod', 'kindling', 'fork', 'family') };
  const big = Math.min(1, n('heavy') / 8 + n('siege', 'single', 'giant') * 0.3), needle = Math.min(3, n('pierce')), crit = Math.min(1, n('crit', 'critd') / 6), ghost = !!c.ghost, a = B.cols[0] || C.gold, b = B.cols[1] || a, out = { L, a, b };
  // trail: tip at x=236. Outer colour, inner colour, white core, then one layer per element.
  { const [t, g] = mk(256, 72), y = 36, w = 9 + 9 * B.power + big * 5; g.globalCompositeOperation = 'lighter';
    const tail = (h, col, al, x0) => { g.fillStyle = grad(g, x0, 0, 236, 0, rgba(col, 0), rgba(col, al * 0.4), rgba(col, al)); g.beginPath(); g.moveTo(240, y); g.quadraticCurveTo(222, y - h, 190, y - h * 0.8); g.quadraticCurveTo(110, y - h * 0.3, x0, y); g.quadraticCurveTo(110, y + h * 0.3, 190, y + h * 0.8); g.quadraticCurveTo(222, y + h, 240, y); g.fill(); };
    tail(w * 1.7, b, 0.2 + 0.12 * B.power, 20); tail(w * 0.85, a, 0.55, 40); tail(w * 0.3, '#ffffff', 0.6, 90);
    if (L.ember) for (let i = 0; i < 5 + L.ember * 2; i++) { const x = 216 - i * 12, h = 8 + Math.min(12, L.ember * 2.2) * (1 - i / 22), s = i % 2 ? 1 : -1; g.fillStyle = rgba(i % 3 ? '#ff7a26' : '#ffc04a', 0.5 * (1 - i / 20)); g.beginPath(); g.moveTo(x + 10, y); g.quadraticCurveTo(x, y + s * h * 1.1, x - 16, y + s * h * 1.25); g.quadraticCurveTo(x - 8, y + s * h * 0.4, x - 12, y); g.fill(); }
    if (L.storm) for (let i = 0; i < Math.min(4, 1 + L.storm / 2); i++) for (const [lw, col, al] of [[4, C.storm, 0.35], [1.3, '#ffffff', 0.9]]) { g.strokeStyle = rgba(col, al); g.lineWidth = lw; zig(g, 100 + i * 14, 230, y, 7 + Math.min(12, L.storm * 1.6), i * 2.1); g.stroke(); }
    if (L.frost) for (let i = 0; i < 4 + L.frost * 2; i++) { const x = 210 - i * 11, q = (i % 2 ? 1 : -1) * (5 + ((i * 7) % 9)); g.fillStyle = rgba('#dff4ff', 0.8 * (1 - i / 18)); poly(g, [x, y + q - 3, x + 2.4, y + q, x, y + q + 3, x - 2.4, y + q]); }
    if (crit > 0) soft(g, 228, y, 18 + 14 * crit, '#ffe08a', 0.6 * crit); out.trail = t; }
  // body: the arrow itself, tip at x=66
  { const [t, g] = mk(84, 44), y = 22, wood = ghost ? '#a8fff0' : L.splinter > 2 ? '#8fbf58' : '#e2be84', hx = 12 + big * 7 + needle * 2, hy = 5.5 + big * 5 - needle * 0.7; g.globalAlpha = ghost ? 0.75 : 1;
    g.strokeStyle = 'rgba(16,6,8,.85)'; g.lineWidth = 5.5 + big * 2; g.beginPath(); g.moveTo(14, y); g.lineTo(58, y); g.stroke(); g.strokeStyle = wood; g.lineWidth = 2.8 + big * 1.8; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(16, y - 0.9); g.lineTo(56, y - 0.9); g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = 'rgba(16,6,8,.8)'; poly(g, [26, y, 20, y + s * 8, 7, y + s * 8.6, 12, y]); g.fillStyle = s < 0 ? '#e8606a' : '#a82c3c'; poly(g, [24, y + s, 19, y + s * 6.4, 9, y + s * 7, 13.5, y + s]); }
    if (L.splinter) for (let i = 0; i < Math.min(5, L.splinter); i++) for (const s of [-1, 1]) { g.fillStyle = s < 0 ? '#e2ffae' : '#7fb03c'; poly(g, [50 - i * 6, y + s * 1.2, 42 - i * 6, y + s * 6.2, 45 - i * 6, y + s * 1.2]); }
    const col = L.frost ? '#a8e2ff' : L.ember ? '#ffb45a' : crit > 0.3 ? '#ffdc7a' : '#eef2f6', dk = L.frost ? '#3f86bc' : L.ember ? '#b83c1c' : crit > 0.3 ? '#a8702a' : '#76808e', X = 67;
    g.fillStyle = 'rgba(14,5,8,.9)'; poly(g, [X + 3, y, X - hx - 2, y - hy - 2.4, X - hx * 0.66, y, X - hx - 2, y + hy + 2.4]); g.fillStyle = col; poly(g, [X, y, X - hx, y - hy, X - hx * 0.7, y]); g.fillStyle = dk; poly(g, [X, y, X - hx, y + hy, X - hx * 0.7, y]); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(X, y); g.lineTo(X - hx, y - hy); g.stroke();
    if (L.frost) for (let i = 0; i < Math.min(6, 1 + L.frost); i++) { const s = i % 2 ? 1 : -1, x = 56 - i * 4; g.fillStyle = i % 3 ? '#d6f2ff' : '#7cc0ea'; poly(g, [x + 3, y + s, x - 5, y + s * (8 + big * 3), x - 2, y + s]); }
    out.body = t; }
  // shard: a two-sided splinter in your second colour, tip at x=74
  { const [t, g] = mk(84, 28), y = 14, col = L.splinter ? C.splinter : b; g.globalCompositeOperation = 'lighter'; g.fillStyle = grad(g, 0, 0, 74, 0, rgba(col, 0), rgba(col, 0.75)); poly(g, [2, y, 60, y - 6 - B.power * 3, 74, y, 60, y + 6 + B.power * 3]); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(14,6,10,.75)'; poly(g, [78, y, 60, y - 6, 44, y, 60, y + 6]); g.fillStyle = '#ffffff'; poly(g, [75, y, 60, y - 4, 48, y]); g.fillStyle = rgba(col, 1); poly(g, [75, y, 60, y + 4, 48, y]); out.shard = t; }
  // orb, 100 wide, radius 27
  { const [t, g] = mk(108, 108); g.translate(54, 54); const col = L.ember > L.frost && L.ember > L.storm ? '#ff8a3a' : L.frost > L.storm ? '#6fc4ff' : L.storm ? '#a878ff' : B.cols[0] || '#c08aff'; g.globalCompositeOperation = 'lighter'; soft(g, 0, 0, 54, col, 0.75); g.globalCompositeOperation = 'source-over';
    if (L.ember) for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * TAU); g.fillStyle = i % 2 ? 'rgba(255,120,40,.85)' : 'rgba(255,190,80,.85)'; const h = 6 + Math.min(12, L.ember * 2); g.beginPath(); g.moveTo(22, -7); g.quadraticCurveTo(32, -4, 27 + h, 6); g.quadraticCurveTo(26, 6, 22, 7); g.fill(); g.restore(); }
    if (L.frost) for (let i = 0; i < 6 + Math.min(4, L.frost); i++) { g.save(); g.rotate((i / (6 + Math.min(4, L.frost))) * TAU + 0.3); g.fillStyle = '#e4f7ff'; poly(g, [22, -4, 36 + (i % 2) * 5, 0, 22, 0]); g.fillStyle = '#6fb4e2'; poly(g, [22, 4, 36 + (i % 2) * 5, 0, 22, 0]); g.restore(); }
    const q = g.createRadialGradient(-9, -10, 1, 0, 0, 27); q.addColorStop(0, '#ffffff'); q.addColorStop(0.28, rgba(col, 0.95)); q.addColorStop(0.55, rgba(col, 0.8)); q.addColorStop(1, 'rgba(24,8,30,.95)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 27, 0, TAU); g.fill(); g.strokeStyle = rgba(col, 1); g.lineWidth = 1.6; g.stroke();
    g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { g.strokeStyle = `rgba(255,255,255,${0.65 - i * 0.12})`; g.lineWidth = 1.8; g.beginPath(); g.ellipse(0, 0, 23 - i * 3, 9 + i * 3, i * 0.8, 0.2, 3.5); g.stroke(); }
    if (L.storm) for (let i = 0; i < Math.min(6, 2 + L.storm); i++) { g.save(); g.rotate(i * 1.35); for (const [w, c2] of [[4, 'rgba(180,130,255,.45)'], [1.3, '#ffffff']]) { g.strokeStyle = c2; g.lineWidth = w; zig(g, 14, 46, 0, 6, i); g.stroke(); } g.restore(); } out.orb = t; }
  // a flying blade of wind, 60 wide
  { const [t, g] = mk(70, 110); g.translate(16, 55); g.globalCompositeOperation = 'lighter'; for (const [o, i, col, al] of [[52, -4, b, 0.35], [44, 8, a, 0.75], [40, 20, '#ffffff', 0.95]]) { g.fillStyle = rgba(col, al); g.beginPath(); g.moveTo(0, -46); g.quadraticCurveTo(o * 1.55, 0, 0, 46); g.quadraticCurveTo(i * 1.5, 0, 0, -46); g.fill(); } out.wave = t; }
  return out;
}
