// Headless proof that the process model behaves and that every ending is reachable for every cause.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Shift } from '../src/sim/shift.js';
import { Plant, decompKW, coolingUA, vapourPressure } from '../src/sim/process.js';
import { SAFETY, CAUSES, PROC } from '../src/config.js';

const causes = Object.keys(CAUSES);
// play(cause, script): script is a list of [when(shift) => bool, do(shift)]. dt 0.05 s real time
function play(cause, script = [], { limit = 1500, opts } = {}) { const s = new Shift(cause, opts); const q = [...script]; while (!s.outcome && s.real < limit) { s.step(0.05); while (q.length && q[0][0](s)) q.shift()[1](s); } return s; }
const at = (T) => (s) => s.p.T >= T, after = (sec) => (s) => s.real >= sec;
const openBypass = (s) => { for (let i = 1; i <= 20; i++) s.turnBypass(i / 20); };
const fix = { valve: openBypass, pump: (s) => { s.turnPumpBDischarge(1); s.pumpBSelector(); }, transmitter: (s) => { s.readGauge('TG-201'); s.call('tg'); } };
const min = (s) => s.real / 60;

test('heat generation is exponential in temperature, jacket removal is linear', () => {
  const r1 = decompKW(100, 1) / decompKW(90, 1), r2 = decompKW(110, 1) / decompKW(100, 1); assert.ok(r1 > 2.5 && r2 > 2.5, 'x2.5 or more per 10 C');
  const q = (T) => coolingUA(90) * (T - PROC.cwTemp); assert.ok(Math.abs((q(100) - q(90)) - (q(110) - q(100))) < 1e-9); assert.ok(coolingUA(90) > 8 * coolingUA(1)); assert.ok(vapourPressure(110) > 2 * vapourPressure(82));
});

for (const c of causes) {
  test(`${c}: nobody acts -> the pressure trip works, too late, and containment is lost`, () => {
    const s = play(c); assert.equal(s.outcome, 'loss'); const e = s.p.events.map((x) => x.id); assert.ok(e.indexOf('esd') >= 0 && e.indexOf('esd') < e.indexOf('psv-lift') && e.indexOf('psv-lift') < e.indexOf('rupture'), e.join()); assert.equal(s.p.esdBy, 'PSHH-203');
    assert.ok(s.lostCooling < s.lostESD, 'cooling is lost before shutdown is lost'); assert.ok(s.lostESD !== null && s.esdSaves === false); assert.ok(s.lostESD <= s.p.events.find((x) => x.id === 'esd').t, 'the shutdown limit passes before PSHH-203 acts'); assert.ok(min(s) > 7.5 && min(s) < 13, `run length ${min(s).toFixed(1)} min`);
    const psv = s.p.events.find((x) => x.id === 'psv-lift').t, r = s.p.events.find((x) => x.id === 'rupture').t; console.log(`   ${c}: cooling lost ${(s.lostCooling / 360).toFixed(1)} min, ESD lost ${(s.lostESD / 360).toFixed(1)}, PSHH ${(s.p.events.find((x) => x.id === 'esd').t / 360).toFixed(1)}, PSV ${(psv / 360).toFixed(2)}, rupture ${(r / 360).toFixed(2)} min`);
  });
  test(`${c}: right fix at 100 C -> cooling restored`, () => { const s = play(c, [[at(100), fix[c]]]); assert.equal(s.outcome, 'restored'); assert.ok(s.p.peakT < 118, `peak ${s.p.peakT}`); assert.ok(!s.p.esd); });
  test(`${c}: right fix after the point of no return -> not restored`, () => { const s = play(c, [[(x) => x.lostCooling !== null && x.p.T >= 122, fix[c]]]); assert.notEqual(s.outcome, 'restored'); });
  test(`${c}: ESD at 112 C -> shutdown`, () => { const s = play(c, [[at(112), (x) => x.pressESD('HS-200B')]]); assert.equal(s.outcome, 'shutdown'); assert.equal(s.esdSaves, true); assert.ok(!s.p.psvLifted, 'relief valve not needed'); });
  test(`${c}: ESD after its own limit -> loss`, () => { const s = play(c, [[(x) => x.lostESD !== null && x.p.T >= 130, (x) => x.pressESD('HS-200B')]]); assert.equal(s.outcome, 'loss'); });
  test(`${c}: with TSHH-202 in service the unit trips itself safely`, () => { const s = play(c, [], { opts: { tshhBypassed: false } }); assert.equal(s.outcome, 'shutdown'); assert.equal(s.p.esdBy, 'TSHH-202'); });
}

test('each cause has a different fingerprint in the field', () => {
  const f = Object.fromEntries(causes.map((c) => { const s = play(c, [], { limit: 180 }); return [c, s.p]; }));
  assert.ok(f.valve.valve < 0.1 && f.valve.tvOut > 85 && f.valve.pgA > 5.9); assert.ok(f.pump.valve > 0.85 && f.pump.pgA < 0.5); assert.ok(Math.abs(f.transmitter.valve * 100 - f.transmitter.tvOut) < 3 && f.transmitter.T - f.transmitter.boardT > 12 && f.transmitter.boardT < 84);
  for (const c of ['valve', 'pump']) assert.ok(Math.abs(f[c].T - f[c].boardT) < 0.1); for (const c of causes) assert.ok(f[c].flow < 5, `${c} flow ${f[c].flow}`);
});
test('wrong fixes follow the physics', () => {
  let s = play('pump', [[at(90), openBypass]]); assert.equal(s.outcome, 'loss', 'a bypass cannot help with no pump running');
  s = play('pump', [[at(90), (x) => x.restartPumpA()]]); assert.equal(s.outcome, 'loss', 'P-205A trips again'); assert.ok(s.p.events.some((e) => e.id === 'pumpA-retrip'));
  s = play('pump', [[at(90), (x) => x.pumpBSelector()]]); assert.equal(s.outcome, 'loss', 'P-205B against a shut discharge valve moves no water');
  s = play('valve', [[at(90), (x) => { x.turnPumpBDischarge(1); x.pumpBSelector(); }]]); assert.equal(s.outcome, 'loss', 'a second pump cannot push through a seized valve');
  s = play('transmitter', [[at(95), openBypass]]); assert.equal(s.outcome, 'restored', 'the bypass also works when the transmitter lies');
  s = play('valve', [[at(90), (x) => x.call('open')]]); assert.equal(s.outcome, 'loss');
});
test('stopping the feed buys time but does not cool the reactor', () => { const a = play('valve'), b = play('valve', [[after(120), (x) => x.call('feed')]]); assert.equal(b.outcome, 'loss'); assert.ok(b.real > a.real + 20, `${b.real} vs ${a.real}`); });
test('the pressure trip is a real layer: with the feed stopped early and healthy cooling water it saves the unit', () => { const s = play('transmitter', [[after(120), (x) => x.call('feed')]], { limit: 2400 }); assert.equal(s.outcome, 'shutdown'); assert.equal(s.p.esdBy, 'PSHH-203'); });
test('settings are ordered the way a layer-of-protection analysis would expect', () => { assert.ok(SAFETY.tSet < SAFETY.tHigh && SAFETY.tHigh < SAFETY.tFeedStop && SAFETY.tFeedStop < SAFETY.tshh); assert.ok(SAFETY.pHigh < SAFETY.pshh && SAFETY.pshh < SAFETY.psvSet && SAFETY.psvSet < SAFETY.ruptureBarg); });
