# Version 2: before and after

Measured on 22 December 2026. Everything comes from bots playing the real rules. No people were measured, and bots never tire, so read these as comparisons between versions and not as a prediction of how you will do.

A second balance pass the same evening changed the numbers for builds, kill times at wave 40, the arena and Journey. Those are in [The second pass](#the-second-pass). The tables above it describe the first release of version 2.

## Do bounces land?

Arrows fired in random directions on every map, with nobody to hit (600 arrows a row).

| Bounces allowed | Used before | Used now |
|---|---|---|
| 2 | 0.93 | 1.99 |
| 4 | 1.01 | 3.94 |
| 8 | 1.04 | 7.73 |

## How long does a common enemy take to die?

Average seconds from first hit to defeat for a strawman. "Typical" drafts at random, "strong" follows a plan. Three to six fights a cell.

| Wave | Typical, before | Typical, now | Strong, before | Strong, now |
|---|---|---|---|---|
| 5 | 1.85 | 0.97 | 1.38 | 0.96 |
| 15 | 3.14 | 1.51 | 0.99 | 1.16 |
| 30 | 4.28 | 1.07 | 2.03 | 0.52 |
| 40 | 10.28 | 0.86 | 4.59 | 0.37 |

That is the Longbow. With a strong build at wave 40 the Sun Staff takes 0.76 s, the Orb Wand 0.42 s and the Glaive 1.17 s on average. The middle glaive kill takes 0.37 s; a few stragglers pull its average up.

## Where does healing come from?

Holding two copies each of Red Feathers (heals from damage), Herbal Wrap and Thick Hide.

| Wave | Red Feathers, before | Red Feathers, now | Herbal Wrap, now | Clearing waves and levelling, now |
|---|---|---|---|---|
| 10 | 68% | 35% | 51% | 14% |
| 25 | 99% | 40% | 47% | 13% |
| 40 | 100% | 41% | 48% | 11% |

At wave 40 the old Red Feathers healed about seven full health bars a second. Two copies now heal about 4% of a health bar a second.

## How fast does a build start?

You get a free pick before the first wave. By wave 3, 33 seconds in, a player holds 4 cards. Before, it was 3 cards at 37 seconds, and the first pick could be something you never noticed.

## Is the crowd smooth?

Same crowd of 40 enemies that cannot die, same 37 cards, attack held down, 1366 by 768 on built-in Intel UHD graphics.

| | Typical frame | Slowest 1 in 100 | Most shots in the air |
|---|---|---|---|
| Before | 41.6 ms | 83.1 ms | 119 |
| Now, all four weapons | 13.9 ms | 20.9 ms | 64 to 70 |

## How far apart are the builds?

Fierce, hard bots, all four weapons, 14 or 15 runs a plan, carried on into endless.

| Plan | Cleared wave 15 | Average last wave |
|---|---|---|
| Wall bouncer | 79% | 47.5 |
| Boomerang ring | 79% | 41.3 |
| Firestorm | 64% | 39.8 |
| Close and tough | 71% | 39.5 |
| One big shot | 64% | 36.8 |
| Dodge dancer | 64% | 35.5 |
| Lightning web | 64% | 34.9 |
| Splinter storm | 50% | 34.0 |
| Deep winter | 57% | 33.4 |
| No plan (random) | 60% | 32.1 |
| Blood pact | 57% | 31.9 |
| Helpers | 50% | 24.6 |

The strongest plan gets about 1.9 times as far as the weakest. In the old game it was about 1.7 times on a smaller sample (20.8 to 34.5 waves), so the gap did not shrink. What changed is that every plan now reaches endless in at least half its runs.

## Which cards are in winning runs?

Bots drafted at random on Medium for 38 runs, and 92% cleared wave 15. With so many winners, a card's share of winning runs is close to how often it was picked at all. The largest gap was 5 points (Crosswind: 45% of runs, 40% of winning runs). No card was missing from the winners. In 49 runs of the old game on Fierce the largest gap was 20 points (Heavy Heads, 39% of runs and 59% of wins).

These samples are small and use different difficulties, so treat them as a check for broken cards and not as a ranking. `node tools/presence.js` prints the full list.

## Does the arena still work?

64 rounds of 24 hard bots, none stuck, 107 seconds on average.

| Weapon | Rounds won |
|---|---|
| Crossbow | 13 |
| Glaive | 11 |
| Curved Bow | 10 |
| Shortbow | 8 |
| Sun Staff | 7 |
| Longbow | 6 |
| Orb Wand | 6 |
| Twin Bow | 3 |

An even split would be 8 each.

## Journey

Bots alternate random and planned drafting and use all four weapons. "Medium" and "easy" describe how well the bot aims and dodges.

| Setting | Medium bots who finished | Easy bots who finished |
|---|---|---|
| Calm | 21 of 24 | 12 of 12 |
| Steady | 22 of 24 | 8 of 12 |
| Fierce | 17 of 24 | 4 of 12 |

Most finished runs took 2 to 5 minutes, not counting time spent choosing cards.

## The second pass

### How far apart are the builds?

Fierce, hard bots, all four weapons, carried on into endless. "Before" is the first release of version 2 with 26 runs a plan, "now" is 52 runs a plan. ± is one standard error.

| Plan | Average last wave, before | Average last wave, now | Cleared wave 15, now |
|---|---|---|---|
| Blood pact | 38.4 ± 4.1 | 34.8 ± 1.2 | 90% |
| No plan (random) | 34.8 ± 5.0 | 34.0 ± 1.5 | 88% |
| Dodge dancer | 45.4 ± 5.0 | 33.6 ± 1.8 | 87% |
| Close and tough | 41.2 ± 4.9 | 33.4 ± 1.8 | 83% |
| Wall bouncer | 46.4 ± 5.4 | 33.2 ± 1.3 | 90% |
| Lightning web | 25.7 ± 3.5 | 32.3 ± 1.3 | 90% |
| Helpers | 22.5 ± 3.2 | 32.1 ± 0.6 | 98% |
| Splinter storm | 28.1 ± 5.2 | 31.5 ± 1.8 | 75% |
| One big shot | 33.2 ± 4.9 | 31.4 ± 1.4 | 83% |
| Firestorm | 48.8 ± 4.9 | 30.2 ± 1.5 | 85% |
| Boomerang ring | 31.5 ± 4.4 | 29.7 ± 1.3 | 83% |
| Deep winter | 34.0 ± 4.6 | 29.0 ± 1.5 | 79% |

The best plan now gets 1.2 times as far as the worst. Before, it was 2.2 times in this larger sample.

**Picking at random still does as well as most plans.** Random used to beat six of the eleven plans. Now it sits near the top of a tight group, and only a few plans are behind it by more than the noise. Random drafts pick up some healing and armour along the way, which narrow plans never do. A bot that looks for cards that work together cleared wave 15 in 97% of 60 runs, against 88% for random, but did not get further into endless (33.6 ± 0.9 against 34.8 ± 1.2 waves).

What changed: helpers use your attack speed, help each other and are no longer weakened by Extra Shot. Lightning strikes a lone enemy instead of doing nothing. Siege Draw and One Perfect Shot multiply your damage. Cold enemies hit softer. Offers lean towards cards you have started, and filling a card with three or more pips masters it. Levels past 30 cost more, because long endless runs used to end with over 100 cards.

### Which cards barely matter late?

Take a random late build, remove one copy of a card and fight the same wave again. 14 fights a cell, so differences under about 10% are noise.

| Card | Damage lost at wave 20, before and now | At wave 35, before and now |
|---|---|---|
| Siege Draw | 6%, 26% | none, 26% |
| Static Arrows | 7%, 30% | none, none |
| Ghost Fletching | none, 11% | none, 7% |
| Seed Pod | none, 8% | none, 14% |
| Hunting Hawk | none, 1% | none, 7% |

Skipping Shot, Spare Wand, Stunning Current, Deep Freeze and Bow Stand still show no measurable damage from one more copy in a late random build.

### Kill times at wave 40

Average seconds for a strawman with a strong build: Longbow 1.00, Sun Staff 1.24, Orb Wand 0.50, Glaive 0.71 (three to five fights each). The middle kill takes 0.27 to 0.67 s. The Longbow took 0.37 s in the first release: levels past 30 now come slower, so late fights last a little longer.

### Arena and Journey

The arena still finishes: 26 rounds of 24 hard bots, 92 seconds on average. Medium-skill bots finished Journey in 23 of 24 runs on Calm, 23 of 24 on Steady and 21 of 24 on Fierce.
