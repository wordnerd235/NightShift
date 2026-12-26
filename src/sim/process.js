// Reactor R-201, jacket cooling, BPCS loop, SIS and relief. Pure JavaScript: used by the game and by the tests.
import { PROC as C, SAFETY as Z, CW, CAUSES, OUTCOME, FLARE } from '../config.js';

const R = 8.314, K0 = 273.15, T82 = 82 + K0;
const arr = (E, T, Tr) => Math.exp((E / R) * (1 / Tr - 1 / (T + K0)));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const toward = (x, y, d) => (x < y ? Math.min(y, x + d) : Math.max(y, x - d));

export const vapourPressure = (T) => C.pvap_82 * arr(C.hvapMolar, T, T82);      // bara
export const reactionRate = (T) => C.k1_82 * arr(C.E1, T, T82);                 // 1/s
export const decompKW = (T, left) => C.Qd_118 * arr(C.E2, T, 118 + K0) * left;  // kW
// heat-transfer conductance against the cooling-water inlet, kW/K, for a flow in m3/h
export function coolingUA(flow) { const wcp = (flow / 3.6) * 4.18, ua = 1 / (1 / C.uaWall + 1 / (C.uaFilm * Math.pow(Math.max(flow, 0.01) / C.cwFlowDesign, 0.8))); return wcp * (1 - Math.exp(-ua / wcp)); }

export class Plant {
  constructor(cause = 'valve', { tshhBypassed = Z.tshhBypassed } = {}) {
    this.cause = cause; this.tshhBypassed = tshhBypassed; const c = CAUSES[cause];
    this.t = 0; this.T = c.preT; this.B = C.feedRate / reactionRate(82) * 0.97; this.fed = 0; this.D = 1; this.pad = C.padBar; this.gas = 0; this.Tj = 34;
    // cooling water
    this.valve = 0.62; this.tvOut = 62; this.integral = 62; this.bypass = 0; this.manual = null;
    this.pumpA = { run: true, tripped: false, timer: 0 }; this.pumpB = { run: false, discharge: 0 };
    this.stuck = false; this.w = 0; this.feedOn = true; this.feedValve = 1;
    if (cause === 'valve') { this.stuck = true; this.valve = c.stuckAt; this.tvOut = 78; this.integral = 70; }
    if (cause === 'pump') { this.pumpA.run = false; this.pumpA.tripped = true; this.tvOut = 78; this.valve = 0.78; this.integral = 70; }
    if (cause === 'transmitter') { this.w = c.wStart; this.valve = 0.22; this.tvOut = 22; this.integral = 26; }
    // protection
    this.esd = false; this.esdBy = null; this.xv210 = 1; this.xv250 = 0; this.vote = { p: 0, t: 0 }; this.psv = 0; this.psvLifted = false; this.ruptured = false;
    this.flow = 0; this.Qgen = 0; this.Qrem = 0; this.Qvent = 0; this.flare = 0; this.blow = 0; this.dTdt = 0; this.peakT = this.T; this.P = 0; this.events = []; this._derived();
  }
  log(id, extra) { this.events.push({ t: this.t, id, ...extra }); }
  clone() { const p = Object.create(Plant.prototype); Object.assign(p, this); p.pumpA = { ...this.pumpA }; p.pumpB = { ...this.pumpB }; p.vote = { ...this.vote }; p.events = []; return p; }

  // ---- what instruments show
  get boardT() { const head = 24; return this.cause === 'transmitter' ? this.T * (1 - this.w) + head * this.w : this.T; } // TT-201: water in the head shunts the thermocouple
  get Pg() { return this.P - 1.013; }
  get pumpHeadNow() { return this.pumpA.run || (this.pumpB.run) ? CW.pumpHead : 0; }
  _derived() {
    this.P = vapourPressure(this.T) + this.pad * (this.T + K0) / T82 + this.gas;
    const kv = CW.kvValve * (Math.pow(CW.rangeability, this.valve) - 1) / (CW.rangeability - 1), kb = CW.kvBypass * Math.pow(this.bypass, 1.1), kp = kv + kb;
    const delivers = this.pumpA.run ? 1 : this.pumpB.run ? this.pumpB.discharge : 0;
    if (delivers > 0.02 && kp > 0.001) { const res = CW.headDroop + 1 / CW.kFixed ** 2 + 1 / kp ** 2 + (this.pumpA.run ? 0 : (1 / (CW.kFixed * 2.2 * delivers)) ** 2); this.flow = Math.max(C.cwResidual, Math.sqrt(CW.pumpHead / res)); } else this.flow = C.cwResidual;
    const drop = CW.headDroop * this.flow ** 2; this.pgA = this.pumpA.run ? CW.pumpHead - drop + CW.suction : this.pumpB.run && this.pumpB.discharge > 0.1 ? CW.suction : CW.suction * 0.6; this.pgB = this.pumpB.run ? CW.pumpHead - (this.pumpA.run ? 0 : drop) + CW.suction : CW.suction * 0.6;
  }

  step(dt = C.dt) {
    this.t += dt; const c = CAUSES[this.cause];
    if (this.ruptured) { this.flare *= Math.exp(-dt / 60); this.T = Math.max(60, this.T - 0.05 * dt); this.gas *= Math.exp(-dt / 20); this.P = 1.013 + (this.P - 1.013) * Math.exp(-dt / 12); return; }
    if (this.cause === 'transmitter') this.w = Math.min(c.wEnd, this.w + (c.wEnd - c.wStart) * dt / c.wTime);
    // BPCS temperature loop. Direct acting: hotter means more cooling water
    const pv = this.boardT, err = pv - Z.tSet, k = Z.tic; let out;
    if (this.manual !== null) { out = this.manual; this.integral = out; } else { this.integral = clamp(this.integral + k.kc * err * dt / k.ti, k.outMin, 100); out = clamp(this.integral + k.kc * err, k.outMin, 100); }
    if (this.esd) out = 100; // the trip vents the actuator: TV-201 fails open
    this.tvOut = out; if (!this.stuck) this.valve = toward(this.valve, out / 100, dt / CW.valveStroke);
    if (this.pumpA.run && this.pumpA.restarted) { this.pumpA.timer += dt; if (this.pumpA.timer > CW.restartTrip) { this.pumpA.run = false; this.pumpA.tripped = true; this.pumpA.restarted = false; this.log('pumpA-retrip'); } }
    // reagent feed: BPCS valve, then the SIS valve
    this.feedValve = toward(this.feedValve, this.feedOn ? 1 : 0, dt / 10); this.xv210 = toward(this.xv210, this.esd ? 0 : 1, dt / Z.xvStroke); this.xv250 = toward(this.xv250, this.esd ? 1 : 0, dt / Z.xvStroke);
    const F = this.fed < C.feedTotal ? C.feedRate * Math.min(this.feedValve, this.xv210) : 0; this.fed += F * dt;
    // kinetics
    const r1 = reactionRate(this.T) * this.B; this.B = Math.max(0, this.B + (F - r1) * dt); const q1 = r1 * C.dHr, q2 = decompKW(this.T, this.D); this.D = Math.max(0, this.D - q2 * dt / C.dEnergy);
    this.gas += q2 * C.gasPerKJ * dt;
    // cooling
    this._derived(); const ua = coolingUA(this.flow); this.Qrem = ua * (this.T - C.cwTemp); this.Tj += ((C.cwTemp + this.Qrem / ((this.flow / 3.6) * 4.18 + 0.4)) - this.Tj) * Math.min(1, dt / C.jacketTau);
    // vent and relief. Boiling solvent carries the heat away
    if (this.Pg > Z.psvSet && !this.psvLifted) { this.psvLifted = true; this.log('psv-lift'); }
    this.psv = this.psvLifted ? clamp((this.Pg - Z.psvSet * 0.9) / (Z.psvFull - Z.psvSet * 0.9), 0, 1) : 0;
    const tp = C.twoPhase, swell = clamp((q2 - tp.startKW) / (tp.fullKW - tp.startKW), 0, 1), cap = 1 - swell * (1 - tp.factor);
    const drive = this.P > C.backPressure ? this.P * Math.sqrt(1 - Math.min(1, C.backPressure / this.P) ** 2) : 0; const W = (C.ventK * this.xv250 + C.psvK * this.psv) * drive * cap; const pv0 = vapourPressure(this.T), y = clamp(pv0 / this.P, 0, 1); this.Qvent = W * y * C.hvap; if (this.esd) this.blow = this.blow === 0 ? FLARE.blowdown : this.blow * Math.exp(-dt / FLARE.blowdownTau); this.flare = W + this.blow * this.xv250;
    if (W > 0) { const strip = Math.exp(-W * dt / 38); this.pad *= strip; this.gas *= strip; }
    if (this.P < C.backPressure) this.pad += (C.backPressure - this.P) * 0.5; // nitrogen make-up holds a slight positive pressure
    // energy balance
    const qf = F * C.feedCp * (this.T - C.feedTemp); this.Qgen = q1 + q2 + C.agitatorKW; this.dTdt = (this.Qgen - this.Qrem - this.Qvent - qf) / C.heatCapacity; this.T += this.dTdt * dt; if (this.T > this.peakT) this.peakT = this.T; this.q1 = q1; this.q2 = q2;
    this._derived();
    // SIS: independent of everything above
    this.vote.p = this.Pg >= Z.pshh ? this.vote.p + dt : 0; this.vote.t = this.T >= Z.tshh && !this.tshhBypassed ? this.vote.t + dt : 0;
    if (!this.esd && this.vote.p >= Z.sisVoteDelay) this.trip('PSHH-203'); if (!this.esd && this.vote.t >= Z.sisVoteDelay) this.trip('TSHH-202');
    if (this.Pg >= Z.ruptureBarg) { this.ruptured = true; this.log('rupture'); }
  }
  trip(by) { if (this.esd) return; this.esd = true; this.esdBy = by; this.feedOn = false; this.log('esd', { by }); }

  // ---- field and board actions
  setBypass(x) { this.bypass = clamp(x, 0, 1); }
  setPumpBDischarge(x) { this.pumpB.discharge = clamp(x, 0, 1); }
  startPumpB() { this.pumpB.run = true; this.log('pumpB-start'); }
  stopPumpB() { this.pumpB.run = false; }
  startPumpA() { if (this.cause === 'pump') { this.pumpA.run = true; this.pumpA.tripped = false; this.pumpA.restarted = true; this.pumpA.timer = 0; } else this.pumpA.run = true; this.log('pumpA-start'); }
  boardManual(out) { this.manual = out; this.log('tic-manual', { out }); }
  stopFeed() { if (this.feedOn) { this.feedOn = false; this.log('feed-stop'); } }

  // ---- point of no return, found by running a copy forward with the action applied now. h = PROC.dt reproduces the live run exactly
  forecast(action, h = 2) {
    const p = this.clone(); p.tshhBypassed = true;
    if (action === 'cooling') { p.stuck = false; p.manual = 100; p.bypass = 1; p.pumpA = { run: true }; p.feedOn = p.feedOn && this.T < Z.tFeedStop; } else if (action === 'esd') p.trip('forecast');
    const lim = Z.pshh * 0.995; for (let i = 0; i < OUTCOME.forecast; i += h) { p.step(h); if (p.ruptured) return false; if (action !== 'esd' && (p.esd || p.Pg > lim)) return false; if (action === 'esd' && p.psvLifted) return false; if (p.dTdt < -0.0005 && p.T < this.T - 4) return true; }
    return p.T < Z.tshh;
  }
  // cooling is really there: flow above half of design
  get coolingProven() { return this.flow > C.cwFlowDesign * 0.5; }
}
