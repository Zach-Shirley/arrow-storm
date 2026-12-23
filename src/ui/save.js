const KEY = 'arrow-storm:v1';
const FRESH = () => ({ v: 1, feats: {}, bow: 'long', cloak: 0, mode: 'arena', diff: 'easy', map: 'field', best: {}, runs: 0, seen: {}, combos: {}, siegeRun: null, set: { mute: false, vol: 0.7, shake: true, nums: true, auto: null, exact: false, flash: true } });
export let save = FRESH();
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d === 'object') { const f = FRESH(); save = { ...f, ...d, set: { ...f.set, ...(d.set || {}) } }; for (const k of ['feats', 'best', 'seen', 'combos']) if (!save[k] || typeof save[k] !== 'object') save[k] = {}; } } catch { save = FRESH(); }
  return save;
}
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }
export function wipe() { const set = save.set; save = { ...FRESH(), set }; store(); }

export const CLOAKS = [
  { name: 'Ember red', c: '#b8323f' }, { name: 'Moss', c: '#5f7f45' }, { name: 'Dusk blue', c: '#46618f' },
  { name: 'Straw gold', c: '#c9963c', feat: 'level20' }, { name: 'Bone', c: '#cfc3ae', feat: 'hit' }, { name: 'Plum', c: '#7d4a83', feat: 'theme' }, { name: 'Teal', c: '#2f8a84', feat: 'spoils' },
  { name: 'Night', c: '#2e2a3d', feat: 'winMed' }, { name: 'Rose', c: '#d4768c', feat: 'winEasy' }, { name: 'Copper', c: '#b5623a', feat: 'siegeHard' }, { name: 'Ice', c: '#a9cfe6', feat: 'endless' }, { name: 'Crown gold', c: '#f0c659', feat: 'winHard' },
];
// Feats unlock variety, never raw power. test(r) gets the run result.
const T = (r, id) => r.cards[id] || 0;
export const FEATS = [
  { id: 'first', name: 'First flight', text: 'Finish any run.', gives: 'Shortbow', key: 'short', test: () => true },
  { id: 'wave5', name: 'Bullseye', text: 'Clear wave 5 of a siege.', gives: 'Crossbow', key: 'cross', test: (r) => r.cleared >= 5 },
  { id: 'wave10', name: 'Scared the crows', text: 'Clear wave 10 of a siege.', gives: 'Twin Bow', key: 'twin', test: (r) => r.cleared >= 10 },
  { id: 'king', name: 'Kindling for winter', text: 'Defeat the Wicker King on wave 15.', gives: 'Curved Bow', key: 'curve', test: (r) => r.cleared >= 15 },
  { id: 'top10', name: 'Still standing', text: 'Finish in the top 10 of an arena.', gives: 'the Broken Mill map', key: 'mill', test: (r) => r.mode === 'arena' && r.place <= 10 },
  { id: 'shards', name: 'Splinter group', text: 'Deal 2,500 damage with shards in one run.', gives: 'the Shatter Bow card', key: 'shatter', test: (r) => (r.by.shard || 0) >= 2500 },
  { id: 'bolts', name: 'Weather report', text: 'Deal 1,500 damage with lightning in one run.', gives: 'the Overload card', key: 'thunder', test: (r) => (r.by.bolt || 0) >= 1500 },
  { id: 'hunter', name: 'Better archer', text: 'Defeat 3 archers in one arena.', gives: 'the Bow Stand card', key: 'sentry', test: (r) => r.mode === 'arena' && r.kills >= 3 },
  { id: 'level20', name: 'Full quiver', text: 'Reach level 20 in one run.', gives: 'a Straw gold cloak', test: (r) => r.lvl >= 20 },
  { id: 'hit', name: 'That left a mark', text: 'Deal 800 damage with a single hit.', gives: 'a Bone cloak', test: (r) => r.best >= 800 },
  { id: 'theme', name: 'Specialist', text: 'Hold 8 cards of one theme in one run.', gives: 'a Plum cloak', test: (r) => Math.max(0, ...Object.values(r.themes)) >= 8 },
  { id: 'spoils', name: 'To the victor', text: 'Take 2 spoils cards in one arena.', gives: 'a Teal cloak', test: (r) => r.spoils >= 2 },
  { id: 'winEasy', name: 'Last archer', text: 'Win an arena.', gives: 'a Rose cloak', test: (r) => r.mode === 'arena' && r.place === 1 },
  { id: 'winMed', name: 'Storm proof', text: 'Win an arena on Medium or Hard.', gives: 'a Night cloak', test: (r) => r.mode === 'arena' && r.place === 1 && r.diff !== 'easy' },
  { id: 'winHard', name: 'Eye of the storm', text: 'Win an arena on Hard.', gives: 'a Crown gold cloak', test: (r) => r.mode === 'arena' && r.place === 1 && r.diff === 'hard' },
  { id: 'siegeHard', name: 'Fierce harvest', text: 'Clear wave 15 on Fierce.', gives: 'a Copper cloak', test: (r) => r.cleared >= 15 && r.diff === 'hard' },
  { id: 'endless', name: 'No end in sight', text: 'Clear wave 20 of a siege.', gives: 'an Ice cloak', test: (r) => r.cleared >= 20 },
];
export const unlockedKeys = () => new Set(FEATS.filter((f) => f.key && save.feats[f.id]).map((f) => f.key));
export function award(r) { const got = []; for (const f of FEATS) if (!save.feats[f.id] && f.test(r)) { save.feats[f.id] = Date.now(); got.push(f); } return got; }
