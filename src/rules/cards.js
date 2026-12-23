// Every upgrade in the game. The numbers in `v` are the only copy: the engine
// reads them and both card texts are built from them, so text cannot drift.
//
// Shared rules the text relies on (also shown in the in-game "How to play"):
//  * "Shot": whatever your weapon sends out. An arrow, a beam, an orb or a swing.
//  * "Shard": a small arrow made by an effect. It carries everything your shots
//    carry, at SHARD_BASE of the damage. Shards can make shards once more; those can't.
//  * Plain damage bonuses add together. Bonuses with a condition add together
//    separately, and the two totals multiply.
//  * "A normal hit" (s.unit) is the same size for every weapon, so a helper or a
//    trap is worth as much to a fast weapon as to a slow one. Helpers, traps, rain and
//    storm clouds also get stronger with attack speed and with each other (AID in world.js).

export const SHARD_BASE = 0.45;
export const SHARD_RANGE = 0.5;

export const THEMES = {
  volley: { name: 'Volley', color: '#e8b45a' },
  flight: { name: 'Flight', color: '#8fd6c6' },
  splinter: { name: 'Splinter', color: '#a9cf62' },
  ember: { name: 'Fire', color: '#f57a42' },
  frost: { name: 'Frost', color: '#8fc8f4' },
  storm: { name: 'Lightning', color: '#c39bff' },
  shadow: { name: 'Shadow', color: '#b08ad0' },
  blood: { name: 'Blood', color: '#ec5468' },
  hunter: { name: 'Hunter', color: '#e6d3a4' },
  allies: { name: 'Helpers', color: '#e59a6a' },
  craft: { name: 'Weapon', color: '#ffd76e' },
};
export const RARITY = {
  c: { name: 'Common', weight: 100 },
  r: { name: 'Rare', weight: 46 },
  e: { name: 'Epic', weight: 15 },
};
// One scale of words for every card, so a word always means the same size.
export const WORDS = [[0.15, 'slightly', 'a slight'], [0.35, 'moderately', 'a moderate'], [0.7, 'significantly', 'a significant'], [Infinity, 'massively', 'a massive']];
export const word = (x) => WORDS.find((q) => Math.abs(x) <= q[0] + 1e-9)[1];
export const wordN = (x) => WORDS.find((q) => Math.abs(x) <= q[0] + 1e-9)[2];

const P = (x) => `${Math.round(x * 1000) / 10}%`, k = word, C = [];
// say: one plain line for the card face. exact: the same thing in numbers.
// gives/likes: tags for the "goes with" hint and for bots. no/only: weapon types. start: visibly changes play at once. pow: raw damage.
function card(id, name, theme, rar, max, v, say, exact, o = {}) {
  C.push({ id, name, theme, rar, max, v, say: say(v), text: exact(v), more: o.more ? o.more(v) : '', gives: o.gives || [], likes: o.likes || [], needs: o.needs || null, lock: o.lock || null, not: o.not || null, no: o.no || null, only: o.only || null, start: !!o.start, pow: !!o.pow });
}

// ---------------------------------------------------------------- VOLLEY
card('twin', 'Extra Shot', 'volley', 'c', 4, { n: 1, cut: 0.14 }, (v) => `Fire one more shot each time. Each is ${k(v.cut)} weaker.`, (v) => `${v.n} more shot each time. All your shots deal ${P(v.cut)} less damage.`, { gives: ['multi'], likes: ['hit', 'big'], start: 1, pow: 1 });
card('quick', 'Quick Hands', 'volley', 'c', 5, { spd: 0.18 }, (v) => `Attack ${k(v.spd)} faster.`, (v) => `Attack ${P(v.spd)} faster.`, { gives: ['rate'], likes: ['hit', 'multi'], pow: 1 });
card('heavy', 'Heavy Heads', 'volley', 'c', 12, { dmg: 0.35 }, (v) => `Shots hit ${k(v.dmg)} harder.`, (v) => `Shots deal ${P(v.dmg)} more damage.`, { gives: ['big'], likes: ['crit', 'pierce', 'shard'], pow: 1 });
card('side', 'Crosswind', 'volley', 'c', 3, { dmg: 0.6 }, () => `Also attack to both sides.`, (v) => `Every attack also fires to your left and right for ${P(v.dmg)} damage.`, { more: () => 'The second copy adds behind you, the third adds the diagonals.', gives: ['multi'], likes: ['bounce', 'homing', 'hit'], start: 1 });
card('circle', 'Full Circle', 'volley', 'r', 3, { every: 4, n: 8 }, () => `Every few attacks, a ring of shards bursts out of you.`, (v) => `Every ${v.every}th attack also fires a ring of ${v.n} shards. A beam counts one every 0.6 seconds.`, { more: (v) => `Extra copies add ${v.n} shards.`, gives: ['shard', 'multi'], likes: ['rate', 'shardup', 'homing', 'hit'], start: 1 });
card('echo', 'Echo Shot', 'volley', 'r', 2, { dmg: 0.45, gap: 0.14 }, () => `Each attack repeats itself a moment later, weaker.`, (v) => `Forward shots repeat ${v.gap} seconds later for ${P(v.dmg)} damage.`, { more: () => 'A second copy adds another repeat.', gives: ['multi'], likes: ['multi', 'hit', 'big'], no: ['beam'] });
card('rain', 'Arrow Rain', 'volley', 'r', 3, { every: 4.6, f: 0.8, n: 5, r: 105 }, () => `Now and then, arrows pour down on the thickest crowd.`, (v) => `Every ${v.every} seconds, arrows fall on the largest group nearby: ${v.n} times ${P(v.f)} of a normal hit within ${v.r} steps.`, { more: () => 'Extra copies hit that much harder again.', gives: ['zone'], likes: ['pull', 'chill', 'rate'], start: 1 });
card('stormbow', 'Scatter Bow', 'volley', 'e', 1, { mult: 2, cone: 26, near: 0.6 }, () => `Twice as many arrows, sprayed wide. Best up close.`, (v) => `Fire ${v.mult} times as many arrows across a ${v.cone}° cone. They deal up to ${P(v.near)} more damage the closer they hit.`, { gives: ['multi'], likes: ['multi', 'hit', 'homing', 'bounce'], not: ['single'], no: ['beam', 'orb', 'glaive'], pow: 1 });
card('single', 'One Perfect Shot', 'volley', 'e', 1, { dmg: 0.5, per: 0.6, pierce: 2 }, () => `All your shots join into one huge one.`, (v) => `You only ever fire 1 shot forward. It deals ${P(v.dmg)} more damage, passes through ${v.pierce} more enemies, and gains ${P(v.per)} more damage for each extra shot you would have fired.`, { gives: ['big', 'pierce'], likes: ['crit', 'big', 'multi', 'shard'], not: ['stormbow', 'shatterbow'], no: ['glaive'], pow: 1 });
card('choice', 'Open Hand', 'volley', 'e', 1, { n: 1 }, () => `Every choice from now on shows one more card.`, (v) => `Choices show ${v.n} more card for the rest of the run.`, {});

// ---------------------------------------------------------------- FLIGHT
card('pierce', 'Needlepoint', 'flight', 'c', 3, { n: 1, dmg: 0.15 }, (v) => `Shots pass through one more enemy and hit ${k(v.dmg)} harder.`, (v) => `Shots pass through ${v.n} more enemy and deal ${P(v.dmg)} more damage. Each enemy passed costs a shot 10% of its damage.`, { gives: ['pierce', 'hit'], likes: ['return', 'big', 'hit'], no: ['orb', 'glaive'], pow: 1 });
card('bounce', 'Ricochet', 'flight', 'c', 3, { n: 1, dmg: 0.45 }, (v) => `Shots bounce off a wall towards an enemy, ${k(v.dmg)} stronger.`, (v) => `Shots bounce off walls ${v.n} more time, always reach the next wall, and turn towards an enemy in front of them. Each bounce adds ${P(v.dmg)} damage per copy.`, { gives: ['bounce'], likes: ['multi', 'pierce', 'wall', 'homing'], no: ['glaive'], start: 1 });
card('homing', 'Seeking Feathers', 'flight', 'c', 2, { turn: 2.2 }, () => `Shots curve towards enemies.`, () => `Shots turn towards the nearest enemy ahead of them.`, { more: () => 'A second copy makes them turn twice as hard.', gives: ['homing'], likes: ['multi', 'shard', 'bounce', 'return'], no: ['glaive'], start: 1 });
card('ret', 'Boomerang Fletching', 'flight', 'r', 2, { catch: 0.12, back: 0.85, dmg: 0.4 }, () => `Shots fly back to you, hitting everything on the way.`, (v) => `When a shot would stop, it flies back to you for ${P(v.back)} damage. Catching it gives you ${P(v.catch)} of your next attack.`, { more: (v) => `A second copy: returning shots deal ${P(v.dmg)} more damage.`, gives: ['return'], likes: ['pierce', 'multi', 'orbit', 'hit'], no: ['beam', 'glaive'], start: 1 });
card('long', 'Long Flight', 'flight', 'c', 3, { range: 0.25, dmg: 0.5 }, (v) => `Longer reach. Shots hit up to ${k(v.dmg)} harder the further they go.`, (v) => `Reach and speed go up ${P(v.range)}. Shots deal up to ${P(v.dmg)} more damage the further they have gone.`, { gives: ['range'], likes: ['return', 'bounce', 'homing', 'pierce'] });
card('skip', 'Skipping Shot', 'flight', 'c', 3, { n: 1, cut: 0.05 }, () => `After a hit, the shot leaps to another enemy.`, (v) => `After a hit, a shot leaps to a nearby enemy, ${v.n} more time per card. Each leap costs it ${P(v.cut)} of its damage.`, { gives: ['hit'], likes: ['hit', 'big', 'multi'], no: ['orb', 'glaive'], start: 1 });
card('broad', 'Broad Shafts', 'flight', 'c', 4, { size: 0.3, dmg: 0.18, push: 90 }, (v) => `Shots are ${k(v.size)} bigger and shove enemies back.`, (v) => `Shots are ${P(v.size)} bigger, deal ${P(v.dmg)} more damage and push enemies away.`, { gives: ['big'], likes: ['pierce', 'shard', 'orbit'], pow: 1 });
card('orbit', 'Orbiting Quiver', 'flight', 'e', 2, { n: 5, t: 5, dmg: 0.9 }, () => `Spent shots circle you as a cutting ring.`, (v) => `Shots that stop flying circle you for ${v.t} seconds, up to ${v.n} at once. Each hits what it touches for ${P(v.dmg)} of its damage.`, { more: (v) => `A second copy allows ${v.n} more.`, gives: ['orbit', 'hit'], likes: ['multi', 'shard', 'big', 'speed'], no: ['beam', 'glaive'] });
card('undertow', 'Undertow', 'flight', 'r', 2, { r: 110, pull: 120, dmg: 0.2 }, () => `Shots drag enemies together as they pass.`, (v) => `Shots pull enemies within ${v.r} steps towards them, and deal ${P(v.dmg)} more damage.`, { gives: ['pull'], likes: ['pierce', 'blast', 'zone', 'multi'], no: ['glaive', 'beam'] });
card('ghost', 'Ghost Fletching', 'flight', 'r', 1, { dmg: 0.35 }, (v) => `Shots pass through walls and hit ${k(v.dmg)} harder.`, (v) => `Shots go through obstacles and deal ${P(v.dmg)} more damage. The outer wall still stops them.`, { gives: ['wall'], likes: ['homing', 'range', 'return'], no: ['glaive'] });

// ---------------------------------------------------------------- SPLINTER
card('split', 'Splinter', 'splinter', 'c', 3, { n: 2 }, () => `Every hit throws shards out of the other side.`, (v) => `When a shot hits, ${v.n} shards fly on from there.`, { gives: ['shard'], likes: ['multi', 'shardup', 'hit', 'big'], start: 1 });
card('kindling', 'Kindling', 'splinter', 'r', 2, { n: 2, b: 1 }, () => `Shots bounce once more, and every bounce throws shards.`, (v) => `Shots bounce off walls ${v.b} more time. Every bounce throws ${v.n} shards at the nearest enemy.`, { gives: ['shard', 'bounce'], likes: ['bounce', 'shardup', 'multi'], no: ['glaive'] });
card('pod', 'Seed Pod', 'splinter', 'c', 3, { n: 5, mul: 1.6 }, () => `Enemies you defeat burst into strong shards.`, (v) => `Enemies you defeat burst into ${v.n} shards. Each deals ${P(v.mul - 1)} more than a usual shard.`, { gives: ['shard'], likes: ['shardup', 'blast', 'burn'], start: 1 });
card('sharp', 'Sharp Splinters', 'splinter', 'c', 3, { add: 0.15 }, (v) => `Shards hit ${k(v.add / SHARD_BASE)} harder.`, (v) => `Shards deal ${P(v.add)} more of your damage. They start at ${P(SHARD_BASE)}.`, { gives: ['shardup'], likes: ['shard'], needs: ['shard'] });
card('swarm', 'Swarm Mind', 'splinter', 'r', 2, { turn: 4, range: 0.35 }, () => `Shards hunt for the nearest enemy.`, (v) => `Your shards turn hard towards the nearest enemy and fly ${P(v.range)} further.`, { gives: ['shardup', 'homing'], likes: ['shard'], needs: ['shard'] });
card('family', 'Family Tree', 'splinter', 'e', 1, { add: 0.2, dmg: 0.1 }, () => `Shards make shards of their own, one generation deeper.`, (v) => `Your shards can make shards one more time and deal ${P(v.add)} more of your damage. Direct shots deal ${P(v.dmg)} less.`, { gives: ['shardup'], likes: ['shard'], needs: ['shard'] });
card('shatterbow', 'Shatter Bow', 'splinter', 'e', 1, { n: 5 }, () => `Every arrow leaves the bow as a spray of shards.`, (v) => `Each arrow becomes ${v.n} shards as it leaves. They fly full distance.`, { gives: ['shard', 'multi'], likes: ['shardup', 'hit', 'multi'], lock: 'shatter', not: ['single'], no: ['beam', 'orb', 'glaive'], pow: 1 });

// ---------------------------------------------------------------- FIRE
card('burn', 'Fire Arrows', 'ember', 'c', 4, { f: 0.6 }, () => `Hits set enemies on fire. Fires add up.`, (v) => `Hits burn for ${P(v.f)} of the damage dealt, over about 3 seconds.`, { gives: ['burn'], likes: ['multi', 'hit', 'fuel', 'big'], start: 1, pow: 1 });
card('blast', 'Powder Tips', 'ember', 'c', 3, { f: 0.34, r: 72, dr: 14 }, () => `Every hit explodes and catches those nearby.`, (v) => `Hits explode for ${P(v.f)} of the damage to every enemy within ${v.r} steps.`, { more: (v) => `Extra copies also widen it by ${v.dr}.`, gives: ['blast'], likes: ['multi', 'hit', 'big', 'pull'], start: 1, pow: 1 });
card('scorch', 'Scorched Earth', 'ember', 'c', 3, { t: 2.8, f: 0.45, r: 52 }, () => `The ground burns where your shots end.`, (v) => `Where a shot stops, the ground burns for ${v.t} seconds for ${P(v.f)} of a normal hit each second.`, { gives: ['zone', 'burnsrc'], likes: ['multi', 'pull', 'chill', 'fuel'], no: ['glaive'] });
card('wildfire', 'Wildfire', 'ember', 'r', 2, { r: 175, f: 0.4 }, () => `When a burning enemy dies, the fire jumps to everyone near.`, (v) => `When a burning enemy dies, half its fire leaps to every enemy within ${v.r} steps, plus ${P(v.f)} of a normal hit.`, { gives: ['fuel'], likes: ['burn', 'blast'], needs: ['burn', 'burnsrc'] });
card('flash', 'Flashpoint', 'ember', 'r', 2, { mult: 1.2, at: 0.8 }, () => `A big enough fire goes off all at once.`, (v) => `When the fire left on an enemy is worth ${P(v.at)} of a normal hit, your next hit sets it all off for ${P(v.mult)} extra damage.`, { gives: ['fuel'], likes: ['burn', 'blast', 'crit'], needs: ['burn'] });
card('flame', 'Living Flame', 'ember', 'e', 1, { burn: 2, dmg: 0.1 }, (v) => `Your fires burn ${k(v.burn)} hotter.`, (v) => `Fires and burning ground deal ${P(v.burn)} more damage. Direct shots deal ${P(v.dmg)} less.`, { gives: ['fuel'], likes: ['burn', 'zone', 'multi'], needs: ['burn', 'burnsrc'] });

// ---------------------------------------------------------------- FROST
card('chill', 'Frost Tips', 'frost', 'c', 3, { n: 1, slow: 0.07, cap: 8, t: 2.5, dmg: 0.18, soft: 0.025 }, () => `Hits chill enemies. Colder enemies are slower and hit softer.`, (v) => `Hits add ${v.n} chill for ${v.t} seconds. Each slows an enemy by ${P(v.slow)} and weakens its hits by ${P(v.soft)}, up to ${v.cap} chill. Shots deal ${P(v.dmg)} more damage.`, { gives: ['chill'], likes: ['multi', 'hit', 'cold'], start: 1 });
card('freeze', 'Deep Freeze', 'frost', 'r', 2, { at: 6, t: 1.1, imm: 3.5, dmg: 0.8 }, (v) => `Very cold enemies freeze solid and take ${k(v.dmg)} more damage.`, (v) => `An enemy with ${v.at} chill freezes for ${v.t} seconds and takes ${P(v.dmg)} more damage meanwhile. It can't freeze again for ${v.imm} seconds.`, { more: () => 'A second copy freezes for twice as long.', gives: ['cold'], likes: ['chill', 'multi'], needs: ['chill'] });
card('shatter', 'Ice Burst', 'frost', 'r', 2, { f: 0.25, r: 125 }, () => `Chilled enemies explode when they die. Big ones explode hardest.`, (v) => `A chilled enemy you defeat explodes for ${P(v.f)} of its own full health within ${v.r} steps.`, { more: () => 'A second copy doubles it.', gives: ['cold', 'blast'], likes: ['chill', 'pull'], needs: ['chill'] });
card('brittle', 'Brittle', 'frost', 'c', 3, { per: 0.15 }, () => `The colder an enemy, the harder you hit it.`, (v) => `Shots deal ${P(v.per)} more damage for each chill on an enemy.`, { gives: ['cold'], likes: ['chill', 'big'], needs: ['chill'] });
card('snap', 'Cold Snap', 'frost', 'c', 2, { r: 175, n: 4, dmg: 1.6 }, () => `Dodging sends out a ring of frost.`, (v) => `Dodging deals ${P(v.dmg)} of a normal hit and ${v.n} chill to enemies within ${v.r} steps.`, { gives: ['chill', 'dodge'], likes: ['dash', 'cold'] });
card('shell', 'Ice Shell', 'frost', 'c', 3, { cd: 18, cut: 4, r: 170 }, () => `A shell of ice blocks one hit, then grows back.`, (v) => `Blocks one hit every ${v.cd} seconds. When it breaks, enemies within ${v.r} steps get 4 chill.`, { more: (v) => `Extra copies regrow it ${v.cut} seconds sooner.`, gives: ['chill', 'tank'], likes: ['cold', 'hurt'] });
card('stand', "Winter's Stand", 'frost', 'e', 1, { wait: 0.25, spd: 1, guard: 0.35, slow: 0.08 }, (v) => `Stand still to attack ${k(v.spd)} faster and take ${k(v.guard)} less damage.`, (v) => `After ${v.wait} seconds still, you attack ${P(v.spd)} faster and take ${P(v.guard)} less damage. You move ${P(v.slow)} slower.`, { gives: ['rate'], likes: ['tank', 'multi', 'hit', 'chill'], pow: 1 });

// ---------------------------------------------------------------- LIGHTNING: one card each for crowds, big targets, control, scale and mixing
card('spark', 'Static Arrows', 'storm', 'c', 3, { ch: 0.5, f: 1.1, r: 230, n: 2 }, () => `Hits often throw lightning through the crowd.`, (v) => `Hits have a ${P(v.ch)} chance to strike ${v.n} other enemies nearby for ${P(v.f)} of the hit. With nobody else near, it strikes the same enemy.`, { gives: ['bolt'], likes: ['multi', 'hit', 'boltup', 'rate'], start: 1 });
card('thunder', 'Thunderhead', 'storm', 'r', 3, { every: 1.4, f: 2.3, r: 380 }, () => `A storm cloud keeps striking the toughest enemy near you.`, (v) => `Every ${v.every} seconds, lightning hits the healthiest enemy within ${v.r} steps for ${P(v.f)} of a normal hit per copy.`, { gives: ['bolt'], likes: ['boltup', 'tank'], start: 1 });
card('stun', 'Stunning Current', 'storm', 'c', 2, { t: 0.4, imm: 1.5 }, () => `Lightning stuns whoever it strikes.`, (v) => `Lightning stops an enemy for ${v.t} seconds per copy, at most every ${v.imm} seconds. Bosses and archers shrug most of it off.`, { gives: ['control'], likes: ['bolt'], needs: ['bolt'] });
card('conduct', 'Conductor', 'storm', 'c', 3, { n: 1, dmg: 0.7 }, (v) => `Lightning hits ${k(v.dmg)} harder and strikes one more enemy.`, (v) => `Lightning from hits strikes ${v.n} more enemy. All lightning deals ${P(v.dmg)} more damage.`, { gives: ['boltup'], likes: ['bolt'], needs: ['bolt'] });
card('step', 'Storm Step', 'storm', 'c', 2, { dmg: 0.8, t: 1.6 }, (v) => `After a dodge, attack at once and hit ${k(v.dmg)} harder for a moment.`, (v) => `Dodging readies your weapon at once. For ${v.t} seconds your shots deal ${P(v.dmg)} more damage.`, { gives: ['dodge'], likes: ['dash', 'multi', 'big'] });
card('tail', 'Tailwind', 'storm', 'c', 3, { mv: 0.08, dr: 0.12 }, (v) => `Move and attack ${k(v.dr)} faster.`, (v) => `Move ${P(v.mv)} faster and attack ${P(v.dr)} faster.`, { gives: ['speed', 'rate'], likes: ['orbit', 'hit'] });
card('overload', 'Overload', 'storm', 'e', 1, { ch: 0.3 }, () => `Lightning carries all your other effects.`, (v) => `Lightning counts as a hit: it can crit, burn, chill, explode, splinter and spark again. Hits have a ${P(v.ch)} higher chance to throw lightning.`, { gives: ['boltup', 'hit'], likes: ['bolt', 'burn', 'chill', 'blast', 'shard', 'crit'], needs: ['bolt'], lock: 'thunder' });

// ---------------------------------------------------------------- SHADOW
card('boots', 'Light Boots', 'shadow', 'c', 3, { cd: 0.4, mv: 0.08 }, (v) => `Dodge ${k(v.cd)} more often. Move ${k(v.mv)} faster.`, (v) => `Dodge recharges ${P(v.cd)} faster. Move ${P(v.mv)} faster.`, { gives: ['dash', 'speed'], likes: ['dodge'] });
card('wind', 'Second Step', 'shadow', 'r', 2, { n: 1 }, () => `Keep one more dodge ready.`, (v) => `Hold ${v.n} more dodge in reserve.`, { gives: ['dash'], likes: ['dodge'] });
card('close', 'Close Call', 'shadow', 'c', 2, { heal: 0.07, back: 0.5 }, () => `Slip through an attack to heal and get your dodge back sooner.`, (v) => `Dodging through an attack heals ${P(v.heal)} of your health and refills ${P(v.back)} of a dodge.`, { gives: ['dodge', 'heal'], likes: ['dash', 'tank'] });
card('recall', 'Recall', 'shadow', 'r', 2, { t: 7, cap: 24, dmg: 0.5 }, () => `Spent shots stay on the ground. Dodge to call them all back.`, (v) => `Shots that stop stay for ${v.t} seconds. When you dodge, they fly back as shards that pass through everyone.`, { more: (v) => `A second copy: they deal ${P(v.dmg)} more damage.`, gives: ['shard', 'dodge'], likes: ['multi', 'dash', 'shardup', 'hit'], no: ['beam', 'glaive'] });
card('vanish', 'Vanish', 'shadow', 'c', 2, { t: 0.6 }, () => `After a dodge, enemies lose you and your shots always crit.`, (v) => `For ${v.t} seconds after a dodge, enemies can't see you and every hit is critical.`, { gives: ['dodge', 'big', 'tank'], likes: ['dash', 'big', 'critup'] });
card('blade', 'Bladed Cloak', 'shadow', 'c', 3, { f: 4, safe: 0.5 }, () => `Dodge through enemies to cut them.`, (v) => `Dodging through an enemy deals ${P(v.f)} of a normal hit, gives back half a dodge and protects you for ${v.safe} seconds.`, { gives: ['dodge'], likes: ['dash', 'big', 'tank'] });
card('run', 'Running Shot', 'shadow', 'c', 3, { dmg: 0.32, still: 0.08 }, (v) => `Hit ${k(v.dmg)} harder while you keep moving.`, (v) => `Shots deal ${P(v.dmg)} more damage while you move, and ${P(v.still)} less while you stand still.`, { gives: ['big'], likes: ['speed', 'multi'], pow: 1 });

// ---------------------------------------------------------------- BLOOD
card('hide', 'Thick Hide', 'blood', 'c', 5, { hp: 0.22 }, (v) => `${k(v.hp)[0].toUpperCase() + k(v.hp).slice(1)} more health.`, (v) => `${P(v.hp)} more maximum health, and heal that much now.`, { gives: ['tank'], likes: ['hurt', 'heal'] });
card('leech', 'Red Feathers', 'blood', 'c', 3, { f: 0.06, base: 0.016, cap: 0.012 }, () => `Heal by hurting enemies. More health means more healing.`, (v) => `Heal ${P(v.f)} of the damage you deal, with a ceiling of ${P(v.base + v.cap)} of your full health each second. It slows down as you near the ceiling.`, { more: (v) => `Extra copies raise the ceiling by ${P(v.cap)}.`, gives: ['heal'], likes: ['multi', 'tank', 'hit', 'cost'] });
card('herb', 'Herbal Wrap', 'blood', 'c', 4, { r: 0.008 }, () => `Slowly heal, all the time.`, (v) => `Heal ${P(v.r)} of your full health every second.`, { gives: ['heal'], likes: ['tank', 'cost'] });
card('glass', 'Glass Bow', 'blood', 'c', 3, { dmg: 0.5, hp: 0.2 }, (v) => `Hit ${k(v.dmg)} harder. Have ${k(v.hp)} less health.`, (v) => `Shots deal ${P(v.dmg)} more damage. Lose ${P(v.hp)} of your maximum health.`, { gives: ['big'], likes: ['multi', 'shard', 'low'], pow: 1 });
card('price', 'Blood Price', 'blood', 'r', 2, { hp: 0.006, n: 1, dmg: 0.2 }, (v) => `One more shot, and all hit ${k(v.dmg)} harder. Each attack costs a little health.`, (v) => `Every attack fires ${v.n} more shot, deals ${P(v.dmg)} more damage and costs ${P(v.hp)} of your full health. It never takes your last tenth.`, { gives: ['multi', 'cost'], likes: ['heal', 'hit', 'low'], pow: 1 });
card('rage', 'Last Stand', 'blood', 'c', 3, { f: 1.6 }, () => `The more hurt you are, the harder you hit.`, (v) => `Shots deal ${v.f}% more damage for every 1% of your health that is missing.`, { gives: ['low', 'big'], likes: ['cost', 'tank', 'multi'] });
card('bramble', 'Bramble Coat', 'blood', 'c', 3, { n: 8, cd: 0.4, grow: 1 }, () => `When you are hurt, shards burst out of you. More health, stronger shards.`, (v) => `When you are hurt, throw ${v.n} shards around you, at most every ${v.cd} seconds. Twice the health makes them twice as strong.`, { gives: ['shard', 'hurt'], likes: ['tank', 'shardup', 'heal'] });
card('breath', 'One More Breath', 'blood', 'e', 1, { hp: 0.4, t: 2 }, () => `The next time you would die, you don't.`, (v) => `Once, instead of dying, you keep ${P(v.hp)} of your health and can't be hurt for ${v.t} seconds.`, { gives: ['tank'], likes: ['low'] });
card('giant', "Giant's Blood", 'blood', 'e', 1, { hp: 0.5, dmg: 0.6, size: 0.35, slow: 0.12 }, (v) => `Grow huge: ${k(v.dmg)} more health and damage, ${k(v.slow)} slower.`, (v) => `${P(v.hp)} more maximum health and ${P(v.dmg)} more damage. You are ${P(v.size)} bigger and ${P(v.slow)} slower.`, { gives: ['tank', 'big'], likes: ['heal', 'hurt', 'big'], pow: 1 });

// ---------------------------------------------------------------- HUNTER
card('crit', 'Keen Eye', 'hunter', 'c', 5, { ch: 0.14 }, () => `Hits are critical more often. Critical hits deal double.`, (v) => `${P(v.ch)} higher chance of a critical hit, which deals double damage.`, { gives: ['crit'], likes: ['critup', 'big', 'multi'], pow: 1 });
card('critd', 'Deep Wounds', 'hunter', 'c', 3, { d: 0.9, ch: 0.05 }, (v) => `Critical hits are ${k(v.d)} stronger.`, (v) => `Critical hits deal ${P(v.d)} more of a hit. ${P(v.ch)} higher critical chance.`, { gives: ['critup', 'crit'], likes: ['crit', 'big'], needs: ['crit'], pow: 1 });
card('fork', 'Forked Strike', 'hunter', 'r', 2, { n: 2, ch: 0.08 }, () => `Critical hits throw shards at the nearest enemies.`, (v) => `Critical hits throw ${v.n} shards. ${P(v.ch)} higher critical chance.`, { gives: ['shard', 'crit'], likes: ['crit', 'shardup', 'multi'] });
card('finish', 'Executioner', 'hunter', 'r', 2, { at: 0.12, boss: 0.35 }, () => `Nearly beaten enemies fall at once.`, (v) => `Your hits defeat anyone below ${P(v.at)} health outright. Bosses and archers below half health take ${P(v.boss)} more damage instead.`, { gives: ['execute'], likes: ['hit', 'burn', 'multi'] });
card('siege', 'Siege Draw', 'hunter', 'e', 1, { dmg: 1.3, slow: 0.6, size: 0.6, pierce: 2 }, (v) => `Attack ${k(v.slow)} slower, but hit ${k(v.dmg)} harder.`, (v) => `Shots deal ${P(v.dmg)} more damage, are ${P(v.size)} bigger, knock enemies back and pass through ${v.pierce} more. Attacks take ${P(v.slow)} longer.`, { gives: ['big', 'pierce'], likes: ['crit', 'shard', 'blast', 'dodge'], pow: 1 });

// ---------------------------------------------------------------- HELPERS
card('hawk', 'Hunting Hawk', 'allies', 'c', 3, { every: 1.7, f: 1.5, r: 420 }, () => `A hawk circles you and dives at enemies.`, (v) => `Every ${v.every} seconds a hawk dives at an enemy within ${v.r} steps for ${P(v.f)} of a normal hit. It picks shooters first.`, { more: () => 'Each copy adds a hawk.', gives: ['multi'], likes: ['crit', 'hit', 'burn', 'chill'], start: 1 });
card('wand', 'Spare Wand', 'allies', 'r', 3, { every: 2.8, f: 0.44, r: 22 }, () => `A second weapon: slow orbs that roll through crowds.`, (v) => `Every ${v.every} seconds, cast an orb at the nearest enemy. It hits everyone it touches four times a second for ${P(v.f)} of a normal hit.`, { more: () => 'Extra copies cast more often.', gives: ['zone', 'multi'], likes: ['pull', 'burn', 'chill', 'homing', 'bounce'], start: 1, no: ['orb'] });
card('ray', 'Burning Glass', 'allies', 'r', 3, { every: 4.5, t: 1.3, f: 0.3 }, () => `Now and then, a beam sweeps through everything in line.`, (v) => `Every ${v.every} seconds, a beam locks on to the nearest enemy for ${v.t} seconds. It hits everything in line six times a second for ${P(v.f)} of a normal hit.`, { more: () => 'Extra copies hit that much harder again.', gives: ['pierce'], likes: ['burn', 'chill', 'crit', 'hit'], start: 1, no: ['beam'] });
card('trap', 'Thorn Traps', 'allies', 'c', 3, { every: 3, f: 1.5, n: 4, t: 14 }, () => `Leave spiked traps behind as you move.`, (v) => `While moving, drop a trap every ${v.every} seconds. It deals ${P(v.f)} of a normal hit and throws ${v.n} shards.`, { more: () => 'Extra copies drop traps more often.', gives: ['shard', 'zone'], likes: ['shardup', 'speed', 'pull'] });
card('double', 'Straw Double', 'allies', 'r', 2, { t: 2.5, n: 8, hp: 0.5 }, () => `Dodge to leave a straw copy that draws enemies in, then bursts.`, (v) => `Dodging leaves a copy with ${P(v.hp)} of your health. After ${v.t} seconds, or when it breaks, it bursts into ${v.n} shards.`, { more: () => 'A second copy doubles its health and shards.', gives: ['shard', 'dodge', 'tank'], likes: ['dash', 'shardup'] });
card('sentry', 'Bow Stand', 'allies', 'e', 2, { every: 7, t: 6, f: 0.55, rate: 0.7 }, () => `Set up a bow that shoots beside you.`, (v) => `Every ${v.every} seconds, a bow stand appears for ${v.t} seconds. It fires as many arrows as you do every ${v.rate} seconds for ${P(v.f)} of a normal hit.`, { more: () => 'A second copy sets up two.', gives: ['multi'], likes: ['multi', 'hit', 'shard', 'homing'], lock: 'sentry' });

// ---------------------------------------------------------------- WEAPON: only for the weapon you carry
card('focus', 'Focus', 'craft', 'c', 3, { heat: 0.9 }, (v) => `The longer the beam holds, the hotter it gets. ${k(v.heat)[0].toUpperCase() + k(v.heat).slice(1)} hotter.`, (v) => `A beam held on one enemy builds up ${P(v.heat)} more damage.`, { gives: ['big'], likes: ['crit', 'pierce'], only: ['beam'], start: 1, pow: 1 });
card('prism', 'Prism', 'craft', 'r', 2, { n: 2, f: 0.5, r: 260 }, () => `The beam forks into thinner beams where it hits.`, (v) => `Where the beam first hits, ${v.n} more beams reach for nearby enemies at ${P(v.f)} damage.`, { gives: ['multi'], likes: ['burn', 'chill', 'hit'], only: ['beam'], start: 1 });
card('core', 'Unstable Core', 'craft', 'c', 3, { f: 1.4, r: 26 }, () => `Orbs end in a much bigger explosion.`, (v) => `The explosion at the end deals ${P(v.f)} more of an orb's hit and is ${v.r} steps wider.`, { gives: ['blast'], likes: ['pull', 'multi'], only: ['orb'], start: 1, pow: 1 });
card('seeds', 'Seeding Orb', 'craft', 'r', 2, { every: 0.45 }, () => `Orbs throw shards at enemies as they roll.`, (v) => `A flying orb throws a shard at the nearest enemy every ${v.every} seconds.`, { more: () => 'A second copy throws two.', gives: ['shard'], likes: ['shardup', 'multi', 'hit'], only: ['orb'], start: 1 });
card('wave', 'Cutting Wind', 'craft', 'r', 3, { f: 0.5, range: 330 }, () => `Every swing throws a blade of wind.`, (v) => `Swings throw a wide blade that flies ${v.range} steps through everyone for ${P(v.f)} of the swing.`, { gives: ['pierce', 'multi'], likes: ['burn', 'chill', 'blast', 'hit'], only: ['glaive'], start: 1, pow: 1 });
card('parry', 'Turned Blade', 'craft', 'c', 2, { back: 1.5, arc: 24 }, () => `Wider swings, and shots you cut fly back at them.`, (v) => `Swings are ${v.arc}° wider. Enemy shots you cut return for ${P(v.back)} of a normal hit.`, { gives: ['hit'], likes: ['rate', 'tank'], only: ['glaive'], start: 1 });

export const CARDS = C;
export const CARD = Object.fromEntries(C.map((c, i) => ((c.idx = i), [c.id, c])));
export const val = (id) => CARD[id].v;
// Cards that were merged into others, so runs saved by an older version still load.
export const MERGED = { rear: 'side', warm: 'quick', dandelion: 'split', bellows: 'burn', eye: 'thunder', fan: 'snap', fresh: 'heavy', study: 'heavy' };
// Turn a saved list of cards into one that fits today's rules. Copies that no longer fit come back as free picks.
export function modernize(order) {
  const have = {}, out = []; let spare = 0;
  for (const o of order || []) { const id = CARD[o] ? o : MERGED[o]; if (!id || !CARD[id]) { spare++; continue; } if ((have[id] || 0) >= CARD[id].max) { spare++; continue; } have[id] = (have[id] || 0) + 1; out.push(id); }
  return { order: out, spare };
}

// Which owned cards does this one work with? Used for bots and the "goes with" hint.
export function synergies(id, counts) {
  const c = CARD[id];
  const out = [];
  for (const o of C) {
    if (!counts[o.id] || o.id === id) continue;
    if (c.likes.some((t) => o.gives.includes(t)) || o.likes.some((t) => c.gives.includes(t))) out.push(o.id);
  }
  return out;
}
