// Every sentence the radio can say has to be on the recording list, or the game would fall back to the murmur.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Shift } from '../src/sim/shift.js';
import { allLines } from '../src/sim/lines.js';
import { CAUSES } from '../src/config.js';

const list = new Set(allLines().map(([w, t]) => `${w}|${t}`)), ACTS = ['HV-206', 'HV-205B', 'LCS-B', 'LCS-A', 'ESD'], GAUGES = ['TG-201', 'PG-203', 'FG-205', 'TG-207', 'PG-205A', 'PG-205B', 'TV-201'];
export const range = {};
// a player who does random things at random times
function wander(cause, seed, brief) {
  let q = seed * 7919 + 13; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)], s = new Shift(cause, { briefing: brief }), said = [], lazy = rnd() * 0.98; if (brief) s.endBriefing(); let next = 2;
  while (!s.outcome && s.real < 1000) { s.step(0.05); for (const m of s.takeRadio()) for (const t of m.parts) said.push(`control|${t}`); if (s.real < next) continue; next += 1 + rnd() * 7; s.readGauge(pick(GAUGES)); for (const o of s.options()) said.push(`field|${o.text}`); s.call(pick(s.options()).id);
    if (rnd() > lazy) { const a = pick(ACTS); if (a === 'HV-206') s.turnBypass(rnd() < 0.7 ? 1 : 0); if (a === 'HV-205B') s.turnPumpBDischarge(1); if (a === 'LCS-B') s.pumpBSelector(); if (a === 'LCS-A') s.restartPumpA(); if (a === 'ESD' && rnd() < 0.15) s.pressESD('HS-200B'); } }
  return said;
}
test('every sentence said in 240 random shifts is on the recording list', () => {
  const miss = new Set(), seen = new Set(); for (const c of Object.keys(CAUSES)) for (let i = 0; i < 80; i++) for (const t of wander(c, i + 1, ['full', 'short', false][i % 3])) { seen.add(t); if (!list.has(t)) miss.add(t); const m = t.match(/(\d+(\.\d+)?)(?!.*\d)/); if (m) { const k = t.replace(m[0], '#'), v = +m[0], r = range[k] ??= [v, v]; r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); } }
  if (process.env.RANGES) for (const [k, r] of Object.entries(range)) if (r[0] !== r[1]) console.log(r.join(' - '), k); assert.deepEqual([...miss], []); assert.ok(seen.size > 300);
});
test('a line reads the same as its parts joined together', () => { const s = new Shift('pump', { briefing: 'short' }); s.call('board'); for (const m of s.radio) assert.equal(m.text, m.parts.join(' ')); });
test('every line on the list has a recording in the pack', () => { const idx = JSON.parse(fs.readFileSync(new URL('../src/voice/index.json', import.meta.url))), size = fs.statSync(new URL('../src/voice/voice.mp3', import.meta.url)).size; for (const k of list) assert.ok(idx[k] && idx[k][0] + idx[k][1] <= size, `not recorded: ${k}. Run node tools/voice.mjs`); });
