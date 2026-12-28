// Geometry kit. Everything static is appended to per-cell buffers and drawn with one material.
import * as THREE from 'three';
import { L } from '../render/textures.js';
import { LAYER } from '../render/layers.js';

const CELL = 16;
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
// seeded, so every run and screenshot sees the same plant
let seed = 7; export const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = (a) => a[Math.floor(rnd() * a.length)];
const _p = new THREE.Vector3(), _n = new THREE.Vector3();

class Buf {
  constructor() { this.n = 0; this.cap = 4096; this.p = new Float32Array(this.cap * 3); this.nr = new Float32Array(this.cap * 3); this.u = new Float32Array(this.cap * 2); this.m = new Uint8Array(this.cap * 4); this.c = new Uint8Array(this.cap * 4); this.idx = []; }
  grow() { const g = (a, C) => { const b = new C(a.length * 2); b.set(a); return b; }; this.cap *= 2; this.p = g(this.p, Float32Array); this.nr = g(this.nr, Float32Array); this.u = g(this.u, Float32Array); this.m = g(this.m, Uint8Array); this.c = g(this.c, Uint8Array); }
  geometry() { const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nr.slice(0, n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, n * 2), 2)); g.setAttribute('aMat', new THREE.BufferAttribute(this.m.slice(0, n * 4), 4)); g.setAttribute('aCol', new THREE.BufferAttribute(this.c.slice(0, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1)); g.computeBoundingSphere(); return g; }
}

// ---- palette: layer, tint (linear), wear 0..1
export const M = {
  struct: [L.PAINT, [0.20, 0.245, 0.225], 0.50], structOld: [L.PAINT, [0.23, 0.25, 0.22], 0.62], rail: [L.PAINT, [0.62, 0.40, 0.035], 0.46], yellow: [L.GLOSS, [0.70, 0.42, 0.03], 0.42], red: [L.GLOSS, [0.42, 0.028, 0.02], 0.40], redBright: [L.GLOSS, [0.62, 0.03, 0.02], 0.22],
  galv: [L.GALV, [0.9, 0.9, 0.9], 0.36], galvOld: [L.GALV, [0.62, 0.61, 0.58], 0.40], clad: [L.CLAD, [1, 1, 1], 0.26], cladOld: [L.CLAD, [0.74, 0.73, 0.70], 0.42], ss: [L.STAINLESS, [1, 1, 1], 0.10], ssDark: [L.STAINLESS, [0.55, 0.54, 0.52], 0.2],
  rust: [L.RUST, [1, 1, 1], 0], carbon: [L.PAINT, [0.16, 0.13, 0.115], 0.66], pipeGrey: [L.PAINT, [0.36, 0.37, 0.36], 0.50], pipeGreen: [L.PAINT, [0.075, 0.20, 0.125], 0.44], pipeBrown: [L.PAINT, [0.20, 0.10, 0.055], 0.5], pipeYellow: [L.PAINT, [0.55, 0.34, 0.04], 0.45], pipeBlue: [L.PAINT, [0.06, 0.13, 0.24], 0.42],
  blue: [L.GLOSS, [0.035, 0.105, 0.21], 0.38], green: [L.GLOSS, [0.04, 0.16, 0.085], 0.38], greyBox: [L.GLOSS, [0.40, 0.42, 0.41], 0.32], black: [L.GLOSS, [0.025, 0.025, 0.027], 0.25], white: [L.GLOSS, [0.78, 0.78, 0.74], 0.25],
  cast: [L.CAST, [0.10, 0.135, 0.145], 0.42], castGrey: [L.CAST, [0.28, 0.29, 0.28], 0.45], castGreen: [L.CAST, [0.05, 0.15, 0.09], 0.42], castBlue: [L.CAST, [0.04, 0.10, 0.19], 0.40], rubber: [L.RUBBER, [1, 1, 1], 0], conc: [L.GUNITE, [1, 1, 1], 0], slab: [L.SLAB, [1, 1, 1], 0], block: [L.BLOCK, [1, 1, 1], 0], checker: [L.CHECKER, [0.8, 0.8, 0.8], 0.42],
  siding: [L.SIDING, [0.42, 0.46, 0.44], 0.42], sidingDark: [L.SIDING, [0.16, 0.18, 0.18], 0.5], brass: [L.STAINLESS, [1.0, 0.62, 0.24], 0.1], chrome: [L.PLAIN, [0.6, 0.6, 0.6], 0], plain: [L.PLAIN, [1, 1, 1], 0], asphalt: [L.ASPHALT, [1, 1, 1], 0], gravel: [L.GRAVEL, [0.56, 0.56, 0.55], 0],
};

export class Kit {
  constructor() { this.bufs = new Map(); this.X = new THREE.Matrix4(); this.st = []; this.cat = 'main'; this.mat(M.struct); this.boxes = []; this.cyls = []; this.floors = []; this.signs = null; this.fixed = null; }
  mat(m, wear, emis = 0, ch = 0) { this.ml = m[0]; this.mc = m[1]; this.mw = Math.round(255 * (wear ?? m[2])); this.me = Math.round(255 * emis); this.mch = ch; return this; }
  tint(c, k = 1) { this.mc = c.map((x) => Math.min(1, x * k)); return this; }
  push(p = [0, 0, 0], ry = 0, rx = 0, rz = 0, s = 1) { this.st.push(this.X.clone()); this.X.multiply(new THREE.Matrix4().compose(V(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.X = this.st.pop(); return this; }
  as(cat, fn) { const o = this.cat; this.cat = cat; fn(); this.cat = o; return this; }
  buf(p) { if (this.fixed) return this.fixed; const w = _p.copy(p).applyMatrix4(this.X); const k = `${this.cat}|${Math.floor(w.x / CELL)},${Math.floor(w.z / CELL)}`; let b = this.bufs.get(k); if (!b) { b = new Buf(); b.cat = this.cat; this.bufs.set(k, b); } return b; }
  begin(p) { this.b = this.buf(p); this.nm = new THREE.Matrix3().setFromMatrix4(this.X); }
  v(p, n, u, v) { const b = this.b; if (b.n >= b.cap) b.grow(); const i = b.n++; _p.copy(p).applyMatrix4(this.X); _n.copy(n).applyMatrix3(this.nm).normalize(); b.p[i * 3] = _p.x; b.p[i * 3 + 1] = _p.y; b.p[i * 3 + 2] = _p.z; b.nr[i * 3] = _n.x; b.nr[i * 3 + 1] = _n.y; b.nr[i * 3 + 2] = _n.z; b.u[i * 2] = u; b.u[i * 2 + 1] = v; b.m[i * 4] = this.ml; b.m[i * 4 + 1] = this.mch; b.m[i * 4 + 2] = this.mw; b.m[i * 4 + 3] = this.me; b.c[i * 4] = Math.round(this.mc[0] * 255); b.c[i * 4 + 1] = Math.round(this.mc[1] * 255); b.c[i * 4 + 2] = Math.round(this.mc[2] * 255); b.c[i * 4 + 3] = 255; return i; }
  tri(a, b, c) { // winding is derived from the vertex normals, so builders cannot get it wrong
    const q = this.b, p = q.p, n = q.nr; a *= 3; b *= 3; c *= 3; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const d = (uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]);
    if (d >= 0) q.idx.push(a / 3, b / 3, c / 3); else q.idx.push(a / 3, c / 3, b / 3); }
  // quad a,b,c,d counter-clockwise seen from the normal
  quad(a, b, c, d, uv) { a = V(a); b = V(b); c = V(c); d = V(d); this.begin(a); const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize(); const w = a.distanceTo(b), h = a.distanceTo(d); const t = uv ?? [[0, 0], [w, 0], [w, h], [0, h]]; const i = this.v(a, n, ...t[0]); this.v(b, n, ...t[1]); this.v(c, n, ...t[2]); this.v(d, n, ...t[3]); this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3); return this; }
  // box by centre and size, with optional chamfer so edges catch light
  box(c, s, ch = 0) {
    const [cx, cy, cz] = c, h = [s[0] / 2, s[1] / 2, s[2] / 2]; this.begin(V(c)); ch = Math.min(ch, h[0] * 0.9, h[1] * 0.9, h[2] * 0.9); const o = rnd() * 3, P = new THREE.Vector3(), N = new THREE.Vector3();
    const face = (ax, sg) => { const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; const ids = []; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = sg * h[ax]; q[a1] = e * (h[a1] - ch); q[a2] = f * (h[a2] - ch); const n = [0, 0, 0]; n[ax] = sg; let uu, vv; if (ax === 1) { uu = q[0]; vv = q[2]; } else if (ax === 0) { uu = q[2]; vv = q[1]; } else { uu = q[0]; vv = q[1]; } ids.push(this.v(P.set(cx + q[0], cy + q[1], cz + q[2]), N.set(...n), uu + o + cx, vv + cy)); } if (sg > 0) { this.tri(ids[0], ids[1], ids[2]); this.tri(ids[0], ids[2], ids[3]); } else { this.tri(ids[0], ids[2], ids[1]); this.tri(ids[0], ids[3], ids[2]); } };
    for (let ax = 0; ax < 3; ax++) { face(ax, 1); face(ax, -1); }
    if (ch > 0) for (let ax = 0; ax < 3; ax++) { const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; for (const e of [-1, 1]) for (const f of [-1, 1]) { const n = [0, 0, 0]; n[a1] = e; n[a2] = f; const ids = []; for (const [g, side] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = g * (h[ax] - ch); q[a1] = e * (h[a1] - (side ? ch : 0)); q[a2] = f * (h[a2] - (side ? 0 : ch)); ids.push(this.v(P.set(cx + q[0], cy + q[1], cz + q[2]), N.set(...n), q[ax] + o, side * ch)); } if (e * f > 0) { this.tri(ids[0], ids[1], ids[2]); this.tri(ids[0], ids[2], ids[3]); } else { this.tri(ids[0], ids[2], ids[1]); this.tri(ids[0], ids[3], ids[2]); } } }
    if (ch > 0) for (const e of [-1, 1]) for (const f of [-1, 1]) for (const g of [-1, 1]) { const s3 = [e, f, g], ids = []; N.set(e, f, g); for (let ax = 0; ax < 3; ax++) { const q = [0, 1, 2].map((a) => s3[a] * (h[a] - (a === ax ? 0 : ch))); ids.push(this.v(P.set(cx + q[0], cy + q[1], cz + q[2]), N, ax * ch + o, ch)); } this.tri(ids[0], ids[1], ids[2]); } // the corners
    return this;
  }
  // surface of revolution about a line: profile [[r, along], ...]; sharp corners split automatically
  lathe(o, axis, prof, seg = 20, { cos = 0.82, arc = Math.PI * 2, up } = {}) {
    o = V(o); const w = V(axis).normalize(); let a = up ? V(up) : (Math.abs(w.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)); const s = new THREE.Vector3().crossVectors(a, w).normalize(); a = new THREE.Vector3().crossVectors(w, s); this.begin(o); const off = rnd() * 2;
    const N = prof.length, sn = []; for (let i = 0; i < N - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
    let run = 0; const P = new THREE.Vector3(), Nn = new THREE.Vector3(); let rmax = 0; for (const q of prof) rmax = Math.max(rmax, q[0]);
    for (let i = 0; i < N - 1; i++) {
      const p0 = prof[i], p1 = prof[i + 1], n = sn[i]; const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (l < 1e-6) continue; let n0 = n, n1 = n; if (i > 0 && sn[i - 1][0] * n[0] + sn[i - 1][1] * n[1] > cos) n0 = [sn[i - 1][0] + n[0], sn[i - 1][1] + n[1]]; if (i < N - 2 && sn[i + 1][0] * n[0] + sn[i + 1][1] * n[1] > cos) n1 = [sn[i + 1][0] + n[0], sn[i + 1][1] + n[1]];
      const base = this.b.n; for (let k = 0; k <= seg; k++) { const t = (k / seg) * arc, c = Math.cos(t), q = Math.sin(t); for (const [pp, nn, vv] of [[p0, n0, run], [p1, n1, run + l]]) { P.copy(o).addScaledVector(w, pp[1]).addScaledVector(s, c * pp[0]).addScaledVector(a, q * pp[0]); Nn.set(0, 0, 0).addScaledVector(w, nn[1]).addScaledVector(s, c * nn[0]).addScaledVector(a, q * nn[0]); this.v(P, Nn, (k / seg) * arc * Math.max(rmax, 0.02) + off, vv + off); } }
      for (let k = 0; k < seg; k++) { const j = base + k * 2; if (p0[0] > 1e-5) this.tri(j, j + 2, j + 1); if (p1[0] > 1e-5) this.tri(j + 1, j + 2, j + 3); } run += l;
    }
    return this;
  }
  cyl(a, b, r, seg = 14, r2 = r, caps = true) { a = V(a); b = V(b); const d = new THREE.Vector3().subVectors(b, a), l = d.length(); const p = caps ? [[0, 0], [r, 0], [r2, l], [0, l]] : [[r, 0], [r2, l]]; return this.lathe(a, d, p, seg, { cos: 0.95 }); }
  torus(o, axis, R, r, sR = 28, sr = 8) { o = V(o); const w = V(axis).normalize(); const a0 = Math.abs(w.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const s = new THREE.Vector3().crossVectors(a0, w).normalize(), a = new THREE.Vector3().crossVectors(w, s); this.begin(o); const base = this.b.n, P = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3(); for (let i = 0; i <= sR; i++) { const t = (i / sR) * Math.PI * 2; D.set(0, 0, 0).addScaledVector(s, Math.cos(t)).addScaledVector(a, Math.sin(t)); for (let j = 0; j <= sr; j++) { const q = (j / sr) * Math.PI * 2; N.copy(D).multiplyScalar(Math.cos(q)).addScaledVector(w, Math.sin(q)); P.copy(o).addScaledVector(D, R).addScaledVector(N, r); this.v(P, N, t * R, q * r); } } for (let i = 0; i < sR; i++) for (let j = 0; j < sr; j++) { const k = base + i * (sr + 1) + j; this.tri(k, k + sr + 1, k + 1); this.tri(k + 1, k + sr + 1, k + sr + 2); } return this; }
  // pipe through points with filleted elbows
  pipe(pts, r, { seg = 14, bend, caps = false, weld = true } = {}) {
    pts = pts.map(V); const R = bend ?? r * 3; const path = [pts[0]]; const joints = [];
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1]; const d0 = new THREE.Vector3().subVectors(a, b), d1 = new THREE.Vector3().subVectors(c, b); const l0 = d0.length(), l1 = d1.length(); d0.divideScalar(l0); d1.divideScalar(l1); const ang = Math.acos(THREE.MathUtils.clamp(d0.dot(d1), -1, 1)); if (Math.PI - ang < 0.02) continue; const t = Math.min(R / Math.tan(ang / 2), l0 * 0.49, l1 * 0.49), Rr = t * Math.tan(ang / 2); const bis = new THREE.Vector3().addVectors(d0, d1).normalize(); const cen = new THREE.Vector3().copy(b).addScaledVector(bis, Rr / Math.sin(ang / 2)); const e0 = new THREE.Vector3().copy(b).addScaledVector(d0, t), e1 = new THREE.Vector3().copy(b).addScaledVector(d1, t); const v0 = e0.clone().sub(cen), v1 = e1.clone().sub(cen); const th = Math.PI - ang, n = Math.max(3, Math.ceil(th / 0.26)); joints.push([e0, d0], [e1, d1]); for (let k = 0; k <= n; k++) { const f = k / n; path.push(cen.clone().addScaledVector(v0, Math.sin((1 - f) * th) / Math.sin(th)).addScaledVector(v1, Math.sin(f * th) / Math.sin(th))); } }
    path.push(pts[pts.length - 1]); this.sweep(path, r, seg, caps);
    if (weld && r > 0.03) for (const [p, d] of joints) this.lathe(p.clone().addScaledVector(d, -0.004), d, [[r, 0], [r + 0.0035, 0.0025], [r + 0.0035, 0.0055], [r, 0.008]], seg);
    return this;
  }
  sweep(path, r, seg, caps) {
    const n = path.length; let T = new THREE.Vector3().subVectors(path[1], path[0]).normalize(); let S = new THREE.Vector3().crossVectors(Math.abs(T.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), T).normalize(); let run = rnd() * 3; const P = new THREE.Vector3(), N = new THREE.Vector3(); const o = rnd() * 2;
    // split long straight runs so each piece lands in its own cell and vertex AO/fog stay even
    for (let i = 0; i < n - 1; i++) { const a = path[i], b = path[i + 1], len = a.distanceTo(b); const parts = Math.max(1, Math.ceil(len / 12)); let t0 = i === 0 ? T.clone() : this._t1; let t1 = i < n - 2 ? new THREE.Vector3().subVectors(path[i + 2], a).normalize() : new THREE.Vector3().subVectors(b, a).normalize(); const seg3 = new THREE.Vector3().subVectors(b, a).normalize(); if (i === 0) t0 = seg3.clone(); this._t1 = t1; const s0 = S.clone().addScaledVector(t0, -S.dot(t0)).normalize(); const s1 = s0.clone().addScaledVector(t1, -s0.dot(t1)).normalize(); S = s1;
      for (let q = 0; q < parts; q++) { const f0 = q / parts, f1 = (q + 1) / parts; const pa = a.clone().lerp(b, f0), pb = a.clone().lerp(b, f1); this.begin(pa.clone().lerp(pb, 0.5)); const base = this.b.n; for (let k = 0; k <= seg; k++) { const th = (k / seg) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); for (const [pp, ff, rr] of [[pa, f0, run + len * f0], [pb, f1, run + len * f1]]) { const tt = ff === 0 ? t0 : ff === 1 ? t1 : seg3, ss = ff === 0 ? s0 : s1; const bb = N.crossVectors(tt, ss).clone(); N.set(0, 0, 0).addScaledVector(ss, c).addScaledVector(bb, s); P.copy(pp).addScaledVector(N, r); this.v(P, N, th * r + o, rr); } } for (let k = 0; k < seg; k++) { const j = base + k * 2; this.tri(j, j + 2, j + 1); this.tri(j + 1, j + 2, j + 3); } } run += len; }
    if (caps) { const a = path[0], b = path[n - 1]; const d0 = path[0].clone().sub(path[1]).normalize(), d1 = path[n - 1].clone().sub(path[n - 2]).normalize(); this.lathe(a, d0, [[r, 0], [0, 0.0001]], seg); this.lathe(b, d1, [[r, 0], [0, 0.0001]], seg); }
  }
  // rolled sections
  beam(p0, p1, h = 0.25, w = 0.15, { tf = 0.014, tw = 0.009, up = [0, 1, 0] } = {}) { const X = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, -h / 2 + tf], [tw / 2, -h / 2 + tf], [tw / 2, h / 2 - tf], [w / 2, h / 2 - tf], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, h / 2 - tf], [-tw / 2, h / 2 - tf], [-tw / 2, -h / 2 + tf], [-w / 2, -h / 2 + tf]]; return this.extrude(X, p0, p1, up); }
  channel(p0, p1, h = 0.15, w = 0.06, { t = 0.008, up = [0, 1, 0] } = {}) { if (w < 0) t = -t; const a = Math.abs(t), X = [[0, -h / 2], [w, -h / 2], [w, -h / 2 + a], [t, -h / 2 + a], [t, h / 2 - a], [w, h / 2 - a], [w, h / 2], [0, h / 2]]; return this.extrude(w < 0 ? X.reverse() : X, p0, p1, up); }
  angle(p0, p1, s = 0.06, { t = 0.007, up = [0, 1, 0] } = {}) { return this.extrude([[0, 0], [s, 0], [s, t], [t, t], [t, s], [0, s]], p0, p1, up); }
  extrude(X, p0, p1, up = [0, 1, 0]) { p0 = V(p0); p1 = V(p1); const d = new THREE.Vector3().subVectors(p1, p0), len = d.length(); d.divideScalar(len); let u0 = V(up); if (Math.abs(u0.dot(d)) > 0.95) u0 = new THREE.Vector3(1, 0, 0); const x = new THREE.Vector3().crossVectors(u0, d).normalize(), y = new THREE.Vector3().crossVectors(d, x); const parts = Math.max(1, Math.ceil(len / 14)), P = new THREE.Vector3(), N = new THREE.Vector3(); const o = rnd() * 4, n = X.length;
    for (let q = 0; q < parts; q++) { const a = (len * q) / parts, b = (len * (q + 1)) / parts; this.begin(p0.clone().addScaledVector(d, (a + b) / 2)); let run = 0; for (let i = 0; i < n; i++) { const e = X[i], f = X[(i + 1) % n], l = Math.hypot(f[0] - e[0], f[1] - e[1]); const nx = (f[1] - e[1]) / l, ny = -(f[0] - e[0]) / l; N.set(0, 0, 0).addScaledVector(x, nx).addScaledVector(y, ny); const ids = []; for (const [c, s, uu] of [[e, a, run], [f, a, run + l], [f, b, run + l], [e, b, run]]) { P.copy(p0).addScaledVector(d, s).addScaledVector(x, c[0]).addScaledVector(y, c[1]); ids.push(this.v(P, N, uu + o, s + o)); } this.tri(ids[0], ids[1], ids[2]); this.tri(ids[0], ids[2], ids[3]); run += l; } }
    // end caps as a fan is only right for convex shapes, so cap I/C/L sections with their web and flange quads
    const cap = (s, sg) => { this.begin(p0.clone().addScaledVector(d, s)); const N2 = d.clone().multiplyScalar(sg); const rects = n === 12 ? [[X[0], X[2]], [X[8], X[6]], [X[10], X[4]]] : n === 8 ? [[X[0], X[2]], [X[7], X[5]], [X[0], X[4]]] : n === 6 ? [[X[0], X[2]], [X[0], X[4]]] : null; if (!rects) return; for (const [e, f] of rects) { const c = [[e[0], e[1]], [f[0], e[1]], [f[0], f[1]], [e[0], f[1]]]; const id = c.map((q) => { P.copy(p0).addScaledVector(d, s).addScaledVector(x, q[0]).addScaledVector(y, q[1]); return this.v(P, N2, q[0], q[1]); }); const fl = (f[0] - e[0]) * (f[1] - e[1]) > 0; if (fl === sg > 0) { this.tri(id[0], id[1], id[2]); this.tri(id[0], id[2], id[3]); } else { this.tri(id[0], id[2], id[1]); this.tri(id[0], id[3], id[2]); } } }; cap(0, -1); cap(len, 1); return this; }
  bolts(o, axis, R, n, s = 0.012, h = 0.012, ph = 0) { return this.as(this.cat === 'main' ? 'detail' : this.cat, () => { o = V(o); const w = V(axis).normalize(); const a0 = Math.abs(w.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const u = new THREE.Vector3().crossVectors(a0, w).normalize(), v = new THREE.Vector3().crossVectors(w, u); for (let i = 0; i < n; i++) { const t = ((i + 0.5 + ph) / n) * Math.PI * 2; const p = o.clone().addScaledVector(u, Math.cos(t) * R).addScaledVector(v, Math.sin(t) * R); this.lathe(p, w, [[s, 0], [s, h * 0.8], [s * 0.8, h], [0, h]], 6); this.lathe(p.clone().addScaledVector(w, h), w, [[s * 0.55, 0], [s * 0.55, h * 0.8], [0, h * 0.85]], 6); } }); }
  // ---- colliders and walkable surfaces (world space)
  solid(x0, y0, z0, x1, y1, z1) { this.boxes.push([Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1)]); return this; }
  post(x, z, r, y0, y1) { this.cyls.push([x, z, r, y0, y1]); return this; }
  floor(x0, z0, x1, z1, y, kind = 'grate') { this.floors.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y, kind }); return this; }
  ramp(x0, z0, x1, z1, y0, y1, axis, kind = 'grate') { this.floors.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), y0, y1, axis, kind }); return this; }

  // bake a loose part back into the static buffers
  absorb(me) { me.updateMatrix(); const g = me.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, A = g.attributes.aMat, C = g.attributes.aCol, x = this.X; this.X = me.matrix; const o = this.cat; this.cat = 'main'; this.begin(new THREE.Vector3()); const b0 = this.b.n, q = new THREE.Vector3(), n = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { this.ml = A.getX(i); this.mch = A.getY(i); this.mw = A.getZ(i); this.me = A.getW(i); this.mc = [C.getX(i), C.getY(i), C.getZ(i)]; this.v(q.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i), T.getX(i), T.getY(i)); } for (let i = 0; i < g.index.count; i += 3) this.b.idx.push(b0 + g.index.getX(i), b0 + g.index.getX(i + 1), b0 + g.index.getX(i + 2)); this.X = x; this.cat = o; g.dispose(); this.me = 0; this.mch = 0; }

  // turn buffers into meshes
  build(scene, mats) {
    const out = []; const cfg = { main: [mats.uber, LAYER.MAIN], detail: [mats.uber, LAYER.DETAIL], ground: [mats.ground, LAYER.GROUND], grate: [mats.grate, LAYER.GRATE], sign: [mats.sign, LAYER.DETAIL], signMain: [mats.sign, LAYER.MAIN], far: [mats.uber, LAYER.SKY], glass: [mats.uber, LAYER.ROOFGLASS] };
    for (const b of this.bufs.values()) { if (!b.n) continue; const [m, l] = cfg[b.cat]; const me = new THREE.Mesh(b.geometry(), m); me.layers.set(l); me.matrixAutoUpdate = false; me.userData.cat = b.cat; scene.add(me); out.push(me); }
    this.bufs.clear(); return out;
  }
  // a separate movable mesh modelled around its own origin
  part(fn, mats, cat = 'main') { const o = this.fixed, x = this.X, c = this.cat; this.fixed = new Buf(); this.X = new THREE.Matrix4(); this.cat = 'part'; fn(this); const g = this.fixed.geometry(); this.fixed = o; this.X = x; this.cat = c; const me = new THREE.Mesh(g, cat === 'sign' ? mats.sign : mats.uber); me.layers.set(cat === 'main' ? LAYER.MAIN : LAYER.DETAIL); return me; }
}
export { V };
