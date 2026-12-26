// Screenshots of fixed cameras. usage: node tools/shots.mjs outDir "cam=1&q=high" "cam=2" ... [--size 1280x720]
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2); const si = args.indexOf('--size'); let [W, H] = [1280, 720]; if (si >= 0) { [W, H] = args[si + 1].split('x').map(Number); args.splice(si, 2); }
const out = args.shift(); fs.mkdirSync(out, { recursive: true });
const srv = await createServer({ server: { port: 5199, hmr: false, watch: null }, logLevel: 'error' }); await srv.listen();
const b = await chromium.launch(); let bad = 0;
// one page, reused for every view that shares a quality level
const qi = args.indexOf('--q'); const Q = qi >= 0 ? args.splice(qi, 2)[1] : 'high';
const p = await b.newPage({ viewport: { width: W, height: H } }); let log = [];
p.on('console', (m) => { if (!/GPU stall|ReadPixels|vite/.test(m.text())) log.push(`[${m.type()}] ${m.text().slice(0, 1500)}`); if (m.type() === 'error') bad++; }); p.on('pageerror', (e) => { log.push('PAGEERROR ' + (e.stack || e.message).slice(0, 900)); bad++; });
let t = Date.now(); await p.goto(`http://localhost:5199/?shot=1&q=${Q}&q.tex=${process.env.TEX || 512}`); try { await p.waitForFunction(() => document.title === 'READY', null, { timeout: 200000 }); } catch { log.push('TIMEOUT'); bad++; } console.log('load', Date.now() - t, 'ms\n  ' + log.join('\n  ')); log = [];
if (!bad) for (const q of args) { t = Date.now(); const info = await p.evaluate((s) => window.NS.shot(s), q); const d = await p.evaluate(() => document.getElementById('c').toDataURL('image/jpeg', 0.9)); const f = `${out}/${q.replace(/[^\w.=-]+/g, '_')}.jpg`; fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log(f, Date.now() - t, 'ms calls/tris', info.join('/'), log.join('\n  ')); log = []; }
await b.close(); await srv.close(); process.exit(bad ? 1 : 0);
