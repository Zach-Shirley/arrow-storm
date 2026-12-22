// All sound is made here from plucked-string and noise models. No samples, nothing to license.
import { save } from './save.js';
let ac = null, master = null, buf = {}, last = {}, wind = null, ready = false;
const render = (sec, f) => { const n = (ac.sampleRate * sec) | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); f(d, ac.sampleRate, n); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); if (m) for (let i = 0; i < n; i++) d[i] /= m; return b; };
const noise = () => Math.random() * 2 - 1;
function pluck(d, sr, n, hz, damp, soft, start = 0, gain = 1) { // Karplus-Strong string
  const L = Math.max(2, Math.round(sr / hz)), q = new Float32Array(L); let lp = 0; for (let i = 0; i < L; i++) { lp += (noise() - lp) * soft; q[i] = lp; }
  for (let i = start, k = 0; i < n; i++, k++) { const a = q[k % L], b = q[(k + 1) % L]; q[k % L] = (a + b) * 0.5 * damp; d[i] += a * gain; }
}
function thud(d, sr, n, hz, dec, cut, gain = 1, start = 0) { let lp = 0; for (let i = start; i < n; i++) { const t = (i - start) / sr; lp += (noise() - lp) * cut; d[i] += gain * (Math.sin(6.283 * hz * t * (1 - t * 1.5)) * 0.6 + lp * 1.6) * Math.exp(-t * dec) * Math.min(1, t * 900); } }
function build() {
  buf.shot = render(0.32, (d, s, n) => { pluck(d, s, n, 92, 0.94, 0.5, 0, 0.8); let lp = 0; for (let i = 0; i < n; i++) { const t = i / s; lp += (noise() - lp) * 0.35; d[i] += lp * Math.exp(-Math.abs(t - 0.03) * 38) * 0.5; } for (let i = 0; i < n; i++) d[i] *= Math.exp(-(i / s) * 11); });
  buf.hit = render(0.16, (d, s, n) => thud(d, s, n, 150, 42, 0.45));
  buf.crit = render(0.24, (d, s, n) => { thud(d, s, n, 110, 26, 0.6); thud(d, s, n, 260, 34, 0.8, 0.6, (s * 0.012) | 0); });
  buf.hurt = render(0.26, (d, s, n) => thud(d, s, n, 82, 17, 0.16));
  buf.blast = render(0.6, (d, s, n) => thud(d, s, n, 56, 8, 0.12, 1.2));
  buf.bolt = render(0.3, (d, s, n) => { let g = 0; for (let i = 0; i < n; i++) { const t = i / s; if (Math.random() < 0.02) g = Math.random(); d[i] = noise() * g * Math.exp(-t * 15); g *= 0.996; } });
  buf.dash = render(0.26, (d, s, n) => { let lp = 0, l2 = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (noise() - lp) * (0.08 + 0.3 * Math.sin(t * 3.14)); l2 += (lp - l2) * 0.05; d[i] = (lp - l2) * Math.sin(t * 3.14) ** 2; } });
  buf.down = render(0.5, (d, s, n) => { thud(d, s, n, 95, 12, 0.3); for (let k = 0; k < 5; k++) thud(d, s, n, 300 + k * 60, 45, 0.8, 0.3, (s * (0.05 + k * 0.045)) | 0); });
  buf.level = render(1.5, (d, s, n) => { [196, 293.7, 392, 493.9].forEach((h, i) => pluck(d, s, n, h, 0.996, 0.25, (s * i * 0.085) | 0, 0.7)); });
  buf.pick = render(0.8, (d, s, n) => { pluck(d, s, n, 294, 0.993, 0.3, 0, 0.8); pluck(d, s, n, 440, 0.993, 0.3, (s * 0.06) | 0, 0.6); });
  buf.horn = render(1.7, (d, s, n) => { let lp = 0; for (let i = 0; i < n; i++) { const t = i / s, f = 98 * (1 + 0.006 * Math.sin(t * 30)), e = Math.min(1, t * 7) * Math.min(1, (1.7 - t) * 2.2); let v = 0; for (let k = 1; k < 9; k++) v += Math.sin(6.283 * f * k * t) / k; lp += (v - lp) * (0.05 + 0.08 * e); d[i] = lp * e; } });
  buf.win = render(2.6, (d, s, n) => { [147, 220, 294, 370, 440, 587].forEach((h, i) => pluck(d, s, n, h, 0.997, 0.22, (s * i * 0.12) | 0, 0.7)); });
  buf.lose = render(1.8, (d, s, n) => { [220, 174.6, 146.8].forEach((h, i) => pluck(d, s, n, h, 0.996, 0.18, (s * i * 0.22) | 0, 0.8)); });
  buf.click = render(0.07, (d, s, n) => thud(d, s, n, 420, 80, 0.5));
  buf.ice = render(0.35, (d, s, n) => { for (let k = 0; k < 6; k++) { const o = (s * k * 0.02) | 0, h = 1500 + Math.random() * 1800; for (let i = o; i < n; i++) { const t = (i - o) / s; d[i] += Math.sin(6.283 * h * t) * Math.exp(-t * 38) * 0.4 + noise() * Math.exp(-t * 120) * 0.3; } } });
  buf.wind = render(6, (d, s, n) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / n, g = 0.5 + 0.3 * Math.sin(t * 6.283) + 0.2 * Math.sin(t * 6.283 * 3); a += (noise() - a) * 0.02; b += (a - b) * 0.06; d[i] = b * g; } const f = (s * 0.4) | 0; for (let i = 0; i < f; i++) d[i] = d[i] * (i / f) + d[n - f + i] * (1 - i / f); });
}
export function unlockAudio() {
  if (ready) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination); build(); ready = true; setVolume();
    wind = ac.createBufferSource(); wind.buffer = buf.wind; wind.loop = true; wind.loopEnd = 5.6; const g = ac.createGain(); g.gain.value = 0.09; wind.connect(g); g.connect(master); wind.start();
  } catch { ready = false; }
}
export function setVolume() { if (master) master.gain.value = save.set.mute ? 0 : save.set.vol; }
export function quiet(on) { if (ac) on ? ac.suspend() : ac.resume(); }
// gap: the shortest time between two of the same sound, so big builds do not turn to static
export function play(name, vol = 1, rate = 1, gap = 0.035, pan = 0) {
  if (!ready || save.set.mute || !buf[name] || ac.state !== 'running') return;
  const t = ac.currentTime; if (last[name] && t - last[name] < gap) return; last[name] = t;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = vol; s.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, pan)); g.connect(p); p.connect(master); } else g.connect(master);
  s.start();
}
