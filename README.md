# Arrow Storm

A top-down action game for the browser about stacking upgrades. Start with a bow, a sun beam, an orb wand or a glaive. Every level offers three cards, and 80 upgrades across eleven themes combine by a few shared rules.

**Play:** https://zach-shirley.github.io/arrow-storm/

**Status:** playable, version 2. Works with mouse and keyboard or on a phone.

## Modes

- **Arena.** You and 23 bot archers, one life each, inside a storm that closes in. Everyone levels up and drafts cards. A defeated archer drops a quiver, which heals you and adds one of *their* cards to your next choice.
- **Siege.** You against 15 waves of living straw and three bosses, then endless waves. Late waves come from every side, move faster, hit harder and learn new tricks, and each trick shows a warning first. Enemies on foot stay slower than you. Progress is saved after each wave.
- **Journey.** Three chapters of five short rooms. Each chapter has its own ground and ends with a boss. Rooms are laid out fresh every run, and progress is saved after each one.

Three difficulty levels. In the arena they change only how well bots see, aim, dodge and draft. Bots always have the same health and damage as you. In the siege and the journey they change enemy health and damage, and the menu says by how much.

## Weapons

| | What it does | Good at |
|---|---|---|
| Bows (five) | Shoot arrows that bounce, pierce, curve and split | Range |
| Sun Staff | A held beam that gets hotter the longer it touches an enemy | Big targets |
| Orb Wand | Slow orbs that roll through everyone, then explode | Crowds |
| Glaive | Wide swings that also cut shots out of the air | Fighting up close |

Cards do something sensible with each weapon or are not offered with it. Your offers lean towards cards you have already started, and filling a card with three or more pips masters it for a little extra damage and health. Longbow, Sun Staff, Orb Wand and Glaive are open from the start.

## Maps and terrain

Four maps, each with its own landmarks: Harvest Field, Standing Stones, Broken Mill and Lantern Fen.

- **Shallow water** slows walkers, puts fires out faster and makes lightning hit harder.
- **Tall growth** hides you from anyone at a distance until you shoot. It hides your rivals too.
- **Open flames** light any archer's arrow that passes through.
- **Fences, crates and logs** stop feet but not arrows, and a dodge clears them.

## Named combos

Hold the right three cards and the build gets a name, a look of its own and a page in the combo book. There are 21. Names add no damage. Rivals earn them too, and the name shows above their head.

## Controls

| | Desktop | Phone |
|---|---|---|
| Move | WASD or arrows | Drag on the left half |
| Aim and shoot | Mouse, hold to draw | Drag on the right half, or let auto-aim do it |
| Dodge | Space, Shift or right click | Dodge button |
| Pick a card | Click, or 1 to 4 | Tap |
| Pause, mute, restart | P, M, R | Buttons |
| Full screen | Button on the menu and pause screen | Not offered |

## How cards combine

- A **shard** is an arrow made by an effect instead of the bow. It keeps everything your arrows have, at reduced damage. Shards can make shards once more, then stop. That one rule lets effects feed each other without ever looping.
- Plain damage bonuses add together. Conditional bonuses add together separately. The two totals multiply.
- An arrow that bounces always has enough flight left to reach the next wall, and turns towards an enemy if one is near.
- Past about 30 shots in the air, extra ones join the next shot and make it bigger and stronger. Same damage, less clutter.
- Healing from hits is limited per second to a share of your maximum health, so health, healing and shields are all real choices.

Cards describe strength in words. *Slightly* means up to 15%, *moderately* up to 35%, *significantly* up to 70%, and *massively* more than that. **Show numbers** switches to exact figures. Both come from the numbers the engine uses, so they can't drift.

## Balance testing

The rules contain no page code. `tools/sim.js` plays complete rounds with bots and records every draft. For each card it compares runs where a coin-flip drafter took the card with runs where it was offered and skipped. The version 2 results are in [`reports/version-2.md`](reports/version-2.md). The older files in [`reports/`](reports/README.md) describe version 1, before the cards and weapons were rebuilt.

## Run it

No build step and no dependencies. Needs Node 22 or later for the tools.

```
npm start          # http://localhost:8377
npm test           # rules tests
npm run stress     # speed with the largest builds
node tools/sim.js --mode siege --n 50 --styles random,combo
node tools/measure.js      # bounces, kill times, healing, early game
node tools/presence.js     # which cards are in winning runs
node tools/spread.js       # how far each way of building gets
node tools/passengers.js   # which cards stop mattering late
node tools/browser.js      # browser check, needs Playwright
node tools/frames.js       # frame time in the worst crowd, needs Playwright
```

## Code

- `src/rules/`: the engine, cards, bots, siege and maps
- `src/ui/`: drawing, controls, menus, sound and saves
- `tools/`: simulator, report writer, stress and browser checks

## Tested, and not

Rules tests, thousands of simulated runs, a speed stress test, and automated Chrome runs at desktop, phone and landscape phone sizes with simulated touch. The same check passes in Firefox 148 and in WebKit 26.4 on Windows. That WebKit has no sound and is not Safari on an iPhone. Not tested: a physical phone, real Safari, the sound by ear, or difficulty with human players. Bots are not people, so win rates for humans will differ. Sieges saved in version 1 still load: cards that were removed turn into their closest replacement or a free pick.

## Credits

Made by Zach Shirley with Claude. All art is drawn in code and all sound is synthesized in code, so there are no third-party assets or libraries. Saves stay in your browser. Nothing is collected.

All rights reserved; source is public to read.
