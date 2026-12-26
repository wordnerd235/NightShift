import * as THREE from 'three';
import { Gfx } from './render/gfx.js';
import { U } from './render/shading.js';
import { makeSky, makeRain, Steam, S } from './render/atmos.js';
import { World } from './world/world.js';
import { CAMS } from './cams.js';
import { LIGHT } from './config.js';

const P = new URLSearchParams(location.search);
const t0 = performance.now();
const gfx = new Gfx(document.getElementById('c'), P.get('q') || 'high');
makeSky(gfx.scene, gfx.q); const rain = makeRain(gfx.fx, gfx); const steam = new Steam(gfx.fx, gfx);
const world = new World(gfx, steam);
U.uAmbU.value.setRGB(...LIGHT.ambientUp); U.uAmbD.value.setRGB(...LIGHT.ambientDown); U.uFogC.value.setRGB(...LIGHT.fogColor); U.uFog.value.set(LIGHT.fogDensity, LIGHT.fogScatter, 0, 0);
gfx.scene.updateMatrixWorld(true);
gfx.lamps.renderStatic(gfx.renderer, gfx.scene); gfx.renderRainMap(); gfx.renderSunShadow(new THREE.Vector3(0.5, 0.8, 0.35)); gfx.renderFlareShadow(new THREE.Vector3(58, 72, -112));
gfx.captureEnv([-1.2, 2.6, 4.6]);
function apply(P) { // review cameras and looks, also callable from the screenshot tool without a reload
  const cam = CAMS[P.get('cam') || '1'] ?? CAMS['1']; gfx.camera.position.set(...cam.p); gfx.camera.lookAt(...cam.t); gfx.camera.fov = cam.fov ?? 68; gfx.camera.updateProjectionMatrix();
  const f = +(P.get('flash') || 0); U.uSunC.value.setRGB(2.9 * f, 4.1 * f, 6.4 * f); U.uAmbU.value.setRGB(...LIGHT.ambientUp); U.uAmbU.value.r += .06 * f; U.uAmbU.value.g += .092 * f; U.uAmbU.value.b += .15 * f; S.uFlash.value.set(-0.4, 0.35, -1, 1.2 * f);
  const l = gfx.lamps.flash; l.power = P.get('light') === '1' ? 60 : 0; l.pos.copy(gfx.camera.position).add(new THREE.Vector3(0.15, -0.2, 0)); gfx.camera.getWorldDirection(l.dir); gfx.lamps.basis(l);
}
apply(P);
window.NS = { gfx, world, U, S, THREE, shot(q) { apply(new URLSearchParams(q)); U.uTime.value = 7.3; world.cull(gfx.camera.position, 34); gfx.render(); const px = new Uint8Array(4), gl = gfx.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [gfx.mainCalls, gfx.mainTris]; } };
addEventListener('resize', () => gfx.resize());
let frames = 0; const shot = P.has('shot');
function loop(t) { U.uTime.value = shot ? 7.3 + frames * 0.016 : t / 1000; world.cull(gfx.camera.position, 34); gfx.render(); frames++; if (frames === 1) console.log('first frame ms', Math.round(performance.now() - t0), gfx.gpu, 'calls', gfx.mainCalls, 'tris', gfx.mainTris, gfx.W, gfx.H); if (shot && frames >= 1) { document.title = 'READY'; return; } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
