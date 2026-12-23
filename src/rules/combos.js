// Named builds. A name is a badge and a look: it never changes a rule or adds damage.
// need: one card from each group.
export const COMBOS = [
  { id: 'splinterstorm', name: 'Splinter Storm', theme: 'splinter', need: [['split'], ['twin', 'echo', 'stormbow'], ['swarm', 'family', 'sharp']], text: 'Every arrow breaks into more arrows, and those go looking for someone.' },
  { id: 'burning', name: 'Burning Season', theme: 'ember', need: [['burn'], ['wildfire'], ['flame', 'scorch', 'pod']], text: 'Whatever burns to death lights its neighbours.' },
  { id: 'powder', name: 'Powder Keg', theme: 'ember', need: [['flash'], ['burn', 'flame'], ['blast', 'shatter', 'crit']], text: 'Stack the fire high, then set all of it off at once.' },
  { id: 'livewire', name: 'Live Wire', theme: 'storm', need: [['spark'], ['conduct'], ['overload', 'stun']], text: 'Lightning that carries your other cards to everyone it touches.' },
  { id: 'caller', name: 'Storm Caller', theme: 'storm', need: [['thunder'], ['rain', 'stun'], ['conduct', 'overload']], text: 'The sky does the shooting for you.' },
  { id: 'feller', name: 'Tree Feller', theme: 'hunter', need: [['single'], ['heavy', 'siege', 'broad'], ['pierce', 'crit']], text: 'One arrow. It is enough.' },
  { id: 'longshot', name: 'Long Shot', theme: 'hunter', need: [['long'], ['crit'], ['critd', 'pierce', 'finish']], text: 'The further it flies, the harder it lands.' },
  { id: 'halo', name: 'Halo', theme: 'flight', need: [['ret'], ['orbit'], ['twin', 'pierce', 'undertow']], text: 'Nothing you shoot ever really leaves.' },
  { id: 'coldsnap', name: 'Cold Snap', theme: 'frost', need: [['chill'], ['freeze'], ['brittle', 'shatter']], text: 'Slow them, stop them, break them.' },
  { id: 'icebreaker', name: 'Ice Breaker', theme: 'frost', need: [['chill'], ['shatter'], ['undertow', 'snap', 'rain']], text: 'Each frozen body goes off like a dropped window.' },
  { id: 'frostfire', name: 'Frostfire', theme: 'frost', need: [['chill'], ['burn', 'flame'], ['brittle', 'flash', 'blast']], text: 'Cold makes them brittle. Fire does the rest.' },
  { id: 'ghost', name: 'Ghost Dance', theme: 'shadow', need: [['vanish', 'close'], ['step', 'blade'], ['recall', 'double', 'snap']], text: 'Every dodge is an attack.' },
  { id: 'ledger', name: 'Red Ledger', theme: 'blood', need: [['price'], ['leech'], ['rage', 'glass', 'giant']], text: 'You pay in blood and collect in full.' },
  { id: 'mirrors', name: 'Hall of Mirrors', theme: 'splinter', need: [['bounce'], ['kindling'], ['side', 'homing', 'pierce']], text: 'Every wall on the map works for you.' },
  { id: 'firingline', name: 'Firing Line', theme: 'volley', need: [['sentry'], ['twin', 'echo'], ['split', 'homing', 'quick']], text: 'You are not alone out here.' },
  { id: 'seedbank', name: 'Seed Bank', theme: 'splinter', need: [['pod'], ['split', 'fork'], ['swarm', 'homing', 'family']], text: 'Everything that falls grows into more arrows.' },
  { id: 'unmoved', name: 'Unmoved', theme: 'frost', need: [['stand'], ['shell', 'bramble', 'hide'], ['quick', 'tail', 'herb']], text: 'Plant your feet and let them come.' },
  { id: 'menagerie', name: 'Good Company', theme: 'allies', need: [['hawk'], ['wand', 'ray', 'sentry'], ['trap', 'double', 'thunder']], text: 'You brought friends.' },
  { id: 'lighthouse', name: 'Lighthouse', theme: 'craft', need: [['prism', 'side'], ['focus'], ['bounce', 'burn', 'chill']], text: 'Nowhere in the field is dark for long.' },
  { id: 'gravity', name: 'Heavy Weather', theme: 'craft', need: [['core', 'seeds'], ['undertow'], ['twin', 'broad', 'homing']], text: 'Slow, round and impossible to argue with.' },
  { id: 'reaper', name: 'Harvest Time', theme: 'craft', need: [['wave', 'parry'], ['leech', 'hide', 'herb'], ['quick', 'side', 'heavy']], text: 'Wade in. Keep swinging.' },
];
export const hasCombo = (c, counts) => c.need.every((g) => g.some((id) => counts[id]));
export const combosOf = (counts) => COMBOS.filter((c) => hasCombo(c, counts));
export const completes = (id, counts) => { const next = { ...counts, [id]: (counts[id] || 0) + 1 }; return COMBOS.filter((c) => !hasCombo(c, counts) && hasCombo(c, next)); };
