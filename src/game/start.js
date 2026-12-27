// Getting a graphics context, and getting out again when the graphics fail. Every failure ends on a screen with a way to retry.
import { get, put } from './store.js';
const KEY = 'nightshift', MARK = 'nightshift-start', DOWN = { high: 'medium', medium: 'low', low: 'low' }, NAME = { high: 'High', medium: 'Medium', low: 'Low' };
const saveQ = (q) => put(KEY, { ...(get(KEY) || {}), q });
let shown = null;

// Asks a few times: just after a graphics crash the browser can need a moment to restart its graphics process.
export async function openContext(canvas, keep, tick) {
  let why = ''; canvas.addEventListener('webglcontextcreationerror', (e) => { why = e.statusMessage || why; });
  const base = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: keep };
  for (const wait of [0, 800, 2200]) { if (wait) await tick(wait); for (const a of [{ ...base, powerPreference: 'high-performance' }, base]) { const gl = canvas.getContext('webgl2', a); if (gl && !gl.isContextLost()) return { gl, why }; } }
  return { gl: null, why };
}

// Remembers a start that never finished, or a crash in play, and starts one quality level lower the next time.
export function startGuard(canvas) {
  const g = { lost: false, note: '', q: null, begin(q) {
    const m = get(MARK); if (m) { q = NAME[m.q] ? DOWN[m.q] : 'low'; saveQ(q); g.note = `The last start didn't finish, so quality is now ${NAME[q]}. You can change it above.`; }
    g.q = q; put(MARK, { q }); return q;
  }, ready() { put(MARK, null); } };
  const t0 = performance.now(); addEventListener('pagehide', () => { if (performance.now() - t0 < 15000) put(MARK, null); }); // closed on purpose, not hung
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (g.lost) return; g.lost = true; put(MARK, null); const q = DOWN[g.q] ?? 'low'; saveQ(q); if (document.pointerLockElement) document.exitPointerLock(); fail('lost', '', q); });
  return g;
}

const TEXT = {
  none: ['The browser gave the game no 3D graphics', '<p>If the game has crashed before, the browser has probably switched 3D off for now. Close every browser window, open the browser again, and come back.</p><p>If that does not help, check that hardware acceleration is on in the browser settings, and update the graphics driver.</p>'],
  lost: ['The graphics stopped responding', '<p>The browser had to stop the game. Try again; if that fails, close every browser window and open the browser again.</p>'],
  error: ['The game could not start', '<p>Try again. If it keeps happening, the message below says what went wrong.</p>'],
};
export function fail(kind, why = '', q = null) {
  if (shown === 'lost') return; shown = kind; // a lost context also causes errors: keep the first message
  document.getElementById('load')?.remove(); const e = document.createElement('div'); e.id = 'load'; e.className = 'fail'; e.innerHTML = `<div><h2>${TEXT[kind][0]}</h2>${TEXT[kind][1]}<p class="q"></p><button class="btn">Try again</button><p class="why"></p></div>`;
  if (q) e.querySelector('.q').textContent = `The next start uses ${NAME[q]} quality.`; e.querySelector('.why').textContent = why ? `Browser message: ${why}` : ''; document.body.append(e);
  e.querySelector('button').onclick = () => { const u = new URL(location.href); if (q && u.searchParams.has('q')) { u.searchParams.set('q', q); location.href = u; } else location.reload(); };
  e.querySelector('button').focus();
}
