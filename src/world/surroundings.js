// Ground, pipe rack, substation, road and the plant skyline.
import * as THREE from 'three';
import { M, V, rnd, rr, pick } from './kit.js';
import { LIGHT, FLARE } from '../config.js';
import { RACK } from './lines.js';

export function buildGround({ k, e }) {
  // ground is split in cells so it culls; uv in world metres
  const g = (m, x0, z0, x1, z1, y = 0, n = 12) => k.as('ground', () => { k.mat(m); for (let x = x0; x < x1 - 0.01; x += n) for (let z = z0; z < z1 - 0.01; z += n) { const a = Math.min(x + n, x1), b = Math.min(z + n, z1); k.quad([x, y, b], [a, y, b], [a, y, z], [x, y, z], [[x, b], [a, b], [a, z], [x, z]]); } });
  g(M.slab, -26, -18, 28, 5.45); g(M.slab, -26, 5.75, 28, 14.5); g(M.asphalt, -60, 14.5, 70, 21); g(M.gravel, -60, 21, 70, 60, 0, 26); for (const [a, b, c, d] of [[-400, -400, 400, -60], [-400, 60, 400, 400], [-400, -60, -60, 60], [70, -60, 400, 60]]) g(M.gravel, a, b, c, d, -0.02, 170); g(M.gravel, -60, -60, -26, 14.5, 0, 26); g(M.gravel, 28, -60, 70, 14.5, 0, 26); g(M.gravel, -26, -60, 28, -18, 0, 26);
  // trench drain with grating cover
  k.mat(M.conc); for (const [z, n] of [[5.45, 1], [5.75, -1]]) n > 0 ? k.quad([-26, -0.4, z], [28, -0.4, z], [28, 0, z], [-26, 0, z]) : k.quad([28, -0.4, z], [-26, -0.4, z], [-26, 0, z], [28, 0, z]); k.mat(M.black, 0); k.quad([-26, -0.32, 5.75], [28, -0.32, 5.75], [28, -0.32, 5.45], [-26, -0.32, 5.45]); for (let x = -26; x < 28; x += 1) k.as('grate', () => { k.mat(M.galvOld); k.quad([x + 0.004, -0.004, 5.745], [x + 0.996, -0.004, 5.745], [x + 0.996, -0.004, 5.455], [x + 0.004, -0.004, 5.455], [[0, x], [0, x + 1], [0.29, x + 1], [0.29, x]]); });
  k.mat(M.galv); for (const z of [5.45, 5.75]) k.box([1, -0.008, z], [54, 0.02, 0.02]);
  // painted lines
  const line = (x0, z0, x1, z1, m, w = 1) => k.as('ground', () => { k.mat(m, w); k.quad([x0, 0.004, z1], [x1, 0.004, z1], [x1, 0.004, z0], [x0, 0.004, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]); });
  const Y = M.rail; line(-8.2, 6.2, 8.6, 6.32, Y); line(-8.2, -6.6, -8.08, 6.2, Y); line(8.48, -6.6, 8.6, 6.2, Y); for (let x = -58; x < 68; x += 5) line(x, 17.7, x + 2.4, 17.83, M.white); line(-60, 14.9, 70, 15.02, M.white); line(-60, 20.5, 70, 20.62, M.white);
  for (let i = 0; i < 9; i++) k.as('ground', () => { k.mat(Y); const x = 3.4 + i * 0.42; k.quad([x, 0.004, 5.3], [x + 0.16, 0.004, 5.3], [x + 0.56, 0.004, 4.4], [x + 0.40, 0.004, 4.4], [[x, 5.3], [x + 0.16, 5.3], [x + 0.56, 4.4], [x + 0.4, 4.4]]); });
  // kerb between slab and road, with gaps
  k.mat(M.conc); for (const [a, b] of [[-26, -10], [-6.5, 2.5], [6, 28]]) k.box([(a + b) / 2, 0.07, 14.5], [b - a, 0.16, 0.18], 0.03);
  k.floor(-60, -60, 70, 60, 0, 'concrete');
}

export function buildRack({ k, e, s, steam, drips }) {
  const X = []; for (let x = -24; x <= 30; x += 6) X.push(x); const Z = [-8.2, -12.6], T = [4.9, 6.5, 8.1];
  for (const x of X) { for (const z of Z) { k.mat(M.conc); k.box([x, 2.35, z], [0.46, 4.7, 0.46], 0.03); k.box([x, 0.11, z], [0.75, 0.22, 0.75], 0.02); k.mat(M.structOld); k.beam([x, 4.6, z], [x, 9.4, z], 0.28, 0.26, { up: [1, 0, 0] }); k.solid(x - 0.24, 0, z - 0.24, x + 0.24, 6, z + 0.24); } for (const y of T) { k.mat(M.structOld); k.beam([x, y - 0.16, Z[1] - 0.5], [x, y - 0.16, Z[0] + 0.5], 0.3, 0.18); } e.brace([x, 5.0, Z[0]], [x, 6.3, Z[0] - 1.4]); }
  k.mat(M.structOld); for (const z of Z) for (const y of [5.7, 7.3, 9.3]) k.beam([-24, y, z], [30, y, z], 0.24, 0.14);
  // headers. At both ends of the unit they turn north on their own portal frames and run on into the next plant
  for (const h of RACK) { const n = h.z + 12.6, w = -26.5 - n, a = 30.3 + n * 0.9; k.mat(h.mat); k.pipe([[w, h.y, -28], [w, h.y, h.z], [a, h.y, h.z], [a, h.y, -31]], h.r, { seg: h.r > 0.1 ? 18 : 11 }); for (const x of X) { k.mat(M.structOld); k.box([x, h.y - h.r + 0.004, h.z], [0.24, 0.012, h.r * 1.6]); k.mat(M.rust); k.torus([x + 0.05, h.y, h.z], [1, 0, 0], h.r + 0.006, 0.006, 16, 5); }
    for (const x of [-15.4, 3.6, 16.2]) if (h.r > 0.055) e.flange([x + n * 0.35, h.y, h.z], [1, 0, 0], Math.min(h.r, 0.16), { mat: h.mat }); for (const x of [-4.6, 10.6]) e.label([x + (h.tier === 1 ? 1.1 : 0), h.y, h.z], [1, 0, 0], h.r, h.name, { bg: h.bg, fg: h.fg, dir: 1, face: [0, -0.75, 0.65], len: Math.min(1.1, 0.45 + h.r * 4) }); }
  k.mat(M.structOld); for (const [x0, x1] of [[-31.1, -26], [29.9, 34.7]]) for (const z of [-16.5, -22.5]) { for (const x of [x0, x1]) k.beam([x, 0, z], [x, 8.1, z], 0.26, 0.24, { up: [1, 0, 0] }); for (const y of T) k.beam([x0, y - 0.13, z], [x1, y - 0.13, z], 0.24, 0.16); }
  // walkway and cable trays on cross beams along the top
  k.mat(M.structOld); for (const x of X) k.beam([x, 9.43, Z[1] - 0.2], [x, 9.43, Z[0] + 0.2], 0.12, 0.12);
  e.tray([-24, 9.54, -11.9], [30, 9.54, -11.9], 0.6, { cables: 12 }); e.tray([-24, 4.35, -12.08], [30, 4.35, -12.08], 0.5, { cables: 10 }); for (const x of X) e.hang(x, 4.285, -12.08, 0.5, 4.62, 'x'); e.tray([-24, 9.54, -9.0], [30, 9.54, -9.0], 0.45, { cables: 7 });
  e.grating(-24, -10.9, 30, -10.0, 9.5, { floor: false }); e.rail([[-24, 9.5, -10.9], [30, 9.5, -10.9]], { solid: false, gap: 2 }); e.rail([[-24, 9.5, -10.0], [30, 9.5, -10.0]], { solid: false, gap: 2 });
  // floods aimed into the unit
  const fl = (x, y, z, d, o) => { k.mat(M.galv); k.box([x, 7.34, z - 0.43], [0.07, 0.07, 0.76]); k.box([x, (7.34 + y) / 2 + 0.02, z - 0.09], [0.05, 7.34 - y + 0.06, 0.05]); return e.lamp([x, y, z], d, { kind: 'flood', ...o }); };
  fl(-6.4, 7.0, -7.4, [0.22, -0.8, 0.62], { power: 80, range: 22, outer: 60, inner: 24, name: 'rackW' }); fl(9.4, 7.2, -7.4, [0.05, -0.72, 0.68], { power: 92, range: 24, outer: 60, inner: 22, name: 'rackE' });
  // cold area floods on masts behind the rack
  for (const [x, z, d, n] of [[-19, -15.5, [0.62, -0.42, 0.62], 'haloW'], [21, -15.2, [-0.66, -0.40, 0.55], 'haloE']]) { k.mat(M.galv); k.cyl([x, 0, z], [x, 13.2, z], 0.13, 12, 0.08); k.box([x, 13.0, z], [1.1, 0.08, 0.08]); e.lamp([x, 12.9, z + 0.35], d, { kind: 'flood', color: LIGHT.halide, power: 420, range: 52, outer: 42, inner: 16, name: n }); }
  for (const x of [-12, 0, 12]) { k.mat(M.galv); k.cyl([x, 4.25, -10.4], [x, 4.62, -10.4], 0.016, 7); e.lamp([x, 4.1, -10.4], [0, -1, 0], { kind: 'jar', power: 17, range: 13, outer: 78, inner: 52, name: 'rackU', color: x < -10 ? LIGHT.sodiumOld : LIGHT.sodium }); }
  steam.add({ p: [-7.4, 1.62, -7.5], v: [0.3, 0.7, 0.5], size: 0.30, dens: 0.34, life: 4.5, n: 18 }); steam.add({ p: [17.6, 5.0, -8.5], v: [-0.5, -0.35, 0.8], size: 0.22, dens: 0.36, life: 3.5, n: 16 });
  for (let i = 0; i < 30; i++) drips.push([rr(-14, 14), 4.6, rr(-12, -8)]);
}

export function buildSubstation({ k, e, s }) {
  // four walls, a parapet of profiled sheet and a closed roof: there is no side from which you can look in
  const x = -13.2, w = -22, z0 = -6, z1 = 9; const face = (a, b, y0, y1, m) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); k.mat(m); k.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[0, y0], [L, y0], [L, y1], [0, y1]]); };
  face([x, z1], [x, 1.5], 0, 3.6, M.block); face([x, 0.4], [x, z0], 0, 3.6, M.block); face([x, 1.5], [x, 0.4], 2.25, 3.6, M.block); face([w, z1], [x, z1], 0, 3.6, M.block); face([x, z0], [w, z0], 0, 3.6, M.block); face([w, z0], [w, z1], 0, 3.6, M.block);
  const p = 0.05; face([x + p, z1 + p], [x + p, z0 - p], 3.5, 5.62, M.siding); face([w - p, z1 + p], [x + p, z1 + p], 3.5, 5.62, M.siding); face([x + p, z0 - p], [w - p, z0 - p], 3.5, 5.62, M.siding); face([w - p, z0 - p], [w - p, z1 + p], 3.5, 5.62, M.siding);
  k.mat(M.sidingDark); k.box([-17.6, 5.68, 1.5], [9.2, 0.14, 15.6]); k.box([x + 0.1, 5.5, 1.5], [0.12, 0.2, 15.4], 0.01); k.mat(M.conc); k.box([(x + w) / 2, 0.08, z1 + 0.03], [x - w + 0.2, 0.18, 0.08], 0.01); k.box([w - 0.03, 0.08, 1.5], [0.08, 0.18, 15.2], 0.01); k.box([x + 0.03, 0.08, 5.3], [0.08, 0.18, 7.4], 0.01); k.box([x + 0.03, 0.08, -2.85], [0.08, 0.18, 6.3], 0.01);
  k.mat(M.galv); for (const z of [8.6, -5.6]) { k.pipe([[x + 0.14, 5.4, z], [x + 0.14, 0.2, z], [x + 0.4, 0.05, z]], 0.05, { seg: 10 }); for (const y of [0.9, 2.6, 4.4]) k.box([x + 0.08, y, z], [0.16, 0.03, 0.14]); } k.pipe([[-21.6, 5.62, z1 + 0.1], [-21.6, 0.05, z1 + 0.14]], 0.05, { seg: 10 });
  // road side: louvres, a double door for the switchgear and its lamp
  for (const lx of [-20.4, -15.2]) { k.mat(M.galvOld); k.box([lx, 1.9, z1 + 0.03], [1.7, 1.1, 0.08], 0.01); k.mat(M.black); for (let i = 0; i < 8; i++) { k.push([lx, 1.45 + i * 0.13, z1 + 0.085], 0, 0.6); k.box([0, 0, 0], [1.55, 0.008, 0.09]); k.pop(); } }
  k.mat(M.sidingDark); k.box([-17.8, 1.3, z1 + 0.02], [2.24, 2.6, 0.08]); k.mat(M.struct, 0.35); for (const s of [-0.53, 0.53]) k.box([-17.8 + s, 1.26, z1 + 0.06], [1.02, 2.44, 0.05], 0.01); k.mat(M.chrome); k.box([-17.72, 1.1, z1 + 0.10], [0.03, 0.16, 0.05]); e.sign([-18.33, 1.7, z1 + 0.09], [0, 0, 1], s.safety('DANGER', ['HIGH VOLTAGE', 'KEEP OUT']), 0.5, 0.35); e.sign([-17.8, 3.0, z1 + 0.012], [0, 0, 1], s.text(['SUBSTATION 2', 'MCC-200'], { w: 640, h: 240 }), 1.5, 0.56);
  k.mat(M.galv); k.pipe([[-16.4, 3.15, z1], [-16.4, 3.15, z1 + 0.5]], 0.02, { seg: 8 }); e.lamp([-16.4, 2.98, z1 + 0.5], [0, -1, 0.08], { kind: 'jar', power: 20, range: 12, outer: 80, inner: 50, name: 'subroad', shadow: false });
  k.mat(M.struct, 0.35); k.box([x - 0.05, 1.12, 0.95], [0.08, 2.22, 1.08], 0.01); k.mat(M.sidingDark); k.box([x + 0.01, 1.12, 0.37], [0.1, 2.28, 0.08]); k.box([x + 0.01, 1.12, 1.53], [0.1, 2.28, 0.08]); k.box([x + 0.01, 2.28, 0.95], [0.1, 0.08, 1.24]); k.mat(M.chrome); k.box([x + 0.01, 1.05, 1.3], [0.05, 0.03, 0.14]); e.sign([x + 0.003, 1.65, 0.95], [1, 0, 0], s.safety('DANGER', ['HIGH VOLTAGE', 'KEEP OUT']), 0.5, 0.35); e.sign([x + 0.06, 2.95, 3.2], [1, 0, 0], s.text(['SUBSTATION 2', 'MCC-200'], { w: 640, h: 240 }), 1.5, 0.56);
  for (const z of [-3.6, 5.2]) { k.mat(M.galvOld); k.box([x + 0.03, 1.7, z], [0.08, 1.3, 1.7], 0.01); k.mat(M.black); for (let i = 0; i < 9; i++) { k.push([x + 0.085, 1.16 + i * 0.13, z], 0, 0, 0.6); k.box([0, 0, 0], [0.09, 0.008, 1.55]); k.pop(); } }
  e.jbox([x, 1.5, 2.5], [1, 0, 0], 0.6, 0.9, 0.24); e.jbox([x, 1.4, 3.6], [1, 0, 0], 0.45, 0.6, 0.2, M.ssDark); for (let i = 0; i < 6; i++) e.conduit([[x + 0.06, 1.9, 2.3 + i * 0.07], [x + 0.06, 3.9 + i * 0.05, 2.3 + i * 0.07], [x + 0.06, 3.9 + i * 0.05, -5.98]], 0.016); e.tray([x + 0.5, 4.55, -8.6], [x + 0.5, 4.55, 8.5], 0.4); k.mat(M.galv); for (let z = -5; z < 8.6; z += 1.9) { k.box([x + 0.37, 4.475, z], [0.7, 0.05, 0.05]); k.beam([x + 0.06, 4.2, z], [x + 0.55, 4.46, z], 0.04, 0.04); }
  k.mat(M.galv); k.pipe([[x, 3.15, 0.95], [x + 0.55, 3.15, 0.95]], 0.02, { seg: 8 }); e.lamp([x + 0.55, 2.98, 0.95], [0.08, -1, 0], { kind: 'jar', power: 22, range: 13, outer: 80, inner: 50, name: 'door' }); k.solid(w - 0.1, 0, z0 - 0.1, x + 0.12, 6, z1 + 0.14);
  // transformer yard hints
  k.mat(M.green); k.box([-11.4, 0.85, -4.6], [1.1, 1.4, 1.5], 0.03); for (let i = 0; i < 9; i++) k.box([-10.78, 0.85, -5.2 + i * 0.15], [0.16, 1.1, 0.02]); k.mat(M.conc); k.box([-11.4, 0.08, -4.6], [1.6, 0.16, 2], 0.02); k.solid(-12, 0, -5.4, -10.6, 1.6, -3.8);
}

// ---------------------------------------------------------------- skyline (no shadows, seen from a distance)
export function buildSkyline({ k, e, glows }) {
  k.as('far', () => {
    const lampDot = (x, y, z, r = 0.22, c = LIGHT.sodium, em = 0.55) => { k.mat(M.plain, 0, em); const m = Math.max(...c); k.mc = c.map((v) => v / m); k.box([x, y, z], [r, r, r]); k.me = 0; glows.push([x, y, z, r * 16, ...c]); };
    const tower = (x, z, r, h, plat) => { k.mat(M.cladOld); k.lathe([x, 0, z], [0, 1, 0], [[r * 1.25, 0], [r * 1.25, 1.5], [r, 3], [r, h - r * 0.6], [r * 0.7, h - r * 0.15], [0, h]], 20, { cos: 0.6 }); for (let i = 1; i <= plat; i++) { const y = 3 + (h - 4) * i / plat; k.mat(M.struct); k.lathe([x, y, z], [0, 1, 0], [[r, 0], [r + 1.1, 0], [r + 1.1, 0.12], [r, 0.12]], 16, { arc: Math.PI * 1.4 }); k.mat(M.rail); k.torus([x, y + 1.05, z], [0, 1, 0], r + 1.08, 0.025, 20, 4); k.torus([x, y + 0.55, z], [0, 1, 0], r + 1.08, 0.02, 20, 4); lampDot(x + (r + 1.1) * (i % 2 ? 0.7 : -0.7), y + 2.2, z + (r + 1.1) * 0.7); } k.mat(M.pipeGrey); k.pipe([[x + r * 0.5, h, z], [x + r * 0.5, h + 1.4, z], [x + r + 0.6, h + 1.4, z], [x + r + 0.6, 4, z]], 0.22, { seg: 10 }); k.mat(M.rail); for (const d of [-0.25, 0.25]) k.box([x + d, h / 2, z + r + 0.2], [0.05, h - 3, 0.05]); };
    tower(17, -23, 1.3, 27, 5); tower(22.5, -25, 0.9, 21, 4); tower(-17, -30, 1.6, 33, 6); tower(-34, -44, 1.2, 24, 4); tower(44, -48, 1.5, 36, 6); tower(-3, -58, 1.1, 30, 5);
    const frame = (x, z, w, d, h, n) => { k.mat(M.struct); for (const a of [0, 1]) for (const b of [0, 1]) k.box([x + a * w, h / 2, z + b * d], [0.35, h, 0.35]); for (let i = 1; i <= n; i++) { const y = h * i / n; k.box([x + w / 2, y, z], [w, 0.3, 0.2]); k.box([x + w / 2, y, z + d], [w, 0.3, 0.2]); k.box([x, y, z + d / 2], [0.2, 0.3, d]); k.box([x + w, y, z + d / 2], [0.2, 0.3, d]); k.mat(M.sidingDark); k.box([x + w / 2, y + 0.02, z + d / 2], [w, 0.08, d]); k.mat(M.rail); k.box([x + w / 2, y + 1.1, z + d], [w, 0.05, 0.05]); k.mat(M.struct); lampDot(x + rr(1, w - 1), y - 0.7, z + d - 0.4); lampDot(x + rr(1, w - 1), y - 0.7, z + d - 0.4, 0.2); } for (let i = 0; i < 7; i++) { k.mat(pick([M.clad, M.pipeGrey, M.cladOld])); const px = x + rr(0.6, w - 0.6); k.cyl([px, 0, z + d + 0.2], [px, rr(h * 0.4, h), z + d + 0.2], rr(0.08, 0.28), 9); } k.mat(M.cladOld); k.lathe([x + w * 0.5, h * 0.35, z + d * 0.5], [0, 1, 0], [[0, 0], [1.6, 0.6], [1.6, h * 0.45], [0, h * 0.5]], 18, { cos: 0.6 }); };
    frame(-30, -32, 11, 7, 17, 4); frame(27, -36, 12, 8, 21, 5); frame(2, -42, 13, 8, 15, 3); frame(34, -14, 9, 9, 13, 3);
    const tank = (x, z, r, h) => { k.mat(M.white, 0.6); k.tint([0.42, 0.42, 0.40]); k.lathe([x, 0, z], [0, 1, 0], [[r, 0], [r, h], [r + 0.1, h], [r + 0.1, h + 0.15], [r * 0.5, h + r * 0.12], [0, h + r * 0.15]], 40, { cos: 0.9 }); for (let i = 1; i < 5; i++) k.torus([x, h * i / 5, z], [0, 1, 0], r, 0.05, 40, 4); lampDot(x + r * 0.7, h + 1.4, z + r * 0.7); lampDot(x - r * 0.75, h + 1.4, z + r * 0.66); }; tank(-48, -8, 9, 11); tank(-68, 12, 8, 10); tank(58, -12, 8, 12); tank(56, 8, 7, 9);
    // control building to the south-east, lit windows
    k.mat(M.conc); k.box([44, 2.6, 34], [22, 5.2, 11]); k.mat(M.sidingDark); k.box([44, 5.4, 34], [22.8, 0.5, 11.8]); for (let i = 0; i < 6; i++) { k.mat(M.plain, 0, i === 3 ? 0.10 : 0.17); k.mc = [0.85, 0.95, 1]; k.box([36 + i * 3.1, 2.9, 28.46], [1.7, 0.9, 0.05]); k.me = 0; } lampDot(33.5, 4.6, 28.2); lampDot(54, 4.6, 28.2);
    // the plant across the road, so the south side is not a black hole
    tank(8, 58, 8, 11); tank(-10, 64, 7, 9); tower(24, 62, 1.2, 25, 4); frame(27, 52, 11, 7, 14, 3); tank(66, 54, 9, 10); for (const [x, z] of [[-2, 36], [22, 36], [-22, 34]]) { k.mat(M.galv); k.cyl([x, 0, z], [x, 7.6, z], 0.08, 8); k.box([x, 7.6, z - 0.5], [0.08, 0.08, 1.1]); lampDot(x, 7.45, z - 1, 0.24); }
    // stack and flare
    k.mat(M.conc); k.cyl([-26, 0, -66], [-26, 52, -66], 2.2, 22, 1.4); k.mat(M.plain, 0, 0.5); k.mc = [1, 0.03, 0.02]; for (const a of [0, 2.1, 4.2]) k.box([-26 + Math.cos(a) * 1.5, 51, -66 + Math.sin(a) * 1.5], [0.4, 0.4, 0.4]); k.me = 0; glows.push([-26, 51, -64, 5, 1, 0.05, 0.03]);
    const [fx, , fz] = FLARE.base, H = FLARE.tip - 3; k.mat(M.pipeGrey); k.cyl([fx, 0, fz], [fx, H, fz], 0.42, 14); k.mat(M.ssDark); k.lathe([fx, H, fz], [0, 1, 0], [[0.42, 0], [0.55, 0.3], [0.62, 2.4], [0.7, 2.6], [0.62, 3], [0.4, 3]], 16); k.mat(M.structOld); const B = 3.4, tp = 0.8; for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.4, c = Math.cos(a), q = Math.sin(a); k.cyl([fx + c * B, 0, fz + q * B], [fx + c * tp, H - 2, fz + q * tp], 0.17, 7); const a2 = a + Math.PI * 2 / 3, c2 = Math.cos(a2), q2 = Math.sin(a2); for (let j = 0; j < 13; j++) { const y0 = j / 13 * (H - 2), y1 = (j + 1) / 13 * (H - 2), r0 = B + (tp - B) * j / 13, r1 = B + (tp - B) * (j + 1) / 13; k.cyl([fx + c * r0, y0, fz + q * r0], [fx + c2 * r1, y1, fz + q2 * r1], 0.07, 5); k.cyl([fx + c * r0, y0, fz + q * r0], [fx + c2 * r0, y0, fz + q2 * r0], 0.07, 5); } } lampDot(fx + 1.6, 20, fz + 1.6, 0.3, [1, 0.05, 0.03]); lampDot(fx + 1.2, 40, fz + 1.2, 0.3, [1, 0.05, 0.03]);
    k.mat(M.pipeGrey); k.pipe([[26, 11.3, -15.5], [fx, 11.3, -15.5], [fx, 11.3, fz + 6], [fx, 2, fz + 1], [fx, 2, fz]], 0.36, { seg: 12, bend: 1 }); k.mat(M.structOld); for (const x of [27.5, 36, 45, 54]) { for (const d of [-0.7, 0.7]) k.box([x, 5.45, -15.5 + d], [0.28, 10.9, 0.28]); k.box([x, 10.8, -15.5], [0.3, 0.28, 1.9]); } for (let z = -20; z > fz + 8; z -= 12) { k.mat(M.structOld); k.box([fx - 1, 5.4, z], [0.3, 10.8, 0.3]); k.box([fx + 1, 5.4, z], [0.3, 10.8, 0.3]); k.box([fx, 10.8, z], [2.4, 0.3, 0.3]); }
    // fence and low clutter along the horizon
    k.mat(M.galvOld); for (let x = -60; x <= 70; x += 2.6) if (x < -40.4 || x > -35.6) k.box([x, 1.2, 26], [0.06, 2.4, 0.06]); for (const y of [0.15, 0.8, 1.5, 2.3]) { k.box([-50.2, y, 26], [19.6, 0.03, 0.03]); k.box([17.2, y, 26], [105.6, 0.03, 0.03]); }
    for (let i = 0; i < 46; i++) { const x = rr(-62, 70), z = rr(-78, -34), h = rr(3, 13); k.mat(pick([M.struct, M.cladOld, M.sidingDark, M.pipeGrey])); if (rnd() < 0.5) k.box([x, h / 2, z], [rr(2, 7), h, rr(2, 6)]); else k.cyl([x, 0, z], [x, h, z], rr(0.4, 1.7), 14); if (rnd() < 0.55) lampDot(x, h + 0.6, z + 3, 0.2, rnd() < 0.8 ? LIGHT.sodium : LIGHT.led); }
  });
}

export function buildRoadLights({ k, e }) {
  const pole = (x, z, dz) => { k.mat(M.galv); k.lathe([x, 0, z], [0, 1, 0], [[0.2, 0], [0.2, 0.03], [0.09, 0.05], [0.055, 7.6], [0, 7.6]], 14); k.pipe([[x, 7.55, z], [x, 8.0, z], [x, 8.0, z + dz]], 0.035, { seg: 9, bend: 0.4, weld: false }); k.post(x, z, 0.14, 0, 8); return e.lamp([x, 7.9, z + dz], [0, -1, Math.sign(dz) * 0.32], { kind: 'flood', power: 128, range: 25, outer: 66, inner: 26, name: 'road' }); };
  pole(-9.5, 9.7, -0.9); pole(17.5, 9.7, -0.9);
}
