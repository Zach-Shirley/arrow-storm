// node tools/lab-report.js cards|pairs out.md "Title" files...
import fs from 'node:fs'; import { CARD } from '../src/rules/cards.js';
const [kind, out, title, ...fl] = process.argv.slice(2), J = fl.map((f) => JSON.parse(fs.readFileSync(f)));
if (kind === 'cards') {
  const R = {}; for (const j of J) for (const k in j) (R[k] ||= []).push(...j[k]);
  const rows = Object.entries(R).map(([id, v]) => { const n = v.length, m = v.reduce((a, x) => a + x[0], 0) / n, s = Math.sqrt(v.reduce((a, x) => a + (x[0] - m) ** 2, 0) / n / n), t = v.reduce((a, x) => a + x[1], 0) / n, t0 = v.reduce((a, x) => a + x[2], 0) / n; return { id, n, d: Math.exp(m) - 1, s, t: t * 60 }; }).sort((a, b) => b.d - a.d);
  const P = (x) => (x >= 0 ? '+' : '') + (100 * x).toFixed(0) + '%';
  fs.writeFileSync(out, `# ${title}\n\nEach row adds up to 2 copies of a card to random 9 to 12 card builds and repeats the same 24-second fight. Damage taken is measured after healing. A minus sign means less was lost.\n\n| Card | Rarity | Damage dealt | ± | Health bars lost per minute | Fights |\n|---|---|---|---|---|---|\n` + rows.map((r) => `| ${CARD[r.id].name} | ${CARD[r.id].rar} | ${P(r.d)} | ${(196 * r.s).toFixed(0)} | ${r.t.toFixed(1)} | ${r.n} |`).join('\n') + '\n');
  console.log(rows.map((r) => `${r.id}(${CARD[r.id].rar}) ${P(r.d)}±${(196 * r.s).toFixed(0)}/${r.t.toFixed(1)}`).join('  '));
} else {
  const R = Object.assign({}, ...J), solo = {}; for (const k in R) { const [a, b] = k.split('+'); if (a === b) solo[a] = R[k]; } const bare = 24;
  const med = Object.values(solo).map((x) => x[0]).sort((a, b) => a - b)[8];
  const rows = Object.entries(R).filter(([k]) => { const [a, b] = k.split('+'); return a !== b && solo[a] && solo[b]; }).map(([k, v]) => { const [a, b] = k.split('+'); return { k, a, b, d: v[0], syn: (v[0] * med) / (solo[a][0] * solo[b][0]) }; });
  const nm = (r) => `${CARD[r.a].name} + ${CARD[r.b].name}`, T = (l) => l.map((r) => `| ${nm(r)} | ${r.d.toFixed(0)} | ${r.syn.toFixed(2)}x |`).join('\n'), H = '\n\n| Pair | Damage per second | Compared with expected |\n|---|---|---|\n';
  const s = rows.slice().sort((a, b) => b.syn - a.syn), d = rows.slice().sort((a, b) => b.d - a.d), used = {}; for (const r of d.slice(0, 60)) { used[r.a] = (used[r.a] || 0) + 1; used[r.b] = (used[r.b] || 0) + 1; }
  fs.writeFileSync(out, `# ${title}\n\n${rows.length} pairs, 2 copies of each card on an otherwise bare archer (plus one copy of a card it needs, such as Splinter for shard cards). "Expected" is what the two cards would do if their separate gains simply multiplied.\n\n## Highest damage${H}${T(d.slice(0, 30))}\n\n## Most extra from combining${H}${T(s.slice(0, 40))}\n\n## Least from combining${H}${T(s.slice(-20))}\n`);
  console.log('top dmg', d.slice(0, 14).map((r) => `${r.k} ${r.d.toFixed(0)}`).join('  '), '\nsyn', s.slice(0, 24).map((r) => `${r.k} ${r.syn.toFixed(2)}`).join('  '), '\nanti', s.slice(-14).map((r) => `${r.k} ${r.syn.toFixed(2)}`).join('  '), '\nin top60', JSON.stringify(used));
}
