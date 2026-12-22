// Which ways of building win? Each plan takes its own cards whenever offered, otherwise picks at random.
//   node tools/builds.js <diff> <skill> <rounds> [part/parts] [seconds]
import { createWorld, step } from '../src/rules/world.js';
const [diff = 'hard', skill = 'medium', n = 20, part = '1/1', sec = 55] = process.argv.slice(2), [pi, pn] = part.split('/').map(Number), t0 = Date.now();
export const PLANS = {
  'No plan (random)': '', 'Splinter storm': 'family.shatterbow.split.swarm.sharp.twin.echo.dandelion.kindling.quick.circle', 'Firestorm': 'flame.burn.flash.blast.scorch.wildfire.bellows.twin.quick.echo', 'Lightning web': 'overload.spark.conduct.thunder.eye.quick.twin.warm.split', 'One big arrow': 'single.siege.pierce.ret.heavy.crit.critd.broad.glass.fresh.long',
  'Boomerang ring': 'orbit.ret.pierce.twin.undertow.quick.broad.tail.echo.leech', 'Deep winter': 'stand.freeze.chill.brittle.shatter.shell.quick.twin.sharp.snap', 'Dodge dancer': 'recall.double.wind.boots.step.fan.close.blade.vanish.snap.sharp', 'Blood pact': 'giant.price.leech.rage.herb.hide.bramble.glass.breath', 'Wall bouncer': 'kindling.bounce.homing.side.rear.twin.quick.sharp.swarm.split', 'Bow stands': 'sentry.twin.split.homing.echo.quick.crit.fork.skip',
};
const list = Object.entries(PLANS).filter((_, i) => i % pn === pi - 1), R = Object.fromEntries(list.map(([k]) => [k, []]));
for (let k = 0; k < +n && (Date.now() - t0) / 1000 < +sec; k++) for (const [name, plan] of list) { const w = createWorld({ mode: 'siege', diff, map: ['field', 'stones', 'mill'][k % 3], seed: 40000 + k, archers: [{ bot: true, skill, style: plan ? 'plan:' + plan : 'random' }] }); while (!w.over && w.t < 1200) step(w); const a = w.archers[0]; R[name].push([w.won ? 15 : w.wave - 1, a.dealt / w.t, +w.won]); }
for (const [k, v] of Object.entries(R)) { const m = (i) => v.reduce((a, x) => a + x[i], 0) / v.length; console.log(`| ${k} | ${v.length} | ${(100 * m(2)).toFixed(0)}% | ${m(0).toFixed(1)} | ${m(1).toFixed(0)} | ${Math.max(...v.map((x) => x[1])).toFixed(0)} |`); }
