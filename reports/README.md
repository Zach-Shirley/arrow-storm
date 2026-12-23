# Balance results for version 1

The cards, weapons and enemies were rebuilt after this. For the current game see [version 2](version-2.md).

Everything here comes from bots playing the real rules at full speed. No people were measured. A bot dodges and aims in one fixed way, so treat these as a guide to which cards are far out, not as a prediction of how you will do.

## How it was measured

- **Full runs.** Archers draft and play whole arena rounds and sieges. Four drafting styles: random, greedy (takes the highest rated card), themed (sticks to its themes) and combo (follows a known build). In the main rounds every archer drafts at random, so taking or skipping a card is a coin flip and the difference in result ("lift") is caused by the card.
- **Card lab.** One archer with a fixed build fights the same crowd with and without a card.
- **Pair lab.** The same, for two cards together.
- **Build plans.** A strong bot takes the cards of one plan whenever they appear.

Five rounds of measure, change, measure again, then a last pass over bows and endless mode.

| | Siege runs | Siege wins | Runs ending at the wave 5 boss | Arena rounds | Arena archer runs |
|---|---|---|---|---|---|
| Round 1 | 1,020 | 304 (30%) | 256 (25%) | 131 | 3,144 |
| Round 2 | 378 | 182 (48%) | 30 (8%) | 67 | 1,608 |
| Round 3 | 481 | 216 (45%) | 39 (8%) | 81 | 1,944 |
| Round 4 | 486 | 238 (49%) | 42 (9%) | 75 | 1,800 |
| Round 5 | 428 | 231 (54%) | 39 (9%) | 70 | 1,680 |

Siege runs use the Fierce setting. In round 1, 24 sieges never finished because a bot could circle the boss forever. A storm now closes in on long waves, and none has got stuck since.

## Before and after

Extra damage from up to two copies of a card, on its own, in the card lab. Margin is about 10 to 15 points, and a change in how the baseline is averaged after round 2 lifts the later figures by a few points.

| Card | Before | After |
|---|---|---|
| Blood Price (must-pick) | +102% | +82% |
| Undertow | −16% | +23% |
| Long Flight | −9% | +11% |
| Overload | −6% | +24% |
| Living Flame | −5% | +28% |
| Family Tree | −5% | +26% |
| Deep Freeze | 0% | +13% |
| Shatter Bow | +3% | +30% |
| Scatter Bow | +14% | +58% |
| Splinter | +63% | +95% |

Blood Price was in 25 of the 60 best pairs at the start and in 6 at the end. Strongest pairs at the end: Skipping Arrow + Swarm Mind, Skipping Arrow + Splinter, One Perfect Arrow + Swarm Mind, Boomerang + Splinter, Wildfire + Siege Draw. Each pair got one fight in the later rounds, so the exact order is noisy.

Still weak on damage: Flashpoint, Finisher and Winter's Stand. Defensive cards also sit near zero there, which is expected.

Pooling full runs from rounds 3 to 5 (`rounds-3-to-5-pooled.md`), **Scatter Bow** is the worst card to take in the arena (−10 points of rivals outlasted) while being among the best in the siege. Its arrows spread, which suits crowds and not duels. One round alone is too noisy to rank single cards; the spread is about what chance would give.

## Which builds win

Siege on Fierce, strong bot, random picks outside the plan. Margins are about 14 to 17 points either way.

| Plan | Runs | Reach the end of wave 15 | Average waves |
|---|---|---|---|
| Boomerang ring | 51 | 80% | 13.2 |
| Splinter storm | 36 | 75% | 13.8 |
| Wall bouncer | 34 | 74% | 13.6 |
| Firestorm | 51 | 59% | 12.8 |
| No plan (random picks) | 34 | 59% | 13.8 |
| Blood pact | 51 | 57% | 12.4 |
| One big arrow | 36 | 53% | 13.1 |
| Deep winter | 34 | 50% | 13.2 |
| Lightning web | 34 | 47% | 12.3 |
| Bow stands | 36 | 47% | 11.3 |
| Dodge dancer | 36 | 42% | 13.4 |

Only the top three look better than random, and even that is close to the margin. Dodge dancer looks weakest, but bots dodge poorly, so it may be better in human hands.

## Difficulty

Wins for three stand-in players, measured just before the last bow change.

| Player | Siege Calm / Steady / Fierce | Arena Easy / Medium / Hard |
|---|---|---|
| Easy-level bot | 77 / 27 / 0% (26 runs each) | 0 / 0 / 0% (24 each) |
| Medium-level bot | 95 / 86 / 77% (22 each) | 40 / 0 / 7% (15 each) |
| Hard-level bot | 100 / 91 / 65% (23 each) | 71 / 7 / 0% (14 each) |

An even arena player wins 1 round in 24, about 4%.

## Starting bows

Arena wins by bow, about 270 to 280 archers each. An even share is 4.2%.

| Bow | Round 4 | Round 5 | Final |
|---|---|---|---|
| Longbow | 5.7% | 2.5% | 3.4% |
| Shortbow | 0.7% | 1.8% | 5.2% |
| Crossbow | 11.0% | 4.6% | 3.7% |
| Twin Bow | 3.2% | 2.1% | 1.5% |
| Curved Bow | 0.4% | 9.9% | 7.1% |

## Endless mode

With 3 or 4 runs per plan, strong builds were passing wave 100 and seldom died. Straw now toughens faster after wave 15. On the repeat, with 2 to 4 runs each, the best run of each plan ended between waves 29 and 67.

## After the terrain was added

The maps were rebuilt with water, tall growth, open flames and low fences, and a fourth map was added. Then the main numbers were taken again.

| | Before terrain | With terrain |
|---|---|---|
| Siege wins, Fierce, medium-level bot | 45% of 223 | 44% of 109 |
| Siege wins, Fierce, hard-level bot | 64% of 205 | 72% of 92 |
| Siege wins, weakest bot, Calm / Steady / Fierce | 77 / 27 / 0% (26 each) | 74 / 28 / 2% (43 each) |
| Easy arena wins, weakest bot | 0 of 24 | 2 of 27 |
| Arena wins by bow, lowest to highest | 1.5 to 7.1% | 2.5 to 5.5% (about 360 each) |

By map, with a medium-level bot on Steady (13 sieges each) and 5 arena rounds each:

| Map | Siege wins | Time in water, siege / arena | Time in tall growth, siege / arena | Arrows alight, siege / arena |
|---|---|---|---|---|
| Harvest Field | 54% | 3 / 2% | 9 / 12% | 4 / 4% |
| Standing Stones | 77% | 4 / 5% | 4 / 5% | 1 / 2% |
| Broken Mill | 77% | 7 / 5% | 3 / 2% | 2 / 1% |
| Lantern Fen | 69% | 8 / 27% | 2 / 6% | 6 / 5% |

With 13 sieges a map, the gap between 54% and 77% is within chance. Bots don't plan around terrain: they wander into it. A person who does should get more from it. The card and pair tables above were measured on the earlier, plainer maps; round 6 below replaces them.

## Round 6: cards measured again on the current maps

The earlier card tables were made on plainer maps. This round used all four current maps, evenly: 3,200 sieges and 400 arena rounds (9,600 archers) before changing anything, then the same again on new seeds. Each common card was taken about 1,000 to 1,300 times per mode, epics about 300 to 400. Files: `round-6.md`, `round-6-after.md`, `lab-cards-round-6.md`, `lab-pairs-round-6.md`.

A card counted as a must-pick if its lift was above +5 even at the low end of the margin, and as dead if it was clearly below zero in both modes, or below -2 even at the high end of the margin. Three cards qualified. Lift is in points: rivals outlasted in the arena, waves cleared in the siege.

| Card | Arena before | Arena after | Siege before | Siege after |
|---|---|---|---|---|
| Vanish | +10.3 ± 2.4 | +2.1 ± 2.4 | +0.3 ± 2.3 | -1.0 ± 2.3 * |
| Bladed Cloak | -4.0 ± 2.3 | -2.6 ± 2.4 | -2.4 ± 2.2 | -1.2 ± 2.2 |
| Scatter Bow | -6.7 ± 4.5 | -3.8 ± 4.6 | +4.4 ± 4.1 | +2.5 ± 4.1 |

\* Measured with a slightly shorter Vanish (0.35 seconds) than the final one (0.5). The sieges after the change were not run again with the final value.

- **Vanish** was too strong because arena rivals forgot you completely and turned on someone else. They now keep shooting at the spot where they last saw you, as siege enemies already did. Unseen time went from 0.6 to 0.5 seconds and the damage bonus from 35% to 50%.
- **Bladed Cloak** cuts for 350% of arrow damage (was 220%), and nothing can hurt you for half a second afterwards. Two other arena batches with this version gave -3.1 and -1.4, so it is probably still a little weak there. Bots spend their last dodge to charge people, which a person need not do.
- **Scatter Bow** keeps its full range and has a tighter cone (26 degrees, was 34), with a smaller close-up bonus (60%, was 70%).

Blood Price does the most for damage among the health-for-power cards (+74%) but lowers siege results by 2 to 3 points when taken at random, in both batches. That is a real trade, not a must-pick. Flashpoint has too few samples to judge. Finisher, Winter's Stand and Deep Freeze add little damage in the lab, but full runs show no clear loss from taking them.

No pair of cards stood out in full runs. In the pair lab (4 fights each) the strongest are One Perfect Arrow + Swarm Mind, Scorched Earth + Living Flame, Skipping Arrow + Swarm Mind and Boomerang Fletching + Splinter.

## What this can't tell you

How it feels, whether a new player finds it fair, and whether builds that need good timing are as weak as bots make them look. Sample sizes for builds, pairs, difficulty and endless are small.
