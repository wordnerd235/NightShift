// Renders the synthesised sound offline for a set of situations and measures level, peak and brightness.
// It cannot tell whether something sounds good, only that it is there, balanced and not clipping. usage: node tools/audio.mjs
import { createServer } from 'vite'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const srv = await createServer({ server: { port: 5411, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen(); const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' })); await p.goto('http://localhost:5411/blank.html');
const rows = await p.evaluate(async () => {
  const { Sound } = await import('/src/game/audio.js'); const SR = 44100, SEC = 5, out = [];
  const plant = (o = {}) => ({ pumpA: { run: true }, pumpB: { run: false }, ruptured: false, flow: 80, T: 85, Pg: 2, xv250: 0, psv: 0, ...o });
  const base = { pos: { x: 12, y: 1.7, z: 17 }, fwd: { x: 0, y: 0, z: -1 }, cover: { c: 0 }, rain: 1, flareL: 1.4, siren: false, dawn: 0, fire: 0 };
  const cases = { 'rain in the open': {}, 'rain under sheet roof': { cover: { c: 1, roof: 'sheet' } }, 'rain under grating': { cover: { c: 0.6, roof: 'grate' } }, 'beside pump, running': { pos: { x: 11.8, y: 1.7, z: 3.6 }, cover: { c: 1, roof: 'sheet' } }, 'beside pump, tripped': { pos: { x: 11.8, y: 1.7, z: 3.6 }, cover: { c: 1, roof: 'sheet' }, plant: plant({ pumpA: { run: false }, flow: 0 }) }, 'valve station': { pos: { x: -2.9, y: 1.7, z: 4.2 }, cover: { c: 0.6, roof: 'grate' } }, 'reactor at 115 C': { pos: { x: 2, y: 1.7, z: 4 }, cover: { c: 0.6, roof: 'grate' }, plant: plant({ T: 115 }) }, 'relief valve open': { plant: plant({ T: 150, psv: 1, Pg: 11 }) }, 'flare at 38 m': { flareL: 38 }, 'evacuation siren': { siren: true }, 'plant horn': { horn: 9 }, 'radio call': { speak: 1 }, 'thunder at 700 m': { thunder: 700 }, 'explosion': { boom: 1 }, 'dawn, rain stopped': { rain: 0, dawn: 1 } };
  for (const [name, o] of Object.entries(cases)) {
    let ctx; window.AudioContext = function () { ctx = new OfflineAudioContext(1, SR * SEC, SR); return ctx; }; const s = new Sound(); s.start(); const st = { ...base, plant: plant(), ...o };
    for (let i = 0; i < 120; i++) s.update(0.05, st); if (o.horn) s.hornOn = 9; s.update(0.05, st); if (o.speak) s.speak('Control to field. Read me TG-201 please.'); if (o.thunder) s.thunder(o.thunder, 1.6); if (o.boom) s.boom(1.6);
    const d = (await ctx.startRendering()).getChannelData(0); const a = Math.floor(SR * 1.7), n = d.length - a; let sq = 0, pk = 0, zc = 0; for (let i = a; i < d.length; i++) { sq += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); if ((d[i] >= 0) !== (d[i - 1] >= 0)) zc++; } out.push([name, 20 * Math.log10(Math.sqrt(sq / n) + 1e-9), pk, zc / 2 / (n / SR)]);
  } return out;
});
console.log('situation                 level dB   peak   crossings Hz'); for (const [n, l, k, z] of rows) console.log(`${n.padEnd(25)} ${l.toFixed(1).padStart(7)} ${k.toFixed(2).padStart(7)} ${z.toFixed(0).padStart(9)}${k > 1 ? '   CLIPS' : ''}${!Number.isFinite(l) || l < -70 ? '   SILENT' : ''}`);
await b.close(); await srv.close();
