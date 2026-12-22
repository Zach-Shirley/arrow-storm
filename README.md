# Arrow Storm

A top-down archery game for the browser about stacking upgrades. Every level offers three cards, and 76 upgrades across nine themes combine by a few shared rules.

**Play:** https://zach-shirley.github.io/arrow-storm/

**Status:** playable, version 1. Works with mouse and keyboard or on a phone.

## Modes

- **Arena.** You and 23 bot archers, one life each, inside a storm that closes in. Everyone levels up and drafts cards. A defeated archer drops a quiver, which heals you and adds one of *their* cards to your next choice.
- **Siege.** You against 15 waves of living straw and three bosses, then endless waves. Progress is saved after each wave.

Three difficulty levels. In the arena they change only how well bots see, aim, dodge and draft. Bots always have the same health and damage as you. In the siege they change enemy health and damage, and the menu says by how much.

## Maps and terrain

Four maps, each with its own landmarks: Harvest Field, Standing Stones, Broken Mill and Lantern Fen.

- **Shallow water** slows walkers, puts fires out faster and makes lightning hit harder.
- **Tall growth** hides you from anyone at a distance until you shoot. It hides your rivals too.
- **Open flames** light any archer's arrow that passes through.
- **Fences, crates and logs** stop feet but not arrows, and a dodge clears them.

## Named combos

Hold the right three cards and the build gets a name, a look of its own and a page in the combo book. There are 17. Names add no damage. Rivals earn them too, and the name shows above their head.

## Controls

| | Desktop | Phone |
|---|---|---|
| Move | WASD or arrows | Drag on the left half |
| Aim and shoot | Mouse, hold to draw | Drag on the right half, or let auto-aim do it |
| Dodge | Space, Shift or right click | Dodge button |
| Pick a card | Click, or 1 to 4 | Tap |
| Pause, mute, restart | P, M, R | Buttons |

## How cards combine

- A **shard** is an arrow made by an effect instead of the bow. It keeps everything your arrows have, at reduced damage. Shards can make shards once more, then stop. That one rule lets effects feed each other without ever looping.
- Plain damage bonuses add together. Conditional bonuses add together separately. The two totals multiply.
- With 110 of your arrows in the air, new ones fold into the next arrow and make it stronger, so huge builds stay fast without losing damage.

Card text is generated from the same numbers the engine uses, so it can't drift.

## Balance testing

The rules contain no page code. `tools/sim.js` plays complete rounds with bots and records every draft. For each card it compares runs where a coin-flip drafter took the card with runs where it was offered and skipped. The results of each round of changes are in [`reports/`](reports/), starting with [the summary](reports/README.md).

## Run it

No build step and no dependencies. Needs Node 22 or later for the tools.

```
npm start          # http://localhost:8377
npm test           # rules tests
npm run stress     # speed with the largest builds
node tools/sim.js --mode siege --n 50 --styles random,combo
node tools/browser.js   # browser check, needs Playwright
```

## Code

- `src/rules/`: the engine, cards, bots, siege and maps
- `src/ui/`: drawing, controls, menus, sound and saves
- `tools/`: simulator, report writer, stress and browser checks

## Tested, and not

Rules tests, thousands of simulated runs, a speed stress test, and automated Chrome runs at desktop, phone and landscape phone sizes with simulated touch. The same check passes in Firefox 148 and in WebKit 26.4 on Windows. That WebKit has no sound and is not Safari on an iPhone. Not tested: a physical phone, real Safari, the sound by ear, or difficulty with human players. Bots are not people, so win rates for humans will differ.

## Credits

Made by Zach Shirley with Claude. All art is drawn in code and all sound is synthesized in code, so there are no third-party assets or libraries. Saves stay in your browser. Nothing is collected.

All rights reserved; source is public to read.
