// Runs a shift: ties the simulation to the world, the radio, the endings and the report.
import * as THREE from 'three';
import { get, put } from './store.js';
import { U } from '../render/shading.js';
import { S } from '../render/atmos.js';
import { Storm } from '../render/storm.js';
import { Flare, Fireball, Flame } from '../render/flame.js';
import { Shift, pickCause } from '../sim/shift.js';
import { Player } from './player.js';
import { Interact } from './interact.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { renderReport } from './report.js';
import { openPid } from './pid.js';
import { objective } from '../sim/guide.js';
import { GAME, FLARE, CW, flameLength, CAUSES, PROC } from '../config.js';
import { CAMS, SHOTS } from '../cams.js';

const V = (a) => new THREE.Vector3(...a), ease = (x) => x * x * (3 - 2 * x);

export class Game {
  constructor(gfx, world, steam, rain, params) {
    this.gfx = gfx; this.world = world; this.steam = steam; this.rain = rain; this.P = params; this.set = this.loadSettings(); this.sound = new Sound(); this.sound.vol = this.set.vol; this.hud = new Hud(document.getElementById('ui'));
    this.storm = new Storm(gfx, (d, delay) => { this.sound.thunder(d, delay); if (d < 900) this.dip = 0.5; }); this.storm.reduced = this.set.reduced;
    this.flare = new Flare(gfx); this.ball = new Fireball(gfx, [0.7, 6.3, 0.7]); this.fire = new Flame(gfx, [0.6, 5.0, 0.6], { wide: 0.10, smoke: 1.4, gain: 0.85, wind: [0.34, 0.12] });
    this.player = new Player(gfx.camera, world, gfx.renderer.domElement); this.player.sens = this.set.sens; this.player.onStep = (k, s) => this.sound.step(k, s); this.dip = 0; this.torch = false; this.env = [-1.2, 2.6, 4.6]; this.t = 0; this.state = 'menu'; this.wheelQ = {};
    this.leak = [steam.add({ p: [0.73, 6.25, 0.68], v: [0.9, 1.6, 0.8], size: 0.4, dens: 0, life: 2.6, n: 22 }), steam.add({ p: [-0.87, 6.6, 0.58], v: [-0.4, 1.8, 0.7], size: 0.3, dens: 0, life: 2.2, n: 16 })]; this.leakK = 0;
    this.boomLamp = gfx.lamps.add({ pos: [1, 13, 1], dir: [0, -1, 0], color: [1, 0.42, 0.10], power: 0, range: 95, outer: 89, inner: 80, shadow: false, name: 'boom' });
    for (const l of gfx.lamps.list) l.base = l.level; this.newShift(); this.inter = new Interact(world, this); this._keys();
  }
  loadSettings() { const s = get('nightshift') || {}; return { q: this.gfx.qName, res: 0, vol: 0.8, sens: 1, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, fps: false, guide: true, ...s, q: this.gfx.qName }; }
  change(k, v) { this.set[k] = v; put('nightshift', this.set); if (k === 'q') { if (self !== top) { location.reload(); return; } const u = new URL(location.href); u.searchParams.set('q', v); location.href = u; return; } if (k === 'res') { this.gfx.capH = v || null; this.gfx.scale = 1; this.gfx.resize(); } if (k === 'vol') this.sound.setVolume(v); if (k === 'sens') this.player.sens = v; if (k === 'reduced') this.storm.reduced = v; }

  newShift(cause) {
    const P = this.P, seed = P.get('seed'); let c = cause ?? P.get('cause'); if (!CAUSES[c]) { let r = Math.random(); if (seed !== null) { r = Math.abs(Math.sin(+seed * 12.9898) * 43758.5453) % 1; } c = pickCause(r); if (seed === null && c === this.lastCause && Math.random() < 0.6) c = pickCause(); } this.lastCause = c;
    this.closePid(true); this.shift = new Shift(c, { briefing: P.has('nobrief') || P.has('state') ? false : this.set.briefed ? 'short' : 'full' }); this.shift.speed = +(P.get('speed') || 1); this.end = null; this.esdT = null; this.torch = false; this.radioBusy = 0; this.line = []; this.cine = null; this.hornDone = false; this.evacShown = false; this.muster = false; this.gone = 0; this.power = 1; this.storm.dawn = 0; this.storm.calm = 0; this.storm._dawnSh = false; this.storm.enabled = true; U.uRain.value = 1; U.uWet.value = 1; this.flare.L = 0; this.flare.target = 0; this.ball.age = -1; for (const m of this.ball.ms) m.visible = false; this.fire.set(0); this.boomLamp.power = 0; this.gfx.grade.fade = 1; this.gfx.grade.exposure = 1; this.gfx.grade.warm = 0; U.uEmCh.value.fill(1);
    const p = this.player; p.pos.set(...GAME.start); p.yaw = GAME.startYaw; p.pitch = -0.04; p.keys.clear(); p.speed = 0; for (const l of this.gfx.lamps.list) l.level = l.base ?? 1; this.shake = 0; this.hud.setPrompt(null); this.hud.showRadio(null); this.hud.showSheet(null); this.sheetOn = false; this.radioOn = false; this.hud.skip.hidden = true; delete this.hud.root.dataset.cine; this.player.open = false; this.hud.setTask(null);
  }
  begin() { this.state = 'play'; this.gfx.grade.fade = 1; this.player.enabled = true; this.player.lock(); this.sound.start(); this.sound.pause(false); this.hud.dot.hidden = false; delete this.hud.root.dataset.cine; if (!this.hinted) { this.hinted = true; this.hud.hint.innerHTML = '<kbd>W A S D</kbd>walk &nbsp;<kbd>Shift</kbd>run<br><kbd>E</kbd>use, or read a gauge &nbsp;<kbd>Right mouse</kbd>look closer<br><kbd>R</kbd>radio &nbsp;<kbd>F</kbd>flashlight<br><kbd>P</kbd>P&amp;ID &nbsp;<kbd>Tab</kbd>your readings'; this.hintT = 30; } }
  _keys() {
    addEventListener('keydown', (e) => { if (e.repeat) return; if (this.state === 'cine') { if (['Space', 'Enter', 'Escape'].includes(e.code) && this.t - this.cine.t0 > 1.2) this.skipCine(); return; } if (this.state === 'read') { if (['Escape', 'KeyP', 'KeyE'].includes(e.code)) { e.preventDefault(); this.closePid(); } return; } if (this.state !== 'play') return; const k = e.code; if (k === 'Space' && this.shift.holding) { this.skipBriefing(); return; } if (k === 'KeyP') { this.readPid(); return; }
      if (k === 'KeyE') this.inter.tap(); if (k === 'KeyF') { this.torch = !this.torch; this.sound.tick('selector'); } if (k === 'KeyR') this.openRadio(!this.radioOn); if (k === 'Tab') { e.preventDefault(); this.sheetOn = !this.sheetOn; this.sound.tick('note'); } if (k === 'Escape' && document.pointerLockElement !== this.player.dom) this.pause();
      if (this.radioOn && /^(Digit|Numpad)[1-7]$/.test(k)) { const o = this.opts[+k.slice(-1) - 1]; if (o) { this.openRadio(false); this.skipBriefing(); const T = this.sound.speak(o.text, true); this.hud.caption('You', o.text, T); this.radioBusy = T + 0.3; this.shift.call(o.id); } } });
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === this.player.dom; if (!on && this.wasLocked && this.state === 'play') this.pause(); this.wasLocked = on; }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); }); this.player.dom.addEventListener('mousedown', () => { if (this.state === 'play' && document.pointerLockElement !== this.player.dom) this.player.lock(); });
  }
  openRadio(on) { this.radioOn = on; this.opts = on ? this.shift.options() : null; this.hud.showRadio(this.opts); this.sound.keyClick(); }
  pause() { if (this.state !== 'play') return; this.state = 'pause'; this.player.enabled = false; this.player.keys.clear(); this.sound.pause(true); document.exitPointerLock?.(); this.onPause?.(); }
  // the drawing: the process, the clock and the radio all wait until it is put down
  readPid() { if (this.state !== 'play') return; this.state = 'read'; this.sound.tick('note'); this.player.enabled = false; this.player.keys.clear(); this.openRadio(false); this.hud.setPrompt(null); this.wasLocked = false; document.exitPointerLock?.(); this.pidEl = openPid(this.hud.root, this.shift, () => this.closePid()); }
  closePid(quiet) { if (!this.pidEl) return; this.pidEl.remove(); this.pidEl = null; if (quiet) return; this.state = 'play'; this.player.enabled = true; this.player.lock(); this.sound.tick('note'); }
  skipBriefing() { const s = this.shift; if (!s.holding) return; const b = new Set(s.brief); s.radio = s.radio.filter((m) => !b.has(m.text)); this.line = this.line.filter((m) => !b.has(m.text)); this.radioBusy = Math.min(this.radioBusy, 0.4); this._briefed(); }
  _briefed() { this.shift.endBriefing(); if (!this.set.briefed) { this.set.briefed = true; put('nightshift', this.set); } }
  readPermit() { this.sound.tick('note'); this.hud.caption('Override permit', 'The automatic temperature trip, TSHH-202, is switched off from 21:40 to 05:40 because one of its input cards failed. The control room button is on the same card. Until it is fixed, the field operator reads TG-201 and shuts the unit down by hand at 110 \u00b0C if no cooling water is moving.', 13); this.shift.note('read', 'Read the permit for the switched-off temperature trip.'); }
  pressESD(tag) { this.skipBriefing(); this.sound.tick('button'); this.shift.pressESD(tag); }

  // ------------------------------------------------------------ per frame
  update(dt) {
    this.t += dt; const s = this.shift, p = s.p, g = this.gfx; if (this.state === 'menu') this._attract(dt); 
    if (this.state === 'play' || this.state === 'cine' && this.cine.sim) { s.step(dt); this._radioFlow(dt); }
    if (this.state === 'play') { this.player.open = s.evac; this.player.update(dt); this.hud.setEdge(this.player.edge > 0 && !s.evac); this._guide(); this.inter.update(dt, g.camera, this.player.keys); this._story(dt); if (this.sheetOn) { if (((this.shT = (this.shT || 0) - dt)) <= 0) { this.shT = 0.4; this.hud.showSheet(s); } } else { this.shT = 0; this.hud.showSheet(null); } if (this.hintT > 0) { this.hintT -= dt; this.hud.hint.style.opacity = this.hintT > 1.5 ? 1 : 0; } } else if (this.state === 'cine') this._cine(dt);
    if (this.state !== 'read') this.hud.update(dt); this._weather(dt); this._machines(dt); this._torch(); this._sound(dt);
  }
  _radioFlow(dt) { this.line.push(...this.shift.takeRadio()); if (this.radioBusy > 0) this.radioBusy -= dt; else if (this.line.length && this.state === 'play') { const m = this.line.shift(); const T = this.sound.speak(m.text); this.hud.caption('Control', m.text, T); this.radioBusy = T + (this.shift.holding ? 0.55 : this.line.length > 1 ? 0.15 : 0.7); } else if (this.shift.holding && this.state === 'play' && !this.shift.radio.length) this._briefed(); }
  // the task line and the marker over the next thing to look at
  _guide() {
    const s = this.shift; if (!this.set.guide) { this.hud.setTask(null); return; } const o = objective(s); this.hud.setTask(o.text, s.holding); const it = o.at && (o.at === 'muster' ? { p: this.world.spots.muster.clone().setY(2.2) } : this.inter.items.find((q) => q.id === o.at)); if (!it) { this.hud.setMark(null); return; }
    const c = this.gfx.camera, v = it.p.clone().sub(c.position), d = v.length(); if (d < 2.6 || this.inter.cur?.id === o.at) { this.hud.setMark(null); return; } c.updateMatrixWorld(); v.applyMatrix4(c.matrixWorldInverse); const f = Math.tan(c.fov * Math.PI / 360), z = Math.max(0.05, -v.z), behind = v.z > 0; let x = v.x / z / f / c.aspect, y = v.y / z / f; if (behind) { x = v.x > 0 ? 9 : -9; y = -0.2; } const k = Math.max(Math.abs(x) / 0.94, Math.abs(y) / 0.86, 1); this.hud.setMark(x / k, y / k, o.at === 'muster' ? 'Muster gate' : o.at === 'pid' ? 'P&ID' : o.at.replace('LCS-B', 'P-205B switch'), d, k > 1);
  }
  _story(dt) {
    const s = this.shift, p = s.p, pl = this.player.pos;
    if (p.esd) { if (this.esdT === null) { this.esdT = 0; this.sound.hornOn = 9; this.sound.tick('valve'); } this.esdT += dt; if (s.esdSaves && this.esdT > 12.5 && !this.end) this.playEnding('shutdown'); if (!s.esdSaves && this.sound.hornOn < 1) this.sound.hornOn = 5; }
    if (s.evac && !this.evacShown) { this.evacShown = true; this.hud.hint.style.opacity = 1; this.hud.hint.innerHTML = 'Hold <kbd>Shift</kbd>to run'; this.hintT = 9; }
    const m = this.world.spots.muster; if (s.evac && !this.muster && Math.hypot(pl.x - m.x, pl.z - m.z) < 6) { this.muster = true; s.note('action', 'Reached the muster gate.'); s.say('safe', 'I have you at the gate. Stay there. Heads down.', 0.8); s.speed = Math.max(s.speed, 2.5); }
    if (p.ruptured && !this.end) this.playEnding('loss'); if (s.outcome === 'restored' && !this.end) { this.end = 'wait'; s.say('good', 'It\u2019s falling on my side too. That\u2019s it, you caught it. Good work out there.', 1); this.wait = 8; } if (this.end === 'wait' && (this.wait -= dt) <= 0) this.playEnding('restored');
    this.shake = Math.max(0, (p.T - 125) / 40) * 0.6 + (p.psv > 0 ? 0.9 : 0); if (this.shake > 0) { const d = Math.max(0, 1 - Math.hypot(pl.x, pl.z) / 26) * this.shake * 0.0032; this.gfx.camera.rotation.x += (Math.random() - 0.5) * d; this.gfx.camera.rotation.y += (Math.random() - 0.5) * d; }
  }
  _weather(dt) {
    const e = this.end, st = this.storm; if (e === 'restored' && this.state === 'cine') { const k = this.cine.k; st.calm = Math.min(1, k * 3); st.dawn = this.cine.dawn ?? ease(THREE.MathUtils.clamp(k * 1.05, 0, 1)); U.uRain.value = Math.max(0, 1 - k * 2.2); U.uWet.value = 1 - 0.35 * k; }
    st.update(dt); const p = this.shift.p; const kg = this.esdT !== null || p.esd ? (this.esdT === null || this.esdT > FLARE.headerDelay ? p.flare : 0) : 0; if (this.state !== 'menu' || p.esd) this.flare.update(dt, flameLength(Math.max(kg, FLARE.pilot))); else this.flare.update(dt, flameLength(FLARE.pilot));
    this.gfx.grade.warm = Math.min(1, this.flare.k * 0.5 + st.dawn * 0.6); // the eye adapts a little to a very bright flare
    const ex = 1 - 0.20 * Math.min(1, this.flare.k) + 0.10 * st.dawn; this.gfx.grade.exposure += (ex - this.gfx.grade.exposure) * Math.min(1, dt * 1.6);
    // the environment map is refreshed when the light has changed enough
    const key = this.flare.k * 1.2 + st.dawn * 2.2 + this.gone * 1.5; if (Math.abs(key - (this.envKey ?? 0)) > 0.33 && this.t - (this.envT ?? -9) > 0.8) { this.envKey = key; this.envT = this.t; this.gfx.captureEnv(this.env); }
    const b = this.ball.update(dt); if (this.ball.age >= 0) { const a = this.ball.age; this.fire.set(Math.min(13, a * 2.2) * Math.min(1, Math.max(0.55, 1 - (a - 20) / 60))); this.fire.update(dt); this.boomLamp.power = 2400 * b + 170 * Math.min(1, a / 3) * (0.8 + 0.2 * Math.sin(this.t * 9) * Math.sin(this.t * 5.3)); this.boomLamp.pos.y = 9 + Math.min(16, a * 5); S.uBoom.value.set(1, 22 + a * 6, 1, b * 9 + 0.5); } else { S.uBoom.value.w = 0; if (this.fire.L) this.fire.set(0); }
  }
  _machines(dt) {
    const s = this.shift, p = s.p, w = this.world, G = w.gauges, R = w.parts, t = this.t; const vals = { 'TG-201': p.T, 'PG-203': p.Pg, 'TG-207': p.Tj, 'FG-205': p.flow < 0.6 ? 0 : p.flow, 'PG-205A': p.pgA, 'PG-205B': p.pgB };
    for (const k in vals) { const g = G[k]; if (!g) continue; g.shown = (g.shown ?? 0) + (vals[k] - (g.shown ?? 0)) * Math.min(1, dt * 3); const live = k === 'FG-205' ? p.flow > 1 : k === 'PG-205A' ? p.pumpA.run : k === 'PG-205B' ? p.pumpB.run : false; g.set(g.shown + (live ? (g.max - g.min) * 0.0035 * Math.sin(t * 31 + k.length) * Math.sin(t * 7.7) : 0)); }
    w.reg.setTV?.(p.valve); const turn = (name, x) => { const m = R[name]; if (m && this.wheelQ[name] !== x) { this.wheelQ[name] = x; m.quaternion.copy(m.userData.base); m.rotateZ(-x * CW.bypassTurns * Math.PI * 2); } }; turn('HV-206', p.bypass); turn('HV-205B', p.pumpB.discharge);
    const spin = (id, on, rate) => { const m = R[id]; if (!m) return; m.userData.w = (m.userData.w ?? (on ? 1 : 0)) + ((on ? 1 : 0) - (m.userData.w ?? (on ? 1 : 0))) * Math.min(1, dt * 0.8); if (id === 'agitator') m.rotation.y += rate * m.userData.w * dt; else m.rotation.z += rate * m.userData.w * dt; }; spin('couplingA', p.pumpA.run, 47); spin('couplingB', p.pumpB.run, 47); spin('agitator', !p.ruptured, 7.3);
    const sel = (id, a) => { const m = R[id]; if (m) m.rotation.z += (a - m.rotation.z) * Math.min(1, dt * 16); }; sel('SEL-A', p.pumpA.tripped ? -0.7 : -0.7); sel('SEL-B', s.selB === 'OFF' ? 0.7 : 0);
    const f = (id, a) => { if (R[id]) R[id].rotation.y = a * Math.PI / 2; }; f('XV-250', p.xv250); f('XV-210', p.xv210);
    for (const h of ['HS-200B', 'HS-200C']) { const c = R[h + ':cover'], b = R[h]; if (!c) continue; const want = p.esdBy === h ? 1 : this.inter?.coverOf === h && this.inter.hold > 0 ? Math.min(1, this.inter.hold / GAME.esdHold * 1.7) : 0; c.userData.o = (c.userData.o ?? 0) + (want - (c.userData.o ?? 0)) * Math.min(1, dt * 14); c.quaternion.copy(c.userData.base); c.rotateX(-c.userData.o * 1.9); b.position.copy(b.userData.home).addScaledVector(b.userData.n, p.esdBy === h ? -0.018 : 0); }
    const E = U.uEmCh.value, bl = t % 1 < 0.5 ? 1 : 0.1; E[2] = p.esd ? (bl > 0.5 ? 7 : 0.4) : 1; E[4] = p.pumpA.run ? 1 : 0; E[5] = p.pumpA.tripped ? bl : 0; E[6] = p.pumpB.run ? 1 : 0; E[7] = 0;
    // an ageing sodium lamp by the gauge board, and a dip when lightning is close
    if (this.dip > 0) this.dip -= dt; const dip = this.dip > 0 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 40)) : 1; const n = Math.sin(t * 1.7) + Math.sin(t * 4.3 + 2) + Math.sin(t * 0.61); const fl = n > 1.9 ? 0.45 + 0.4 * Math.sin(t * 53) : 1; const day = 1 - ease(THREE.MathUtils.clamp((this.storm.dawn - 0.45) * 3, 0, 1));
    for (const l of this.gfx.lamps.list) { if (l === this.boomLamp || l === this.gfx.lamps.flash) continue; const far = l.pos.length() < 30 ? 1 - this.gone : 1; l.level = (l.name === 'gauges' ? fl : 1) * dip * far * day; } E[3] = fl * dip * (1 - this.gone) * day; E[1] = dip * (1 - this.gone) * day; E[0] = (1 - 0.65 * this.gone) * (0.12 + 0.88 * day);
    const lk = p.ruptured ? 0 : Math.max(0, (p.Pg - 11.5) / 8); if (Math.abs(lk - this.leakK) > 0.04) { this.leakK = lk; this.steam.setDens(this.leak[0], Math.min(0.9, lk)); this.steam.setDens(this.leak[1], p.psvLifted ? Math.min(0.8, 0.3 + lk) : 0); }
  }
  _torch() { const l = this.gfx.lamps.flash, c = this.gfx.camera; l.power = this.torch && this.state !== 'cine' && this.state !== 'menu' ? GAME.flashlight : 0; if (!l.power) return; const d = new THREE.Vector3(), r = new THREE.Vector3(1, 0, 0).applyQuaternion(c.quaternion); c.getWorldDirection(d); this.td = (this.td ?? d.clone()).lerp(d, 0.35).normalize(); l.pos.copy(c.position).addScaledVector(r, 0.16).add(new THREE.Vector3(0, -0.2, 0)); l.dir.copy(this.td); this.gfx.lamps.basis(l); }
  _sound(dt) { const c = this.gfx.camera, f = new THREE.Vector3(); c.getWorldDirection(f); this.sound.update(dt, { pos: c.position, fwd: f, cover: this.state === 'play' ? this.player.cover() : { c: 0, roof: null }, plant: this.shift.p, rain: U.uRain.value, flareL: this.flare.L, siren: this.shift.evac && this.state !== 'report' && this.gone < 0.5, dawn: this.storm.dawn, fire: this.ball.age >= 0 ? 1 : 0 }); }
  _attract() { const c = CAMS[['6', '1', '11'][Math.floor(this.t / 16) % 3]], k = (this.t % 16) / 16; this._look(V(c.p).add(new THREE.Vector3((k - 0.5) * 0.9, 0, (0.5 - k) * 0.5)), V(c.t), c.fov ?? 62); this.gfx.grade.fade = Math.min(1, k * 14, (1 - k) * 14); }
  _look(p, t, fov) { const c = this.gfx.camera; c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(t); if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); } }

  // ------------------------------------------------------------ endings
  playEnding(kind) {
    this.end = kind; const s = this.shift; if (!s.outcome) s.outcome = null; this.endT = s.p.t; const shots = SHOTS[kind].map((x) => ({ ...x })); this.state = 'cine'; this.player.enabled = false; this.hud.root.dataset.cine = kind; this.hud.setPrompt(null); this.hud.setTask(null); this.hud.setEdge(false); this.radioOn = false; this.hud.showRadio(null); this.torch = false; this.hud.skip.hidden = false; this.hud.skip.textContent = 'Space to skip';
    const total = shots.reduce((a, x) => a + x.d, 0); this.cine = { shots, i: -1, t: 0, total, el: 0, k: 0, t0: this.t, sim: kind !== 'restored' }; if (kind === 'loss') { this.dist = Math.hypot(this.player.pos.x, this.player.pos.z); s.note('action', this.muster ? 'The field operator was at the muster gate, unhurt.' : `The field operator was ${Math.round(this.dist)} m from the reactor, still short of the muster gate.`); this.black = 1.1; }
    if (kind === 'shutdown') { this.storm.enabled = false; s.speed = 1; } if (kind === 'restored') { this.storm.enabled = false; }
  }
  _cine(dt) {
    const c = this.cine; if (this.black > 0) { this.black -= dt; this.gfx.grade.fade = 0; if (this.black > 0) return; if (this.ball.age < 0 && this.end === 'loss') { this.gone = 1; } }
    c.el += dt; c.t -= dt; c.k = Math.min(1, c.el / c.total);
    if (c.t <= 0) { c.i++; const x = c.shots[c.i]; if (!x) { this.finish(); return; } c.t = x.d; c.cur = x; if (x.strike) this.storm.strike(x.strike); if (x.boom) { this.ball.start(); this.sound.boom(0.25); this.gone = 1; } }
    const x = c.cur, k = 1 - c.t / x.d, e = x.linear ? k : ease(k); this._look(V(x.p).lerp(V(x.p2 ?? x.p), e), V(x.t).lerp(V(x.t2 ?? x.t), e), x.fov ?? 55); if (x.at && !x.done && k > x.at) { x.done = true; this.storm.strike(x.strikeAt); }
    const el = x.d - c.t; this.gfx.grade.fade = Math.min(1, el / (x.fin ?? 0.5), c.t / (x.fout ?? 0.5)); const b = this.ball.age; if (b >= 0 && b < 3) { const a = 0.006 * Math.exp(-b * 1.6) * Math.min(1, b * 8); this.gfx.camera.rotation.x += (Math.random() - 0.5) * a; this.gfx.camera.rotation.y += (Math.random() - 0.5) * a; }
  }
  skipCine() { this.black = 0; this.finish(); }
  finish() {
    const s = this.shift, p = s.p; this.state = 'report'; this.hud.skip.hidden = true; this.hud.cap.className = ''; this.line = []; const kind = this.end; s.outcome = kind; document.exitPointerLock?.();
    // carry the plant forward to a settled state so the trend shows how it ended
    const until = p.t + (kind === 'loss' ? 420 : 3600), stop = () => kind === 'shutdown' ? p.T < 80 && p.Pg < 1.4 : kind === 'restored' ? p.T < 83 && p.t > this.endT + 1200 : false; if (kind === 'restored' && p.manual === null && s.cause === 'valve') p.feedOn = false; while (p.t < until && !stop()) { p.step(PROC.dt); if (p.t >= s.nextTrend) s._sample(); }
    let n = 0; const keep = s.log.filter((e, i, a) => e.kind !== 'read' || a.findLastIndex((q) => q.kind === 'read' && q.text.split(':')[0] === e.text.split(':')[0]) === i || i < 14).filter((e, i, a) => !(/^Started opening the bypass/.test(e.text) && a.some((q) => /^Opened the bypass/.test(q.text) && q.t >= e.t && q.t - e.t < 400))); const timeline = keep.map((e) => ({ ...e })).sort((a, b) => a.t - b.t); for (const e of timeline) if (e.kind === 'action' && n < 9) e.n = ++n;
    const root = document.createElement('div'); root.id = 'report'; this.hud.root.append(root); renderReport(root, s, { endT: this.endT, timeline, marks: timeline.filter((e) => e.n).map((e) => ({ t: e.t, n: e.n })), operator: kind !== 'loss' ? 'Unhurt' : this.muster ? 'Unhurt, at the muster gate' : `${Math.round(this.dist)} m from the reactor`, again: () => { root.remove(); this.gfx.camera.updateMatrixWorld(); this.newShift(); this.envKey = null; this.begin(); } }); this.sound.hornOn = 0; this.gfx.grade.fade = 1;
  }
  // jump straight to a process state or an ending (URL parameters)
  jump() { const P = this.P, s = this.shift, st = P.get('state'); if (P.has('T')) s.jump({ T: +P.get('T') }); if (st === 'esd') { s.pressESD('HS-200B'); this.esdT = 3; for (let i = 0; i < 60; i++) s.p.step(0.5); s.evSeen = 0; this.flare.L = 30; } if (st === 'flare') { s.pressESD('HS-200B'); this.esdT = 9; for (let i = 0; i < 50; i++) s.p.step(0.5); this.flare.L = flameLength(s.p.flare); this.playEnding('shutdown'); } if (st === 'psv') { let i = 0; while (!s.p.psvLifted && i++ < 40000) s.p.step(0.5); } if (st === 'loss') { let i = 0; while (!s.p.ruptured && i++ < 40000) s.p.step(0.5); this.playEnding('loss'); } if (st === 'dawn') { s.outcome = 'restored'; s.p.pumpA.run = true; s.p.setBypass(1); this.playEnding('restored'); } if (P.has('dawn')) this.storm.dawn = +P.get('dawn'); }
}
