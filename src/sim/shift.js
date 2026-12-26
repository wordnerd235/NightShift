// One shift: the plant, the control-room operator, the player's actions, and the outcome.
// No DOM. The game feeds it real seconds and player actions; tests drive it the same way.
import { Plant } from './process.js';
import { PROC, SAFETY as Z, CW, CAUSES, OUTCOME } from '../config.js';

const n0 = (x) => String(Math.round(x)), n1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
export const clock = (t) => { const m = PROC.clockStart[0] * 60 + PROC.clockStart[1] + t / 60; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m) % 60).padStart(2, '0')}`; };
export const pickCause = (r = Math.random()) => Object.keys(CAUSES)[Math.min(2, Math.floor(r * 3))];

export class Shift {
  constructor(cause = pickCause(), opts = {}) {
    this.cause = cause; this.p = new Plant(cause, opts); this.real = 0; this.acc = 0; this.log = []; this.trend = []; this.nextTrend = 0; this.radio = []; this.said = new Set(); this.read = {}; this.outcome = null; this.evac = false; this.fall = 0; this.lostCooling = null; this.lostESD = null; this.fcT = 0; this.evSeen = 0; this.selB = 'OFF'; this.boardFixed = false; this.speed = 1; this.esdSaves = null;
    this._sample(); this._intro();
  }
  note(kind, text) { this.log.push({ t: this.p.t, kind, text }); }
  say(key, text, delay = 0) { if (key && this.said.has(key)) return false; if (key) this.said.add(key); this.radio.push({ at: this.real + delay, text }); return true; }
  // radio lines that are due, in order
  takeRadio() { const due = this.radio.filter((m) => m.at <= this.real); if (due.length) this.radio = this.radio.filter((m) => m.at > this.real); return due.sort((a, b) => a.at - b.at); }

  _intro() {
    this.say('i1', 'Control to Unit 200. Two o\u2019clock. You on station?', 2);
    this.say('i2', 'Reminder: TSHH-202 is in override until instruments bring the spare input card. My ESD button is on that same card. Yours are hard-wired and good.', 7);
    this.say('i3', 'So tonight the high-temperature trip is you. One-ten on TG-201 with no cooling, you don\u2019t call me. You push it.', 17);
    if (this.cause === 'transmitter') this.say('i4', 'Quiet batch from here. TI-201 is eighty-one and steady. Do your two o\u2019clock round: temperature, pressure, cooling flow.', 27);
    if (this.cause === 'pump') this.say('i4', 'Lights blinked at 01:56, that last strike. Everything on my screen came back. But TI-201 is eighty-five and creeping. Go put eyes on it.', 27);
    if (this.cause === 'valve') this.say('i4', 'TI-201 is eighty-five and creeping. Controller keeps asking for more water. Go put eyes on the cooling station.', 27);
  }

  // dt in real seconds
  step(dt) {
    this.real += dt; this.acc += dt * PROC.timeScale * this.speed; const p = this.p;
    while (this.acc >= PROC.dt) { this.acc -= PROC.dt; p.step(PROC.dt); if (p.t >= this.nextTrend) this._sample(); if (!p.esd && p.dTdt < 0 && p.coolingProven) this.fall += PROC.dt; else this.fall = 0; }
    while (this.evSeen < p.events.length) this._event(p.events[this.evSeen++]);
    this.fcT -= dt * this.speed; if (this.fcT <= 0) { this.fcT = p.T > 118 ? 0.7 : 3; this._forecast(); }
    if (this.fixedAt === undefined && this.acted && this.p.coolingProven && !this.p.esd) { this.fixedAt = this.p.t; this.note('process', `Jacket cooling flow back at ${n0(this.p.flow)} m\u00b3/h, TG-201 ${n0(this.p.T)} \u00b0C.`); }
    this._board(); this._judge();
  }
  _sample() { const p = this.p; this.nextTrend = p.t + 15; this.trend.push({ t: p.t, T: p.T, Tb: p.boardT, P: p.Pg, F: p.flow, W: p.flare }); }
  _forecast() {
    const p = this.p; if (p.ruptured) return;
    if (this.lostCooling === null && p.T > 105 && !p.esd && !p.forecast('cooling')) { this.lostCooling = p.t; this.note('process', `Point of no return for cooling passed at ${n0(p.T)} \u00b0C. Restoring water can no longer stop the reaction.`); if (!this.blindBoard) this.say('pnr', 'That curve is turning up on me. Water won\u2019t catch it now. Push the ESD.', 1); }
    if (this.lostESD === null && p.T > 112 && !p.esd && !p.forecast('esd')) this._lostESD();
  }
  _lostESD() { const p = this.p; this.lostESD = p.t; this.note('process', `Point of no return for shutdown passed at ${n0(p.T)} \u00b0C. Heat generation now exceeds what the vent can remove.`); }
  get blindBoard() { return this.cause === 'transmitter' && !this.boardFixed; }
  _event(e) {
    const p = this.p, at = `${n0(p.T)} \u00b0C, ${n1(p.Pg)} barg`;
    if (e.id === 'feed-stop' && !this._quietFeed) this.note('board', `Control room stopped reagent B feed (FV-211) at TI-201 ${n0(p.boardT)} \u00b0C.`);
    if (e.id === 'pumpA-retrip') { this.note('process', 'P-205A tripped again on motor overload.'); this.say(null, 'Lost your pump again? Overload doesn\u2019t clear itself. That motor is done. Use the spare.', 2); }
    if (e.id === 'esd') { this.esdSaves = p.forecast('esd', PROC.dt); if (!this.esdSaves && this.lostESD === null) this._lostESD(); if (e.by !== 'field') { this.note('sis', `${e.by} tripped the unit automatically at ${at}. XV-210 shut, XV-250 open.`); this.say('trip', e.by === 'PSHH-203' ? 'High-high pressure! PSHH-203 just tripped the unit. Feed\u2019s blocked in, XV-250 is open to flare.' : 'High-high temperature trip. Unit is shutting down.', 0.5); if (!this.esdSaves) this.say('evac', 'Pressure is coming back up against an open vent. It\u2019s past us. Evacuate, evacuate. West along the road, muster gate, green sign. Leave everything.', 11); } }
    if (e.id === 'psv-lift') { this.note('process', `PSV-204 lifted at ${at}.`); this.say('psv', 'PSV-204 is lifting! Get clear of the unit!', 0.5); if (this.said.has('evac') === false) this.say('evac', 'Evacuate, evacuate. West along the road to the muster gate.', 3); }
    if (e.id === 'rupture') this.note('process', `Loss of containment at the manway gasket: ${at}.`);
  }
  _board() {
    const p = this.p, tb = p.boardT; if (this.outcome) return;
    if (this.evacAt === undefined && this.said.has('evac')) this.evacAt = this.real + (this.radio.find((m) => /vacuate/.test(m.text))?.at ?? this.real) - this.real; if (this.evacAt !== undefined && this.real >= this.evacAt && !this.evac) { this.evac = true; this.note('board', 'Evacuation of Unit 200 ordered.'); }
    if (p.esd) return;
    if (tb >= Z.tFeedStop && p.feedOn) { this.say('feed', 'That\u2019s a hundred on TI-201. I\u2019m stopping the feed. What\u2019s already in there still has to react, so don\u2019t relax.', 0.5); p.stopFeed(); }
    if (tb >= Z.tHigh) this.say('tah', `High temperature alarm, TAH-201, ${n0(tb)} degrees. ${this.cause === 'transmitter' ? '' : 'My output to TV-201 is wide open. '}What flow do you have on FG-205?`, 0.5);
    if (this.blindBoard && p.Pg > 3.1) this.say('odd', `Something\u2019s odd. Pressure is ${n1(p.Pg)} bar and climbing, and TI-201 says ${n0(tb)}. Solvent at ${n0(tb)} doesn\u2019t make that pressure. What does your local thermometer say?`, 0.5);
    if (p.Pg >= Z.pHigh) this.say('pah', `High pressure alarm on R-201, ${n1(p.Pg)} bar.${this.blindBoard ? ' And I still read ' + n0(tb) + ' degrees. One of those is lying.' : ''}`, 0.5);
    if (!this.blindBoard && p.T >= Z.tshh && !p.coolingProven) this.say('110', 'One-ten. That\u2019s your trip point. If you don\u2019t have water moving right now, push the button.', 0.5);
    if (this.said.has('fixed') && p.dTdt < 0 && this.fall > 25) this.say('turn', 'It\u2019s turning over, flow is good. Give me one more TG-201 so I can log it falling.', 0.5);
  }
  _judge() {
    const p = this.p; if (this.outcome) return;
    if (p.ruptured) { this.outcome = 'loss'; return; }
    if (p.esd) { if (p.T < OUTCOME.shutdownTemp && p.Pg < OUTCOME.shutdownBarg) { this.outcome = 'shutdown'; this.note('process', `Unit depressured and cooling: ${n0(p.T)} \u00b0C, ${n1(p.Pg)} barg.`); } return; }
    if (this.acted && this.fall >= OUTCOME.settleHold && p.T < p.peakT - OUTCOME.settleDrop) { // the operator confirms with one last local reading, or the board does it alone after a while
      this.settledAt ??= this.real; const last = this.read['TG-201']; if (!(last && last.t > this.fixedAt && last.v <= p.peakT - 1) && this.real - this.settledAt < OUTCOME.confirmWait) return; if (!p.forecast('none')) return; this.outcome = 'restored'; this.note('process', `Reactor under control: ${n0(p.T)} \u00b0C and falling, cooling flow ${n0(p.flow)} m\u00b3/h.`); }
  }

  // ------------------------------------------------------------ player actions
  // read a local instrument; returns the text for the round sheet
  readGauge(tag) {
    const p = this.p, G = { 'TG-201': [p.T, '\u00b0C', 0, 'Reactor temperature (local)'], 'PG-203': [p.Pg, 'barg', 1, 'Reactor pressure'], 'FG-205': [p.flow, 'm\u00b3/h', 0, 'Jacket cooling flow'], 'TG-207': [p.Tj, '\u00b0C', 0, 'Jacket return'], 'PG-205A': [p.pgA, 'barg', 1, 'P-205A discharge'], 'PG-205B': [p.pgB, 'barg', 1, 'P-205B discharge'], 'TV-201': [p.valve * 100, '% open', 0, 'TV-201 stem position'] }[tag]; if (!G) return null;
    const step = { 'TG-201': 1, 'PG-203': 0.1, 'FG-205': 1, 'TG-207': 1, 'PG-205A': 0.1, 'PG-205B': 0.1, 'TV-201': 5 }[tag]; const v = Math.max(0, Math.round(G[0] / step) * step); const s = `${v.toFixed(G[2])} ${G[1]}`; this.read[tag] = { v, t: this.p.t, s, name: G[3] }; this.note('read', `Read ${tag}: ${s}.`); return s;
  }
  turnBypass(x) { const was = this.p.bypass; this.p.setBypass(x); if (was < 0.95 && x >= 0.95) { this.acted = true; this.note('action', `HV-206 bypass fully open. FG-205 at ${n0(this._flowNow())} m\u00b3/h.`); if (this.p.pumpA.run || this.p.pumpB.run) this.say('fixed', this.cause === 'valve' ? 'I see jacket return moving. Good call on the bypass. TV-201 must be hung up.' : 'Jacket return is moving. Whatever you did, keep it.', 3); } else if (was > 0.05 && x <= 0.05) this.note('action', 'HV-206 bypass closed.'); else if (was <= 0.02 && x > 0.02) this.note('action', 'Began opening HV-206, TV-201 bypass.'); }
  _flowNow() { this.p._derived(); return this.p.flow; }
  turnPumpBDischarge(x) { const was = this.p.pumpB.discharge; this.p.setPumpBDischarge(x); if (was < 0.95 && x >= 0.95) { this.note('action', 'P-205B discharge valve fully open.'); this._pumpBcheck(); } }
  pumpBSelector() { if (this.selB === 'OFF') { this.selB = 'HAND'; this.p.startPumpB(); this.note('action', 'P-205B selector OFF to HAND. Pump started.'); this._pumpBcheck(); } else { this.selB = 'OFF'; this.p.stopPumpB(); this.note('action', 'P-205B selector to OFF. Pump stopped.'); } return this.selB; }
  _pumpBcheck() { const p = this.p; if (p.pumpB.run && p.pumpB.discharge > 0.9) { this.acted = true; if (this.cause === 'pump') this.say('fixed', 'That did it, jacket return is moving. My screen still says P-205A is running. Stale since the power dip. I should have caught that.', 3); } }
  restartPumpA() { const p = this.p; if (p.pumpA.run) return 'running'; p.startPumpA(); this.note('action', 'Reset overload and restarted P-205A.'); return 'started'; }
  pressESD(tag) { const p = this.p; if (p.esd) { this.note('action', `Pressed ${tag}. Unit already tripped.`); return; } this.note('action', `Pressed ${tag}, emergency shutdown, at TG-201 ${n0(p.T)} \u00b0C.`); p.trip('field'); p.esdBy = tag; this._event2(); }
  _event2() { const ok = this.p.forecast('esd', PROC.dt); this.say('esd', ok ? 'ESD confirmed. XV-210 shut, XV-250 open to flare. Look up, it\u2019s going to get bright.' : 'ESD confirmed, XV-250 is open... pressure isn\u2019t dropping. We\u2019re late on this.', 1.5); if (!ok) this.say('evac', 'It\u2019s not holding. Evacuate, evacuate. West along the road, muster gate, green sign.', 9); }

  // ------------------------------------------------------------ radio calls the player can make
  options() {
    const p = this.p, o = [{ id: 'board', text: 'Read me your board.' }]; const tg = this.read['TG-201'];
    if (tg && !p.esd) o.push({ id: 'tg', text: `TG-201 reads ${tg.v} degrees out here.` });
    if (this.read['PG-205A'] && !p.esd) o.push({ id: 'pump', text: `P-205A discharge is ${this.read['PG-205A'].v} bar.` });
    if (this.read['TV-201'] && !p.esd) o.push({ id: 'tv', text: `TV-201 stem shows ${this.read['TV-201'].v} percent.` });
    if (p.feedOn && !p.esd) o.push({ id: 'feed', text: 'Stop the reagent feed.' });
    if (!p.esd) o.push({ id: 'open', text: 'Open TV-201 all the way.' });
    return o.slice(0, 6);
  }
  call(id) {
    const p = this.p, tb = p.boardT; const r = (t) => this.say(null, t, 1.4);
    if (id === 'board') { this.read.board = { t: p.t, T: tb, P: p.Pg, out: p.tvOut }; this.note('radio', `Asked for board readings: TI-201 ${n0(tb)} \u00b0C, PI-203 ${n1(p.Pg)} barg, TIC-201 output ${n0(p.tvOut)} %.`); r(`TI-201, ${n0(tb)} degrees. Reactor pressure ${n1(p.Pg)}. TIC-201 output to TV-201, ${n0(p.tvOut)} percent${this.p.manual !== null ? ', in manual' : ''}. P-205A shows running${this.cause === 'pump' && !this.said.has('fixed') ? ', status from 01:56' : ''}.`); return; }
    if (id === 'tg') { const v = this.read['TG-201'].v; this.note('radio', `Reported TG-201 at ${v} \u00b0C. Board has ${n0(tb)} \u00b0C.`); if (this.cause === 'transmitter' && !this.boardFixed) { if (v - tb > 7) { this.boardFixed = true; this.acted = true; this._quietFeed = true; r(`Say again, ${v}? I have ${n0(tb)}. Your gauge has its own thermowell and the pressure agrees with you. TT-201 is lying to me, and the controller has been shutting the water off because of it.`); this.say('fixed', 'TIC-201 to manual. TV-201 going to one hundred percent. Feed is stopped. Watch FG-205 for me.', 9); this.note('board', 'Control room declared TT-201 failed, put TIC-201 in manual, opened TV-201 to 100 %, stopped the feed.'); p.stopFeed(); p.boardManual(100); } else if (v - tb > 2.5) r(`Copy ${v}. I have ${n0(tb)}. A few degrees apart, could be either one. Check it against the pressure and read it to me again in a couple of minutes.`); else r(`Copy ${v}. I have ${n0(tb)}. Close enough.`); } else r(`Copy ${v}, that matches mine. So it\u2019s real, and it\u2019s cooling. Find out why the water isn\u2019t moving.`); return; }
    if (id === 'pump') { const v = this.read['PG-205A'].v; this.note('radio', `Reported PG-205A at ${v} barg.`); r(v < 1 ? 'Zero? I show it running. That status froze at the power dip. Try the spare, P-205B. I can\u2019t start it from here, the selector was left in OFF after the seal job.' : v > 5.9 ? 'That\u2019s near dead-head. The pump is pushing against something shut.' : 'Pump\u2019s healthy, then.'); return; }
    if (id === 'tv') { const v = this.read['TV-201'].v; this.note('radio', `Reported TV-201 stem at ${v} %. Board output ${n0(p.tvOut)} %.`); r(Math.abs(v - p.tvOut) > 25 && !p.manual ? `I\u2019m sending ${n0(p.tvOut)} percent. If it shows ${v}, the valve is stuck. Fail-open can\u2019t help a seized stem. You have a bypass, HV-206.` : `Copy ${v}. I\u2019m sending ${n0(p.tvOut)}. It\u2019s doing what it\u2019s told.`); return; }
    if (id === 'feed') { this.note('radio', 'Asked control room to stop the reagent feed.'); this._quietFeed = true; p.stopFeed(); r('Feed is off, FV-211 shut. That buys time. It doesn\u2019t buy cooling.'); return; }
    if (id === 'open') { this.note('radio', 'Asked control room to open TV-201 fully.'); if (this.blindBoard) r(`At ${n0(tb)} degrees? I\u2019d quench the batch. Give me a reason. What does your local thermometer read?`); else r(this.cause === 'transmitter' ? 'It\u2019s in manual at one hundred already.' : `I\u2019m already sending it ${n0(p.tvOut)} percent. Tell me what the stem says.`); }
  }
  // state jump for review cameras and tests
  jump({ T, esd, ended } = {}) { const p = this.p; if (T) { p.T = T; p.peakT = T; p.B = T > 105 ? 20 : p.B; p._derived(); } if (esd) { p.trip('field'); p.esdBy = 'HS-200B'; for (let i = 0; i < 80; i++) p.step(0.5); } if (ended) this.outcome = ended; }
}
