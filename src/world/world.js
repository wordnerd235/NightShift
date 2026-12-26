// Assembles the plant and owns everything that moves or can be touched.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { Signs } from './signs.js';
import { Equip } from './equipment.js';
import { buildReactor } from './reactor.js';
import { buildGround, buildRack, buildSubstation, buildSkyline, buildRoadLights } from './surroundings.js';
import { buildUnit } from './unit.js';
import { U } from '../render/shading.js';
import { LAYER } from '../render/layers.js';

export class World {
  constructor(gfx, steam) {
    const k = this.k = new Kit(); const signs = new Signs(gfx.qName === 'low' ? 2048 : 4096);
    const reg = this.reg = { parts: {}, gauges: {}, spots: {}, frozen: [], part: (fn, cat) => k.part(fn, gfx.mats, cat), freeze: (m) => reg.frozen.push(m) };
    const e = new Equip(k, signs, gfx.lamps, reg); this.drips = []; this.act = []; this.glows = [];
    const w = { k, e, s: signs, reg, steam, drips: this.drips, act: this.act, glows: this.glows, lamps: gfx.lamps };
    buildGround(w); buildReactor(w); buildRack(w); buildSubstation(w); buildUnit(w); buildRoadLights(w); buildSkyline(w);
    for (const m of reg.frozen) k.absorb(m);
    this.meshes = k.build(gfx.scene, gfx.mats); for (const m of Object.values(reg.parts)) gfx.scene.add(m); for (const g of Object.values(reg.gauges)) gfx.scene.add(g.mesh);
    U.tSign.value = signs.texture(gfx.renderer); this.details = this.meshes.filter((m) => m.userData.cat === 'detail');
    this.boxes = k.boxes; this.cyls = k.cyls; this.floors = k.floors; this.parts = reg.parts; this.gauges = reg.gauges; this.spots = reg.spots;
    // main lamps also get a halo, drawn only in the mirrored view
    this._halos(gfx, this.glows, LAYER.SKY); this._halos(gfx, gfx.lamps.list.slice(1).map((l) => { const m = l.kind === 'flood' ? 9 : 5; return [l.pos.x, l.pos.y, l.pos.z, m, l.color.r * 1.6, l.color.g * 1.6, l.color.b * 1.6]; }), LAYER.GLOW);
  }
  // soft halos for lamps, used in the puddle reflection and on far lights where ray-marched fog does not reach
  _halos(gfx, list, layer) {
    const n = list.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4), c = new Float32Array(n * 3); list.forEach((q, i) => { a.set(q.slice(0, 4), i * 4); c.set(q.slice(4, 7), i * 3); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true, uniforms: { ...U }, vertexShader: 'in vec4 aP; in vec3 aC; out vec2 vU; out vec3 vC; void main(){ vU=position.xy; vC=aC; vec4 v=viewMatrix*vec4(aP.xyz,1.); v.xyz*=1.-min(aP.w*.25/max(length(v.xyz),.1),.5); v.xy+=position.xy*aP.w*.8; gl_Position=projectionMatrix*v; }', fragmentShader: 'in vec2 vU; in vec3 vC; layout(location=0) out vec4 o; void main(){ float r=length(vU); if(r>1.) discard; float k=.012/(r*r+.012)*(1.-r)*(1.-r); o=vec4(vC*(k*.55+.018*(1.-r)*(1.-r)),0.); }' });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.layers.set(layer); me.renderOrder = 200; gfx.scene.add(me);
  }
  // hide small parts beyond a distance
  cull(cam, far) { for (const m of this.details) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(cam) - s.radius < far; } }
}
