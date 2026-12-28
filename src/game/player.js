// First-person walker: pointer lock look, cylinder-against-boxes collision, stairs, footsteps.
import * as THREE from 'three';
import { GAME } from '../config.js';
import { keepIn } from './zone.js';

export class Player {
  constructor(camera, world, dom) {
    this.cam = camera; this.w = world; this.dom = dom; this.pos = new THREE.Vector3(...GAME.start); this.yaw = GAME.startYaw; this.pitch = -0.04; this.vy = 0; this.keys = new Set(); this.zoom = false; this.enabled = false; this.bob = 0; this.sway = 0; this.onStep = () => {}; this.dist = 0; this.kind = 'concrete'; this.sens = 1; this.fov = camera.fov; this.speed = 0; this.open = false; this.edge = 0;
    addEventListener('keydown', (e) => { if (!this.enabled) return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    addEventListener('mousemove', (e) => { if (!this.enabled) return; const locked = document.pointerLockElement === dom; if (!locked && !this.drag) return; const s = 0.0021 * this.sens * (this.cam.fov / 68); const mx = Math.max(-200, Math.min(200, e.movementX || 0)), my = Math.max(-200, Math.min(200, e.movementY || 0)); this.yaw -= mx * s; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - my * s)); });
    dom.addEventListener('mousedown', (e) => { if (e.button === 2) this.zoom = true; else if (document.pointerLockElement !== dom) this.drag = true; }); addEventListener('mouseup', (e) => { if (e.button === 2) this.zoom = false; this.drag = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
  }
  lock() { try { const r = this.dom.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* falls back to drag-to-look */ } }
  floorAt(x, z, y) { let best = -50, kind = 'concrete'; for (const f of this.w.floors) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; const h = f.axis ? (f.axis === 'z' ? f.y0 + (f.y1 - f.y0) * (z - f.z0) / (f.z1 - f.z0) : f.y0 + (f.y1 - f.y0) * (x - f.x0) / (f.x1 - f.x0)) : f.y; if (h <= y + 0.5 && h > best) { best = h; kind = f.kind; } } return [best, kind]; }
  collide() {
    const p = this.pos, R = 0.27, lo = p.y + 0.38, hi = p.y + 1.72;
    for (let it = 0; it < 2; it++) {
      for (const b of this.w.boxes) { if (b[4] < lo || b[1] > hi) continue; if (p.x < b[0] - R || p.x > b[3] + R || p.z < b[2] - R || p.z > b[5] + R) continue; const cx = Math.max(b[0], Math.min(p.x, b[3])), cz = Math.max(b[2], Math.min(p.z, b[5])); let dx = p.x - cx, dz = p.z - cz; const d = Math.hypot(dx, dz); if (d > R) continue; if (d > 1e-4) { p.x = cx + dx / d * R; p.z = cz + dz / d * R; } else { const e = [p.x - b[0], b[3] - p.x, p.z - b[2], b[5] - p.z], m = e.indexOf(Math.min(...e)); if (m === 0) p.x = b[0] - R; else if (m === 1) p.x = b[3] + R; else if (m === 2) p.z = b[2] - R; else p.z = b[5] + R; } }
      for (const c of this.w.cyls) { if (c[4] < lo || c[3] > hi) continue; const dx = p.x - c[0], dz = p.z - c[1], d = Math.hypot(dx, dz), m = c[2] + R; if (d < m && d > 1e-4) { p.x = c[0] + dx / d * m; p.z = c[1] + dz / d * m; } }
    }
    const [x, z, m] = keepIn(p.x, p.z, this.open); if (m > 0) { p.x = x; p.z = z; this.edge = 0.25; } // the edge of the work area
  }
  update(dt) {
    this.edge = Math.max(0, this.edge - dt); const k = this.keys, f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), s = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0); if (k.has('ArrowLeft')) this.yaw += 1.7 * dt; if (k.has('ArrowRight')) this.yaw -= 1.7 * dt;
    let want = 0; if (this.enabled && (f || s)) want = (k.has('ShiftLeft') || k.has('ShiftRight') ? GAME.run : GAME.walk) * (this.zoom ? 0.45 : 1); this.speed += (want - this.speed) * Math.min(1, dt * 9);
    if (f || s) { const l = Math.hypot(f, s), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw); this.dir = [(-sn * f + cs * s) / l, (-cs * f - sn * s) / l]; }
    if (this.dir && this.speed > 0.02) { const n = Math.max(1, Math.ceil(this.speed * dt / 0.15)); for (let i = 0; i < n; i++) { this.pos.x += this.dir[0] * this.speed * dt / n; this.pos.z += this.dir[1] * this.speed * dt / n; this.collide(); const [h, kind] = this.floorAt(this.pos.x, this.pos.z, this.pos.y); this.kind = kind; if (h > this.pos.y - 0.45) { this.pos.y += (h - this.pos.y) * Math.min(1, 14 * dt / n + 0.25); this.vy = 0; } } this.dist += this.speed * dt; const stride = this.speed > 3.4 ? 1.25 : 0.78; if (this.dist > stride) { this.dist = 0; this.onStep(this.kind, this.speed); } }
    const [h] = this.floorAt(this.pos.x, this.pos.z, this.pos.y); if (this.pos.y > h + 0.02) { this.vy -= 9.8 * dt; this.pos.y = Math.max(h, this.pos.y + this.vy * dt); if (this.pos.y === h) this.vy = 0; } else { this.pos.y = h; this.vy = 0; }
    this.bob += this.speed * dt * 4.0; const a = Math.min(1, this.speed / 2.5) * GAME.bob; const c = this.cam; c.position.set(this.pos.x + Math.cos(this.yaw) * Math.cos(this.bob) * a * 0.5, this.pos.y + GAME.eye + Math.abs(Math.sin(this.bob)) * a, this.pos.z - Math.sin(this.yaw) * Math.cos(this.bob) * a * 0.5); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const tf = this.zoom ? GAME.zoomFov : GAME.fov; if (Math.abs(c.fov - tf) > 0.05) { c.fov += (tf - c.fov) * Math.min(1, dt * 11); c.updateProjectionMatrix(); }
  }
  // how much of the rain is kept off: { c: 0..1, roof: 'sheet' | 'grate' | null }
  cover() { const { x, y, z } = this.pos; const inb = (a, b, c, d) => x > a && x < c && z > b && z < d; if (inb(9.9, 9.7, 15, 13.9)) return { c: 1, roof: 'sheet' }; if (inb(9.3, -0.7, 16.3, 5.1)) return { c: 0.95, roof: 'sheet' }; if (y < 4 && inb(-5.2, -4.2, 5.2, 4.2)) return { c: 0.55, roof: 'grate' }; if (y > 4 && y < 8 && inb(-5.1, -4.1, 5.1, -0.5)) return { c: 0.55, roof: 'grate' }; if (inb(-24, -13, 30, -7.8)) return { c: 0.4, roof: 'grate' }; return { c: 0, roof: null }; }
}
