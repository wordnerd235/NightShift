// Things the player can touch or read. Picks the one closest to the centre of view.
import * as THREE from 'three';
import { GAME, CW } from '../config.js';

const NAME_OF = { 'TG-201': 'reactor temperature', 'PG-203': 'reactor pressure', 'TG-207': 'water leaving the reactor', 'FG-205': 'cooling water flow', 'PG-205A': 'pump A pressure', 'PG-205B': 'spare pump pressure' };
const K = (k, t) => `<kbd>${k}</kbd>${t}`;
export class Interact {
  constructor(world, game) {
    this.w = world; this.g = game; this.items = []; this.hold = 0; this.cur = null; const S = world.spots, add = (o) => this.items.push({ r: 0.2, reach: GAME.reach, ...o }); const shift = () => game.shift;
    const NAME = NAME_OF;
    for (const t of Object.keys(NAME)) { const q = world.gauges[t]; if (!q) { console.warn('no gauge', t); continue; } add({ id: t, p: q.pos.clone(), n: q.n, r: q.R + 0.05, reach: 3.4, html: () => K('E', `Read ${t}, ${NAME[t]}`), tap: () => this._note(t) }); }
    add({ id: 'TV-201', p: S.tv201.clone(), r: 0.2, reach: 3, html: () => K('E', 'Read TV-201, how far open the cooling valve is'), tap: () => this._note('TV-201') });
    const wheel = (id, what, p, get, set) => add({ id, p: p.clone(), r: 0.25, wheel: true, html: () => { const x = get(); return x < 0.001 ? K('E', `Hold to open ${id}, ${what}`) : x > 0.999 ? `${id} is open &nbsp; ${K('Q', 'hold to close')}` : K('E', 'Hold to open') + ' &nbsp; ' + K('Q', 'close'); }, bar: get, spin: (d, dt) => { const a = get(), b = Math.max(0, Math.min(1, a + d * GAME.valveSpin * dt)); if (b === a) return; set(b); const T = CW.bypassTurns * 3; if (Math.floor(a * T) !== Math.floor(b * T)) game.sound.tick('wheel'); } });
    wheel('HV-206', 'the bypass valve', S.hv206, () => shift().p.bypass, (x) => shift().turnBypass(x)); wheel('HV-205B', 'the spare pump\u2019s outlet', S['HV-205B'], () => shift().p.pumpB.discharge, (x) => shift().turnPumpBDischarge(x));
    add({ id: 'LCS-B', p: S['LCS-B'], r: 0.2, html: () => K('E', shift().selB === 'OFF' ? 'Start spare pump P-205B: turn the switch to HAND' : 'Stop spare pump P-205B: turn the switch to OFF'), tap: () => { game.sound.tick('selector'); setTimeout(() => game.sound.tick('contactor'), 160); shift().pumpBSelector(); } });
    add({ id: 'LCS-A', p: S['LCS-A'], r: 0.2, html: () => shift().p.pumpA.run ? 'P-205A is running' : K('E', 'Reset and restart pump P-205A'), tap: () => { if (!shift().p.pumpA.run) { game.sound.tick('selector'); setTimeout(() => game.sound.tick('contactor'), 200); shift().restartPumpA(); } } });
    for (const t of ['HS-200B', 'HS-200C']) add({ id: t, p: S[t], r: 0.18, esd: t, html: () => shift().p.esd ? `The unit is shut down` : K('E', `Hold to lift the cover and shut the unit down`), bar: () => shift().p.esd ? undefined : this.hold / GAME.esdHold });
    add({ id: 'permit', p: S.permit, r: 0.13, html: () => K('E', 'Read the override permit'), tap: () => game.readPermit() });
    add({ id: 'pid', p: S.pid, r: 0.26, html: () => K('E', 'Open the P&amp;ID, the map of the unit. The clock stops'), tap: () => game.readPid() });
  }
  _note(t) { this.g.sound.tick('note'); const s = this.g.shift.readGauge(t); this.g.hud.caption('You read', `${t}, ${NAME_OF[t] ?? 'cooling valve'}: ${s}`, 2.2); }
  pick(cam) { const d = new THREE.Vector3(); cam.getWorldDirection(d); let best = null, bk = 1e9; const v = new THREE.Vector3(); for (const it of this.items) { v.copy(it.p).sub(cam.position); const L = v.length(); if (L > it.reach) continue; if (it.n && it.n.dot(v) > -0.12 * L) continue; const a = Math.acos(THREE.MathUtils.clamp(v.dot(d) / L, -1, 1)); const lim = Math.atan(it.r / L) + 0.055; if (a < lim && a / lim < bk) { bk = a / lim; best = it; } } return best; }
  update(dt, cam, keys) {
    const it = this.pick(cam); if (it !== this.cur) { this.cur = it; this.hold = 0; } const e = keys.has('KeyE'), q = keys.has('KeyQ');
    if (it?.wheel && (e || q)) it.spin(e ? 1 : -1, dt);
    if (it?.esd && !this.g.shift.p.esd) { if (e) { if (this.hold === 0) this.g.sound.tick('cover'); this.hold += dt; if (this.hold >= GAME.esdHold) { this.hold = 0; this.g.pressESD(it.esd); } } else this.hold = Math.max(0, this.hold - dt * 3); }
    this.coverOf = it?.esd ? it.esd : null; this.g.hud.setPrompt(it ? { html: it.html(), bar: it.bar?.() } : null);
  }
  tap() { this.cur?.tap?.(); }
}
