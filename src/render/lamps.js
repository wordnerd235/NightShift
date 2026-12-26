// Lamp registry and the static shadow atlas. Lamps never move, so each tile is drawn once.
import * as THREE from 'three';
import { U, MAXL, LAMP_NEAR, depthMat, gratingDepthMat } from './shading.js';
import { LAYER } from './layers.js';
import { LIGHT } from '../config.js';

const COLS = 4, ROWS = 6;

export class Lamps {
  constructor(tile) {
    this.list = []; this.tile = tile;
    this.rt = new THREE.WebGLRenderTarget(COLS * tile, ROWS * tile, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rt.texture.generateMipmaps = false;
    const d = new THREE.DepthTexture(COLS * tile, ROWS * tile, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; this.rt.depthTexture = d;
    U.tLamp.value = d; U.uAtl.value.set(COLS * tile, ROWS * tile);
    this.cam = new THREE.PerspectiveCamera(90, 1, LAMP_NEAR, 20);
    this.frustum = new THREE.Frustum(); this.sphere = new THREE.Sphere(); this.pm = new THREE.Matrix4();
    // slot 0: flashlight
    this.flash = this.add({ pos: [0, 0, 0], dir: [0, 0, -1], color: [1, 0.93, 0.80], power: 0, range: 24, outer: 19, inner: 5 });
  }
  add({ pos, dir = [0, -1, 0], color = [1, 0.5, 0.14], power = 60, range = 16, outer = 62, inner = 30, shadow = true, name = '', kind = '' }) {
    const d = new THREE.Vector3(...dir).normalize();
    const l = { pos: new THREE.Vector3(...pos), dir: d, color: new THREE.Color(...color), power, range, shadow, name, kind, level: 1, fade: 1, cosO: Math.cos(outer * Math.PI / 180), cosI: Math.cos(inner * Math.PI / 180), fov: Math.min(2 * outer + 6, 160), slot: -1, dirty: true, right: new THREE.Vector3() };
    if (shadow) { l.slot = this.list.filter((x) => x.slot >= 0).length; if (l.slot >= COLS * ROWS) { l.slot = -1; console.warn('shadow atlas full', name); } }
    this.basis(l); this.list.push(l); return l;
  }
  basis(l) { const up = Math.abs(l.dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); l.right.crossVectors(l.dir, up).normalize(); }
  drawShadow(renderer, scene, l, layers) {
    const T = this.tile, cx = l.slot % COLS, cy = (l.slot / COLS) | 0, c = this.cam;
    c.fov = l.fov; c.far = l.range; c.updateProjectionMatrix(); c.position.copy(l.pos);
    const up = new THREE.Vector3().crossVectors(l.right, l.dir);
    c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(l.right, up, l.dir.clone().negate()));
    renderer.setRenderTarget(this.rt); this.rt.viewport.set(cx * T, cy * T, T, T); this.rt.scissor.copy(this.rt.viewport); this.rt.scissorTest = true; renderer.setRenderTarget(this.rt);
    renderer.clear(true, true, false); drawDepth(renderer, scene, c, layers);
  }
  renderStatic(renderer, scene) { for (const l of this.list) if (l.slot > 0) this.drawShadow(renderer, scene, l, [LAYER.MAIN, LAYER.GRATE]); }
  // choose the lamps that can touch this view and upload them
  update(camera, max) {
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pm);
    const act = [this.flash], rest = [];
    for (let i = 1; i < this.list.length; i++) { const l = this.list[i]; if (l.power * l.level <= 0) continue; this.sphere.set(l.pos, l.range); if (!this.frustum.intersectsSphere(this.sphere)) continue; l._k = l.pos.distanceTo(camera.position) - l.range * 0.5; rest.push(l); }
    rest.sort((a, b) => a._k - b._k); act.push(...rest.slice(0, max - 1));
    act.forEach((l, i) => {
      U.uLP.value[i].set(l.pos.x, l.pos.y, l.pos.z, l.range); U.uLD.value[i].set(l.dir.x, l.dir.y, l.dir.z, l.cosO);
      const p = l.power * l.level * (i ? LIGHT.power : 1); U.uLC.value[i].set(l.color.r * p, l.color.g * p, l.color.b * p, l.cosI); U.uLR.value[i].set(l.right.x, l.right.y, l.right.z, 0);
      if (l.slot >= 0) U.uLS.value[i].set((l.slot % COLS) / COLS, ((l.slot / COLS) | 0) / ROWS, 1 / COLS, 1 / Math.tan(l.fov * Math.PI / 360)); else U.uLS.value[i].set(0, 0, 0, 1);
    });
    U.uLN.value = act.length;
  }
}

export function drawDepth(renderer, scene, cam, layers) {
  const om = scene.overrideMaterial;
  if (layers.includes(LAYER.MAIN)) { cam.layers.set(LAYER.MAIN); if (layers.includes(LAYER.ROOFGLASS)) cam.layers.enable(LAYER.ROOFGLASS); scene.overrideMaterial = depthMat; renderer.render(scene, cam); }
  if (layers.includes(LAYER.GRATE)) { cam.layers.set(LAYER.GRATE); scene.overrideMaterial = gratingDepthMat; renderer.render(scene, cam); }
  scene.overrideMaterial = om;
}
