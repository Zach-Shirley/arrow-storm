import { createWorld, step, makeOffer, takeCard, giveCard, recompute, need, BOWS, DT, blocked, unseen, stormTarget, PVP, REST, MASTER, MASTERS, mastered, AID } from '../rules/world.js';
import { CARDS, CARD, THEMES, RARITY, WORDS, word, synergies, modernize, SHARD_BASE, SHARD_RANGE } from '../rules/cards.js';
import { MAPS, TERRAIN, GRASS, ROOMS } from '../rules/maps.js';
import { COMBOS, combosOf, completes, hasCombo } from '../rules/combos.js';
import { SKILLS } from '../rules/bots.js';
import { SIEGE_DIFF, LAST_WAVE, TRICKS } from '../rules/siege.js';
import { initRender, resize, draw, cam, puff, ringFx, scarFx, zapFx, numFx, slashFx, forkFx, inView, resetFx, viewSize, buildLook } from './render.js';
import { save, load, store, wipe, CLOAKS, FEATS, unlockedKeys, award } from './save.js';
import { unlockAudio, setVolume, play, quiet, setHeat, note } from './audio.js';
import { pic, hang } from './art.js';

const $ = (s) => document.querySelector(s), ov = $('#ov'), hud = $('#hud'), cv = $('#c');
load(); initRender(cv);
const touchFirst = matchMedia('(pointer:coarse)').matches;
if (save.set.auto === null) save.set.auto = touchFirst;
let w = null, me = null, state = 'menu', offer = null, offerAt = 0, acc = 0, lastT = 0, snap = true, spoilsTaken = 0, endT = 0, lost = false, touch = touchFirst, startWave = 0;
const keys = new Set(), mouse = { x: innerWidth / 2, y: 0, down: false }, st = { l: null, r: null }; let dashQ = false;
const NAMES = 'Wren,Tamsin,Oakley,Bram,Isolde,Fenn,Marrow,Pike,Juniper,Sorrel,Quill,Hawthorn,Ash,Rook,Linnet,Bracken,Teasel,Garrick,Maple,Corin,Thistle,Vesper,Alder,Heron,Birch,Nettle,Osric,Flint,Rowan,Sable'.split(',');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (n) => Math.round(n).toLocaleString('en-US'), clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ------------------------------------------------------------------ run control
function start(o = {}) {
  const mode = o.mode || save.mode, diff = o.diff || save.diff, map = o.map || save.map, seed = o.seed || (Math.random() * 2 ** 31) | 0, un = unlockedKeys(); store(); resetFx();
  const human = { name: 'You', bow: save.bow, cloak: save.cloak }; let archers = [human];
  if (mode === 'arena') {
    const nm = NAMES.slice().sort(() => Math.random() - 0.5), bows = Object.keys(BOWS).filter((b) => !BOWS[b].lock || un.has(BOWS[b].lock)), S = SKILLS[diff].styles;
    for (let i = 0; i < 23; i++) archers.push({ name: nm[i], bot: true, skill: diff, style: S[i % S.length], bow: bows[(Math.random() * bows.length) | 0], cloak: (i + 1 + ((Math.random() * 3) | 0)) % CLOAKS.length });
  }
  const cp = o.resume, old = cp && modernize(cp.order); if (cp) human.build = old.order; // cards merged since the run was saved come back as free picks
  const journey = mode === 'journey'; w = createWorld({ mode: journey ? 'siege' : mode, journey, room: cp ? cp.wave + 1 : 1, diff, map, seed: cp?.seed || seed, archers, unlocked: un, fx: true }); me = w.archers[0]; spoilsTaken = 0; startWave = 0;
  if (cp) { w.wave = startWave = cp.wave; w.endless = cp.wave >= LAST_WAVE; me.lvl = cp.lvl; me.xp = cp.xp; me.rerolls = cp.rerolls; me.breath = cp.breath; Object.assign(me, cp.st || {}); me.pending = (cp.st?.pending || 0) + old.spare; if (cp.v !== 2) me.pending = Math.min(12, me.pending + 1); me.by = { ...(cp.by || {}) }; w.t = cp.t || 0; recompute(me); me.hp = Math.min(me.maxHp, cp.hp); }
  if (mode !== 'arena' && !cp) save.siegeRun = null; $('#fade').className = '';
  toastQ.length = 0; toastT = 0; offer = null; state = 'play'; acc = 0; endT = 0; snap = true; mouse.down = false; dashQ = false; st.l = st.r = null; keys.clear(); hide(); hud.hidden = false; $('#bDash').hidden = !touch; feed.length = 0; $('#feed').innerHTML = ''; streak = heat = 0; $('#streak').className = ''; named = new Set(combosOf(me.c).map((k) => k.id)); refreshBuild(); setMuteIcon();
  toast(mode === 'arena' ? 'Outlast 23 archers' : cp ? (journey ? `Back to ${roomName(cp.wave + 1)}` : `Back to wave ${cp.wave + 1}`) : journey ? 'Clear every room' : 'Hold the field', mode === 'arena' ? 'Shoot straw targets to level up. Stay inside the red ring.' : touch ? (save.set.auto === false ? 'Left thumb moves. Right thumb aims and attacks.' : 'Left thumb moves. You attack on your own, or aim with your right thumb.') : 'WASD to move. Hold the mouse to attack. Space to dodge.', cp ? 3.4 : 5);
}
const kindOf = () => (w.journey ? 'journey' : w.mode), roomName = (n) => `chapter ${Math.ceil(n / ROOMS)}, room ${((n - 1) % ROOMS) + 1}`;
function checkpoint() { save.siegeRun = { v: 2, journey: w.journey, seed: w.seed, wave: w.wave, order: [...me.order], lvl: me.lvl, xp: me.xp, rerolls: me.rerolls, hp: me.hp, breath: me.breath, by: { ...me.by }, t: w.t, map: w.map.id, diff: w.diff, bow: me.bow, st: { pending: me.pending, kills: me.kills, straw: me.straw, dealt: me.dealt, best: me.best } }; store(); }
function result() {
  const themes = {}; for (const id of me.order) themes[CARD[id].theme] = (themes[CARD[id].theme] || 0) + 1;
  const cleared = w.mode === 'siege' ? (w.won && !w.endless ? LAST_WAVE : Math.max(startWave, w.waveLog.length ? w.waveLog[w.waveLog.length - 1].n : 0)) : 0;
  return { mode: w.mode, kind: kindOf(), diff: w.diff, map: w.map.id, place: me.alive ? 1 : me.place, cleared, lvl: me.lvl, kills: me.kills, straw: me.straw, best: me.best, dealt: me.dealt, by: me.by, cards: me.c, themes, spoils: spoilsTaken, t: me.alive ? w.t : me.diedAt || w.t };
}
let redo = false;
function finish() {
  if (state === 'end') return; state = 'end'; setHeat(0, []); const r = result(), won = r.mode === 'arena' ? r.place === 1 : w.won; if (!redo) save.runs++; redo = false; const got = award(r);
  const key = `${r.kind}:${r.diff}`, prev = save.best[key], val = r.mode === 'arena' ? r.place : r.cleared, better = prev === undefined || (r.mode === 'arena' ? val < prev : val > prev); if (better) save.best[key] = val;
  if (r.mode === 'siege') { if (w.won && !w.endless) checkpoint(); else save.siegeRun = null; } store(); play(won ? 'win' : 'lose', 0.7);
  const head = r.mode === 'arena' ? (won ? 'Last archer standing' : `You placed ${r.place} of 24`) : won ? (w.journey ? 'All three chapters cleared' : 'The straw army is beaten') : w.journey ? `You reached ${roomName(r.cleared + 1)}` : r.cleared ? `You cleared ${r.cleared} wave${r.cleared > 1 ? 's' : ''}` : 'Overrun on the first wave';
  const why = won ? `${r.mode === 'arena' ? SKILLS[r.diff].name : SIEGE_DIFF[r.diff].name}, ${MAPS[r.map].name}.` : `Defeated by ${esc(me.diedTo || 'the storm')} on ${MAPS[r.map].name}, ${(r.mode === 'arena' ? SKILLS : SIEGE_DIFF)[r.diff].name}.`;
  const KN = { arrow: 'Arrows', shard: 'Shards', bolt: 'Lightning', fire: 'Fire', blast: 'Explosions', orbit: 'Orbiting shots', trap: 'Traps', blade: 'Blades', frost: 'Ice', beam: 'Beams', orb: 'Orbs', hawk: 'Hawks', rain: 'Arrow rain' }, tot = r.dealt || 1, src = Object.entries(r.by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  show('shade', `<div class="panel"><h2>${head}</h2><p class="dim">${why}${better && prev !== undefined ? ' New best.' : ''}</p>
  <div class="row" style="margin:12px 0"><button class="go" data-a="again">Play again</button>${won && r.mode === 'siege' && !w.endless ? `<button class="on" data-a="endless">${w.journey ? 'Keep going, chapter 4' : 'Keep going past wave 15'}</button>` : ''}<button data-a="menu">Menu</button></div>
  ${got.map((f) => `<div class="keep"><b>${f.name}.</b> You unlocked ${f.gives}.</div>`).join('')}
  <div class="sum">${[[clock(r.t), 'Time'], [r.lvl, 'Level'], r.mode === 'arena' ? [r.kills, 'Archers defeated'] : [r.straw, 'Enemies defeated'], [fmt(r.dealt), 'Damage'], [fmt(r.dealt / Math.max(1, r.t)), 'Damage per second'], [fmt(r.best), 'Biggest hit']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>
  <h3>Your build</h3>${combosOf(me.c).map((k) => `<div class="combo" style="--t:${THEMES[k.theme].color}"><b>${k.name}</b> ${k.text}</div>`).join('')}${buildList(me)}
  ${src.length ? `<h3>Where the damage came from</h3><div class="dmg">${src.map(([k, v]) => `<span>${KN[k] || k}</span><i style="width:${Math.max(1, (100 * v) / src[0][1])}%"></i><span>${Math.round((100 * v) / tot)}%</span>`).join('')}</div>` : ''}</div>`);
}
const buildList = (a) => { const ids = [...new Set(a.order)]; return ids.length ? `<div class="list">${ids.map((id) => entry(id, a.c[id])).join('')}</div>` : '<p class="dim">No upgrades yet.</p>'; };
const entry = (id, n = 0, off = false) => { const k = CARD[id]; return `<div class="it ${k.rar} ${off ? 'off' : ''}" style="--t:${THEMES[k.theme].color}">${pic(id)}<div><b>${k.name}${n > 1 ? ` ×${n}` : ''}</b><span class="dim">${THEMES[k.theme].name}, ${RARITY[k.rar].name.toLowerCase()}${k.max > 1 ? `, up to ${k.max}` : ''}${off ? ', locked' : ''}</span><p>${k.say}</p><p class="num">${k.text} ${k.more}</p></div></div>`; };

// ------------------------------------------------------------------ draft
function openDraft() {
  offer = makeOffer(w, me); if (!offer.length) { me.pending = 0; offer = null; return; }
  state = 'draft'; offerAt = performance.now(); play('level', 0.6); mouse.down = false; st.l = st.r = null; drawSticks(); paintDraft();
}
function paintDraft() {
  const lvl = me.lvl - me.pending + 1, exact = save.set.exact, first = me.order.length === 0;
  show('shade draft', `<div class="draftbox"><h2>${first ? 'Pick your first upgrade' : `Level ${lvl}. Pick one.`}${me.pending > 1 ? ` <span class="dim small">${me.pending - 1} more after this</span>` : ''}</h2>${first ? `<p class="dim small" style="margin:0">Every card you are offered works with your ${BOWS[me.bow].name}.</p>` : ''}
  <div class="cards" style="--n:${offer.length};--w:${offer.length > 3 ? 1180 : 940}px">${offer.map((id, i) => { const c = CARD[id], n = me.c[id] || 0, syn = synergies(id, me.c).sort((a, b) => me.c[b] - me.c[a]).slice(0, 2), done = completes(id, me.c);
    return `<button class="card ${c.rar}" style="--t:${THEMES[c.theme].color};--i:${i}" data-card="${id}">${pic(id)}<kbd>${i + 1}</kbd><span class="body"><span class="tag">${id === offer.spoil ? 'Spoils, ' : ''}${THEMES[c.theme].name}${c.rar === 'c' ? '' : `<i>${RARITY[c.rar].name}</i>`}</span><strong>${c.name}</strong><span class="say">${exact ? `${c.text} ${n ? c.more : ''}` : c.say}</span>${c.max > 1 ? `<span class="pips" aria-label="${n} of ${c.max} held">${c.max > 6 ? `${n} of ${c.max}` : Array.from({ length: c.max }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>` : ''}${c.max > 2 && n === c.max - 1 && mastered(me.c) < MASTERS ? `<span class="done">Masters it: ${word(MASTER)} more damage and health</span>` : ''}${done.map((k) => `<span class="done">Completes ${k.name}</span>`).join('') || (syn.length ? `<span class="works">Works with ${syn.map((s) => CARD[s].name).join(', ')}</span>` : '')}</span></button>`; }).join('')}</div>
  <div class="row c"><button data-a="reroll" ${me.rerolls ? '' : 'disabled'}>New cards (${me.rerolls} left)</button><button data-a="exact" aria-pressed="${exact}">${exact ? 'Hide numbers' : 'Show numbers'}</button></div></div>`);
}
function choose(id) {
  if (state !== 'draft' || performance.now() - offerAt < 260 || !offer.includes(id)) return; // short lock so a held trigger can't pick for you
  if (id === offer.spoil) spoilsTaken++; save.seen[id] = 1; const l = me.lvl - me.pending + 1; takeCard(w, me, id, offer); if (l % 5 === 0) me.rerolls++; play('pick', 0.6); refreshBuild(); announce();
  if (me.pending > 0) openDraft(); else { offer = null; hide(); state = 'play'; lastT = performance.now(); acc = 0; me.inv = Math.max(me.inv, 0.5); }
}
// Named builds: a banner, a flourish and an entry in the combo book.
let named = new Set();
function announce() {
  for (const k of combosOf(me.c)) if (!named.has(k.id)) {
    named.add(k.id); const isNew = !save.combos[k.id]; save.combos[k.id] = (save.combos[k.id] || 0) + 1; store(); const col = THEMES[k.theme].color;
    toastQ.length = 0; toastT = 0; toast(`<em style="color:${col}">${k.name}</em>`, k.text + (isNew ? ' New in your combo book.' : ''), 3.4); for (const [r, t] of [[90, 0.5], [190, 0.8], [330, 1.1]]) ringFx(me.x, me.y, r, col, t, 0.12, 0.7); puff(me.x, me.y, 46, col, 420, 0.9, 5, 2); cam.shake += 7; play('horn', 0.34, 1.5); [0, 4, 7, 12].forEach((n, i) => setTimeout(() => note(n, 0.4), 90 * i));
  }
}
function reroll() { if (state === 'draft' && me.rerolls > 0) { me.rerolls--; const sp = offer.spoil; if (sp) me.spoils.unshift(sp); offer = makeOffer(w, me); offerAt = performance.now(); play('click', 0.5); paintDraft(); } }

// ------------------------------------------------------------------ screens
function show(cls, html) { ov.className = `show ${cls}`; ov.innerHTML = html; ov.scrollTop = 0; hud.className = 'veil'; ov.classList.toggle('exact', !!save.set.exact); hang(ov); }
function hide() { ov.className = ''; ov.innerHTML = ''; hud.className = ''; }
let backTo = 'menu';
function menu() {
  state = 'menu'; hud.hidden = true; const un = unlockedKeys(), D = save.mode === 'arena' ? SKILLS : SIEGE_DIFF, b = save.best[`${save.mode}:${save.diff}`], sr = save.siegeRun; if (MAPS[save.map]?.lock && !un.has(MAPS[save.map].lock)) save.map = 'field';
  const type = BOWS[save.bow].type, mine = Object.entries(BOWS).filter(([, m]) => m.type === 'bow' && (!m.lock || un.has(m.lock))), diffs = `<div class="row">${['easy', 'medium', 'hard'].map((d) => `<button class="${save.diff === d ? 'on' : ''}" data-diff="${d}">${D[d].name}</button>`).join('')}</div>`;
  show('menu', `<div class="home"><h1>Arrow Storm</h1><div class="panel">
  <div class="modes">${[['arena', 'Arena', '23 rivals and a closing storm. 2 minutes.'], ['siege', 'Siege', '15 waves, 3 bosses, then endless. 7 minutes.'], ['journey', 'Journey', 'Short rooms, a boss every fifth. 5 minutes.']].map(([k, n, t]) => `<button class="pick ${save.mode === k ? 'on' : ''}" aria-pressed="${save.mode === k}" data-mode="${k}">${pic('m:' + k)}<strong>${n}</strong><span>${t}</span></button>`).join('')}</div>
  <div class="weapons">${['bow', 'beam', 'orb', 'glaive'].map((t) => { const k = t === 'bow' ? (type === 'bow' ? save.bow : 'long') : t; return `<button class="pick ${type === t ? 'on' : ''}" aria-pressed="${type === t}" data-bow="${k}">${pic('w:' + k)}<strong>${BOWS[k].name}</strong></button>`; }).join('')}</div>
  ${type === 'bow' && mine.length > 1 ? `<div class="row bows">${mine.map(([k, m]) => `<button class="${save.bow === k ? 'on' : ''}" data-bow="${k}">${m.name}</button>`).join('')}</div>` : ''}<p class="small dim about">${BOWS[save.bow].text}</p>
  <div class="begin">${diffs}<div class="row">${sr ? `<button class="on" data-a="resume">Continue ${sr.journey ? roomName(sr.wave + 1) : `wave ${sr.wave + 1}`}</button>` : ''}<button class="go" data-a="play">Play</button></div></div>
  <p class="small dim about">${save.mode === 'arena' ? 'Rivals: ' : ''}${D[save.diff].text}${b !== undefined ? ` Your best: ${save.mode === 'arena' ? `place ${b}` : `${b} ${save.mode === 'journey' ? 'rooms' : 'waves'}`}.` : ''}</p>
  </div><div class="row c foot"><button data-a="help">How to play</button><button data-a="place">${save.mode === 'journey' ? 'Cloak' : 'Map and cloak'}</button><button data-a="codex">Upgrades</button><button data-a="book">Combos</button><button data-a="feats">Feats</button><button data-a="set">Settings</button>${fullBtn()}</div></div>`);
}
function place() { // where you fight and what you wear
  const un = unlockedKeys(); state = 'place';
  show('menu', `<div class="panel">${save.mode === 'journey' ? '' : `<h2>Map</h2><div class="row">${Object.entries(MAPS).map(([k, m]) => `<button class="${save.map === k ? 'on' : ''}" data-map="${k}" ${m.lock && !un.has(m.lock) ? 'disabled title="Unlock it in Feats"' : ''}>${m.name}${m.lock && !un.has(m.lock) ? ' (locked)' : ''}</button>`).join('')}</div><p class="small dim">${MAPS[save.map].blurb}</p>`}
  <h2 style="margin-top:14px">Cloak</h2><div class="row">${CLOAKS.map((c, i) => `<button class="sw ${save.cloak === i ? 'on' : ''}" style="background:${c.c}" data-cloak="${i}" aria-label="${c.name}" title="${c.name}${c.feat && !save.feats[c.feat] ? ' (locked)' : ''}" ${c.feat && !save.feats[c.feat] ? 'disabled' : ''}></button>`).join('')}</div>${back}</div>`);
}
const back = '<div class="row" style="margin-top:16px"><button class="on" data-a="back">Back</button></div>';
function help() { show('shade', `<div class="panel"><h2>How to play</h2><p><b>Move</b> with WASD or the arrow keys. <b>Aim</b> with the mouse and <b>hold the button</b> to attack. <b>Dodge</b> with Space, Shift or right click: nothing can hurt you mid-dodge. <b>1 to 4</b> pick a card. <b>P</b> or Esc pauses, <b>M</b> mutes, <b>R</b> restarts from the results.</p><p><b>On a phone,</b> drag on the left half to move and on the right half to aim. With auto-aim on, you attack the nearest target whenever your right thumb is up.</p>
  <h3>Weapons</h3><p><b>Bows</b> reach far and suit every card. The <b>Sun Staff</b> holds a beam that heats up on one enemy. The <b>Orb Wand</b> sends slow orbs through whole crowds. The <b>Glaive</b> hits everyone close and cuts enemy shots out of the air. You are only offered cards that work with your weapon.</p>
  <h3>What the words mean</h3><p>${WORDS.map(([n, a], i) => `<b>${a[0].toUpperCase() + a.slice(1)}</b>: ${i === WORDS.length - 1 ? `more than ${WORDS[i - 1][0] * 100}%` : `up to ${n * 100}%`}`).join('. ')}. Exact numbers are here in the pause screen, or press Show numbers when you pick.</p>
  <h3>How upgrades fit together</h3><p><b>Shards</b> are small arrows made by an effect. They carry everything your shots carry, at ${SHARD_BASE * 100}% of the damage and ${SHARD_RANGE * 100}% of the distance. A shard can make shards once more; those can't.</p><p><b>Master a card</b> by filling all its pips. Each mastered card gives ${word(MASTER)} more damage and health. Up to ${MASTERS} count, and only cards with three or more pips.</p><p><b>Mix your bonuses.</b> Plain damage adds together. Bonuses with a condition ("while", "after") add together separately. The two totals multiply, so some of each is strongest.</p><p><b>When the air is full,</b> extra shots join into bigger, stronger ones. No damage is lost.</p><p><b>Helpers</b>, traps, arrow rain and storm clouds hit harder when you attack faster. Each different one you own makes all of them ${word(AID.each)} stronger.</p><p><b>You heal slowly</b> in Siege and Journey, all the time. <b>Healing from damage</b> has a ceiling set by your full health. More health means a higher ceiling.</p><p><b>Every fifth level</b> offers only rare and epic cards, and gives you another set of new cards.</p>
  <h3>The ground</h3><p><b>Shallow water</b> slows walkers, puts fires out and makes lightning hit harder. <b>Tall growth</b> hides you until you attack. <b>Open flames</b> light any shot that passes through. <b>Fences, crates and logs</b> stop feet but not shots, and a dodge clears them.</p>
  <h3>Arena</h3><p>A defeated archer drops a quiver. It heals you and adds one of their cards to your next choice. You recover if nobody hurts you for ${REST.after} seconds.</p><h3>Siege and Journey</h3><p>Progress is saved after each wave or room. In the Journey you move on by yourself once a room is clear, and beating a boss heals most of your wounds. Red marks on the ground show where an attack will land. From wave ${TRICKS.elite}, some enemies are giants. From wave ${TRICKS.leap}, strawmen leap. From wave ${TRICKS.volley}, arrows fall from the sky.</p>${back}</div>`); }
function codex() { const un = unlockedKeys(); show('shade', `<div class="panel"><h2>All upgrades</h2><div class="row"><button data-a="exact">${save.set.exact ? 'Hide numbers' : 'Show numbers'}</button></div>${Object.entries(THEMES).map(([t, T]) => `<h3 style="color:${T.color}">${T.name}</h3>${t === 'craft' ? '<p class="small dim">Each of these belongs to one weapon.</p>' : ''}<div class="list">${CARDS.filter((c) => c.theme === t).map((c) => entry(c.id, 0, c.lock && !un.has(c.lock))).join('')}</div>`).join('')}${back}</div>`); }
function book() { const nm = (id) => CARD[id].name; show('shade', `<div class="panel"><h2>Combo book</h2><p class="dim">Hold one card from each line and the build gets its name and its own look. A name adds no damage: the cards already do that together.</p><div class="list wide">${COMBOS.map((k) => `<div class="it ${save.combos[k.id] ? 'done' : ''}" style="--t:${THEMES[k.theme].color}"><div><b style="color:var(--t)">${k.name}</b>${save.combos[k.id] ? ` <span class="dim">built ${save.combos[k.id]} time${save.combos[k.id] > 1 ? 's' : ''}</span>` : ''}<br>${k.text}<ul>${k.need.map((g) => `<li>${g.map(nm).join(' <span class="dim">or</span> ')}</li>`).join('')}</ul></div></div>`).join('')}</div>${back}</div>`); }
function feats() { show('shade', `<div class="panel"><h2>Feats</h2><p class="dim">Feats unlock new bows, cards, a map and cloaks. None of them make you stronger outright.</p><div class="list">${FEATS.map((f) => `<div class="it ${save.feats[f.id] ? 'done' : ''}"><div><b>${f.name}</b><br>${f.text}<br><span class="dim">${save.feats[f.id] ? 'Unlocked' : 'Unlocks'} ${f.gives}</span></div></div>`).join('')}</div>${back}</div>`); }
function settings() { const s = save.set, c = (k, t) => `<label class="opt">${t}<input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}></label>`; show('shade', `<div class="panel" style="max-width:480px"><h2>Settings</h2>${c('mute', 'Mute all sound')}<label class="opt">Volume<input type="range" min="0" max="1" step="0.05" value="${s.vol}" data-set="vol"></label>${c('auto', 'Auto-aim and shoot at the nearest target')}${c('nums', 'Show damage numbers')}${c('shake', 'Screen shake')}${c('flash', 'Bright flashes')}${c('exact', 'Show exact numbers on cards')}<div class="row" style="margin-top:14px"><button class="on" data-a="back">Back</button><button data-a="wipe">Erase all progress</button></div></div>`); }
function pause() { if (state !== 'play') return; state = 'pause'; keys.clear(); mouse.down = false; st.l = st.r = null; drawSticks(); quiet(true); pausePanel(); }
// The window lost focus, as when you click on a second monitor. One click anywhere carries on, so the click that brings you back can't land on Restart or Quit.
function leave() { if (state !== 'play') return; pause(); show('shade away', '<div class="panel"><h2>Paused</h2><p>You switched to another window. Click anywhere to continue.</p><div class="row c"><button class="go" data-a="resumeplay">Continue</button><button data-a="pausemenu">Pause menu</button></div></div>'); $('[data-a=resumeplay]').focus({ preventScroll: true }); }
// Full screen is for the desktop. Phones keep the browser as it is.
const canFull = !touchFirst && !!document.fullscreenEnabled, fullName = () => (document.fullscreenElement ? 'Leave full screen' : 'Full screen'), fullBtn = () => (canFull ? `<button data-a="full">${fullName()}</button>` : ''); let leftFull = -1e9;
function toggleFull() { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { leftFull = performance.now(); pause(); } for (const b of ov.querySelectorAll('[data-a=full]')) b.textContent = fullName(); });
function pausePanel() { show('shade', `<div class="panel"><h2>Paused</h2><div class="row"><button class="go" data-a="resumeplay">Resume</button><button data-a="set">Settings</button>${fullBtn()}<button data-a="help">How to play</button><button data-a="again">Restart</button><button data-a="menu">Quit to menu</button></div>${w.mode === 'siege' && save.siegeRun ? `<p class="small dim">Quitting keeps your progress up to ${w.journey ? `the end of ${roomName(save.siegeRun.wave)}` : `the end of wave ${save.siegeRun.wave}`}.</p>` : ''}<h3>Your build</h3><div class="row" style="margin-bottom:8px"><button data-a="exact">${save.set.exact ? 'Hide numbers' : 'Show numbers'}</button></div>${combosOf(me.c).map((k) => `<div class="combo" style="--t:${THEMES[k.theme].color}"><b>${k.name}</b> ${k.text}</div>`).join('')}${buildList(me)}</div>`); }
function resume() { if (state !== 'pause') return; hide(); state = 'play'; lastT = performance.now(); acc = 0; quiet(false); }
let wipeArm = false;
ov.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b && ov.classList.contains('away')) { unlockAudio(); return resume(); } if (!b || b.disabled) return; unlockAudio(); const d = b.dataset; if (d.card) return choose(d.card);
  play('click', 0.4);
  if (d.mode) save.mode = d.mode; else if (d.diff) save.diff = d.diff; else if (d.map) save.map = d.map; else if (d.bow) save.bow = d.bow; else if (d.cloak) save.cloak = +d.cloak;
  else {
    const sub = (f) => { backTo = state; f(); };
    switch (d.a) {
      case 'play': if (save.mode !== 'arena' && save.siegeRun && !d.sure) { d.sure = 1; b.textContent = 'Replace saved run?'; return; } // falls through
      case 'again': quiet(false); return start(d.a === 'again' && w ? { mode: kindOf(), diff: w.diff, map: w.map.id } : {});
      case 'resume': { const r = save.siegeRun; save.bow = r.bow; return start({ mode: r.journey ? 'journey' : 'siege', map: r.map, diff: r.diff, resume: r }); }
      case 'endless': hide(); w.over = false; w.endless = true; w.won = false; w.gap = 2; state = 'play'; lastT = performance.now(); acc = 0; return toast('No more days off', w.journey ? 'The rooms never end.' : 'The waves keep growing.', 3);
      case 'menu': quiet(false); if (state === 'pause' && w.mode === 'arena') save.runs++; w = null; me = null; store(); return menu();
      case 'resumeplay': return resume(); case 'pausemenu': return pausePanel(); case 'full': return toggleFull(); case 'reroll': return reroll(); case 'exact': { save.set.exact = !save.set.exact; store(); if (state === 'draft') { const at = offerAt; paintDraft(); offerAt = at; } else { const top = ov.scrollTop; ov.classList.toggle('exact', save.set.exact); for (const q of ov.querySelectorAll('[data-a=exact]')) q.textContent = save.set.exact ? 'Hide numbers' : 'Show numbers'; ov.scrollTop = top; } return; } case 'place': backTo = 'menu'; return place(); case 'help': return sub(help); case 'codex': return sub(codex); case 'feats': return sub(feats); case 'book': return sub(book); case 'set': wipeArm = false; return sub(settings);
      case 'back': store(); return backTo === 'pause' ? pausePanel() : menu();
      case 'wipe': if (!wipeArm) { wipeArm = true; b.textContent = 'Tap again to erase everything'; return; } wipe(); quiet(false); w = me = null; return menu();
      case 'reload': return location.reload();
    }
    return;
  }
  const top = ov.scrollTop; store(); state === 'place' ? place() : menu(); ov.scrollTop = top;
});
ov.addEventListener('input', (e) => { const k = e.target.dataset.set; if (!k) return; save.set[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; setVolume(); setMuteIcon(); store(); });

// ------------------------------------------------------------------ input
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; unlockAudio();
  if (k === 'KeyM') { toggleMute(); return; }
  if (state === 'draft') { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(k); if (i >= 0 && offer[i]) choose(offer[i]); if (k === 'KeyR' && !e.repeat) reroll(); return; }
  if (k === 'KeyP' || k === 'Escape') { if (state === 'play') pause(); else if (state === 'pause' && !(k === 'Escape' && (document.fullscreenElement || performance.now() - leftFull < 400))) resume(); return; } // the Esc that leaves full screen must not also resume
  if (state === 'end' && k === 'KeyR') return start({ mode: kindOf(), diff: w.diff, map: w.map.id });
  if (state !== 'play') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
  if (!e.repeat && (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight')) dashQ = true; keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouse.down = false; if (!touch) leave(); });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => {
  unlockAudio(); if (state !== 'play') return; if (e.pointerType !== 'mouse') e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType === 'mouse') { setTouch(false); mouse.x = e.clientX; mouse.y = e.clientY; return; }
  setTouch(true); const s = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; if (e.clientX < innerWidth / 2) { if (!st.l) st.l = s; } else if (!st.r) st.r = s; drawSticks();
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; return; }
  for (const s of [st.l, st.r]) if (s && s.id === e.pointerId) { s.x = e.clientX; s.y = e.clientY; const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy); if (d > 62) { s.x0 = s.x - (dx / d) * 62; s.y0 = s.y - (dy / d) * 62; } } drawSticks();
});
// Mouse buttons use mouse events: a second button never sends its own pointerdown.
cv.addEventListener('mousedown', (e) => { if (state !== 'play' || touch) return; if (e.button === 0) mouse.down = true; if (e.button === 2) dashQ = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });
const up = (e) => { if (e.pointerType === 'mouse') return; if (st.l?.id === e.pointerId) st.l = null; if (st.r?.id === e.pointerId) st.r = null; drawSticks(); };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
$('#bDash').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); dashQ = true; });
$('#bPause').addEventListener('click', () => { unlockAudio(); pause(); }); $('#bMute').addEventListener('click', () => { unlockAudio(); toggleMute(); $('#bMute').blur(); });
function setTouch(t) { if (touch !== t) { touch = t; $('#bDash').hidden = !t; } }
function drawSticks() { for (const [k, el] of [['l', $('#s1')], ['r', $('#s2')]]) { const s = st[k]; if (!s) { el.style.display = 'none'; continue; } el.style.cssText = `display:block;left:${s.x0}px;top:${s.y0}px`; el.firstChild.style.transform = `translate(${s.x - s.x0}px,${s.y - s.y0}px)`; } }
function toggleMute() { save.set.mute = !save.set.mute; setVolume(); setMuteIcon(); store(); }
function setMuteIcon() { $('#bMute').innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle"><path d="M4 9v6h4l5 4V5L8 9z"/>${save.set.mute ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 9a4 4 0 0 1 0 6M19.500 6.500a8 8 0 0 1 0 11"/>'}</svg>`; $('#bMute').setAttribute('aria-label', save.set.mute ? 'Unmute' : 'Mute'); }
let autoT = null;
function readInput() {
  const i = me.in; let x = 0, y = 0; if (keys.has('KeyW') || keys.has('ArrowUp')) y--; if (keys.has('KeyS') || keys.has('ArrowDown')) y++; if (keys.has('KeyA') || keys.has('ArrowLeft')) x--; if (keys.has('KeyD') || keys.has('ArrowRight')) x++;
  if (st.l) { const dx = st.l.x - st.l.x0, dy = st.l.y - st.l.y0, d = Math.hypot(dx, dy); if (d > 8) { const k = Math.min(1, d / 42); x = (dx / d) * k; y = (dy / d) * k; } }
  i.mx = x; i.my = y; i.fire = false; const dx = st.r ? st.r.x - st.r.x0 : 0, dy = st.r ? st.r.y - st.r.y0 : 0;
  if (st.r && Math.hypot(dx, dy) > 12) { i.ang = Math.atan2(dy, dx); i.fire = true; }
  else if (!touch && (mouse.down || !save.set.auto)) { const sx = innerWidth / 2 + (me.x - cam.x) * cam.s, sy = innerHeight / 2 + (me.y - cam.y) * cam.s; i.ang = Math.atan2(mouse.y - sy, mouse.x - sx); i.fire = mouse.down; }
  else if (save.set.auto) {
    if (w.tick % 8 === 0) { autoT = null; let bd = 1e9; for (const u of w.units) { if (!u.alive || u.team === me.team || u.hidden > 0 || (u.kind === 'archer' && unseen(u, me.x, me.y))) continue; const d = Math.hypot(u.x - me.x, u.y - me.y) - (u.kind === 'dummy' ? 0 : 120); if (d < bd && d < (me.s.type === 'glaive' ? me.s.range + 70 : me.s.range * 0.95) && (me.c.ghost || !blocked(w, me.x, me.y, u.x, u.y, 1))) { bd = d; autoT = u; } } }
    if (autoT && autoT.alive) { const d = Math.hypot(autoT.x - me.x, autoT.y - me.y) / (me.s.type === 'beam' || me.s.type === 'glaive' ? 1e9 : me.s.speed); i.ang = Math.atan2(autoT.y + ((autoT.y - autoT.py) / DT) * d - me.y, autoT.x + ((autoT.x - autoT.px) / DT) * d - me.x); i.fire = true; } else if (x || y) i.ang = Math.atan2(y, x);
  }
  if (dashQ) { i.dash = true; dashQ = false; }
}

// ------------------------------------------------------------------ events from the rules
const feed = []; let toastT = 0; const toastQ = [];
function toast(a, b = '', t = 2.2) { if (toastT > 0.6 && toastQ.length < 2) { toastQ.push([a, b, t]); return; } $('#toast').innerHTML = `${a}${b ? `<small>${b}</small>` : ''}`; $('#toast').classList.add('show'); toastT = t; }
const say = (s) => { feed.unshift(s); feed.length = Math.min(4, feed.length); $('#feed').innerHTML = feed.map((f) => `<div>${f}</div>`).join(''); };
let streak = 0, streakT = 0, heat = 0, booms = 0, boltsN = 0;
function drain() {
  let shots = 0; booms *= 0.9; boltsN *= 0.9; const P = me ? buildLook(me) : null;
  for (const e of w.ev) {
    const x = e.x ?? e.a?.x ?? e.u?.x, y = e.y ?? e.a?.y ?? e.u?.y, vis = x === undefined || inView(x, y), mine = e.a === me || e.own === me || e.by === me, pan = x === undefined ? 0 : (x - cam.x) / viewSize().w; if (!vis && !['die', 'wave', 'clear', 'level', 'quiver'].includes(e.t)) continue;
    switch (e.t) {
      case 'shot': if (mine && me.s.type === 'beam') { if (me.shots % 3 === 1) play('fire', 0.16, 1.5 + me.heat * 0.4, 0.09); cam.shake += 0.12; } else if (mine && me.s.type === 'glaive') { play('dash', 0.45, 1.15 + Math.random() * 0.1, 0.05); cam.shake += 0.8; } else if (mine && me.s.type === 'orb') { play('blast', 0.2, 1.7, 0.05); play('ice', 0.12, 0.7, 0.05); cam.shake += 1.2; } else if (mine) { play('shot', 0.5 * e.power + 0.1, 1, 0.05); cam.shake += 0.8 + P.power * 1.6; if (P.cols.length && P.power > 0.25) { const c = P.cols[0], X = me.x + Math.cos(me.ang) * 24, Y = me.y + Math.sin(me.ang) * 24; ringFx(X, Y, 20 + 34 * P.power, c, 0.16, 0, 0.55); puff(X, Y, 2 + ((P.power * 5) | 0), c, 210, 0.25, 3, 2); if (P.power > 0.6) play('blast', 0.13 * P.power, 1.9, 0.09); } } else if (shots++ < 3) play('shot', 0.13, 0.9, 0.09, pan); break;
      case 'stand': case 'echo': play('shot', 0.16, 1.25, 0.08, pan); break;
      case 'mobshot': play('shot', 0.2, 0.75, 0.08, pan); break;
      case 'hit': { const toMe = e.u === me; if (toMe && e.kind !== 'fire') { play('hurt', 0.75, 1, 0.08); cam.shake += Math.min(9, 3 + e.d * 0.12); puff(x, y, 6, '#e0484e', 160); } else if (mine && e.kind !== 'fire') { play(e.crit ? 'crit' : 'hit', e.crit ? 0.5 : 0.36, 1 + heat * 0.35, 0.04, pan); heat = Math.min(1, heat + 0.016 + (e.crit ? 0.01 : 0)); if (e.crit) { ringFx(x, y, e.u.r + 16, '#ffd35c', 0.18, 0, 0.6); puff(x, y, 3, '#ffe08a', 260, 0.25, 3, 2); } puff(x, y, e.crit ? 7 : 3, e.u.kind === 'archer' ? '#d85a5a' : '#dcb566', 130, 0.35); }
        if (save.set.nums && (mine || toMe) && (e.d >= 1 || !toMe)) numFx(e.u, e.d, e.crit, !toMe); break; }
      case 'die': if (e.by === me && e.u !== me) { streak++; streakT = 1.1; heat = Math.min(1, heat + 0.04); if (streak >= 3) note(Math.min(24, streak - 3), 0.22); if (vis && P.power > 0.2 && P.cols.length) { const c = P.cols[(Math.random() * P.cols.length) | 0]; puff(x, y, 5 + ((P.power * 7) | 0), c, 250, 0.5, 3.4, 2); ringFx(x, y, e.u.r + 26 + 20 * P.power, c, 0.3, 0, 0.7); } } if (e.u.kind === 'archer') { if (vis) { puff(x, y, 22, '#c23a46', 230, 0.8, 4); play('down', 0.6, 1, 0.05, pan); } if (w.mode === 'arena') { const by = e.by === me ? '<b>You</b>' : e.by ? esc(e.by.name) : 'The storm'; say(`${by} defeated ${e.u === me ? '<b>you</b>' : esc(e.u.name)}`); if (e.by === me) toast(`${esc(e.u.name)} is down`, 'They dropped a quiver. Grab it for a taste of their build.', 2); } if (e.u === me) cam.shake += 14; } else if (vis) { puff(x, y, e.u.boss ? 60 : 10, e.u.mob === 'crow' ? '#4a3a5c' : '#d8ac58', e.u.boss ? 340 : 170, e.u.boss ? 1.2 : 0.5, 3.4); if (mine) play('down', e.u.boss ? 0.9 : 0.24, e.u.boss ? 0.7 : 1.3, 0.05, pan); if (e.u.boss) { cam.shake += 14; ringFx(x, y, 240, '#ffd98c', 0.7, 0.3); } } break;
      case 'end': if (e.why === 'wall') puff(x, y, 2, '#b08a66', 70, 0.25, 2); break;
      case 'lit': puff(x, y, 5, '#ff9a3c', 110, 0.35, 3.4, 1); if (mine) play('fire', 0.3, 1.2, 0.07, pan); break;
      case 'bounce': puff(x, y, mine ? 5 + (e.n || 0) * 2 : 2, P.cols[0] || '#ffe0a0', 190, 0.24, 2.8, 2); if (mine) ringFx(x, y, 18 + 9 * (e.n || 1), P.cols[0] || '#ffe0a0', 0.2, 0, 0.8); if (mine) play('ping', 0.16, 1 + heat * 0.6, 0.05, pan); break;
      case 'block': puff(x, y, 4, '#c08c4c', 110, 0.3); play('hit', 0.3, 1.5, 0.06, pan); break;
      case 'blast': { booms++; const bad = e.own?.team === 0, big = Math.min(1, booms / 7); ringFx(x, y, e.r * 1.1, bad ? '#ff5a44' : '#ffab5c', 0.32, e.r > 110 ? 0.12 : 0.26, bad ? 0.5 : e.r > 110 ? 0.4 : 0.8); if (mine) { puff(x, y, 5, '#ffc06a', 330, 0.4, 3.6, 2); scarFx(x, y, e.r * 0.8, 'rgba(14,6,4,.95)'); cam.shake += 0.7 + big * 1.6; } play('blast', 0.3 + big * 0.2, 1.25 - big * 0.4, 0.07, pan); if (mine && booms > 5) { play('boom', 0.5, 1, 0.35); booms = 2; } break; }
      case 'bolt': e.mine = mine; boltsN++; zapFx(e); ringFx(e.x1, e.y1, 26, '#b58cff', 0.16, 0, 0.9); if (mine) { puff(e.x1, e.y1, 3, '#d8c0ff', 260, 0.22, 3, 2); scarFx(e.x1, e.y1, 15, 'rgba(20,8,34,.7)', 1.6); } play('bolt', 0.28, 1, 0.06, pan); if (mine && boltsN > 6) { play('thunder', 0.42, 0.9 + Math.random() * 0.25, 0.7); cam.shake += 2.4; boltsN = 2; } break;
      case 'freeze': play('ice', 0.35, 1, 0.08, pan); puff(x, y, 7, '#bfe6ff', 200, 0.4, 3.4, 2); ringFx(x, y, e.u.r + 22, '#9fdcff', 0.3, 0.2, 0.7); scarFx(x, y, e.u.r + 20, 'rgba(150,215,255,.7)', 4); break;
      case 'snap': ringFx(x, y, e.r, '#a8dcff', 0.35, 0.22); play('ice', 0.45, 0.8); break;
      case 'shell': ringFx(x, y, 170, '#a8dcff', 0.35, 0.2); play('ice', 0.5, 0.7); break;
      case 'flash': ringFx(x, y, 70, '#ffb048', 0.3, 0.3, 1); puff(x, y, 8, '#ffd07a', 320, 0.4, 4, 2); scarFx(x, y, 44, 'rgba(14,6,4,.95)'); play('blast', 0.32, 1.7, 0.06, pan); play('fire', 0.35, 1, 0.09, pan); break;
      case 'wildfire': ringFx(x, y, e.r, '#ff7a3a', 0.45, 0.12, 0.6); puff(x, y, 9, '#ff8a3c', 300, 0.55, 4, 1); play('fire', 0.35, 0.8, 0.1, pan); break;
      case 'slash': slashFx(e, mine); break;
      case 'fork': forkFx(e); break;
      case 'orb': if (mine) play('blast', 0.13, 1.8, 0.1); break; case 'ray': if (mine) play('fire', 0.3, 1.4, 0.2); break; case 'dive': if (mine) play('dash', 0.16, 1.7, 0.1, pan); break;
      case 'parry': puff(x, y, 7, '#fff0b8', 260, 0.25, 3, 2); ringFx(x, y, 26, '#ffd98c', 0.2, 0, 0.8); if (mine) play('ping', 0.35, 1.5, 0.05, pan); break;
      case 'stun': ringFx(x, y - 4, e.u.r + 12, '#c39bff', 0.3, 0, 0.5); break;
      case 'execute': puff(x, y, 9, '#ff5a6a', 300, 0.35, 3, 2); ringFx(x, y, 44, '#ff5a6a', 0.22, 0, 0.7); if (mine) play('crit', 0.3, 0.8, 0.07, pan); break;
      case 'iceburst': ringFx(x, y, e.r, '#9fdcff', 0.36, 0.16, 0.9); puff(x, y, 14, '#c8ecff', 380, 0.45, 4, 2); scarFx(x, y, e.r * 0.6, 'rgba(150,215,255,.7)', 4); if (mine) play('ice', 0.4, 0.75, 0.08, pan); break;
      case 'rainhit': for (let i = 0; i < 7; i++) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * e.r; puff(x + Math.cos(a) * q, y + Math.sin(a) * q, 2, '#ffd98c', 120, 0.25, 2.6, 2); } play('hit', 0.24, 0.8, 0.08, pan); break;
      case 'skyhit': ringFx(x, y, e.r * 1.05, '#ff5a44', 0.32, 0.26, 0.5); puff(x, y, 6, '#ffb09a', 200, 0.3, 3, 2); play('hit', 0.3, 0.6, 0.06, pan); break;
      case 'ring': ringFx(x, y, e.r, '#f0c659', 0.4, 0.06); break;
      case 'dash': puff(x, y, 6, '#b59a90', 100, 0.35); if (mine) play('dash', 0.5); break;
      case 'close': if (mine) { ringFx(x, y, 40, '#fff0c8', 0.25, 0.3); play('ice', 0.25, 1.4); } break;
      case 'level': if (e.a && e.a !== me && w.mode === 'arena') { const k = combosOf(e.a.c).find((q) => !(e.a.names ||= []).includes(q.id)); if (k) { e.a.names.push(k.id); e.a.combo = k; say(`${esc(e.a.name)} built <b style="color:${THEMES[k.theme].color}">${k.name}</b>`); } } if (mine) ringFx(x, y, 90, '#f0c674', 0.5, 0.25); break;
      case 'quiver': if (mine) { play('pick', 0.5); if (e.card) toast('Spoils', `${CARD[e.card].name} joins your next choice.`, 2.2); } break;
      case 'breath': ringFx(x, y, 150, '#ffd9a0', 0.6, 0.4); if (mine) toast('One more breath', '', 1.6); break;
      case 'wave': play('horn', e.boss ? 0.6 : 0.26, e.boss ? 0.8 : 1.25); { const news = { [TRICKS.elite]: 'Some of them are giants now.', [TRICKS.leap]: 'Strawmen have learned to leap.', [TRICKS.volley]: 'Watch the sky. Arrows fall where the ground turns red.' }[e.n]; toast(w.journey ? ((e.n - 1) % ROOMS ? (e.boss ? `Chapter ${e.n / ROOMS} boss` : `Room ${((e.n - 1) % ROOMS) + 1}`) : `Chapter ${Math.ceil(e.n / ROOMS)}: ${MAPS[w.map.id].name}`) : `Wave ${e.n}`, e.boss ? w.boss?.name || '' : news || '', e.boss || news ? 3 : 1.6); } break;
      case 'late': toast('The storm is here', 'It hurts more every second. Finish the boss.', 3); play('horn', 0.4, 0.7); break;
      case 'room': resetFx(); snap = true; $('#fade').className = ''; break;
      case 'clear': checkpoint(); play('pick', 0.4); break;
    }
  }
  w.ev.length = 0;
}

// ------------------------------------------------------------------ hud
const P0 = () => buildLook(me); let hudT = 0; const last = {}; const set = (el, k, v) => { if (last[k] !== v) { last[k] = v; $(el).innerHTML = v; } };
function refreshBuild() { const ids = [...new Set(me.order)]; $('#build').innerHTML = ids.map((id) => `<div class="chip" style="--t:${THEMES[CARD[id].theme].color}" title="${CARD[id].name}">${pic(id)}${me.c[id] > 1 ? `<em>${me.c[id]}</em>` : ''}</div>`).join(''); hang($('#build')); }
function hudTick(dt) {
  if (w.journey) $('#fade').className = w.gap > 0 && w.gap < 0.4 && w.wave && w.map.room === w.wave ? 'on' : '';
  if (toastT > 0 && (toastT -= dt) <= 0) { $('#toast').classList.remove('show'); if (toastQ.length) toast(...toastQ.shift()); }
  if (streakT > 0 && (streakT -= dt) <= 0) { streak = 0; $('#streak').className = ''; } else if (streak >= 5) { set('#streak', 'sk', `${streak}<small>kill chain</small>`); const el = $('#streak'); el.className = 'show'; el.style.setProperty('--k', Math.min(2.1, 1 + streak / 28)); el.style.color = P0().cols[0] || '#ffd98c'; }
  heat = Math.max(0, heat - dt * (0.12 + heat * 0.42)); setHeat(heat * (0.3 + P0().power), P0().themes || []);
  if ((hudT -= dt) > 0) return; hudT = 0.1;
  $('.hp b').style.transform = `scaleX(${Math.max(0, me.hp / me.maxHp)})`; set('.hp span', 'hp', `${Math.ceil(me.hp)} / ${me.maxHp}`); $('.xp b').style.transform = `scaleX(${Math.min(1, me.xp / need(me.lvl))})`; set('.xp span', 'xp', `Level ${me.lvl}`); $('#bDash').classList.toggle('wait', me.dashes < 1);
  const boss = w.boss; $('#boss').hidden = !(boss && boss.alive); if (boss && boss.alive) { set('#boss span', 'bn', boss.name); $('#boss b').style.width = `${(100 * boss.hp) / boss.maxHp}%`; }
  if (w.mode === 'arena') {
    const live = w.archers.filter((a) => a.alive), out = Math.hypot(me.x - w.storm.x, me.y - w.storm.y) > w.storm.r; set('#goal', 'goal', `${live.length} archers left<small>${out ? '<b style="color:#ff8a7a">Get back inside the ring</b>' : stormTarget(w.t + 1) < 1 ? 'The storm is closing' : `Storm starts in ${Math.ceil(40 - w.t)} s`}</small>`);
    const L = live.slice().sort((a, b) => b.lvl - a.lvl || b.kills - a.kills), k = L.indexOf(me), rows = L.slice(0, 5); if (k >= 5) rows[4] = me; set('#lead', 'lead', rows.map((a) => `<li class="${a === me ? 'me' : ''}"><span>${L.indexOf(a) + 1}. ${esc(a.name)}</span><span>Lv ${a.lvl}</span></li>`).join(''));
  } else { let n = w.queue.length; for (const u of w.units) if (u.kind === 'mob' && u.alive) n++; set('#goal', 'goal', `${w.journey ? `Chapter ${Math.ceil(Math.max(1, w.wave) / ROOMS)}` : `Wave ${Math.max(1, w.wave)}${w.wave <= LAST_WAVE ? ` of ${LAST_WAVE}` : ''}`}<small>${w.journey ? `Room ${((Math.max(1, w.wave) - 1) % ROOMS) + 1} of ${ROOMS}. ` : ''}${w.gap > 0 ? (w.journey ? (w.wave ? 'Room cleared' : 'Get ready') : 'Next wave coming') : `${n} left`}</small>`); }
  const hid = me.alive && me.ground & GRASS && me.quiet > TERRAIN.quiet; $('#hid').classList.toggle('show', !!hid);
  $('#lead').style.display = w.mode === 'arena' ? '' : 'none';
}

// ------------------------------------------------------------------ loop
function tickGame() { if (!me.bot) readInput(); step(w); drain(); }
function frame(now) {
  requestAnimationFrame(frame); if (lost || document.hidden) return;
  if (now - lastT < 13) return; // draw at most about 72 times a second, even on fast monitors
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now; if (!w) { idle(dt); return; }
  if (state === 'play') {
    acc += dt; let n = 0; while (acc >= DT && n < 5 && state === 'play') { acc -= DT; n++; tickGame(); if (!me.alive || w.over) break; if (me.pending > 0) { openDraft(); break; } } if (n >= 5) acc = 0;
    if ((!me.alive || w.over) && state === 'play') { state = 'dying'; endT = w.won || me.alive ? 1.1 : 1.3; }
    hudTick(dt);
  } else if (state === 'dying') { endT -= dt; if (!w.over && !me.alive) { step(w); drain(); } if (endT <= 0) finish(); }
  const zoomLook = !touch && state === 'play'; draw(w, me, state === 'play' ? Math.min(1, acc / DT) : 1, state === 'play' || state === 'dying' || state === 'end' ? dt : 0, { snap, look: false, aimLine: zoomLook || (touch && !!st.r), mapBottom: touch ? (innerHeight < 500 ? 12 : 14) : 14 }); snap = false;
}
// The menu shows a real bot match behind it.
let demo = null, demoMe = null;
function idle(dt) {
  if (!demo || demo.over || !demoMe.alive) { demo = createWorld({ mode: 'siege', diff: 'easy', map: 'stones', seed: (Math.random() * 1e9) | 0, archers: [{ bot: true, skill: 'hard', style: 'combo', cloak: 0, build: ['twin', 'split', 'burn', 'quick'] }] }); demoMe = demo.archers[0]; resetFx(); snap = true; }
  step(demo); draw(demo, demoMe, 1, dt, { snap }); snap = false;
}
addEventListener('resize', () => { resize(); snap = true; }); addEventListener('orientationchange', () => setTimeout(() => { resize(); snap = true; }, 200));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play') pause(); quiet(true); } else { lastT = performance.now(); if (state !== 'pause') quiet(false); } });
cv.addEventListener('contextlost', (e) => { e.preventDefault(); lost = true; if (state === 'play') pause(); show('shade', '<div class="panel" style="max-width:420px"><h2>The picture was lost</h2><p>Your graphics card dropped the game. Siege progress up to your last wave is saved.</p><button class="go" data-a="reload">Reload</button></div>'); });
cv.addEventListener('contextrestored', () => { lost = false; resize(); snap = true; lastT = performance.now(); if (state === 'pause') pausePanel(); else if (state === 'menu') menu(); else if (state === 'draft') paintDraft(); else if (state === 'end') { state = 'dying'; endT = 0; redo = true; } else hide(); });

// Test hook: used by the browser checks, does nothing by itself.
window.__storm = { repaint: () => paintDraft(), openDraft, codex, pause, maps: Object.keys(MAPS), get w() { return w; }, get me() { return me; }, get state() { return state; }, get offer() { return offer; }, get save() { return save; }, start, choose, CARDS, giveCard: (id) => { giveCard(w, me, id); refreshBuild(); },
  bot(on = true, skill = 'hard') { me.bot = on; me.skill = skill; }, run(sec, pick = 0) { const end = w.t + sec; while (w.t < end && me.alive && !w.over) { if (!me.bot) readInput(); step(w); drain(); if (me.pending > 0) { me.pending && openDraft(); if (offer) { const id = offer[pick % offer.length]; offerAt = 0; choose(id); } } } return { t: w.t, alive: me.alive, over: w.over, lvl: me.lvl, wave: w.wave }; } };
setMuteIcon(); menu(); requestAnimationFrame(frame);
