// Lightning: scheduling, flash curve, branching bolt, thunder callback. Also the weather blend used by the endings.
import * as THREE from 'three';
import { U } from './shading.js';
import { S } from './atmos.js';
import { LAYER } from './layers.js';
import { LIGHT, STORM } from '../config.js';

export class Storm {
  constructor(gfx, onThunder) { this.g = gfx; this.on = onThunder; this.next = 5; this.t = 0; this.fl = null; this.reduced = false; this.enabled = true; this.k = 0; this.dawn = 0; this.calm = 0; this.lampK = 1;
    this.bg = new THREE.BufferGeometry(); this.bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 6 * 400), 3)); this.bm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: { uK: { value: 0 } }, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uK; layout(location=0) out vec4 o; void main(){ o=vec4(vec3(.72,.84,1.)*uK,0.); }' }); this.bolt = new THREE.Mesh(this.bg, this.bm); this.bolt.frustumCulled = false; this.bolt.visible = false; this.bolt.layers.set(LAYER.SKY); this.bolt.renderOrder = 150; gfx.scene.add(this.bolt); }
  strike({ dist = 300 + Math.random() ** 1.6 * 3400, az, bolt } = {}) {
    const cam = this.g.camera.position; if (az === undefined) { const v = new THREE.Vector3(); this.g.camera.getWorldDirection(v); az = Math.random() < 0.55 ? Math.atan2(v.z, v.x) + (Math.random() - 0.5) * 1.5 : Math.random() * 6.283; }
    const near = Math.max(0, 1 - dist / 3600); const dir = new THREE.Vector3(Math.cos(az), 0.42 + 0.5 * near + Math.random() * 0.25, Math.sin(az)).normalize(); const n = this.reduced ? 1 : 2 + Math.floor(Math.random() * 2), str = []; let t = 0; for (let i = 0; i < n; i++) { str.push([t, i ? 0.35 + Math.random() * 0.6 : 1]); t += 0.09 + Math.random() * 0.24; }
    this.fl = { t: 0, str, amp: (0.22 + 0.9 * near * near) * (this.reduced ? STORM.reducedAmp : 1), dir, end: t + 1.2, bolt: false }; this.g.renderSunShadow(dir);
    if (bolt ?? (dist < 2600 && Math.random() < 0.75)) this._bolt(cam, az, dist); this.on?.(dist, dist / STORM.soundSpeed);
  }
  _bolt(cam, az, dist) {
    const P = this.bg.attributes.position; let n = 0; const D = Math.min(1100, Math.max(420, dist)), bx = cam.x + Math.cos(az) * D, bz = cam.z + Math.sin(az) * D, rt = [-Math.sin(az), Math.cos(az)]; const seg = (a, b, w) => { if (n + 6 > P.count) return; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; const q = (p, s) => [bx + rt[0] * (p[0] + nx * s), p[1] + ny * s, bz + rt[1] * (p[0] + nx * s)]; const v = [q(a, -1), q(b, -1), q(b, 1), q(a, -1), q(b, 1), q(a, 1)]; for (const c of v) P.setXYZ(n++, ...c); };
    const walk = (x, y, w, sl, dep) => { const st = 14 + Math.random() * 12; while (y > (dep ? 40 : -10)) { const nx = x + sl * st + (Math.random() - 0.5) * st * 1.5, ny = y - st * (0.55 + Math.random() * 0.8); seg([x, y], [nx, ny], w); x = nx; y = ny; w *= 0.993; if (dep < 2 && Math.random() < 0.11) walk(x, y, w * 0.45, (Math.random() - 0.5) * 2.2, dep + 1); if (dep && Math.random() < 0.07) break; } }; walk((Math.random() - 0.5) * 60, 560, D * 0.0013, (Math.random() - 0.5) * 0.5, 0); this.bg.setDrawRange(0, n); P.needsUpdate = true; this.fl.bolt = true; }
  update(dt) {
    if (this.enabled) { this.t += dt; if (this.t > this.next) { this.t = 0; const [a, b] = STORM.interval; this.next = a + Math.random() * (b - a); this.strike(); } }
    let k = 0; const f = this.fl; if (f) { f.t += dt; for (const [t0, a] of f.str) { const x = f.t - t0; if (x < 0) continue; k += a * (this.reduced ? Math.min(1, x / 0.35) * Math.exp(-Math.max(0, x - 0.35) * 2.4) : Math.exp(-x * 9) * Math.min(1, x / 0.012) + 0.16 * Math.exp(-x * 2.6)); } k = Math.min(1.25, k) * f.amp; if (f.t > f.end) { this.fl = null; k = 0; } }
    this.apply(k * (1 - this.calm));
  }
  // write light uniforms for the current flash, dawn and lamp level
  apply(k) {
    this.k = k; const d = this.dawn, c = U.uSunC.value, F = STORM.flash; if (d > 0.01 && k < 0.02) { c.setRGB(...LIGHT.dawnSun).multiplyScalar(d * d); if (!this._dawnSh) { this._dawnSh = true; this.g.renderSunShadow(new THREE.Vector3(0.80, 0.16, -0.46)); } } else c.setRGB(F[0] * k, F[1] * k, F[2] * k);
    const a = U.uAmbU.value, A = LIGHT.ambientUp, B = LIGHT.dawnAmbient; a.setRGB(A[0] * (1 - d) + B[0] * d + 0.045 * k, A[1] * (1 - d) + B[1] * d + 0.07 * k, A[2] * (1 - d) + B[2] * d + 0.12 * k); const g = LIGHT.ambientDown; U.uAmbD.value.setRGB(g[0] * (1 + d * 5), g[1] * (1 + d * 5), g[2] * (1 + d * 5));
    const fo = LIGHT.fogColor; U.uFogC.value.setRGB(fo[0] + 0.155 * d + 0.018 * k, fo[1] + 0.175 * d + 0.027 * k, fo[2] + 0.215 * d + 0.047 * k); S.uDawn.value = d; S.uGlow.value = 1 - 0.85 * d; if (this.fl) { const v = this.fl.dir; S.uFlash.value.set(v.x, v.y, v.z, 1.25 * k); } else S.uFlash.value.w = 0; const on = !!this.fl?.bolt && k > 0.05; this.bolt.visible = on; this.bm.uniforms.uK.value = this.reduced ? 5 * k : 26 * k;
  }
}
