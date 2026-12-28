// R-201 and everything within about 15 m of it. Reactor centre is the world origin. x east, z south, metres.
import * as THREE from 'three';
import { M, V, rnd, rr, pick } from './kit.js';
import { LIGHT, TAGS } from '../config.js';
import { line, tap } from './lines.js';

export function buildReactor(w) {
  const { k, e, s, reg } = w;
  structure(w); vessel(w); topWorks(w); coolingStation(w); instruments(w); dressing(w);
}

const DECK = 4.6, DECK2 = 8.9;

function structure({ k, e, s }) {
  for (const x of [-5, 5]) for (const z of [-4, 4]) e.column(x, z, 11.6);
  e.column(0, -4, 8.9, { fp: 4.2 });
  // primary and secondary steel
  k.mat(M.struct); const y = DECK - 0.17;
  for (const z of [-4, 4]) k.beam([-5, y, z], [5, y, z], 0.3, 0.16);
  for (const x of [-5, 5]) k.beam([x, y, -4], [x, y, 4], 0.3, 0.16);
  for (const x of [-2.05, 2.05]) k.beam([x, y, -4], [x, y, 4], 0.3, 0.15);
  for (const z of [-2.05, 2.05]) k.beam([-2.05, y, z], [2.05, y, z], 0.3, 0.15);
  for (const x of [-4.1, -3.1, 3.1, 4.1]) k.channel([x, DECK - 0.09, -4], [x, DECK - 0.09, 4], 0.14, 0.06);
  for (const x of [-1, 0, 1]) { k.channel([x, DECK - 0.09, -4], [x, DECK - 0.09, -2.05], 0.14, 0.06); k.channel([x, DECK - 0.09, 2.05], [x, DECK - 0.09, 4], 0.14, 0.06); }
  // connection plates with bolts at the columns
  for (const x of [-5, 5]) for (const z of [-4, 4]) { k.mat(M.struct); k.box([x - Math.sign(x) * 0.2, y, z], [0.1, 0.24, 0.02]); k.mat(M.rust); for (const dy of [-0.07, 0, 0.07]) k.bolts([x - Math.sign(x) * 0.22, y + dy, z - Math.sign(z) * 0.015], [0, 0, -Math.sign(z)], 0.0001, 1, 0.014, 0.014); }
  // deck 1
  e.grating(-5.1, -4.1, -1.9, 4.1, DECK, { along: 'z' }); e.grating(1.9, -4.1, 5.1, 4.1, DECK, { along: 'z' }); e.grating(-1.9, -4.1, 1.9, -1.9, DECK); e.grating(-1.9, 1.9, 1.9, 4.1, DECK);
  { // tread-plate infill between the square opening and the round vessel
    k.mat(M.checker); const n = 48, R = 1.69; for (let i = 0; i < n; i++) { const p = [i, i + 1].map((j) => { const t = j / n * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), m = 1.9 / Math.max(Math.abs(c), Math.abs(q)); return [[c * R, DECK - 0.002, q * R], [c * m, DECK - 0.002, q * m]]; }); const uv = [p[0][0], p[1][0], p[1][1], p[0][1]].map((v) => [v[0], v[2]]), dn = (v) => [v[0], v[1] - 0.008, v[2]]; k.quad(p[0][0], p[1][0], p[1][1], p[0][1], uv); k.quad(dn(p[0][1]), dn(p[1][1]), dn(p[1][0]), dn(p[0][0]), [uv[3], uv[2], uv[1], uv[0]]); }
    k.mat(M.rail); k.lathe([0, DECK, 0], [0, 1, 0], [[1.695, 0], [1.695, 0.1], [1.70, 0.1], [1.70, 0]], 40); k.solid(-1.62, DECK, -1.62, 1.62, DECK + 3, 1.62); }
  e.rail([[-5.05, DECK, -1.6], [-5.05, DECK, -4.05], [5.05, DECK, -4.05], [5.05, DECK, 4.05], [-5.05, DECK, 4.05], [-5.05, DECK, -0.2]]);
  // stair on the west side
  e.stair([-5.72, 0, 5.6], [-5.72, DECK, -0.2], 0.92); e.grating(-6.2, -1.6, -5.1, -0.2, DECK, { along: 'z' }); e.rail([[-6.2, DECK, -0.2], [-6.2, DECK, -1.6], [-5.05, DECK, -1.6]]); k.mat(M.struct); k.beam([-6.15, DECK - 0.12, -1.55], [-5, DECK - 0.12, -1.55], 0.2, 0.1); k.beam([-6.15, DECK - 0.12, -0.25], [-5, DECK - 0.12, -0.25], 0.2, 0.1); k.box([-5.72, 0.08, 5.75], [1.2, 0.16, 0.5], 0.02); e.brace([-6.12, DECK - 0.25, -1.5], [-5.1, 3.3, -1.5]);
  // deck 2 (condenser level)
  const y2 = DECK2 - 0.15; k.mat(M.struct); for (const z of [-4, -0.6]) k.beam([-5, y2, z], [5, y2, z], 0.26, 0.14); for (const x of [-5, -2.5, 0, 2.5, 5]) k.beam([x, y2, -4], [x, y2, -0.6], 0.22, 0.12); k.beam([-5, 11.5, -4], [5, 11.5, -4], 0.26, 0.14); k.beam([-5, 11.5, 4], [5, 11.5, 4], 0.26, 0.14); for (const x of [-5, 5]) { k.beam([x, y2, -4], [x, y2, 4], 0.26, 0.14); k.beam([x, 11.5, -4], [x, 11.5, 4], 0.26, 0.14); }
  e.grating(-5.1, -4.1, 5.1, -0.5, DECK2, { floor: false }); e.rail([[-5.05, DECK2, -0.55], [-5.05, DECK2, -4.05], [5.05, DECK2, -4.05], [5.05, DECK2, -0.55], [-5.05, DECK2, -0.55]], { solid: false });
  e.ladder([5.35, 0, -2.4], DECK, DECK2 + 1.1, [1, 0, 0], { ties: [[DECK + 0.02, 0.26], [DECK2 - 0.12, 0.32]] });
  for (const [a, b] of [[[-5, 0.4, -4], [0, 4.2, -4]], [[5, 0.4, -4], [0, 4.2, -4]], [[5, 0.6, 0.4], [5, 4.2, 4]], [[5, 4.9, -4], [5, 8.6, -0.6]], [[-5, 4.9, -4], [-5, 8.6, -0.6]], [[-5, 9.1, -4], [0, 11.4, -4]], [[5, 9.1, -4], [0, 11.4, -4]]]) e.brace(a, b);
  // hoist monorail over the vessel, trolley, chain falls
  k.mat(M.yellow, 0.5); k.beam([-6.6, 11.2, 0.9], [6.6, 11.2, 0.9], 0.3, 0.15); k.mat(M.struct); for (const x of [-5, 5]) k.beam([x, 11.45, 0.9], [x, 11.35, 0.95], 0.1, 0.1); k.beam([-5, 11.5, -0.6], [5, 11.5, -0.6], 0.2, 0.12); k.mat(M.redBright, 0.3); k.box([2.6, 10.92, 0.9], [0.5, 0.3, 0.32], 0.03); k.mat(M.black); k.box([2.6, 10.66, 0.9], [0.3, 0.24, 0.24], 0.03); k.mat(M.galvOld); for (const dx of [-0.06, 0.06]) k.cyl([2.6 + dx, 10.6, 0.9], [2.6 + dx * 0.4, 8.35, 0.9], 0.009, 6); k.mat(M.yellow, 0.4); k.lathe([2.6, 8.12, 0.9], [0, 1, 0], [[0, 0], [0.07, 0.03], [0.08, 0.14], [0.05, 0.24], [0, 0.25]], 14); k.torus([2.6, 8.02, 0.9], [0, 0, 1], 0.06, 0.016, 16, 7); k.mat(M.galvOld); for (const dz of [-0.05, 0.05]) k.cyl([2.74, 10.6, 0.9 + dz], [2.74, 7.0, 0.9 + dz * 0.5], 0.006, 5); // hand chain
  // cable tray and lighting conduit up the frame
  e.tray([-5.0, 9.4, -4.33], [5.0, 9.4, -4.33], 0.35, { cables: 7 }); k.mat(M.galv); for (const x of [-2.5, 0, 2.5]) { k.box([x, 9.06, -4.1], [0.05, 0.62, 0.05]); k.box([x, 9.33, -4.3], [0.05, 0.04, 0.44]); } for (let i = 0; i < 4; i++) e.conduit([[4.84, 0.2, -3.72 + i * 0.04], [4.84, 11.2, -3.72 + i * 0.04]], 0.013);
  // chain across the ladder
  e.sign([5.385, DECK + 1.35, -2.4], [1, 0, 0], s.safety('NOTICE', ['AUTHORIZED', 'PERSONNEL ONLY']), 0.4, 0.28);
}

function vessel({ k, e, s, steam, drips }) {
  const R = 1.6, RC = 1.8, y0 = 1.95, yj = 4.22, y1 = 5.35;
  const head = (r, y, sg, d, n = 9) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI / 2; p.push([Math.cos(t) * r, y + sg * Math.sin(t) * d]); } return p; };
  // insulated jacket
  k.mat(M.clad); k.lathe([0, 0, 0], [0, 1, 0], [...head(RC, y0, -1, 0.88).reverse(), [RC, yj]], 56, { cos: 0.7 });
  k.mat(M.cladOld); k.lathe([0, 0, 0], [0, 1, 0], [[RC, yj], [RC + 0.012, yj], [RC + 0.012, yj + 0.03], [R + 0.03, yj + 0.10], [R, yj + 0.10]], 56);
  for (const y of [y0, 2.72, 3.48, yj - 0.02]) { k.mat(M.ssDark); k.lathe([0, y - 0.012, 0], [0, 1, 0], [[RC, 0], [RC + 0.005, 0.002], [RC + 0.005, 0.022], [RC, 0.024]], 56); k.box([Math.cos(2.1) * (RC + 0.012), y, Math.sin(2.1) * (RC + 0.012)], [0.05, 0.03, 0.05]); }
  // bare stainless shell and top head
  k.mat(M.ss); k.lathe([0, 0, 0], [0, 1, 0], [[R, yj + 0.09], [R, y1 - 0.25]], 56);
  k.mat(M.ssDark); k.lathe([0, y1 - 0.25, 0], [0, 1, 0], [[R, 0], [R + 0.13, 0], [R + 0.13, 0.075], [R, 0.075]], 56); k.lathe([0, y1 - 0.165, 0], [0, 1, 0], [[R, 0], [R + 0.13, 0], [R + 0.13, 0.075], [R, 0.075]], 56); k.mat(M.rust); k.bolts([0, y1 - 0.09, 0], [0, 1, 0], R + 0.085, 44, 0.021, 0.032); k.bolts([0, y1 - 0.25, 0], [0, -1, 0], R + 0.085, 44, 0.021, 0.028);
  k.mat(M.ss); k.lathe([0, 0, 0], [0, 1, 0], [[R, y1 - 0.09], ...head(R, y1 - 0.06, 1, 0.8, 12)], 56, { cos: 0.7 });
  // support lugs on the deck steel
  k.mat(M.struct); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const a = Math.atan2(z, x); k.push([Math.cos(a) * 1.85, 4.36, Math.sin(a) * 1.85], -a); k.box([0.12, 0, 0], [0.5, 0.03, 0.36]); k.box([0.05, 0.16, 0.12], [0.36, 0.3, 0.02]); k.box([0.05, 0.16, -0.12], [0.36, 0.3, 0.02]); k.pop(); }
  // bottom outlet
  k.mat(M.ssDark); k.cyl([0, 1.1, 0], [0, 0.92, 0], 0.09, 18); e.flange([0, 0.90, 0], [0, 1, 0], 0.08); e.valve([0, 0.66, 0], [0, 1, 0], 0.08, { stem: [1, 0, 0], mat: M.castGrey, wheelMat: M.blue }); k.mat(M.ss); k.pipe([[0, 0.42, 0], [0, 0.26, 0], [0, 0.26, -1.4], [0.85, 0.26, -1.4], [0.85, 0.26, -7.65], [0.85, 5.45, -7.65], [0.85, 5.45, line('prod').z], [0.85, line('prod').y, line('prod').z]], 0.08, { seg: 14 }); for (const z of [-3.2, -5.6, -7.2]) e.support(0.85, z, 0.26, 0.08); e.valve([0.85, 1.25, -7.65], [0, 1, 0], 0.075, { stem: [0, 0, 1], mat: M.castGrey }); e.label([0.85, 2.2, -7.65], [0, 1, 0], 0.08, 'PRODUCT', { bg: '#c8901c', fg: '#15161a', dir: 1, len: 0.6 });
  for (const [x, z] of [[1.05, 1.05], [-1.05, 1.05], [1.05, -1.05], [-1.05, -1.05]]) { k.mat(M.conc); k.box([x * 1.2, 0.15, z * 1.2], [0.5, 0.3, 0.5], 0.03); k.mat(M.structOld); k.cyl([x * 1.2, 0.3, z * 1.2], [x * 1.12, 1.75, z * 1.12], 0.085, 16); k.lathe([x * 1.2, 0.3, z * 1.2], [0, 1, 0], [[0.2, 0], [0.2, 0.025], [0, 0.025]], 18); k.bolts([x * 1.2, 0.325, z * 1.2], [0, 1, 0], 0.155, 4, 0.016, 0.03, 0.5); }
  k.post(0, 0, 1.86, 0, 4.5);
  // curbed pit
  k.mat(M.conc); for (const [c, q] of [[[0, 0.06, 2.32], [4.9, 0.12, 0.14]], [[0, 0.06, -2.32], [4.9, 0.12, 0.14]], [[2.38, 0.06, 0], [0.14, 0.12, 4.5]], [[-2.38, 0.06, 0], [0.14, 0.12, 4.5]]]) k.box(c, q, 0.02);
  drips.push([1.2, 1.6, 0.9], [-0.9, 4.2, 1.6], [0.4, 0.55, 0.05]);
  e.sign([-0.62, 3.25, 1.74], [-0.34, 0, 1], s.text(['R-201', 'BATCH REACTOR'], { w: 512, h: 260, bg: '#e9e4d2' }), 0.62, 0.315, { back: false }); e.sign([0.92, 2.95, 1.60], [0.55, 0, 1], s.safety('CAUTION', ['HOT SURFACE', 'DO NOT TOUCH']), 0.36, 0.25);
}

function topWorks({ k, e, s, steam, reg }) {
  const top = 6.06; // crown of the top head
  // agitator drive M-201: mounting nozzle, lantern, gearbox, motor
  k.mat(M.ssDark); k.lathe([0, top - 0.06, 0], [0, 1, 0], [[0.27, 0], [0.27, 0.2], [0.36, 0.2], [0.36, 0.24], [0, 0.24]], 28); k.mat(M.rust).bolts([0, top + 0.18, 0], [0, 1, 0], 0.315, 12, 0.014, 0.022);
  k.mat(M.castGreen); k.lathe([0, top + 0.18, 0], [0, 1, 0], [[0.34, 0], [0.34, 0.03], [0.25, 0.06]], 28); for (let i = 0; i < 4; i++) { const t = i / 4 * Math.PI * 2 + 0.78; k.box([Math.cos(t) * 0.22, top + 0.45, Math.sin(t) * 0.22], [0.09, 0.52, 0.09], 0.01); } k.lathe([0, top + 0.68, 0], [0, 1, 0], [[0.27, 0], [0.31, 0.02], [0.31, 0.42], [0.27, 0.46], [0.2, 0.5]], 28); k.box([0.2, top + 0.9, 0], [0.3, 0.32, 0.36], 0.02); k.mat(M.ss); k.cyl([0, top + 0.2, 0], [0, top + 0.7, 0], 0.045, 14);
  const shaft = reg.part((q) => { q.mat(M.ss); q.lathe([0, 0, 0], [0, 1, 0], [[0.075, 0], [0.075, 0.1], [0.045, 0.1]], 16); for (let i = 0; i < 4; i++) { const t = i / 4 * 6.283; q.box([Math.cos(t) * 0.085, 0.05, Math.sin(t) * 0.085], [0.03, 0.05, 0.03]); } }); shaft.position.set(0, top + 0.42, 0); reg.parts.agitator = shaft;
  k.push([0, top + 1.18, 0], 0, 0, Math.PI / 2); e.motor(k, 0.2, 0.66, M.green); k.pop(); e.tag([0, top + 0.98, 0.315], [0, 0, 1], ['M-201'], 0.24);
  // nozzles on the head: angle, radius, pipe radius
  const noz = (a, rad, r, h = 0.2) => { const x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = 5.29 + 0.8 * Math.sqrt(1 - (rad / 1.6) ** 2); k.mat(M.ss); k.cyl([x, y - 0.12, z], [x, y + h, z], r, 18, undefined, false); e.flange([x, y + h + 0.02, z], [0, 1, 0], r, { mat: M.ssDark }); return [x, y + h + 0.05, z]; };
  // manway with davit
  { const a = 0.75, x = Math.cos(a) * 1.0, z = Math.sin(a) * 1.0, y = 5.29 + 0.8 * Math.sqrt(1 - (1 / 1.6) ** 2); k.mat(M.ss); k.cyl([x, y - 0.25, z], [x, y + 0.2, z], 0.27, 28, undefined, false); k.mat(M.ssDark); k.lathe([x, y + 0.2, z], [0, 1, 0], [[0.27, 0], [0.36, 0], [0.36, 0.045], [0.27, 0.045]], 30); k.lathe([x, y + 0.25, z], [0, 1, 0], [[0.36, 0], [0.36, 0.05], [0.24, 0.055], [0, 0.075]], 30, { cos: 0.95 }); k.mat(M.rust).bolts([x, y + 0.30, z], [0, 1, 0], 0.315, 16, 0.016, 0.03); k.mat(M.yellow); k.pipe([[x + 0.42, y - 0.35, z + 0.12], [x + 0.42, y + 0.85, z + 0.12], [x, y + 0.85, z]], 0.024, { seg: 10, bend: 0.18 }); k.cyl([x, y + 0.85, z], [x, y + 0.32, z], 0.012, 8); }
  // vapour line to condenser
  { const n = noz(-1.9, 0.95, 0.13); k.mat(M.clad); k.pipe([n, [n[0], 8.0, n[2]], [n[0], 8.0, -2.3], [n[0], 9.6, -2.3]], 0.19, { seg: 20, bend: 0.42 }); }
  // PSV-204: inlet, angle body, bonnet, discharge to flare header
  { const n = noz(2.55, 1.05, 0.062, 0.25); const y = n[1]; k.mat(M.redBright); const p = [n[0], y + 0.17, n[2]]; k.lathe([p[0], y, p[2]], [0, 1, 0], [[0.062, 0], [0.11, 0.06], [0.12, 0.17], [0.11, 0.27], [0.13, 0.275], [0.13, 0.30], [0.075, 0.33], [0.068, 0.62], [0.05, 0.66], [0.045, 0.74], [0, 0.76]], 22); k.cyl(p, [p[0] - 0.2, p[1], p[2]], 0.085, 18); e.flange([p[0] - 0.22, p[1], p[2]], [1, 0, 0], 0.085); k.mat(M.rust).bolts([p[0], y + 0.3, p[2]], [0, 1, 0], 0.108, 8, 0.010, 0.016); k.mat(M.pipeGrey); k.pipe([[p[0] - 0.24, p[1], p[2]], [-3.4, p[1], p[2]], [-3.4, line('flare').y, p[2]], [-3.4, line('flare').y, line('flare').z]], 0.11, { seg: 18 }); e.tag([p[0], y + 0.5, p[2] + 0.082], [0, 0, 1], ['PSV-204', 'SET 10.0 BARG'], 0.15); reg.spots.psv = new THREE.Vector3(...p); }
  // XV-250 depressuring valve with piston actuator
  { const n = noz(-2.7, 1.05, 0.085, 0.2); k.mat(M.pipeGrey); const y = 7.05; k.pipe([[n[0], n[1], n[2]], [n[0], y, n[2]], [-2.42, y, n[2]]], 0.085, { seg: 16 }); esdv(k, e, s, reg, [-2.62, y, n[2]], [1, 0, 0], 0.085, 'XV-250'); k.mat(M.pipeGrey); k.pipe([[-2.82, y, n[2]], [-3.85, y, n[2]], [-3.85, line('flare').y, n[2]], [-3.85, line('flare').y, line('flare').z]], 0.085, { seg: 16 }); reg.spots.xv250 = new THREE.Vector3(-2.62, y, n[2]); }
  // reagent B feed: XV-210 then into the vessel
  { const n = noz(-0.55, 1.05, 0.05, 0.16); const y = 6.75; k.mat(M.ss); k.pipe([n, [n[0], y, n[2]], [2.49, y, n[2]]], 0.05, { seg: 14 }); esdv(k, e, s, reg, [2.62, y, n[2]], [1, 0, 0], 0.05, 'XV-210'); k.mat(M.ss); k.pipe([[2.75, y, n[2]], [4.1, y, n[2]], [4.1, y, -7.35], [9.4, y, -7.35], [9.4, y, -3.728], [9.4, 2.0, -3.728]], 0.05, { seg: 14 }); k.mat(M.structOld); for (const x of [5.2, 7.2, 9.0]) { k.box([x, y - 0.07, -7.75], [0.06, 0.05, 0.9]); } e.label([6.4, y, -7.35], [1, 0, 0], 0.05, 'REAGENT B FEED', { bg: '#c8901c', fg: '#15161a', dir: -1, len: 0.6 }); e.label([3.45, y, n[2]], [1, 0, 0], 0.05, 'REAGENT B FEED', { bg: '#c8901c', fg: '#15161a', dir: -1, len: 0.5 }); reg.spots.xv210 = new THREE.Vector3(2.62, y, n[2]); }
  // instrument nozzle PT-203 A/B/C and TT-202 heads
  { const n = noz(1.75, 1.1, 0.03, 0.14); k.mat(M.ss); k.pipe([n, [n[0], n[1] + 0.12, n[2]], [n[0], n[1] + 0.12, 2.1], [n[0], 5.62, 2.1]], 0.012, { seg: 8, bend: 0.05 }); k.mat(M.galv); k.cyl([n[0], DECK, 2.16], [n[0], 5.62, 2.16], 0.024, 9); k.box([n[0], DECK + 0.01, 2.16], [0.16, 0.02, 0.16]); k.box([n[0], 5.62, 2.13], [0.52, 0.05, 0.05]); for (const dx of [-0.18, 0, 0.18]) { k.mat(M.ssDark); k.box([n[0] + dx, 5.69, 2.13], [0.09, 0.1, 0.09], 0.01); k.mat(M.blue); k.lathe([n[0] + dx, 5.80, 2.06], [0, 0, 1], [[0, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.12], [0.055, 0.14], [0, 0.14]], 18); k.cyl([n[0] + dx, 5.72, 2.13], [n[0] + dx, 5.78, 2.13], 0.022, 9); } e.tag([n[0], 5.62, 2.158], [0, 0, 1], ['PT-203 A/B/C'], 0.24); }
  for (let i = 0; i < 3; i++) { const a = 2.02 + i * 0.13, x = Math.cos(a) * 1.35, z = Math.sin(a) * 1.35, y = 5.29 + 0.8 * Math.sqrt(1 - (1.35 / 1.6) ** 2); k.mat(M.ss); k.cyl([x, y - 0.05, z], [x, y + 0.2, z], 0.014, 8); k.mat(M.blue); k.lathe([x, y + 0.2, z], [0, 1, 0], [[0.03, 0], [0.05, 0.03], [0.05, 0.10], [0.055, 0.11], [0.04, 0.13], [0, 0.135]], 16); e.conduit([[x, y + 0.27, z + 0.05], [x, y + 0.27, 1.98], [-0.86 + i * 0.05, y + 0.1, 1.98], [-0.86 + i * 0.05, 5.32, 1.98]], 0.009); }
  k.mat(M.galv); k.box([-0.81, 4.95, 1.93], [0.05, 0.7, 0.04]); e.jbox([-0.81, 5.16, 1.95], [0, 0, 1], 0.24, 0.3, 0.1);
  e.sign([-0.81, 5.19, 2.076], [0, 0, 1], s.text(['TT-202 A/B/C', 'TRIP IN OVERRIDE'], { w: 420, h: 170, bg: '#d8a51b' }), 0.2, 0.083);
  // condenser on deck 2
  e.drum([-3.2, 10.0, -2.3], 0.48, 5.0, { mat: M.clad }); k.mat(M.conc); for (const x of [-2.2, 1.0]) k.box([x, 9.2, -2.3], [0.25, 0.6, 0.8], 0.02); e.tag([-0.8, 10.0, -1.8], [0, 0, 1], ['E-208'], 0.4); k.mat(M.pipeGreen); k.pipe([[1.5, 9.6, -2.3], [1.5, 9.17, -2.3], [1.5, 9.17, -4.68], [1.5, line('cws').y, -4.68], [1.5, line('cws').y, line('cws').z]], 0.08); k.pipe([[0.5, 10.4, -2.3], [0.5, 10.95, -2.3], [0.5, 10.95, -4.68], [0.5, 7.05, -4.68], [0.5, 7.05, line('cwr').z], [0.5, line('cwr').y, line('cwr').z]], 0.08); { const n = noz(-2.3, 1.2, 0.04, 0.16); k.mat(M.ss); k.pipe([n, [n[0], 8.35, n[2]], [-2.6, 8.35, n[2]], [-2.6, 8.35, -2.3], [-2.6, 9.56, -2.3]], 0.04, { seg: 12 }); }
  tap({ k, e }, 'n2', 0.24, 0.028, M.pipeGrey, [[null, 7.4, null], [null, 7.4, -1.12], [null, 5.9, -1.12]]); // nitrogen to the head
  { const z = -0.455, y = 8.72; e.jbox([1.0, y, z - 0.07], [0, 0, 1], 0.34, 0.22, 0.12); for (const [x, zz, yy, s] of [[-2.6, -0.33, 7.05, -1], [2.64, -0.429, 6.75, 1]]) e.conduit([[x, yy + 0.35, zz], [x, 8.3, zz], [x, 8.3, z], [x, y, z], [1.0 + s * 0.15, y, z]], 0.010); e.conduit([[1.1, y - 0.06, z], [4.84, y - 0.06, z], [4.84, y - 0.06, -3.68]], 0.012); }
  // deck lights
  const arm = (x, z, dx) => { k.mat(M.galv); k.pipe([[x, DECK, z], [x, 7.95, z], [x + dx, 7.95, z]], 0.024, { seg: 9, bend: 0.2, weld: false }); };
  arm(4.85, 3.9, -0.55); e.lamp([4.3, 7.82, 3.9], [-0.25, -1, -0.2], { kind: 'jar', power: 30, range: 15, outer: 74, inner: 46, name: 'deckSE' }); arm(-4.85, -3.85, 0.55); e.lamp([-4.3, 7.82, -3.85], [0.2, -1, 0.25], { kind: 'jar', power: 24, range: 14, outer: 74, inner: 46, name: 'deckNW' });
  steam.add({ p: [1.45, 5.95, -0.9], v: [0.5, 0.7, -0.4], size: 0.17, dens: 0.42, life: 3.2, n: 16 });
}

// actuated shutdown valve: ball body, bracket, piston actuator, solenoid, limit-switch flag
export function esdv(k, e, s, reg, p, ax, r, tag) {
  k.mat(M.castGrey); k.lathe(p, ax, [[r * 1.0, -r * 1.9 - 0.04], [r * 1.05, -r * 1.2], [r * 1.5, -r * 0.7], [r * 1.5, r * 0.7], [r * 1.05, r * 1.2], [r * 1.0, r * 1.9 + 0.04]], 20); const w = V(ax); e.flange(V(p).addScaledVector(w, r * 1.9 + 0.05), ax, r); e.flange(V(p).addScaledVector(w, -r * 1.9 - 0.05), ax, r);
  const y = p[1] + r * 1.4; k.mat(M.galv); k.box([p[0], y + 0.07, p[2]], [0.12, 0.14, 0.1]); k.mat(M.yellow, 0.3); k.lathe([p[0] - 0.24, y + 0.21, p[2]], [1, 0, 0], [[0, 0], [0.075, 0], [0.085, 0.01], [0.085, 0.15], [0.06, 0.16], [0.06, 0.2], [0.10, 0.21], [0.10, 0.46], [0.08, 0.48], [0, 0.48]], 20); k.mat(M.ssDark); k.box([p[0] + 0.02, y + 0.21, p[2] + 0.12], [0.08, 0.09, 0.07], 0.008);
  const f = reg.part((q) => { q.mat(M.black, 0); q.lathe([0, 0, 0], [0, 1, 0], [[0.035, 0], [0.035, 0.05], [0, 0.055]], 14); q.mat(M.yellow, 0); q.box([0, 0.03, 0], [0.13, 0.022, 0.02]); }, 'detail'); f.position.set(p[0], y + 0.33, p[2]); reg.parts[tag] = f; e.tag([p[0], y + 0.21, p[2] + 0.103], [0, 0, 1], [tag], 0.13);
}

// cooling water control station: block valves, TV-201, FG-205, bypass HV-206
function coolingStation({ k, e, s, reg, steam, drips, act }) {
  const r = 0.084, y = 0.95, z = 2.95, G = M.pipeGreen;
  k.mat(G); k.pipe([[5.6, 3.35, 3.35], [-4.75, 3.35, 3.35], [-4.75, 3.35, z], [-4.75, y, z], [-4.28, y, z]], r, { seg: 18 }); e.label([-1.2, 3.35, 3.35], [1, 0, 0], r, 'COOLING WATER SUPPLY', { dir: -1, face: [0, -0.4, 1], len: 0.8 }); e.label([3.2, 3.35, 3.35], [1, 0, 0], r, 'COOLING WATER SUPPLY', { dir: -1, face: [0, -0.4, 1], len: 0.8 });
  for (const x of [-3.4, -0.4, 2.6]) { k.mat(M.structOld); k.box([x, 3.24, 3.35], [0.05, 0.04, 0.26]); k.cyl([x, 3.26, 3.24], [x, 4.3, 3.24], 0.008, 6); k.cyl([x, 3.26, 3.46], [x, 4.3, 3.46], 0.008, 6); }
  // main run
  e.flange([-4.24, y, z], [1, 0, 0], r); e.valve([-3.98, y, z], [1, 0, 0], r, { mat: M.castGreen, name: 'blockA', flanged: false }); e.flange([-3.70, y, z], [1, 0, 0], r, { mat: G }); k.mat(G); k.lathe([-3.68, y, z], [1, 0, 0], [[r, 0], [r, 0.03], [0.055, 0.14], [0.055, 0.17]], 18);
  controlValve(k, e, s, reg, [-3.33, y, z], 0.055);
  k.mat(G); k.lathe([-3.14, y, z], [1, 0, 0], [[0.055, 0], [0.055, 0.03], [r, 0.14], [r, 0.18]], 18); e.flange([-2.94, y, z], [1, 0, 0], r); e.valve([-2.68, y, z], [1, 0, 0], r, { mat: M.castGreen, name: 'blockB', flanged: false }); e.flange([-2.42, y, z], [1, 0, 0], r, { mat: G }); k.mat(G); k.cyl([-2.40, y, z], [-1.62, y, z], r, 18, undefined, false);
  // FG-205, variable-area flow meter with dial
  e.flange([-1.60, y, z], [1, 0, 0], r); k.mat(M.ssDark); k.cyl([-1.58, y, z], [-1.22, y, z], 0.095, 20); k.box([-1.40, y + 0.05, z + 0.115], [0.24, 0.26, 0.1], 0.015); e.flange([-1.20, y, z], [1, 0, 0], r); e.gauge([-1.40, y + 0.06, z + 0.225], [0, 0, 1], 'FG-205', { min: 0, max: 120, major: 20, minor: 5, unit: 'm\u00b3/h', R: 0.092, stemDir: null, zones: [[0, 35, '#b3261c'], [60, 105, '#2f8a48']] });
  k.mat(G); k.pipe([[-1.18, y, z], [-0.72, y, z], [-0.72, y, 1.45], [-0.66, 1.52, 1.18]], r, { seg: 18 });
  // bypass and HV-206, stem horizontal toward the operator
  const by = 1.72, bz = 2.42; k.mat(G); k.pipe([[-4.52, y, z], [-4.52, by, z], [-4.52, by, bz], [-3.1, by, bz]], 0.068, { seg: 16 }); e.valve([-2.9, by, bz], [1, 0, 0], 0.068, { stem: [0, 0, 1], type: 'globe', mat: M.castGreen, name: 'HV-206', R: 0.19 }); k.mat(G); k.pipe([[-2.7, by, bz], [-1.98, by, bz], [-1.98, by, z], [-1.98, y + 0.05, z]], 0.068, { seg: 16 }); reg.spots.hv206 = new THREE.Vector3(-2.9, by, bz + 0.45);
  e.tag([-2.9, by + 0.20, bz + 0.12], [0, 0, 1], ['HV-206', 'TV-201 BYPASS'], 0.26); k.mat(M.galv); k.box([-2.9, by + 0.12, bz + 0.105], [0.03, 0.2, 0.012]); k.box([-2.9, by + 0.06, bz + 0.05], [0.03, 0.012, 0.12]); e.label([-3.8, by, bz], [1, 0, 0], 0.068, 'CW BYPASS', { dir: 1, len: 0.5 });
  for (const x of [-4.55, -3.33, -2.0]) e.support(x, z, y, r * (x === -3.33 ? 0.9 : 1)); for (const x of [-3.7, -2.2]) { k.mat(M.structOld); k.box([x, 0.82, bz - 0.12], [0.07, 1.6, 0.07]); k.box([x, by - 0.09, bz - 0.04], [0.07, 0.03, 0.22]); k.box([x, 0.012, bz - 0.12], [0.2, 0.02, 0.2]); }
  // drain and vent valves
  for (const [x, yy] of [[-4.52, 0.82], [-2.15, 0.82]]) { k.mat(G); k.cyl([x, y, z], [x, yy - 0.2, z], 0.014, 8); e.valve([x, yy - 0.27, z], [0, 1, 0], 0.014, { stem: [0, 0, 1], mat: M.castGrey, flanged: false }); k.mat(G); k.cyl([x, yy - 0.34, z], [x, 0.04, z], 0.014, 8); }
  k.solid(-4.95, 0, 2.2, -0.55, 2.0, 3.12);
  // return: jacket top nozzle, down past the instruments, back to the header
  k.mat(M.pipeGreen); const a = 0.62, nx = Math.cos(a), nz = Math.sin(a); k.cyl([nx * 1.7, 3.85, nz * 1.7], [nx * 2.0, 3.85, nz * 2.0], r, 18, undefined, false); e.flange([nx * 2.02, 3.85, nz * 2.02], [nx, 0, nz], r); k.mat(G); k.pipe([[nx * 2.05, 3.85, nz * 2.05], [2.75, 3.85, 1.98], [2.75, 1.05, 1.98], [2.75, 1.05, 3.0], [2.75, 3.0, 3.0], [5.6, 3.0, 3.0]], r, { seg: 18 }); e.label([4.1, 3.0, 3.0], [1, 0, 0], r, 'COOLING WATER RETURN', { dir: 1, face: [0, -0.4, 1], len: 0.8 }); e.support(2.75, 2.5, 1.05, r); k.solid(2.62, 0, 1.9, 2.88, 3, 3.1);
  drips.push([-3.33, 0.86, 2.95], [-1.4, 0.82, 2.95]);
  act.push({ id: 'HV-206', obj: 'HV-206', p: [-2.9, by, bz + 0.5], label: 'HV-206 bypass' });
}

function controlValve(k, e, s, reg, p, r) {
  const [x, y, z] = p; k.mat(M.castGreen); k.lathe(p, [1, 0, 0], [[r * 1.1, -0.17], [r * 1.15, -0.09], [r * 1.9, -0.03], [r * 1.9, 0.03], [r * 1.15, 0.09], [r * 1.1, 0.17]], 22); e.flange([x - 0.18, y, z], [1, 0, 0], r); e.flange([x + 0.18, y, z], [1, 0, 0], r);
  k.mat(M.castGreen); k.lathe([x, y, z], [0, 1, 0], [[0.075, 0], [0.075, 0.12], [0.105, 0.125], [0.105, 0.15], [0.055, 0.17], [0.045, 0.24], [0, 0.24]], 22); k.mat(M.rust).bolts([x, y + 0.15, z], [0, 1, 0], 0.085, 8, 0.009, 0.014);
  // yoke, stem, travel scale
  k.mat(M.cast); k.box([x - 0.075, y + 0.40, z], [0.028, 0.36, 0.05], 0.006); k.box([x + 0.075, y + 0.40, z], [0.028, 0.36, 0.05], 0.006); k.lathe([x, y + 0.56, z], [0, 1, 0], [[0.11, 0], [0.11, 0.025], [0, 0.025]], 20); k.mat(M.chrome); k.cyl([x, y + 0.2, z], [x, y + 0.58, z], 0.011, 10);
  const f = '"Arial Narrow",Arial,sans-serif'; const uv = s.cell(150, 420, (g, w, h) => { g.fillStyle = '#e8e4d6'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#111'; g.font = `bold 34px ${f}`; g.textAlign = 'right'; g.textBaseline = 'middle'; for (let i = 0; i <= 10; i++) { const yy = h - 50 - i * 32; g.lineWidth = i % 5 ? 3 : 7; g.beginPath(); g.moveTo(0, yy); g.lineTo(i % 5 ? 30 : 48, yy); g.stroke(); if (i % 5 === 0) g.fillText(String(i * 10), 116, yy); } g.font = `bold 27px ${f}`; g.textAlign = 'center'; g.fillText('OPEN', 86, 18); g.fillText('SHUT', 86, h - 16); });
  e.sign([x + 0.052, y + 0.40, z + 0.030], [0, 0, 1], uv, 0.075, 0.21, { wear: 0.1 });
  const ptr = reg.part((q) => { q.mat(M.redBright, 0); q.box([0, 0, 0], [0.075, 0.007, 0.012]); q.mat(M.chrome); q.lathe([-0.02, -0.014, -0.02], [0, 1, 0], [[0, 0], [0.024, 0], [0.024, 0.028], [0, 0.028]], 14); }, 'detail'); ptr.position.set(x - 0.018 + 0.02, y + 0.40, z + 0.024); reg.parts.tvPointer = ptr; const y0 = y + 0.40 - 0.105 + 0.21 * 50 / 420, dy = 0.21 * 320 / 420; reg.setTV = (f01) => { ptr.position.y = y0 + dy * f01; ptr.updateMatrix(); };
  // diaphragm actuator
  k.mat(M.greyBox, 0.45); k.lathe([x, y + 0.58, z], [0, 1, 0], [[0.05, 0], [0.09, 0.02], [0.17, 0.06], [0.205, 0.10], [0.225, 0.10], [0.225, 0.118], [0.205, 0.118], [0.17, 0.165], [0.08, 0.195], [0.05, 0.20], [0.045, 0.23], [0, 0.235]], 30, { cos: 0.86 }); k.mat(M.rust).bolts([x, y + 0.698, z], [0, 1, 0], 0.214, 14, 0.008, 0.012);
  // positioner with two small gauges and tubing
  k.mat(M.ssDark); k.box([x - 0.16, y + 0.42, z + 0.01], [0.12, 0.15, 0.1], 0.01); for (const dx of [-0.19, -0.13]) { k.mat(M.black); k.lathe([x + dx, y + 0.42, z + 0.06], [0, 0, 1], [[0.021, 0], [0.021, 0.02], [0.018, 0.021]], 14); k.mat(M.white, 0); k.lathe([x + dx, y + 0.42, z + 0.078], [0, 0, 1], [[0.018, 0], [0, 0.0005]], 14); } k.mat(M.brass); k.pipe([[x - 0.16, y + 0.50, z], [x - 0.16, y + 0.86, z], [x, y + 0.86, z], [x, y + 0.80, z]], 0.005, { seg: 6, bend: 0.04, weld: false }); e.conduit([[x - 0.16, y + 0.36, z - 0.02], [x - 0.16, 0.2, z - 0.02], [x - 0.16, 0.2, z - 0.45], [x - 0.16, 0, z - 0.45]], 0.011);
  // instrument air from the rack to the positioner
  tap({ k, e }, 'air', -3.72, 0.02, M.pipeBlue, [[null, 4.22, null], [null, 4.22, z], [null, y + 0.40, z], [x - 0.2, y + 0.40, z]]); k.mat(M.galv); for (const zz of [-4, -2.05, 2.05]) k.box([-3.72, 4.255, zz], [0.12, 0.05, 0.03]);
  e.tag([x, y + 0.72, z + 0.21], [0, 0.35, 1], ['TV-201', 'AIR TO CLOSE / F.O.'], 0.2); reg.spots.tv201 = new THREE.Vector3(x, y + 0.42, z + 0.1);
}

function instruments({ k, e, s, reg, act }) {
  // TG-201 on the vessel, own thermowell
  { const y = 1.62, a = Math.PI / 2 - 0.16, c = Math.cos(a), q = Math.sin(a); k.mat(M.ssDark); k.cyl([c * 1.72, y + 0.02, q * 1.72], [c * 1.97, y + 0.02, q * 1.97], 0.03, 14); k.lathe([c * 1.80, y + 0.02, q * 1.80], [c, 0, q], [[0.075, 0], [0.075, 0.02], [0.03, 0.02]], 18); e.gauge([c * 2.03, y + 0.02, q * 2.03], [c, 0.05, q], 'TG-201', { min: 0, max: 200, major: 20, minor: 5, unit: '\u00b0C', R: 0.10, stemDir: null, zones: [[75, 92, '#2f8a48'], [92, 110, '#d89a18'], [110, 200, '#b3261c']] }); e.tag([c * 1.93, y - 0.19, q * 1.93], [c, 0, q], ['TG-201', 'REACTOR TEMP'], 0.22); k.mat(M.galv); k.box([c * 1.915, y - 0.10, q * 1.915], [0.03, 0.22, 0.012]); reg.spots.tg201 = new THREE.Vector3(c * 2.03, y, q * 2.03); }
  // field gauge board
  { const x = 1.62, z = 2.62, y = 1.52; k.mat(M.galv); for (const dx of [-0.42, 0.42]) k.box([x + dx, 0.95, z - 0.03], [0.05, 1.9, 0.05]); for (const dx of [-0.42, 0.42]) k.box([x + dx, 0.012, z - 0.03], [0.18, 0.02, 0.18]); k.mat(M.greyBox, 0.3); k.box([x, y, z], [1.0, 0.72, 0.02], 0.004); k.box([x, y + 0.37, z + 0.07], [1.06, 0.015, 0.2]);
    e.gauge([x - 0.24, y + 0.06, z + 0.075], [0, 0, 1], 'PG-203', { min: 0, max: 16, major: 2, minor: 0.5, unit: 'barg', R: 0.095, zones: [[0, 2.5, '#2f8a48'], [2.5, 7, '#d89a18'], [7, 16, '#b3261c']] }); e.gauge([x + 0.24, y + 0.06, z + 0.075], [0, 0, 1], 'TG-207', { min: 0, max: 120, major: 20, minor: 5, unit: '\u00b0C', R: 0.095, zones: [[25, 45, '#2f8a48']] });
    e.tag([x - 0.24, y - 0.24, z + 0.012], [0, 0, 1], ['PG-203', 'REACTOR PRESS.'], 0.24); e.tag([x + 0.24, y - 0.24, z + 0.012], [0, 0, 1], ['TG-207', 'JACKET RETURN'], 0.24); k.mat(M.ss); k.pipe([[x - 0.24, y - 0.10, z + 0.045], [x - 0.24, y - 0.33, z + 0.045], [x - 0.24, y - 0.33, z - 0.12], [x - 0.24, 4.45, z - 0.12], [1.0, 4.45, 1.95], [1.0, 4.8, 1.95], [0.80, 4.8, 1.36]], 0.007, { seg: 6, bend: 0.04, weld: false }); k.pipe([[x + 0.24, y - 0.10, z + 0.045], [x + 0.24, y - 0.33, z + 0.045], [x + 0.24, y - 0.33, z - 0.1], [2.75, y - 0.33, z - 0.1], [2.75, y - 0.33, 2.09]], 0.006, { seg: 6, bend: 0.04, weld: false }); k.solid(x - 0.52, 0, z - 0.08, x + 0.52, 2, z + 0.06); reg.spots.board = new THREE.Vector3(x, y, z + 0.1); }
  esdStation({ k, e, s, reg }, [5.0, 1.35, 4.225], [0, 0, 1], 'HS-200B', 0); esdStation({ k, e, s, reg }, [-4.72, DECK + 1.25, 3.72], [0, 0, -1], 'HS-200C', DECK, true);
}

export function esdStation({ k, e, s, reg }, p, n, tag, y0, post) {
  const [rt] = e.basisFace(V(n)); k.push(p); k.X.multiply(new THREE.Matrix4().makeBasis(rt, new THREE.Vector3(0, 1, 0), V(n))); if (post) { k.mat(M.galv); k.box([0, -0.5, -0.03], [0.06, 1.5, 0.05]); }
  k.mat(M.yellow, 0.18); k.box([0, 0, 0.06], [0.2, 0.26, 0.12], 0.012); k.mat(M.black, 0.1); k.lathe([0, -0.01, 0.12], [0, 0, 1], [[0.062, 0], [0.062, 0.012], [0.05, 0.014]], 24); k.pop(); const P = V(p).addScaledVector(V(n), 0.13);
  const btn = reg.part((q) => { q.mat(M.redBright, 0.05, 0.10, 2); q.lathe([0, 0, 0], [0, 0, 1], [[0.018, 0], [0.018, 0.022], [0.044, 0.024], [0.046, 0.036], [0.036, 0.048], [0, 0.053]], 24, { cos: 0.7 }); }, 'detail'); btn.position.copy(P).add(new THREE.Vector3(0, -0.01, 0)); btn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(n)); reg.parts[tag] = btn; btn.userData.home = btn.position.clone(); btn.userData.n = V(n);
  const cov = reg.part((q) => { q.mat(M.redBright, 0.1); for (const [c, d] of [[[0, 0.085, 0.045], [0.17, 0.012, 0.09]], [[0, -0.085, 0.045], [0.17, 0.012, 0.09]], [[-0.085, 0, 0.045], [0.012, 0.17, 0.09]], [[0.085, 0, 0.045], [0.012, 0.17, 0.09]]]) q.box([c[0], c[1] - 0.09, c[2]], d, 0.003); for (const y of [-0.05, 0, 0.05]) q.box([0, y - 0.09, 0.09], [0.17, 0.010, 0.008]); q.box([0, -0.09, 0.09], [0.010, 0.17, 0.008]); }, 'detail'); cov.position.copy(P).add(new THREE.Vector3(0, 0.08, 0)); cov.quaternion.copy(btn.quaternion); cov.userData.base = cov.quaternion.clone(); reg.parts[tag + ':cover'] = cov;
  const up = V(p); e.sign([up.x + n[0] * 0.012, up.y + 0.34, up.z + n[2] * 0.012], n, s.cell(560, 330, (g, w, h) => { g.fillStyle = '#a81510'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0ead8'; g.lineWidth = 9; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#f0ead8'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [t, y, z] of [['EMERGENCY', 80, 82], ['SHUTDOWN', 162, 82], [tag + '  LIFT AND PUSH', 252, 46]]) { s.fit(g, t, w - 80, z); g.fillText(t, w / 2, y); } }), 0.40, 0.236, { wear: 0.15 }); reg.spots[tag] = P.clone(); e.conduit([[p[0], p[1] - 0.14, p[2] + n[2] * 0.06], [p[0], y0, p[2] + n[2] * 0.06]], 0.013);
}

function dressing({ k, e, s, steam, drips, lamps }) {
  // under-deck lamps
  const jar = (p, o) => { k.mat(M.galv); k.cyl([p[0], p[1] + 0.15, p[2]], [p[0], o.top ?? 4.3, p[2]], 0.017, 8); return e.lamp(p, o.dir ?? [0, -1, 0], { kind: 'jar', power: 24, range: 12, outer: 76, inner: 50, ...o }); };
  jar([-2.55, 4.0, 3.98], { name: 'valves', dir: [-0.05, -1, -0.26] }); jar([2.2, 4.0, 3.98], { dir: [0, -1, -0.12], name: 'gauges', power: 17, color: LIGHT.sodiumOld, ch: 3 }); jar([-3.07, 4.0, -2.9], { name: 'back', power: 20, top: 4.46 }); jar([3.13, 4.0, -2.2], { name: 'backE', power: 15, top: 4.46 });
  e.conduit([[-4.88, 4.29, 3.96], [4.88, 4.29, 3.96]], 0.013); e.conduit([[-3.07, 4.27, -2.9], [3.13, 4.27, -2.9], [3.13, 4.27, -2.2]], 0.013);
  // trays and conduits
  e.tray([-4.55, 4.2, -12.0], [-4.55, 4.2, 3.6], 0.4); e.tray([4.5, 4.2, -12.0], [4.5, 4.2, 1.9], 0.3, { cables: 6 }); for (const [x, w, zs] of [[-4.55, 0.4, [-2.05, 0.4, 2.05]], [4.5, 0.3, [-2.05, 0, 1.8]]]) { for (const z of zs) e.hang(x, 4.13, z, w, 4.5); e.hang(x, 4.13, -8.2, w, 5.6); }
  for (let i = 0; i < 5; i++) e.conduit([[-4.78 + i * 0.035, 0.1, -3.70], [-4.78 + i * 0.035, 4.0 - i * 0.03, -3.70], [-4.62 + i * 0.03, 4.0 - i * 0.03, -3.2 + i * 0.2], [-4.62 + i * 0.03, 4.17, -3.2 + i * 0.2]], 0.012);
  e.jbox([-4.76, 1.5, -4.0], [1, 0, 0], 0.42, 0.55, 0.2); e.jbox([-4.78, 1.55, 4.0], [1, 0, 0], 0.26, 0.32, 0.13); e.jbox([4.76, 1.6, -4.0], [-1, 0, 0], 0.5, 0.65, 0.2, M.ssDark); e.jbox([0, 1.5, -3.76], [0, 0, 1], 0.36, 0.46, 0.16); for (let i = 0; i < 4; i++) e.conduit([[4.62 - i * 0.05, 1.95, -3.95], [4.62 - i * 0.05, 3.8, -3.95], [4.62 - i * 0.05, 3.8, -3.4 + i * 0.2], [4.62 - i * 0.05, 4.17, -3.4 + i * 0.2]], 0.011);
  // steam tracing and utility pipes at low level, with trap and plume
  // low-pressure steam: heats the jacket at start-up, isolated and locked for the rest of the batch
  tap({ k, e }, 'steam', -7.4, 0.062, M.cladOld, [[null, 0.42, null], [null, 0.42, -4.9], [3.6, 0.42, -4.9], [3.6, 0.42, -2.9], [3.6, 2.5, -2.9], [3.6, 2.5, -0.55], [1.66, 2.5, -0.55]], { valve: 1.35 }); e.valve([2.75, 2.5, -0.55], [1, 0, 0], 0.062, { stem: [0, 0, -1], mat: M.cast }); e.label([-7.4, 2.3, -7.65], [0, 1, 0], 0.062, 'LP STEAM', { bg: '#b8b2a2', fg: '#17181a', dir: -1, len: 0.5 });
  for (const x of [-6.2, -2.6, 2.6]) { k.mat(M.structOld); k.box([x, 0.17, -4.9], [0.12, 0.34, 0.24]); k.box([x, 0.015, -4.9], [0.24, 0.02, 0.36]); } e.support(-7.4, -6.6, 0.42, 0.062); e.support(3.6, -3.7, 0.42, 0.062);
  e.label([-1.2, 0.42, -4.9], [1, 0, 0], 0.062, 'LP STEAM', { bg: '#b8b2a2', fg: '#17181a', len: 0.45 });
  const trap = (x, z) => { k.mat(M.carbon); k.pipe([[x, 0.42, z], [x, 0.42, z + 0.35], [x, 0.16, z + 0.35], [x + 0.3, 0.16, z + 0.35], [x + 0.3, 0.02, z + 0.35]], 0.014, { seg: 8, bend: 0.05 }); k.mat(M.castGrey); k.lathe([x, 0.24, z + 0.35], [0, 1, 0], [[0.03, 0], [0.05, 0.02], [0.05, 0.09], [0.03, 0.12], [0, 0.12]], 12); steam.add({ p: [x + 0.32, 0.15, z + 0.35], v: [0.9, 0.12, 0.25], size: 0.16, dens: 0.55, life: 3.4, n: 18 }); }; trap(-3.6, -4.9); trap(2.4, -4.9);
  steam.add({ p: [-5.9, 0.05, 5.6], v: [0.05, 0.28, 0], size: 0.34, dens: 0.20, life: 5.5, n: 14 }); steam.add({ p: [3.4, 0.05, 5.6], v: [0.05, 0.3, 0], size: 0.36, dens: 0.22, life: 6, n: 14 });
  // hose station on the SE column
  hoseReel(k, e, s, [5.22, 1.1, 4.0]); tap({ k, e }, 'water', 5.72, 0.028, M.pipeBlue, [[null, 2.72, null], [null, 2.72, 4.0], [null, 1.1, 4.0], [5.52, 1.1, 4.0]]); k.mat(M.structOld); for (const z of [-3.95, 3.7]) k.box([5.46, 2.67, z], [0.6, 0.05, 0.05]); e.label([5.72, 2.72, 0.4], [0, 0, 1], 0.028, 'PLANT WATER', { bg: '#1b4680', dir: 1, face: [1, -0.4, 0], len: 0.4 }); extinguisher(k, e, s, [-5.0, 0, 4.32]); eyewash({ k, e, s }, [6.6, 0, 3.2]);
  // drums, pallet, cones, bucket, toolbox: signs of the day shift
  const drum = (x, z, m, tilt = 0) => { k.push([x, 0, z], rnd() * 6, 0, tilt); k.mat(m, 0.5); k.lathe([0, 0.02, 0], [0, 1, 0], [[0, 0.02], [0.27, 0.02], [0.285, 0], [0.285, 0.02], [0.28, 0.03], [0.28, 0.28], [0.292, 0.30], [0.28, 0.32], [0.28, 0.58], [0.292, 0.60], [0.28, 0.62], [0.28, 0.86], [0.285, 0.87], [0.285, 0.89], [0.27, 0.88], [0, 0.875]], 30, { cos: 0.86 }); k.mat(M.rust); k.lathe([0.17, 0.895, 0], [0, 1, 0], [[0.032, 0], [0.032, 0.014], [0, 0.014]], 10); k.pop(); k.post(x, z, 0.3, 0, 0.9); };
  // spill station: two waste drums on a bunded pallet, absorbent on the next one, and the sign that says so
  k.mat(M.yellow, 0.35); k.box([7.35, 0.11, -2.45], [1.35, 0.2, 0.78], 0.02); k.mat(M.black); k.box([7.35, 0.212, -2.45], [1.22, 0.012, 0.66]); k.solid(6.65, 0, -2.85, 8.05, 1.1, -2.05); k.push([0, 0.2, 0]); drum(7.02, -2.45, M.blue); drum(7.68, -2.45, M.blue); k.pop();
  k.mat(M.galv); k.box([8.32, 0.95, -1.6], [0.06, 1.9, 0.06]); k.box([8.32, 0.012, -1.6], [0.2, 0.02, 0.2]); e.sign([8.285, 1.62, -1.6], [-1, 0, 0], s.safety('NOTICE', ['SPILL KIT', 'WASTE DRUMS ONLY']), 0.42, 0.295); k.post(8.32, -1.6, 0.06, 0, 1.9);
  { k.push([7.55, 0, -0.75], 0.12); k.mat(M.structOld); k.tint([0.22, 0.15, 0.08]); for (let i = 0; i < 7; i++) k.box([-0.54 + i * 0.18, 0.125, 0], [0.11, 0.02, 1.0]); for (const z of [-0.45, 0, 0.45]) k.box([0, 0.06, z], [1.2, 0.09, 0.09]); k.mat(M.white, 0.3); k.tint([0.55, 0.53, 0.47]); for (let i = 0; i < 6; i++) k.box([-0.3 + (i % 2) * 0.6, 0.22 + (i >> 1) * 0.15, (rnd() - 0.5) * 0.06], [0.56, 0.14, 0.9], 0.05); k.pop(); k.solid(6.9, 0, -1.3, 8.2, 0.8, -0.2); }
  bollards(k, [[-6.75, 6.35], [-4.7, 6.35]]);
  // hose snaking over the slab
  k.mat(M.rubber); { const pts = [V([5.42, 0.84, 4.02]), V([5.44, 0.45, 4.12]), V([5.4, 0.10, 4.3]), V([5.2, 0.021, 4.55])]; for (let i = 1; i <= 44; i++) { const t = i / 44; pts.push(V([5.2 - t * 5.4 + Math.sin(t * 9) * 0.22, 0.020, 4.6 + t * 2.0 + Math.sin(t * 12) * 0.32 * t])); } k.sweep(pts, 0.017, 8, true); const q = pts.at(-1), d = q.clone().sub(pts.at(-2)).normalize(); k.mat(M.brass); k.cyl(q, q.clone().addScaledVector(d, 0.16), 0.022, 10, 0.012); }
  for (let i = 0; i < 26; i++) drips.push([rr(-5, 5), 4.44, rr(-4, 4)]);
}

// reel on a wall bracket at p, axle pointing east, with the supply at the outer end of the axle
export function hoseReel(k, e, s, p) { const [x, y, z] = p; k.mat(M.galv); k.box([x + 0.015, y, z], [0.03, 0.34, 0.3]); k.cyl([x, y, z], [x + 0.36, y, z], 0.026, 12); k.mat(M.red, 0.3); for (const d of [0.07, 0.30]) { k.torus([x + d, y, z], [1, 0, 0], 0.27, 0.013, 30, 7); for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; k.cyl([x + d, y, z], [x + d, y + Math.cos(t) * 0.27, z + Math.sin(t) * 0.27], 0.008, 6); } } k.cyl([x + 0.07, y, z], [x + 0.30, y, z], 0.15, 20); k.mat(M.rubber); for (let j = 0; j < 7; j++) for (let i = 0; i < 2; i++) k.torus([x + 0.09 + j * 0.032, y, z], [1, 0, 0], 0.168 + i * 0.032, 0.0165, 26, 7); k.solid(x, 0, z - 0.3, x + 0.56, 1.5, z + 0.3); }
export function extinguisher(k, e, s, p) { const [x, , z] = p; k.mat(M.redBright, 0.12); k.lathe([x, 0.45, z], [0, 1, 0], [[0, 0], [0.075, 0], [0.085, 0.015], [0.085, 0.42], [0.06, 0.49], [0.025, 0.52], [0.025, 0.55]], 22, { cos: 0.8 }); k.mat(M.black); k.box([x, 1.02, z], [0.03, 0.04, 0.14], 0.006); k.pipe([[x, 1.0, z + 0.03], [x + 0.1, 1.0, z + 0.03], [x + 0.1, 0.55, z + 0.03]], 0.010, { seg: 7, bend: 0.06, weld: false }); k.mat(M.galv); k.box([x, 0.7, z - 0.092], [0.05, 0.5, 0.016]); e.sign([x, 1.55, z - 0.09], [0, 0, 1], s.safety('EMERGENCY', ['FIRE', 'EXTINGUISHER']), 0.26, 0.18, { wear: 0.2 }); }
export function eyewash({ k, e, s }, p) { const [x, , z] = p; k.mat(M.green, 0.25); k.pipe([[x, 0, z], [x, 2.28, z], [x - 0.6, 2.28, z]], 0.026, { seg: 12, bend: 0.12, weld: false }); k.mat(M.yellow, 0.2); k.lathe([x - 0.6, 2.10, z], [0, 1, 0], [[0, 0.02], [0.12, 0.02], [0.13, 0], [0.134, 0.004], [0.12, 0.035], [0.03, 0.12], [0.03, 0.18]], 22); k.lathe([x - 0.22, 0.98, z], [0, 1, 0], [[0, -0.1], [0.03, -0.1], [0.05, -0.04], [0.16, 0.02], [0.17, 0.06], [0.15, 0.06], [0.05, -0.01], [0, -0.012]], 22); k.mat(M.green); k.cyl([x, 0.9, z], [x - 0.24, 0.9, z], 0.02, 10); k.lathe([x, 0, z], [0, 1, 0], [[0.13, 0], [0.13, 0.02], [0, 0.02]], 18); e.sign([x, 1.72, z + 0.03], [0, 0, 1], s.safety('EMERGENCY', ['SAFETY SHOWER', 'AND EYEWASH']), 0.4, 0.28, { wear: 0.2 }); e.lamp([x, 2.62, z], [-0.1, -1, 0.1], { kind: 'jar', power: 3.2, range: 6, color: [0.12, 1.0, 0.34], outer: 80, inner: 50, shadow: false, name: 'shower' }); k.mat(M.galv); k.cyl([x, 2.28, z], [x, 2.55, z], 0.016, 8); k.post(x, z, 0.18, 0, 2.3); }
export function bollards(k, list) { for (const [x, z] of list) { k.mat(M.yellow, 0.55); k.cyl([x, 0, z], [x, 1.0, z], 0.085, 20, undefined, false); k.lathe([x, 1.0, z], [0, 1, 0], [[0.085, 0], [0.07, 0.035], [0, 0.05]], 20, { cos: 0.6 }); k.mat(M.black); for (const y of [0.45, 0.75]) k.lathe([x, y, z], [0, 1, 0], [[0.0862, 0], [0.0862, 0.1]], 20); k.post(x, z, 0.12, 0, 1.05); } }
