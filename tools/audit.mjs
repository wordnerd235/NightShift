// Geometry audit. Walks everywhere the player can stand and looks for the mistakes that make a scene feel broken:
//   1. backs of one-sided surfaces and geometry that comes closer than the camera's near plane (walls that vanish)
//   2. pieces that do not touch anything that touches the ground (floating objects)
//   3. pipes that end in the air
// usage: node tools/audit.mjs [--step 1.0]
import { createServer } from 'vite';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const a = process.argv.slice(2), step = +(a[a.indexOf('--step') + 1] || 1.2) || 1.2;
const srv = await createServer({ server: { port: 5210, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch(); let bad = 0; const V = 3;
const page = async (q) => { const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => { console.log('PAGEERROR', (e.stack || e.message).slice(0, 900)); bad++; }); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
  await p.goto(`http://localhost:5210/tools/audit.html?step=${step}&${q}`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.RESULT || window.FAILED, null, { timeout: 150000 }).catch(() => { bad++; console.log('TIMEOUT', q); }); return (await Promise.race([p.evaluate(() => window.RESULT), new Promise((r) => setTimeout(r, 3000))])) ?? null; };
const [g0, ...v0] = await Promise.all([page('job=graph'), ...Array.from({ length: V }, (_, i) => page(`job=views&part=${i}&of=${V}`))]); await b.close(); await srv.close();
const seen = new Set(), r = { pieces: 0, pipes: 0, floating: [], ends: [], ...g0, spots: v0[0]?.spots, views: v0.flatMap((v) => v?.views ?? []).sort((x, y) => y.n - x.n).filter((v) => { const k = v.what + v.src.replace(/ at .*/, ''); return !seen.has(k) && seen.add(k); }) };
const f = (v) => v.map((x) => x.toFixed(2)).join(', ');
console.log(`walkable spots ${r.spots}, pieces ${r.pieces}, pipes ${r.pipes}`);
console.log(`\nBACK FACES OR CLIPPING (${r.views.length} places)`); for (const v of r.views.slice(0, 60)) console.log(`  at ${f(v.at)}: ${v.what} ${v.n} px, sees ${v.src}`);
console.log(`\nFLOATING (${r.floating.length} groups)`); for (const g of r.floating.slice(0, 90)) console.log(`  ${g.n} pieces, ${f(g.min)} to ${f(g.max)}   ${g.src.map((x) => x.split(' < ').slice(0, 2).join('<')).slice(0, 2).join(' | ')}`);
console.log(`\nOPEN PIPE ENDS (${r.ends.length})`); for (const g of r.ends.slice(0, 120)) console.log(`  ${f(g.p)} r ${g.r.toFixed(3)}   ${g.src}`);
process.exit(bad || r.views.length || r.floating.length || r.ends.length ? 1 : 0);
