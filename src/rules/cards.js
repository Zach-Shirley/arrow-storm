// Every upgrade in the game. The numbers in `v` are the only copy: the engine
// reads them and the card text is built from them, so text cannot drift.
//
// Shared rules the text relies on (also shown in the in-game "How it works"):
//  * "Shard": an arrow made by an effect instead of your bow. A shard has every
//    property your arrows have. It deals SHARD_BASE of your arrow damage and flies
//    SHARD_RANGE as far. Shards can make shards once more (each generation weaker); those can't.
//  * +% damage from cards adds together. Situational bonuses ("against", "while",
//    "after") add together separately, and the two totals multiply.

export const SHARD_BASE = 0.4;
export const SHARD_RANGE = 0.5;

export const THEMES = {
  volley: { name: 'Volley', color: '#e8b45a' },
  flight: { name: 'Flight', color: '#9fd0c4' },
  splinter: { name: 'Splinter', color: '#a9c46c' },
  ember: { name: 'Ember', color: '#f0784a' },
  frost: { name: 'Frost', color: '#8fc4ee' },
  storm: { name: 'Lightning', color: '#c9a6ff' },
  shadow: { name: 'Shadow', color: '#a892b8' },
  blood: { name: 'Blood', color: '#e2566a' },
  hunter: { name: 'Hunter', color: '#d7c7a4' },
};
export const RARITY = {
  c: { name: 'Common', weight: 100 },
  r: { name: 'Rare', weight: 42 },
  e: { name: 'Epic', weight: 13 },
};

const P = (x) => `${Math.round(x * 1000) / 10}%`;
const C = [];
// gives/likes are tags used by the combo-seeking drafters and the "works with" hint.
function card(id, name, theme, rar, max, v, text, o = {}) {
  C.push({ id, name, theme, rar, max, v, text: text(v), more: o.more ? o.more(v) : '', gives: o.gives || [], likes: o.likes || [], needs: o.needs || null, lock: o.lock || null, not: o.not || null });
}

// ---------------------------------------------------------------- VOLLEY
card('twin', 'Extra Arrow', 'volley', 'c', 5, { n: 1, cut: 0.22 }, (v) => `Fire ${v.n} more arrow with every shot. All your arrows deal ${P(v.cut)} less damage.`, { gives: ['multi'], likes: ['hit', 'big'] });
card('quick', 'Quick Hands', 'volley', 'c', 6, { spd: 0.16 }, (v) => `Draw your bow ${P(v.spd)} faster.`, { gives: ['rate'], likes: ['hit', 'multi'] });
card('heavy', 'Heavy Heads', 'volley', 'c', 5, { dmg: 0.32, slow: 0.08 }, (v) => `Arrows deal ${P(v.dmg)} more damage. Drawing takes ${P(v.slow)} longer.`, { gives: ['big'], likes: ['crit', 'pierce', 'shard'] });
card('rear', 'Parting Shot', 'volley', 'c', 3, { dmg: 0.85 }, (v) => `Every shot also fires 1 arrow behind you for ${P(v.dmg)} damage.`, { gives: ['multi'], likes: ['bounce', 'homing', 'wall'] });
card('side', 'Crosswind', 'volley', 'c', 3, { dmg: 0.5 }, (v) => `Every shot also fires 1 arrow to each side for ${P(v.dmg)} damage.`, { gives: ['multi'], likes: ['bounce', 'homing', 'hit'] });
card('circle', 'Full Circle', 'volley', 'r', 3, { every: 4, n: 8 }, (v) => `Every ${v.every}th shot also fires a ring of ${v.n} shards.`, { more: (v) => `Extra copies add ${v.n} shards to the ring.`, gives: ['shard', 'multi'], likes: ['rate', 'shardup', 'homing', 'hit'] });
card('echo', 'Echo Shot', 'volley', 'r', 3, { dmg: 0.35, gap: 0.14 }, (v) => `The forward arrows of each shot repeat ${v.gap} seconds later for ${P(v.dmg)} damage.`, { more: () => 'Extra copies add another repeat.', gives: ['multi'], likes: ['multi', 'hit', 'big'] });
card('warm', 'Warm-Up', 'volley', 'c', 3, { per: 0.03, cap: 10, t: 3 }, (v) => `Each arrow hit makes you draw ${P(v.per)} faster for ${v.t} seconds, up to ${v.cap} hits at once.`, { gives: ['rate'], likes: ['multi', 'pierce', 'shard'] });
card('stormbow', 'Scatter Bow', 'volley', 'e', 1, { mult: 2, cone: 26, near: 0.6 }, (v) => `Fire ${v.mult} times as many arrows from your bow. They scatter across a ${v.cone}° cone. They deal up to ${P(v.near)} more damage the closer they hit.`, { gives: ['multi'], likes: ['multi', 'hit', 'homing', 'bounce'], not: ['single'] });
card('single', 'One Perfect Arrow', 'volley', 'e', 1, { dmg: 0.5, per: 0.45, pierce: 2 }, (v) => `Your bow only ever fires 1 arrow forward. It deals ${P(v.dmg)} more damage, passes through ${v.pierce} more enemies, and gains ${P(v.per)} more damage for each extra forward arrow you would have fired.`, { gives: ['big', 'pierce'], likes: ['crit', 'big', 'multi', 'shard'], not: ['stormbow', 'shatterbow'] });

// ---------------------------------------------------------------- FLIGHT
card('pierce', 'Needlepoint', 'flight', 'c', 4, { n: 1, dmg: 0.05 }, (v) => `Arrows pass through ${v.n} more enemy and deal ${P(v.dmg)} more damage. Each enemy passed costs the arrow 10% of its damage.`, { gives: ['pierce', 'hit'], likes: ['return', 'big', 'hit'] });
card('bounce', 'Ricochet', 'flight', 'c', 4, { n: 2, dmg: 0.2 }, (v) => `Arrows bounce off walls ${v.n} more times. Each bounce adds ${P(v.dmg)} damage, and lets the arrow hit the same enemies again.`, { more: () => 'Extra copies add both bounces and damage per bounce.', gives: ['bounce'], likes: ['multi', 'pierce', 'wall', 'homing'] });
card('homing', 'Seeking Feathers', 'flight', 'c', 3, { turn: 1.4 }, () => `Arrows curve towards the nearest enemy ahead of them.`, { more: () => 'Extra copies make them turn harder.', gives: ['homing'], likes: ['multi', 'shard', 'bounce', 'return'] });
card('ret', 'Boomerang Fletching', 'flight', 'r', 3, { catch: 0.1, back: 0.6, dmg: 0.3 }, (v) => `When an arrow would stop, it turns round and flies back to you, hitting enemies on the way for ${P(v.back)} damage. Catching it gives you ${P(v.catch)} of a draw (3% for a shard).`, { more: (v) => `Extra copies: returning arrows deal ${P(v.dmg)} more damage.`, gives: ['return'], likes: ['pierce', 'multi', 'orbit', 'hit'] });
card('long', 'Long Flight', 'flight', 'c', 4, { range: 0.25, dmg: 0.5 }, (v) => `Arrows fly ${P(v.range)} further and faster. They deal up to ${P(v.dmg)} more damage the further they have flown.`, { gives: ['range'], likes: ['return', 'bounce', 'homing', 'pierce'] });
card('skip', 'Skipping Arrow', 'flight', 'c', 4, { n: 1, cut: 0.2 }, (v) => `After a hit, an arrow leaps to another enemy nearby, ${v.n} more time. Each leap costs it ${P(v.cut)} of its damage.`, { gives: ['hit'], likes: ['hit', 'big', 'multi'] });
card('broad', 'Broad Shafts', 'flight', 'c', 4, { size: 0.35, dmg: 0.16, slow: 0.05 }, (v) => `Arrows are ${P(v.size)} bigger and deal ${P(v.dmg)} more damage. They fly ${P(v.slow)} slower.`, { gives: ['big'], likes: ['pierce', 'shard', 'orbit'] });
card('orbit', 'Orbiting Quiver', 'flight', 'e', 2, { n: 6, t: 5, dmg: 0.9 }, (v) => `Arrows that stop flying circle you for ${v.t} seconds, up to ${v.n} at once. Each one hits what it touches for ${P(v.dmg)} of its damage.`, { more: (v) => `A second copy allows ${v.n} more.`, gives: ['orbit', 'hit'], likes: ['multi', 'shard', 'big', 'speed'] });
card('undertow', 'Undertow', 'flight', 'r', 2, { r: 110, pull: 120, dmg: 0.15 }, (v) => `Arrows pull enemies within ${v.r} steps towards them as they pass, and deal ${P(v.dmg)} more damage.`, { gives: ['pull'], likes: ['pierce', 'blast', 'zone', 'multi'] });
card('ghost', 'Ghost Fletching', 'flight', 'r', 1, { dmg: 0.3 }, (v) => `Arrows fly through obstacles, and deal ${P(v.dmg)} more damage once they have. The arena's outer wall still stops or bounces them.`, { gives: ['wall'], likes: ['homing', 'range', 'return'] });

// ---------------------------------------------------------------- SPLINTER
card('split', 'Splinter', 'splinter', 'c', 4, { n: 2 }, (v) => `When an arrow hits, ${v.n} shards fly out of the other side.`, { gives: ['shard'], likes: ['multi', 'shardup', 'hit', 'big'] });
card('dandelion', 'Dandelion', 'splinter', 'c', 3, { n: 3 }, (v) => `An arrow that stops without hitting anyone bursts into ${v.n} shards.`, { gives: ['shard'], likes: ['multi', 'shardup', 'homing'] });
card('kindling', 'Kindling', 'splinter', 'r', 3, { n: 1, b: 1 }, (v) => `Arrows bounce off walls ${v.b} more time. Every bounce throws off ${v.n} shard aimed at the nearest enemy.`, { gives: ['shard', 'bounce'], likes: ['bounce', 'shardup', 'multi'] });
card('pod', 'Seed Pod', 'splinter', 'c', 3, { n: 5 }, (v) => `Enemies you defeat burst into ${v.n} shards.`, { gives: ['shard'], likes: ['shardup', 'blast', 'burn'] });
card('sharp', 'Sharp Splinters', 'splinter', 'c', 4, { add: 0.1 }, (v) => `Shards deal ${P(v.add)} more of your arrow damage (they start at ${P(SHARD_BASE)}).`, { gives: ['shardup'], likes: ['shard'], needs: ['shard'] });
card('swarm', 'Swarm Mind', 'splinter', 'r', 2, { turn: 4, range: 0.3 }, (v) => `Your shards hunt the nearest enemy, and fly ${P(v.range)} further.`, { more: () => 'A second copy makes them turn harder.', gives: ['shardup', 'homing'], likes: ['shard'], needs: ['shard'] });
card('family', 'Family Tree', 'splinter', 'e', 1, { add: 0.2, dmg: 0.1 }, (v) => `Your shards can make shards one more time, and deal ${P(v.add)} more of your arrow damage. Arrows from your bow deal ${P(v.dmg)} less.`, { gives: ['shardup'], likes: ['shard'], needs: ['shard'] });
card('shatterbow', 'Shatter Bow', 'splinter', 'e', 1, { n: 5 }, (v) => `Each arrow from your bow becomes ${v.n} shards as it leaves. They fly full distance.`, { gives: ['shard', 'multi'], likes: ['shardup', 'hit', 'multi'], lock: 'shatter', not: ['single'] });

// ---------------------------------------------------------------- EMBER
card('burn', 'Fire Arrows', 'ember', 'c', 4, { f: 0.4 }, (v) => `Arrow hits set enemies burning for ${P(v.f)} of the damage dealt, over about 3 seconds. Burns add up.`, { gives: ['burn'], likes: ['multi', 'hit', 'fuel', 'big'] });
card('blast', 'Powder Tips', 'ember', 'c', 4, { f: 0.28, r: 70, dr: 12 }, (v) => `Arrow hits explode, dealing ${P(v.f)} of the damage to every enemy within ${v.r} steps.`, { more: (v) => `Extra copies also widen the blast by ${v.dr}.`, gives: ['blast'], likes: ['multi', 'hit', 'big', 'pull'] });
card('scorch', 'Scorched Earth', 'ember', 'c', 3, { t: 2.5, f: 0.35, r: 46 }, (v) => `Where an arrow stops, the ground burns for ${v.t} seconds, dealing ${P(v.f)} of your arrow damage each second.`, { gives: ['zone', 'burnsrc'], likes: ['multi', 'pull', 'chill', 'fuel'] });
card('wildfire', 'Wildfire', 'ember', 'r', 2, { r: 170, f: 0.35 }, (v) => `When a burning enemy dies, its fire leaps to every enemy within ${v.r} steps, along with burn worth ${P(v.f)} of your arrow damage.`, { gives: ['fuel'], likes: ['burn', 'blast'], needs: ['burn', 'burnsrc'] });
card('bellows', 'Bellows', 'ember', 'c', 3, { dmg: 0.28 }, (v) => `Arrows deal ${P(v.dmg)} more damage to burning enemies.`, { gives: ['fuel'], likes: ['burn', 'multi'], needs: ['burn', 'burnsrc'] });
card('flash', 'Flashpoint', 'ember', 'r', 2, { mult: 1.2, at: 0.8 }, (v) => `When the burn left on an enemy is worth more than ${P(v.at)} of your arrow damage, your next hit sets it all off at once for ${P(v.mult)} extra damage.`, { gives: ['fuel'], likes: ['burn', 'blast', 'crit'], needs: ['burn'] });
card('flame', 'Living Flame', 'ember', 'e', 1, { burn: 3, dmg: 0.1 }, (v) => `Your burns and burning ground deal ${P(v.burn)} more damage. Your arrows deal ${P(v.dmg)} less.`, { gives: ['fuel'], likes: ['burn', 'zone', 'multi'], needs: ['burn', 'burnsrc'] });

// ---------------------------------------------------------------- FROST
card('chill', 'Frost Tips', 'frost', 'c', 3, { n: 1, slow: 0.07, cap: 8, t: 2.5, dmg: 0.1 }, (v) => `Arrow hits add ${v.n} chill for ${v.t} seconds. Each chill slows an enemy by ${P(v.slow)}, up to ${v.cap}. Arrows deal ${P(v.dmg)} more damage.`, { gives: ['chill'], likes: ['multi', 'hit', 'cold'] });
card('freeze', 'Deep Freeze', 'frost', 'r', 2, { at: 6, t: 0.9, imm: 3.5, dmg: 0.6 }, (v) => `An enemy with ${v.at} chill freezes solid for ${v.t} seconds. Arrows deal ${P(v.dmg)} more damage to frozen enemies. It can't freeze again for ${v.imm} seconds.`, { more: () => 'A second copy freezes for twice as long.', gives: ['cold'], likes: ['chill', 'multi'], needs: ['chill'] });
card('shatter', 'Ice Burst', 'frost', 'r', 2, { n: 8 }, (v) => `Chilled enemies you defeat burst into ${v.n} shards.`, { gives: ['shard', 'cold'], likes: ['chill', 'shardup'], needs: ['chill'] });
card('brittle', 'Brittle', 'frost', 'c', 3, { per: 0.08 }, (v) => `Arrows deal ${P(v.per)} more damage to an enemy for each chill on it.`, { gives: ['cold'], likes: ['chill', 'big'], needs: ['chill'] });
card('snap', 'Cold Snap', 'frost', 'c', 3, { r: 170, n: 3, dmg: 1.4 }, (v) => `Dodging sends out a frost ring: ${P(v.dmg)} of your arrow damage and ${v.n} chill to enemies within ${v.r} steps.`, { gives: ['chill', 'dodge'], likes: ['dash', 'cold'] });
card('shell', 'Ice Shell', 'frost', 'c', 3, { cd: 15, cut: 3.5, r: 170 }, (v) => `Every ${v.cd} seconds you grow a shell that blocks one hit. When it breaks, enemies within ${v.r} steps get 4 chill.`, { more: (v) => `Extra copies regrow it ${v.cut} seconds sooner.`, gives: ['chill', 'tank'], likes: ['cold', 'hurt'] });
card('stand', "Winter's Stand", 'frost', 'e', 1, { wait: 0.25, spd: 1, guard: 0.35, slow: 0.08 }, (v) => `After standing still for ${v.wait} seconds you draw ${P(v.spd)} faster and take ${P(v.guard)} less damage. You move ${P(v.slow)} slower.`, { gives: ['rate'], likes: ['tank', 'multi', 'hit', 'chill'] });

// ---------------------------------------------------------------- LIGHTNING
card('spark', 'Static Arrows', 'storm', 'c', 4, { ch: 0.25, f: 0.5, r: 230, n: 2 }, (v) => `Arrow hits have a ${P(v.ch)} chance to throw lightning at ${v.n} other enemies nearby for ${P(v.f)} of that arrow's own damage.`, { gives: ['bolt'], likes: ['multi', 'hit', 'boltup', 'rate'] });
card('conduct', 'Conductor', 'storm', 'c', 3, { n: 1, dmg: 0.5 }, (v) => `Lightning from arrow hits strikes ${v.n} more enemy. All your lightning deals ${P(v.dmg)} more damage.`, { gives: ['boltup'], likes: ['bolt'], needs: ['bolt'] });
card('thunder', 'Thunderhead', 'storm', 'r', 3, { every: 8, f: 1.6, cut: 2 }, (v) => `Every ${v.every}th arrow hit calls down lightning on that enemy for ${P(v.f)} of your arrow damage.`, { more: (v) => `Extra copies need ${v.cut} fewer hits.`, gives: ['bolt'], likes: ['multi', 'rate', 'hit', 'boltup'] });
card('step', 'Storm Step', 'storm', 'c', 3, { dmg: 0.9, t: 3 }, (v) => `Dodging finishes your draw at once. Your next shot within ${v.t} seconds deals ${P(v.dmg)} more damage.`, { gives: ['dodge'], likes: ['dash', 'multi', 'big'] });
card('tail', 'Tailwind', 'storm', 'c', 4, { mv: 0.08, dr: 0.12 }, (v) => `Move ${P(v.mv)} faster and draw ${P(v.dr)} faster.`, { gives: ['speed', 'rate'], likes: ['orbit', 'hit'] });
card('eye', 'Eye of the Storm', 'storm', 'r', 3, { every: 1.2, f: 1.2, r: 320 }, (v) => `Every ${v.every} seconds, lightning strikes an enemy within ${v.r} steps of you for ${P(v.f)} of your arrow damage.`, { more: () => 'Extra copies strike another enemy each time.', gives: ['bolt'], likes: ['boltup', 'tank'] });
card('overload', 'Overload', 'storm', 'e', 1, { ch: 0.2 }, (v) => `Your lightning counts as an arrow hit: it can crit, burn, chill, explode, splinter and spark again. Arrow hits have a ${P(v.ch)} higher chance to throw lightning.`, { gives: ['boltup', 'hit'], likes: ['bolt', 'burn', 'chill', 'blast', 'shard', 'crit'], needs: ['bolt'], lock: 'thunder' });

// ---------------------------------------------------------------- SHADOW
card('boots', 'Light Boots', 'shadow', 'c', 4, { cd: 0.35, mv: 0.07 }, (v) => `Dodge recharges ${P(v.cd)} faster. Move ${P(v.mv)} faster.`, { gives: ['dash', 'speed'], likes: ['dodge'] });
card('wind', 'Second Step', 'shadow', 'r', 2, { n: 1 }, (v) => `Hold ${v.n} more dodge in reserve.`, { gives: ['dash'], likes: ['dodge'] });
card('fan', 'Fan Step', 'shadow', 'c', 3, { n: 8 }, (v) => `Dodging throws ${v.n} shards out around you.`, { gives: ['shard', 'dodge'], likes: ['dash', 'shardup', 'hit'] });
card('double', 'Straw Double', 'shadow', 'r', 2, { t: 2.5, n: 8, hp: 50 }, (v) => `Dodging leaves a straw copy of you that enemies attack. After ${v.t} seconds, or when it breaks, it bursts into ${v.n} shards.`, { more: () => 'A second copy doubles its health and shards.', gives: ['shard', 'dodge', 'tank'], likes: ['dash', 'shardup'] });
card('close', 'Close Call', 'shadow', 'c', 3, { dmg: 0.55, t: 3, heal: 7 }, (v) => `Dodging through an attack heals ${v.heal} and makes your arrows deal ${P(v.dmg)} more damage for ${v.t} seconds.`, { gives: ['dodge', 'big'], likes: ['dash', 'multi'] });
card('recall', 'Recall', 'shadow', 'r', 2, { t: 7, cap: 24, dmg: 0.5 }, (v) => `Arrows that stop stay stuck in the ground for ${v.t} seconds. When you dodge, they all fly back to you as shards that pass through everyone.`, { more: (v) => `A second copy: recalled arrows deal ${P(v.dmg)} more damage.`, gives: ['shard', 'dodge'], likes: ['multi', 'dash', 'shardup', 'hit'] });
card('vanish', 'Vanish', 'shadow', 'c', 2, { t: 0.5, dmg: 0.5 }, (v) => `After a dodge, enemies lose sight of you for ${v.t} seconds. Shots fired while unseen deal ${P(v.dmg)} more damage.`, { gives: ['dodge', 'big', 'tank'], likes: ['dash', 'big'] });
card('blade', 'Bladed Cloak', 'shadow', 'c', 3, { f: 3.5, safe: 0.5 }, (v) => `Dodging through an enemy deals ${P(v.f)} of your arrow damage to it, gives back half a dodge, and nothing can hurt you for ${v.safe} seconds.`, { gives: ['dodge'], likes: ['dash', 'big', 'tank'] });
card('run', 'Running Shot', 'shadow', 'c', 3, { dmg: 0.3, still: 0.08 }, (v) => `Arrows deal ${P(v.dmg)} more damage while you move, and ${P(v.still)} less while you stand still.`, { gives: ['big'], likes: ['speed', 'multi'] });

// ---------------------------------------------------------------- BLOOD
card('hide', 'Thick Hide', 'blood', 'c', 5, { hp: 28 }, (v) => `Gain ${v.hp} maximum health, and heal that much now.`, { gives: ['tank'], likes: ['hurt', 'heal'] });
card('leech', 'Red Feathers', 'blood', 'c', 4, { f: 0.05 }, (v) => `Heal for ${P(v.f)} of the damage your arrows deal.`, { gives: ['heal'], likes: ['multi', 'big', 'hit', 'cost'] });
card('glass', 'Glass Bow', 'blood', 'c', 3, { dmg: 0.42, hp: 0.2 }, (v) => `Arrows deal ${P(v.dmg)} more damage. Lose ${P(v.hp)} of your maximum health.`, { gives: ['big'], likes: ['multi', 'shard', 'low'] });
card('price', 'Blood Price', 'blood', 'r', 3, { hp: 0.8, n: 1 }, (v) => `Every shot fires ${v.n} more arrow and costs you ${v.hp} health. It never takes your last 10.`, { gives: ['multi', 'cost'], likes: ['heal', 'hit', 'low'] });
card('rage', 'Last Stand', 'blood', 'c', 3, { f: 1.1 }, (v) => `Arrows deal ${v.f}% more damage for every 1% of your health that is missing.`, { gives: ['low', 'big'], likes: ['cost', 'tank', 'multi'] });
card('bramble', 'Bramble Coat', 'blood', 'c', 3, { n: 7, cd: 0.4 }, (v) => `When you are hurt, throw ${v.n} shards out around you (at most every ${v.cd} seconds).`, { gives: ['shard', 'hurt'], likes: ['tank', 'shardup', 'heal'] });
card('herb', 'Herbal Wrap', 'blood', 'c', 4, { r: 1.8 }, (v) => `Heal ${v.r} health every second.`, { gives: ['heal'], likes: ['tank', 'cost'] });
card('breath', 'One More Breath', 'blood', 'e', 1, { hp: 0.4, t: 2 }, (v) => `The next time you would die, you keep going with ${P(v.hp)} health and can't be hurt for ${v.t} seconds. Works once.`, { gives: ['tank'], likes: ['low'] });
card('giant', "Giant's Blood", 'blood', 'e', 1, { hp: 0.5, dmg: 0.35, size: 0.35, slow: 0.14 }, (v) => `${P(v.hp)} more maximum health and ${P(v.dmg)} more arrow damage. You are ${P(v.size)} bigger and ${P(v.slow)} slower.`, { gives: ['tank', 'big'], likes: ['heal', 'hurt', 'big'] });

// ---------------------------------------------------------------- HUNTER
card('crit', 'Keen Eye', 'hunter', 'c', 5, { ch: 0.13 }, (v) => `Arrow hits have a ${P(v.ch)} higher chance to be critical, dealing double damage.`, { gives: ['crit'], likes: ['critup', 'big', 'multi'] });
card('critd', 'Deep Wounds', 'hunter', 'c', 4, { d: 0.8, ch: 0.05 }, (v) => `Critical hits deal ${P(v.d)} more damage. ${P(v.ch)} higher critical chance.`, { gives: ['critup', 'crit'], likes: ['crit', 'big'], needs: ['crit'] });
card('fork', 'Forked Strike', 'hunter', 'r', 2, { n: 2, ch: 0.08 }, (v) => `Critical hits throw ${v.n} shards at the nearest enemies. ${P(v.ch)} higher critical chance.`, { gives: ['shard', 'crit'], likes: ['crit', 'shardup', 'multi'] });
card('fresh', 'First Blood', 'hunter', 'c', 3, { dmg: 0.5, at: 0.6 }, (v) => `Arrows deal ${P(v.dmg)} more damage to enemies above ${P(v.at)} health.`, { gives: ['big'], likes: ['big', 'multi'] });
card('finish', 'Finisher', 'hunter', 'c', 3, { dmg: 0.45, at: 0.4 }, (v) => `Arrows deal ${P(v.dmg)} more damage to enemies below ${P(v.at)} health.`, { gives: ['big'], likes: ['multi', 'burn'] });
card('trap', 'Thorn Traps', 'hunter', 'c', 3, { every: 3, f: 1.3, n: 3, t: 14 }, (v) => `While moving, drop a trap every ${v.every} seconds. An enemy stepping on it takes ${P(v.f)} of your arrow damage and it throws ${v.n} shards.`, { more: () => 'Extra copies drop traps more often.', gives: ['shard', 'zone'], likes: ['shardup', 'speed', 'pull'] });
card('sentry', 'Bow Stand', 'hunter', 'e', 2, { every: 8, t: 6, f: 0.5, rate: 0.7 }, (v) => `Every ${v.every} seconds, set up a bow stand for ${v.t} seconds. It fires your forward arrows at the nearest enemy every ${v.rate} seconds for ${P(v.f)} damage. They count as shards.`, { more: () => 'A second copy sets up two.', gives: ['multi'], likes: ['multi', 'hit', 'shard', 'homing'], lock: 'sentry' });
card('study', 'Quick Study', 'hunter', 'c', 2, { xp: 0.22 }, (v) => `Gain ${P(v.xp)} more experience.`, { gives: [], likes: [] });
card('siege', 'Siege Draw', 'hunter', 'e', 1, { dmg: 1.5, slow: 0.65, size: 0.6, pierce: 2 }, (v) => `Arrows deal ${P(v.dmg)} more damage, are ${P(v.size)} bigger, knock enemies back and pass through ${v.pierce} more. Drawing takes ${P(v.slow)} longer.`, { gives: ['big', 'pierce'], likes: ['crit', 'shard', 'blast', 'dodge'] });

export const CARDS = C;
export const CARD = Object.fromEntries(C.map((c, i) => ((c.idx = i), [c.id, c])));
export const val = (id) => CARD[id].v;

// Which owned cards does this one work with? Used for bots and the "works with" hint.
export function synergies(id, counts) {
  const c = CARD[id];
  const out = [];
  for (const o of C) {
    if (!counts[o.id] || o.id === id) continue;
    if (c.likes.some((t) => o.gives.includes(t)) || o.likes.some((t) => c.gives.includes(t))) out.push(o.id);
  }
  return out;
}
