// Boot: check the GPU, build the renderer and the world, then hand over to the game or to a fixed review camera.
import * as THREE from 'three';
import './ui.css';
import { Gfx } from './render/gfx.js';
import { U } from './render/shading.js';
import { makeSky, makeRain, Steam, S } from './render/atmos.js';
import { World } from './world/world.js';
import { Game } from './game/game.js';
import { menu } from './game/hud.js';
import { runBench } from './game/bench.js';
import { get } from './game/store.js';
import { openContext, startGuard, fail, info, migrate } from './game/start.js';
import { CAMS } from './cams.js';
import { LIGHT, GFX, FLARE } from './config.js';

const P = new URLSearchParams(location.search), load = document.getElementById('load'), t0 = performance.now(), shot = P.has('shot');
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function gpuName(gl) { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); }
const short = (n) => n.replace(/^ANGLE \(([^,]*), /, '').replace(/ Direct3D.*$| \(0x.*$|, D3D.*$|\)$/g, '').trim();
const saved = () => get('nightshift') || {};

async function boot() {
  if (!shot) migrate();
  const canvas = document.getElementById('c'), { gl, why } = await openContext(canvas, shot, tick); if (!gl) return fail('none', why);
  const name = gpuName(gl);
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(name), igpu = /intel|radeon\(tm\) graphics|radeon graphics|uhd|iris/i.test(name) && !/arc/i.test(name), strong = /rtx|radeon rx|geforce gtx 1[06]|apple m/i.test(name);
  const guard = shot ? null : startGuard(canvas), want = P.get('q') || saved().q || (soft || igpu ? 'low' : strong ? 'high' : 'medium'), q = guard ? guard.begin(GFX.quality[want] ? want : 'medium') : want, lost = () => !!guard?.lost;
  info.gpu = short(name); info.q = q; const stage = (s) => { info.stage = s.toLowerCase(); if (!lost()) load.textContent = s; };
  stage('Building the unit'); await tick();
  const gfx = new Gfx(canvas, GFX.quality[q] ? q : 'medium', gl); const st = saved(); if (P.has('res')) gfx.capH = +P.get('res'); else if (st.res && !shot) gfx.capH = st.res; if (gfx.capH) gfx.resize(); await tick();
  makeSky(gfx.scene, gfx.q); const rain = makeRain(gfx.fx, gfx), steam = new Steam(gfx.fx, gfx, 480); await tick();
  const world = new World(gfx, steam); U.uAmbU.value.setRGB(...LIGHT.ambientUp); U.uAmbD.value.setRGB(...LIGHT.ambientDown); U.uFogC.value.setRGB(...LIGHT.fogColor); U.uFog.value.set(LIGHT.fogDensity, LIGHT.fogScatter, 0, 0); gfx.scene.updateMatrixWorld(true);
  const game = new Game(gfx, world, steam, rain, P); gfx.scene.updateMatrixWorld(true); await tick();
  info.stage = 'preparing shaders'; await gfx.compileAll((i, n) => { if (!lost()) load.textContent = `Preparing shaders, ${i} of ${n}. The first start takes longest`; }, tick, lost); if (lost()) return;
  stage('Painting surfaces'); await tick(); await gfx.makeTextures(tick); await gfx.settle(tick); if (lost()) return;
  stage('Placing the lights'); await tick();
  gfx.lamps.renderStatic(gfx.renderer, gfx.scene); await gfx.settle(tick); gfx.renderRainMap(); gfx.renderSunShadow(new THREE.Vector3(0.5, 0.8, 0.35)); gfx.renderFlareShadow(new THREE.Vector3(FLARE.base[0] + 6, FLARE.tip + 14, FLARE.base[2] + 2)); await gfx.settle(tick); if (lost()) return; gfx.captureEnv(game.env); await gfx.settle(tick); if (lost()) return;
  addEventListener('resize', () => gfx.resize());
  const edge = /Edg\//.test(navigator.userAgent); const gpu = { warn: soft || igpu, text: soft ? `Running on a software renderer (${short(name)}). Turn on hardware acceleration in the browser, or expect a slideshow.` : igpu ? `Running on ${short(name)}. To use the NVIDIA or AMD chip instead, open ${edge ? 'edge' : 'chrome'}://flags/#force-high-performance-gpu, choose Enabled, then Restart. The NVIDIA Control Panel alone does not do it.` : `Graphics: ${short(name)}` };
  const bench = () => runBench(game, gfx, world, gpu.warn ? gpu.text : '', () => { game.newShift(); openMenu(false); }); const openMenu = (paused) => { game.state = paused ? 'pause' : 'menu'; menu(game.hud.root, { paused, set: game.set, gpu, go: () => game.begin(), bench, fresh: () => { document.getElementById('menu')?.remove(); game.newShift(); game.begin(); }, change: (k, v) => game.change(k, v) }); }; game.onPause = () => openMenu(true);

  // fixed camera for reviews: ?cam=1..13, with &flash=0..1 &light=1 &dawn=0..1 &rain=0..1, or a free camera with &p=x,y,z&t=x,y,z&fov=. Process state: &cause= &T= &state=esd|flare|psv|loss|dawn &speed= &seed=
  const fixed = (Q) => { const c = { ...(CAMS[Q.get('cam') || '1'] ?? CAMS[1]) }; for (const k of ['p', 't']) if (Q.has(k)) c[k] = Q.get(k).split(',').map(Number); game._look(new THREE.Vector3(...c.p), new THREE.Vector3(...c.t), +(Q.get('fov') || c.fov || 68)); game.storm.calm = 0; game.storm.dawn = +(Q.get('dawn') || 0); game.storm._dawnSh = false; U.uRain.value = Q.has('rain') ? +Q.get('rain') : 1; const f = +(Q.get('flash') || 0); game.storm.fl = f ? { dir: new THREE.Vector3(-0.4, 0.35, -1), bolt: false } : null; game.storm.apply(f); gfx.lamps.flash.power = 0; if (Q.get('light') === '1') { game.state = 'play'; game.torch = true; game.td = null; game._torch(); game.torch = false; } };
  window.NS = { gfx, world, game, U, S, THREE, CAMS, shot(qs) { const Q = new URLSearchParams(qs); game.state = 'review'; fixed(Q); U.uTime.value = 7.3; if (Q.has('T')) game.shift.jump({ T: +Q.get('T') }); game.flare.L = 0; for (let i = 0; i < 120; i++) game.flare.update(0.05, +(Q.get('fl') || 1.4)); if (Q.has('boom')) { game.ball.age = 0; game.gone = 1; } else { game.ball.age = -1; game.gone = 0; } for (let i = 0; i < 20; i++) game._machines(0.1); if (Q.has('boom')) { const b = +Q.get('boom'), e = game.end; for (let i = 0; i < 30; i++) game._weather(b / 30); game.end = e; } game.gfx.grade.exposure = 1 - 0.20 * Math.min(1, game.flare.k) + 0.10 * game.storm.dawn; game.gfx.grade.warm = Math.min(1, game.flare.k * 0.5 + game.storm.dawn * 0.6); if (Q.has('env')) gfx.captureEnv(game.env); fixed(Q); game.hud.root.style.display = Q.has('ui') ? '' : 'none'; return NS.draw(); }, draw() { world.cull(gfx.camera.position, 34); gfx.render(); const px = new Uint8Array(4), gl = gfx.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [gfx.mainCalls, gfx.mainTris]; } };
  if (!shot) { // draw everything the endings need once, so nothing stutters later
    stage('Drawing the first frame'); await tick(); if (lost()) return; game.flare.f.set(20); game.ball.age = 0; game.ball.update(1); game.fire.set(6); game.storm.bolt.visible = true; game._look(new THREE.Vector3(...CAMS[1].p), new THREE.Vector3(0, 3, 0), 68); world.cull(gfx.camera.position, 34); gfx.render(); game.newShift(); game.storm.bolt.visible = false; await gfx.settle(tick); const e = gl.getError(); if (e && !lost()) { gpu.warn = true; gpu.text += ` This browser reported graphics error ${e}, so parts of the picture may be missing.`; } }
  await tick(); if (lost()) return; guard?.ready(); info.stage = 'in the game'; if (guard?.note) { gpu.warn = true; gpu.text += ` ${guard.note}`; }
  load.style.opacity = 0; setTimeout(() => load.remove(), 900);
  if (shot) { NS.shot(P.toString()); console.log('first frame ms', Math.round(performance.now() - t0), gfx.gpu, 'calls', gfx.mainCalls, 'tris', gfx.mainTris, gfx.W, gfx.H); document.title = 'READY'; if (!P.has('run')) return; }
  if (P.has('bench')) bench(); else if (P.has('cam')) { game.state = 'cam'; fixed(P); } else if (P.has('autostart') || P.has('state')) { game.begin(); game.jump(); } else openMenu(false);

  // main loop with a frame cap and adaptive resolution
  let last = performance.now(), acc = 0, avg = 16, n = 0, hold = 3, fT = 0, fN = 0, fMax = 0; const skip = +(P.get('skip') || 1), cap = 1000 / (+(P.get('maxfps') || 144)) - 1.2;
  const loop = (now) => { if (lost()) return; requestAnimationFrame(loop); if (now - last < cap) return; const ms = now - last; last = now; const dt = Math.min(0.1, ms / 1000); if (game.state === 'pause' || game.state === 'bench') return; if (game.state === 'report') { if ((acc += ms) < 250) return; acc = 0; }
    U.uTime.value += dt; if (game.state === 'cam') { game.storm.enabled = !P.has('flash'); game.storm.update(dt); game.flare.update(dt, 1.4); game._machines(dt); } else game.update(dt);
    n++; if (skip > 1 && n % skip) return; world.cull(gfx.camera.position, 34); gfx.render(); avg += (ms - avg) * 0.06; hold -= dt; fT += ms; fN++; fMax = Math.max(fMax, ms); if (fT > 500) { game.hud.fps.textContent = game.set.fps || P.has('fps') ? `${Math.round(1000 * fN / fT)} fps, worst ${fMax.toFixed(0)} ms\n${gfx.W}x${gfx.H}` : ''; NS.fps = 1000 * fN / fT; fT = fN = fMax = 0; }
    if (hold <= 0 && !P.has('fixedres') && game.state !== 'report') { const T = 1000 / GFX.targetFps; if (avg > T * 1.12 && gfx.scale > GFX.minScale) { gfx.scale = Math.max(GFX.minScale, gfx.scale - 0.1); gfx.resize(); hold = 1.6; avg = T; } else if (avg < T * 0.72 && gfx.scale < 1) { gfx.scale = Math.min(1, gfx.scale + 0.1); gfx.resize(); hold = 4; avg = T; } } };
  requestAnimationFrame(loop);
}
boot().catch((e) => { console.error(e); fail('error', e.message); });
