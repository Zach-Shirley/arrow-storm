// Named builds. A name is a badge and a look: it never changes a rule or adds damage.
// need: one card from each group.
export const COMBOS = [
  { id: 'splinterstorm', name: 'Splinter Storm', theme: 'splinter', need: [['split'], ['twin', 'echo', 'stormbow'], ['swarm', 'family', 'sharp']], text: 'Every arrow breaks into more arrows, and those go looking for someone.' },
  { id: 'burning', name: 'Burning Season', theme: 'ember', need: [['burn'], ['wildfire'], ['flame', 'bellows', 'scorch']], text: 'Whatever burns to death lights its neighbours.' },
  { id: 'powder', name: 'Powder Keg', theme: 'ember', need: [['flash'], ['burn', 'flame'], ['blast', 'bellows']], text: 'Stack the fire high, then set all of it off at once.' },
  { id: 'livewire', name: 'Live Wire', theme: 'storm', need: [['spark'], ['conduct'], ['overload', 'thunder']], text: 'Lightning that carries your other cards to everyone it touches.' },
  { id: 'caller', name: 'Storm Caller', theme: 'storm', need: [['eye'], ['thunder', 'spark'], ['conduct', 'overload']], text: 'The sky does the shooting for you.' },
  { id: 'feller', name: 'Tree Feller', theme: 'hunter', need: [['single'], ['heavy', 'siege', 'broad'], ['pierce', 'crit']], text: 'One arrow. It is enough.' },
  { id: 'longshot', name: 'Long Shot', theme: 'hunter', need: [['long'], ['crit'], ['critd', 'pierce', 'fresh']], text: 'The further it flies, the harder it lands.' },
  { id: 'halo', name: 'Halo', theme: 'flight', need: [['ret'], ['orbit'], ['twin', 'pierce', 'undertow']], text: 'Nothing you shoot ever really leaves.' },
  { id: 'coldsnap', name: 'Cold Snap', theme: 'frost', need: [['chill'], ['freeze'], ['brittle', 'shatter']], text: 'Slow them, stop them, break them.' },
  { id: 'icebreaker', name: 'Ice Breaker', theme: 'frost', need: [['chill'], ['shatter'], ['pod', 'split', 'swarm']], text: 'Each frozen body goes off like a dropped window.' },
  { id: 'frostfire', name: 'Frostfire', theme: 'frost', need: [['chill'], ['burn', 'flame'], ['brittle', 'bellows', 'blast']], text: 'Cold makes them brittle. Fire does the rest.' },
  { id: 'ghost', name: 'Ghost Dance', theme: 'shadow', need: [['vanish', 'close'], ['step', 'fan'], ['recall', 'double', 'snap']], text: 'Every dodge is an attack.' },
  { id: 'ledger', name: 'Red Ledger', theme: 'blood', need: [['price'], ['leech'], ['rage', 'glass', 'giant']], text: 'You pay in blood and collect in full.' },
  { id: 'mirrors', name: 'Hall of Mirrors', theme: 'splinter', need: [['bounce'], ['kindling'], ['side', 'rear', 'homing']], text: 'Every wall on the map works for you.' },
  { id: 'firingline', name: 'Firing Line', theme: 'volley', need: [['sentry'], ['twin', 'echo'], ['split', 'homing', 'quick']], text: 'You are not alone out here.' },
  { id: 'seedbank', name: 'Seed Bank', theme: 'splinter', need: [['pod'], ['dandelion'], ['swarm', 'homing', 'family']], text: 'Hit or miss, something sprouts.' },
  { id: 'unmoved', name: 'Unmoved', theme: 'frost', need: [['stand'], ['shell', 'bramble', 'hide'], ['warm', 'quick', 'herb']], text: 'Plant your feet and let them come.' },
];
export const hasCombo = (c, counts) => c.need.every((g) => g.some((id) => counts[id]));
export const combosOf = (counts) => COMBOS.filter((c) => hasCombo(c, counts));
export const completes = (id, counts) => { const next = { ...counts, [id]: (counts[id] || 0) + 1 }; return COMBOS.filter((c) => !hasCombo(c, counts) && hasCombo(c, next)); };
