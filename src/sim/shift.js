// One shift: the plant, the control-room operator, the player's actions, and the outcome.
// No DOM. The game feeds it real seconds and player actions; tests drive it the same way.
import { Plant } from './process.js';
import { PROC, SAFETY as Z, CW, CAUSES, OUTCOME } from '../config.js';
import { C, F } from './lines.js';

const n0 = (x) => String(Math.round(x)), n1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
export const clock = (t) => { const m = PROC.clockStart[0] * 60 + PROC.clockStart[1] + t / 60; return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m) % 60).padStart(2, '0')}`; };
export const pickCause = (r = Math.random()) => Object.keys(CAUSES)[Math.min(2, Math.floor(r * 3))];

export class Shift {
  constructor(cause = pickCause(), opts = {}) {
    this.cause = cause; this.p = new Plant(cause, opts); this.real = 0; this.acc = 0; this.log = []; this.trend = []; this.nextTrend = 0; this.radio = []; this.said = new Set(); this.read = {}; this.outcome = null; this.evac = false; this.fall = 0; this.lostCooling = null; this.lostESD = null; this.fcT = 0; this.evSeen = 0; this.selB = 'OFF'; this.boardFixed = false; this.speed = 1; this.esdSaves = null; this.found = null; this.told = false; this.toldAt = 0; this.toldTV = false; this.close = false;
    this.holding = !!opts.briefing; this._sample(); this._intro(opts.briefing !== 'short');
  }
  note(kind, text) { this.log.push({ t: this.p.t, kind, text }); }
  // line: one string from lines.js, or a list of them spoken one after the other
  say(key, line, delay = 0) { if (key && this.said.has(key)) return false; if (key) this.said.add(key); const parts = [].concat(line); this.radio.push({ at: this.real + delay, parts, text: parts.join(' ') }); return true; }
  // radio lines that are due, in order
  takeRadio() { const due = this.radio.filter((m) => m.at <= this.real); if (due.length) this.radio = this.radio.filter((m) => m.at > this.real); return due.sort((a, b) => a.at - b.at); }

  // The briefing. The process waits while the control room talks (holding), so listening never costs the player the run.
  _intro(full) {
    const B = C.brief, now = B[this.cause];
    const lines = full ? [B.hello, B.reactor, now, B.runaway, B.trip, B.jobs, B.pid, B.start] : [[B.again, now], B.againStart];
    this.brief = lines.map((l) => [].concat(l).join(' ')); lines.forEach((l, k) => this.say('i' + (k + 1), l, 1.5 + k * 0.01));
  }
  endBriefing() { if (!this.holding) return; this.holding = false; this.note('board', 'Control room briefed the field operator.'); }

  // dt in real seconds
  step(dt) {
    this.real += dt; if (this.holding) return; this.acc += dt * PROC.timeScale * this.speed; const p = this.p;
    while (this.acc >= PROC.dt) { this.acc -= PROC.dt; p.step(PROC.dt); if (p.t >= this.nextTrend) this._sample(); if (!p.esd && p.dTdt < 0 && p.coolingProven) this.fall += PROC.dt; else this.fall = 0; }
    while (this.evSeen < p.events.length) this._event(p.events[this.evSeen++]);
    this.fcT -= dt * this.speed; if (this.fcT <= 0) { this.fcT = p.T > 118 ? 0.7 : 3; this._forecast(); }
    if (this.fixedAt === undefined && this.acted && this.p.coolingProven && !this.p.esd) { this.fixedAt = this.p.t; this.note('process', `Cooling water is flowing again at ${n0(this.p.flow)} m\u00b3/h. The reactor is at ${n0(this.p.T)} \u00b0C.`); }
    this._board(); this._judge();
  }
  _sample() { const p = this.p; this.nextTrend = p.t + 15; this.trend.push({ t: p.t, T: p.T, Tb: p.boardT, P: p.Pg, F: p.flow, W: p.flare }); }
  _forecast() {
    const p = this.p; if (p.ruptured) return;
    if (this.lostCooling === null && p.T > 105 && !p.esd && !p.forecast('cooling')) { this.lostCooling = p.t; this.note('process', `At ${n0(p.T)} \u00b0C it is too late for cooling water. Only an emergency shutdown can stop the reaction now.`); if (!this.blindBoard) this.say('pnr', C.pnr, 1); }
    if (this.lostESD === null && p.T > 112 && !p.esd && !p.forecast('esd')) this._lostESD();
  }
  _lostESD() { const p = this.p; this.lostESD = p.t; this.note('process', `At ${n0(p.T)} \u00b0C it is too late for a shutdown. The reaction makes heat faster than venting can remove it.`); }
  get blindBoard() { return this.cause === 'transmitter' && !this.boardFixed; }
  _event(e) {
    const p = this.p, at = `${n0(p.T)} \u00b0C and ${n1(p.Pg)} bar`;
    if (e.id === 'feed-stop' && !this._quietFeed) this.note('board', `The control room stopped feeding reagent B. Their screen showed ${n0(p.boardT)} \u00b0C.`);
    if (e.id === 'pumpA-retrip') { this.note('process', 'Pump P-205A stopped again. Its motor is overloaded.'); this.say(null, C.retrip, 2); }
    if (e.id === 'esd') { this.esdSaves = p.forecast('esd', PROC.dt); if (!this.esdSaves && this.lostESD === null) this._lostESD(); if (e.by !== 'field') { this.note('sis', `The ${e.by === 'PSHH-203' ? 'high-pressure' : 'high-temperature'} trip shut the unit down by itself at ${at}.`); this.say('trip', e.by === 'PSHH-203' ? C.tripP : C.tripT, 0.5); if (!this.esdSaves) this.say('evac', C.evacVent, 11); } }
    if (e.id === 'psv-lift') { this.note('process', `The relief valve PSV-204 opened at ${at}. This is the last line of defence.`); this.say('psv', C.psv, 0.5); if (this.said.has('evac') === false) this.say('evac', C.evacPsv, 3); }
    if (e.id === 'rupture') this.note('process', `The seal on the reactor\u2019s access hatch failed at ${at}, and the contents escaped.`);
  }
  _board() {
    const p = this.p, tb = p.boardT; if (this.outcome) return;
    if (this.evacAt === undefined && this.said.has('evac')) this.evacAt = this.real + (this.radio.find((m) => /vacuate/.test(m.text))?.at ?? this.real) - this.real; if (this.evacAt !== undefined && this.real >= this.evacAt && !this.evac) { this.evac = true; this.note('board', 'The control room ordered everyone out of Unit 200.'); }
    if (p.esd) return;
    if (tb >= Z.tFeedStop && p.feedOn) { this.say('feed', C.feedStop, 0.5); p.stopFeed(); }
    if (tb >= Z.tHigh) this.say('tah', [C.highT(tb), this.cause === 'transmitter' ? C.howMuch : C.valveOpening], 0.5);
    if (this.blindBoard && p.Pg > 3.1) this.say('odd', [C.oddP(p.Pg), C.oddT(tb), C.oddAsk], 0.5);
    if (p.Pg >= Z.pHigh) this.say('pah', this.blindBoard ? [C.highP(p.Pg), C.stillT(tb), C.oneWrong] : C.highP(p.Pg), 0.5);
    if (!this.blindBoard && p.T >= Z.tshh && !p.coolingProven) this.say('110', C.at110, 0.5);
    if (this.said.has('fixed') && p.dTdt < 0 && this.fall > 25) this.say('turn', C.turning, 0.5);
  }
  _judge() {
    const p = this.p; if (this.outcome) return;
    if (p.ruptured) { this.outcome = 'loss'; return; }
    if (p.esd) { if (p.T < OUTCOME.shutdownTemp && p.Pg < OUTCOME.shutdownBarg) { this.outcome = 'shutdown'; this.note('process', `The reactor is safe. The feed is closed, the vent is open, and it is at ${n0(p.T)} \u00b0C and ${n1(p.Pg)} bar.`); } return; }
    if (this.acted && this.fall >= OUTCOME.settleHold && p.T < p.peakT - OUTCOME.settleDrop) { // the operator confirms with one last local reading, or the board does it alone after a while
      this.settledAt ??= this.real; const last = this.read['TG-201']; if (!(last && last.t > this.fixedAt && last.v <= p.peakT - 1) && this.real - this.settledAt < OUTCOME.confirmWait) return; if (!p.forecast('none')) return; this.outcome = 'restored'; this.note('process', `The reactor is under control at ${n0(p.T)} \u00b0C and falling.`); }
  }

  // ------------------------------------------------------------ player actions
  // read a local instrument; returns the text for the round sheet
  readGauge(tag) {
    const p = this.p, G = { 'TG-201': [p.T, '\u00b0C', 0, 'reactor temperature'], 'PG-203': [p.Pg, 'bar', 1, 'reactor pressure'], 'FG-205': [p.flow, 'm\u00b3/h', 0, 'cooling water flow'], 'TG-207': [p.Tj, '\u00b0C', 0, 'cooling water leaving the reactor'], 'PG-205A': [p.pgA, 'bar', 1, 'pressure at pump P-205A'], 'PG-205B': [p.pgB, 'bar', 1, 'pressure at pump P-205B'], 'TV-201': [p.valve * 100, '% open', 0, 'cooling valve position'] }[tag]; if (!G) return null;
    const step = { 'TG-201': 1, 'PG-203': 0.1, 'FG-205': 1, 'TG-207': 1, 'PG-205A': 0.1, 'PG-205B': 0.1, 'TV-201': 5 }[tag]; const v = Math.max(0, Math.round(G[0] / step) * step); const s = `${v.toFixed(G[2])} ${G[1]}`; this.read[tag] = { v, t: this.p.t, s, name: G[3] }; this.note('read', `Read ${tag}, ${G[3]}: ${s}.`); if (tag === 'PG-205A' && p.pgA < 1) this.found ??= 'pump'; return s;
  }
  turnBypass(x) { const was = this.p.bypass; this.p.setBypass(x); if (was < 0.95 && x >= 0.95) { this.acted = true; this.note('action', 'Opened the bypass valve HV-206 fully.'); if (this.p.pumpA.run || this.p.pumpB.run) this.say('fixed', this.cause === 'valve' ? C.bypassStuck : C.bypassOk, 3); } else if (was > 0.05 && x <= 0.05) this.note('action', 'Closed the bypass valve HV-206.'); else if (was <= 0.02 && x > 0.02) this.note('action', 'Started opening the bypass valve HV-206.'); }
  _flowNow() { this.p._derived(); return this.p.flow; }
  turnPumpBDischarge(x) { const was = this.p.pumpB.discharge; this.p.setPumpBDischarge(x); if (was < 0.95 && x >= 0.95) { this.note('action', 'Opened the outlet valve of the spare pump, HV-205B.'); this._pumpBcheck(); } }
  pumpBSelector() { if (this.selB === 'OFF') { this.selB = 'HAND'; this.p.startPumpB(); this.note('action', 'Started the spare pump P-205B by hand.'); this._pumpBcheck(); } else { this.selB = 'OFF'; this.p.stopPumpB(); this.note('action', 'Stopped the spare pump P-205B.'); } return this.selB; }
  _pumpBcheck() { const p = this.p; if (p.pumpB.run && p.pumpB.discharge > 0.9) { this.acted = true; if (this.cause === 'pump') this.say('fixed', C.spareOk, 3); } }
  restartPumpA() { const p = this.p; if (p.pumpA.run) return 'running'; p.startPumpA(); this.note('action', 'Reset pump P-205A and restarted it.'); return 'started'; }
  pressESD(tag) { const p = this.p; if (p.esd) { this.note('action', `Pressed ${tag}. The unit was already shut down.`); return; } this.note('action', `Pressed the emergency shutdown button ${tag} with the reactor at ${n0(p.T)} \u00b0C.`); p.trip('field'); p.esdBy = tag; this._event2(); }
  _event2() { const ok = this.p.forecast('esd', PROC.dt); this.say('esd', ok ? C.esdOk : C.esdLate, 1.5); if (!ok) this.say('evac', C.evacLate, 9); }

  // ------------------------------------------------------------ radio calls the player can make
  options() {
    const p = this.p, o = [{ id: 'board', text: F.board }]; const tg = this.read['TG-201'];
    if (tg && !p.esd) o.push({ id: 'tg', text: F.tg(tg.v) });
    if (this.read['PG-205A'] && !p.esd) o.push({ id: 'pump', text: F.pump(this.read['PG-205A'].v) });
    if (this.read['TV-201'] && !p.esd) o.push({ id: 'tv', text: F.tv(this.read['TV-201'].v) });
    if (p.feedOn && !p.esd) o.push({ id: 'feed', text: F.feed });
    if (!p.esd) o.push({ id: 'open', text: F.open }, { id: 'job', text: F.job });
    return o.slice(0, 7);
  }
  call(id) {
    const p = this.p, tb = p.boardT; const r = (t) => this.say(null, t, 1.4);
    if (id === 'board') { this.read.board = { t: p.t, T: tb, P: p.Pg, out: p.tvOut }; this.note('radio', `Asked what the control room sees: ${n0(tb)} \u00b0C, ${n1(p.Pg)} bar.`); r([C.temp(tb), C.press(p.Pg), C.valveAsk(p.tvOut), this.cause === 'pump' && !this.said.has('fixed') ? C.aRunsStale : C.aRuns]); return; }
    if (id === 'tg') { const v = this.read['TG-201'].v; this.told = true; this.toldAt = this.p.t; this.close = this.blindBoard; this.note('radio', `Told the control room the gauge says ${v} \u00b0C. Their screen says ${n0(tb)} \u00b0C.`); if (this.cause === 'transmitter' && !this.boardFixed) { if (v - tb > 7) { this.boardFixed = true; this.acted = true; this.close = false; this.found = 'transmitter'; this._quietFeed = true; r([C.sayAgain(v), C.iHave(tb), C.sensorLow]); this.say('fixed', C.byHand, 9); this.note('board', 'The control room stopped trusting its sensor, opened the cooling valve fully by hand and stopped the feed.'); p.stopFeed(); p.boardManual(100); } else if (v - tb > 2.5) r([C.copy(v), C.iHave(tb), C.apart]); else r([C.copy(v), C.iHave(tb), C.closeEnough]); } else r([C.copy(v), C.matches]); return; }
    if (id === 'pump') { const v = this.read['PG-205A'].v; this.note('radio', `Told the control room pump P-205A makes ${v} bar.`); r(v < 1 ? C.pumpZero : v > 5.9 ? C.pumpHigh : C.pumpFine); return; }
    if (id === 'tv') { const v = this.read['TV-201'].v; this.note('radio', `Told the control room the cooling valve is ${v} % open. They were asking for ${n0(p.tvOut)} %.`); this.toldTV = true; const stuck = Math.abs(v - p.tvOut) > 25 && !p.manual; if (stuck) this.found ??= 'valve'; r(stuck ? [C.asking(p.tvOut), C.ifOnly(v), C.bypass] : [C.copy(v), C.asking(p.tvOut), C.obeys, ...(this.cause === 'pump' ? [C.whyDry] : [])]); return; }
    if (id === 'feed') { this.note('radio', 'Asked the control room to stop feeding the reactor.'); this._quietFeed = true; p.stopFeed(); r(C.feedOff); return; }
    if (id === 'job') { r(C.job); return; }
    if (id === 'open') { this.note('radio', 'Asked the control room to open the cooling valve fully.'); if (this.blindBoard) r([C.ruinBatch(tb), C.reason]); else r(this.cause === 'transmitter' ? C.isOpen : [C.asking(p.tvOut), C.goLook]); }
  }
  // state jump for review cameras and tests
  jump({ T, esd, ended } = {}) { const p = this.p; if (T) { p.T = T; p.peakT = T; p.B = T > 105 ? 20 : p.B; p._derived(); } if (esd) { p.trip('field'); p.esdBy = 'HS-200B'; for (let i = 0; i < 80; i++) p.step(0.5); } if (ended) this.outcome = ended; }
}
