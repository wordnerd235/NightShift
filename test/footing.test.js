// Builds the plant without a browser and walks it: a floor you can see has to be a floor you can stand on.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.addEventListener ??= () => {};
const { Kit } = await import('../src/world/kit.js'); const { Equip } = await import('../src/world/equipment.js'); const { buildReactor } = await import('../src/world/reactor.js'); const { buildUnit } = await import('../src/world/unit.js'); const { buildGround, buildRack, buildSubstation } = await import('../src/world/surroundings.js'); const { Player } = await import('../src/game/player.js');
const uv = [0, 0, 1, 1], signs = new Proxy({}, { get: () => () => uv }), k = new Kit(), reg = { parts: {}, gauges: {}, spots: {}, part: (fn, cat) => k.part(fn, {}, cat), freeze() {} }, lamps = { add: () => ({}) }, steam = { add: () => 0 };
const w = { k, e: new Equip(k, signs, lamps, reg), s: signs, reg, steam, drips: [], act: [], glows: [], lamps }; buildGround(w); buildReactor(w); buildRack(w); buildSubstation(w); buildUnit(w);
const world = { floors: k.floors, boxes: k.boxes, cyls: k.cyls }, DECK = 4.6; const player = () => new Player(new THREE.PerspectiveCamera(68, 1, 0.1, 10), world, { addEventListener() {} });
const onStair = (p) => p.x < -5 && p.z > -1.7 && p.z < 6;

test('there is a floor under every part of the reactor deck, the steel plate included', () => { const p = player(); for (let x = -5; x <= 5; x += 0.1) for (let z = -4; z <= 4; z += 0.1) { if (Math.hypot(x, z) < 1.6) continue; assert.equal(p.floorAt(x, z, DECK)[0], DECK, `no floor at ${x.toFixed(1)}, ${z.toFixed(1)}`); } });
test('a player who walks anywhere on the deck stays on it', () => {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let onPlate = 0;
  for (let run = 0; run < 40; run++) { const p = player(); p.enabled = true; p.pos.set(-4, DECK, rnd() * 5 - 2); p.keys.add('KeyW'); if (run % 2) p.keys.add('ShiftLeft'); for (let i = 0; i < 1500; i++) { if (i % 45 === 0) p.yaw = rnd() * 6.283; p.update(1 / 60); if (onStair(p.pos)) break; if (Math.max(Math.abs(p.pos.x), Math.abs(p.pos.z)) < 1.9) onPlate++; assert.ok(p.pos.y > DECK - 0.02, `fell to ${p.pos.y.toFixed(2)} at ${p.pos.x.toFixed(2)}, ${p.pos.z.toFixed(2)}`); } }
  assert.ok(onPlate > 300, `only ${onPlate} steps on the plate`);
});
test('walking straight at the reactor from every side stops at the vessel, on the plate', () => { for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, p = player(); p.enabled = true; p.pos.set(Math.cos(a) * 3.2, DECK, Math.sin(a) * 3.2); p.collide(); p.yaw = Math.atan2(p.pos.x, p.pos.z); p.keys.add('KeyW'); for (let j = 0; j < 240; j++) p.update(1 / 60); assert.ok(p.pos.y > DECK - 0.02 && Math.hypot(p.pos.x, p.pos.z) > 1.7, `side ${i}: ${p.pos.toArray().map((v) => v.toFixed(2))}`); } });
test('the stair still leads up to the deck and back down', () => { const p = player(); p.enabled = true; p.pos.set(-5.72, 0, 6.6); p.yaw = 0; p.keys.add('KeyW'); for (let i = 0; i < 420; i++) p.update(1 / 60); assert.ok(p.pos.y > DECK - 0.05, `reached ${p.pos.y.toFixed(2)}`); p.yaw = Math.PI; for (let i = 0; i < 420; i++) p.update(1 / 60); assert.ok(p.pos.y < 0.05, `still at ${p.pos.y.toFixed(2)}`); });
