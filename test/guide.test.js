// The task line, the drawing and the boundary: help that has to be right, and must not give the answer away.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Shift } from '../src/sim/shift.js';
import { objective } from '../src/sim/guide.js';
import { PID_ITEMS, PID_SETS } from '../src/game/pid.js';
import { keepIn } from '../src/game/zone.js';
import { CAUSES } from '../src/config.js';

// a newcomer who does exactly what the task line says, one thing every `pace` seconds
function follow(cause, pace) {
  const s = new Shift(cause, { briefing: 'full' }), log = []; s.endBriefing(); let next = pace;
  while (!s.outcome && s.real < 1500) { s.step(0.05); if (s.real < next) continue; next += pace; const o = objective(s); if (o.text !== log.at(-1)) log.push(o.text);
    if (/^Radio/.test(o.text)) s.call(/TV-201/.test(o.text) ? 'tv' : /PG-205A/.test(o.text) ? 'pump' : 'tg'); else if (o.at === 'HV-206') for (let i = 1; i <= 20; i++) s.turnBypass(i / 20); else if (o.at === 'HV-205B') s.turnPumpBDischarge(1); else if (o.at === 'LCS-B') s.pumpBSelector(); else if (o.at?.startsWith('HS-')) s.pressESD(o.at); else if (['TG-201', 'PG-203', 'FG-205', 'TV-201', 'PG-205A'].includes(o.at)) s.readGauge(o.at); }
  return { s, log };
}
for (const c of Object.keys(CAUSES)) test(`${c}: a newcomer who follows the task line restores cooling`, () => { const { s, log } = follow(c, 15); assert.equal(s.outcome, 'restored', `${s.outcome}\n${log.join('\n')}`); console.log(`   ${c}: ${(s.real / 60).toFixed(1)} min, peak ${s.p.peakT.toFixed(0)} C, ${log.length} tasks`); });
test('a slow newcomer is still sent to the shutdown button in time', () => { for (const c of Object.keys(CAUSES)) { const { s } = follow(c, 100); assert.ok(['shutdown', 'restored'].includes(s.outcome), `${c}: ${s.outcome}`); } });
test('the first tasks are the same whatever the cause, so they do not give it away', () => { const f = Object.keys(CAUSES).map((c) => follow(c, 15).log.slice(0, 3).join('|')); assert.equal(new Set(f).size, 1, f.join('\n')); });
test('the process waits for the briefing and starts when it ends', () => { const s = new Shift('valve', { briefing: 'full' }); for (let i = 0; i < 2000; i++) s.step(0.05); assert.equal(s.p.t, 0); s.endBriefing(); for (let i = 0; i < 200; i++) s.step(0.05); assert.ok(s.p.t > 0); });
test('the briefing covers the hazard, both jobs and the P&ID, and does not name the cause', () => { for (const c of Object.keys(CAUSES)) { const t = new Shift(c, { briefing: 'full' }).brief.join(' '); for (const w of ['R-201', 'Cooling water', '110', 'emergency shutdown', 'P&ID', 'TG-201']) assert.ok(t.includes(w), `${c}: ${w}`); assert.ok(!/TV-201|P-205|TT-201|stuck/.test(t), c); } });
test('every highlighted symbol has a note, and every note says what it is and where', () => { for (const k of Object.keys(PID_SETS)) for (const id of PID_SETS[k]) assert.ok(PID_ITEMS[id], id); for (const [id, n] of Object.entries(PID_ITEMS)) assert.ok(n.name && n.what && n.where, id); });
test('the boundary keeps the player near the reactor until the evacuation opens the road', () => {
  for (const [x, z] of [[0, 0], [12, 12], [-8, 10]]) assert.equal(keepIn(x, z, false)[2], 0); for (const [x, z] of [[40, 0], [-30, 18], [0, -20], [5, 20]]) { const [a, b, d] = keepIn(x, z, false); assert.ok(d > 0 && Math.hypot(a, b) < 23); }
  assert.equal(keepIn(-30, 18.5, true)[2], 0); assert.equal(keepIn(-37.5, 21.6, true)[2], 0); for (let i = 0; i <= 20; i++) assert.ok(keepIn(-8.2 - 1.8 * i / 20, 13 + 3.5 * i / 20, true)[2] < 0.01, 'the way out is unbroken');
});
test('lamp shadows look up their own tile, also when the atlas is not square', () => { const t = fs.readFileSync(new URL('../src/render/shading.js', import.meta.url), 'utf8'); assert.equal(t.match(/uLS\[i\]\.z\*uAtl\.x\/uAtl\.y/g)?.length, 2); });
