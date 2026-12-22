import { makeRng } from './rng.js';
// Obstacles are circles {x,y,r} or boxes {x,y,hw,hh}. Coordinates start at the arena's top left.
export const MAPS = {
  field: { name: 'Harvest Field', blurb: 'Hay bales and open ground.', tint: ['#2b1517', '#381b1b'] },
  stones: { name: 'Standing Stones', blurb: 'Rings of round stones. Good for bounces.', tint: ['#1f1720', '#2b1f2a'] },
  mill: { name: 'Broken Mill', blurb: 'Ruined walls, short sight lines and doorways.', tint: ['#2a1a14', '#35211a'], lock: 'mill' },
};
export function buildMap(id, mode) {
  const arena = mode === 'arena';
  const W = arena ? 3400 : 1600, H = arena ? 3400 : 1200;
  const obs = [], cx = W / 2, cy = H / 2;
  const box = (x, y, hw, hh) => obs.push({ x, y, hw, hh });
  const cir = (x, y, r) => obs.push({ x, y, r });
  if (id === 'stones') {
    const rings = arena ? [[330, 6], [760, 11], [1230, 17]] : [[270, 5], [500, 8]];
    rings.forEach(([R, n], k) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + k * 0.4;
        const x = cx + Math.cos(a) * R * (arena ? 1 : 1.28), y = cy + Math.sin(a) * R * (arena ? 1 : 0.9);
        cir(x, y, 34 + ((i * 7 + k * 5) % 4) * 7);
      }
    });
  } else if (id === 'mill') {
    const rooms = arena ? [[800, 800], [2600, 800], [800, 2600], [2600, 2600], [1700, 620], [1700, 2780], [620, 1700], [2780, 1700], [1250, 1300], [2150, 2100], [2150, 1300], [1250, 2100]] : [[430, 360], [1170, 840], [1170, 360], [430, 840]];
    const s = arena ? 1 : 0.62;
    rooms.forEach(([x, y], i) => {
      const L = 190 * s;
      if (i % 2 === 0) { box(x - L * 0.55, y - L, L * 0.45, 16); box(x + L * 0.75, y - L, L * 0.25, 16); box(x - L, y, 16, L * 0.6); box(x + L, y + L * 0.4, 16, L * 0.6); box(x, y + L, L * 0.5, 16); }
      else { box(x, y - L * 0.7, L * 0.7, 16); box(x - L * 0.7, y + L * 0.3, 16, L * 0.6); box(x + L * 0.6, y + L * 0.5, 16, L * 0.4); }
    });
    if (arena) { cir(1700, 1700, 80); }
  } else {
    const rng = makeRng(arena ? 77 : 41), n = arena ? 48 : 9;
    let guard = 0;
    while (obs.length < n && guard++ < 4000) {
      const x = rng.range(140, W - 140), y = rng.range(140, H - 140), r = rng.range(36, 58);
      if (Math.hypot(x - cx, y - cy) < 190) continue;
      if (obs.some((o) => Math.hypot(o.x - x, o.y - y) < 230)) continue;
      if (rng() < 0.3) box(x, y, rng() < 0.5 ? 85 : 20, 0); else cir(x, y, r);
      const o = obs[obs.length - 1];
      if (o.hw) o.hh = o.hw > 50 ? 20 : 85;
    }
  }
  return { id, W, H, obs };
}
