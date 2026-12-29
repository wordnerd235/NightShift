// Records the radio voices with Google Cloud Text-to-Speech (Chirp 3 HD) and packs them into two files:
//   src/voice/voice.mp3   every clip, one after another
//   src/voice/index.json  where each sentence starts, how long its data is, and how long it plays
// Only needed when a line changes: the finished files are in the repository and the game needs no key.
//
// usage: node tools/voice.mjs --list            count what is missing, and the characters Google would bill
//        node tools/voice.mjs --sample out/     a few lines in several voices, as separate files, to choose from
//        node tools/voice.mjs --redo "words"    take again every line that contains these words (each take differs a little)
//        node tools/voice.mjs                   record what is missing and rebuild the pack
// Needs ffmpeg, and an API key for texttospeech.googleapis.com: a network secret with the header X-Goog-Api-Key in a
// cloud session, or the variable GOOGLE_TTS_KEY elsewhere. The key is never written to a file.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { allLines, C, F } from '../src/sim/lines.js';
const MAIN = process.argv[1] === fileURLToPath(import.meta.url);
if (MAIN && process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) { const c = spawn(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1' } }); process.exit(await new Promise((r) => c.on('exit', (k) => r(k ?? 1)))); }

export const VOICES = { control: 'en-US-Chirp3-HD-Charon', field: 'en-US-Chirp3-HD-Aoede' };
const SITE = 'https://wordnerd235.github.io/NightShift/'; // the key only answers to the owner's own site, so say which site this is for
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'src/voice'), CACHE = path.join(ROOT, '.voice-cache'), PACK = path.join(OUT, 'voice.mp3'), INDEX = path.join(OUT, 'index.json');

// What the voice is asked to read. Tags and numbers are written the way an operator says them.
const D = ['oh', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = '- - twenty thirty forty fifty sixty'.split(' ');
export const speakable = (t) => t.replace(/\u2019/g, "'").replace(/P&ID/g, 'P and I D').replace(/\b([A-Z]{1,4})-(\d)(\d)(\d)([AB])?\b/g, (_, a, x, y, z, s) => `${[...a].join(' ')} ${D[x]}-${D[y]}-${D[z]}${s ? '-' + s : ''}`).replace(/\b01:56\b/g, 'one fifty-six').replace(/(\d+)\.(\d)\b/g, (_, a, b) => `${a === '0' ? 'zero' : D[a] ?? a} point ${b === '0' ? 'zero' : D[b]}`).replace(/\b1(\d)(\d)\b/g, (m, a, b) => (m === '100' ? m : `one ${a === '0' ? 'oh ' + D[b] : a === '1' ? TEENS[b] : TENS[a] + (b === '0' ? '' : '-' + D[b])}`)).replace(/\bto HAND\b/g, 'to hand');

const run = (cmd, args, input) => new Promise((ok, no) => { const c = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] }), o = []; let e = ''; c.stdout.on('data', (d) => o.push(d)); c.stderr.on('data', (d) => { e += d; }); c.on('error', no); c.on('exit', (k) => (k ? no(new Error(`${cmd}: ${e.slice(-300)}`)) : ok(Buffer.concat(o)))); c.stdin.on('error', () => {}); c.stdin.end(input); });
export async function google(text, voice) {
  const headers = { 'content-type': 'application/json', 'x-goog-api-key': process.env.GOOGLE_TTS_KEY || 'from-network' }; headers.referer = SITE;
  for (let i = 0; ; i++) {
    let r; try { r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', { method: 'POST', headers, signal: AbortSignal.timeout(60000), body: JSON.stringify({ input: { text }, voice: { languageCode: 'en-US', name: voice }, audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 24000 } }) }); } catch (e) { if (i > 5) throw e; await new Promise((s) => setTimeout(s, 1000 * 2 ** i)); continue; }
    if (r.ok) return Buffer.from((await r.json()).audioContent, 'base64'); const why = (await r.text()).slice(0, 500); if (![429, 500, 503].includes(r.status) || i > 6) throw new Error(`Google said ${r.status}: ${why}`); await new Promise((s) => setTimeout(s, 1000 * 2 ** i));
  }
}
// Even loudness, silence cut from both ends, and only the band a radio carries. The crackle is added live in the game.
const SR = 24000; const LEVEL = 0.11;
export async function finish(wav) {
  const raw = await run('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', 'highpass=f=180,lowpass=f=5200,acompressor=threshold=-22dB:ratio=3:attack=5:release=90', '-ac', '1', '-ar', String(SR), '-f', 'f32le', 'pipe:1'], wav);
  let x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length >> 2) * 4)); const w = 240, lv = []; for (let i = 0; i + w <= x.length; i += w) { let s = 0; for (let j = 0; j < w; j++) s += x[i + j] ** 2; lv.push(Math.sqrt(s / w)); } const top = Math.max(...lv); if (!(top > 0.005)) throw new Error('silent recording');
  const on = lv.map((v) => v > top * 0.025); const a = Math.max(0, on.indexOf(true) - 2) * w, b = Math.min(x.length, (on.lastIndexOf(true) + 5) * w); x = x.slice(a, b); const loud = lv.filter((v) => v > top * 0.12), rms = Math.sqrt(loud.reduce((s, v) => s + v * v, 0) / loud.length); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); const g = Math.min(LEVEL / rms, 0.95 / pk); const f = 120; for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, i / f, (x.length - i) / f);
  const mp3 = await run('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', 'pipe:1'], Buffer.from(x.buffer, x.byteOffset, x.byteLength)); return { mp3, sec: x.length / SR };
}
const id = (who, text) => createHash('sha1').update(`${VOICES[who]}|${speakable(text)}`).digest('hex').slice(0, 10);

if (MAIN) {
  const arg = process.argv.slice(2);
  if (arg[0] === '--sample') {
    const dir = path.resolve(arg[1] || 'samples'); fs.mkdirSync(dir, { recursive: true }); const line = { control: `${C.brief.hello} ${C.brief.trip}`, field: `${F.tg(96)}` };
    const names = arg.slice(2).length ? arg.slice(2) : ['control:Charon', 'control:Kore', 'field:Aoede', 'field:Puck']; for (const n of names) { const [who, v] = n.split(':'); const { mp3, sec } = await finish(await google(speakable(line[who]), `en-US-Chirp3-HD-${v}`)); fs.writeFileSync(path.join(dir, `${who}-${v}.mp3`), mp3); console.log(who, v, sec.toFixed(1), 's'); } process.exit(0);
  }
  const want = allLines(), old = fs.existsSync(INDEX) && fs.existsSync(PACK) ? JSON.parse(fs.readFileSync(INDEX)) : {}, pack = fs.existsSync(PACK) ? fs.readFileSync(PACK) : null, have = new Map(); for (const [o, n, s, h] of Object.values(old)) have.set(h, { mp3: pack.subarray(o, o + n), sec: s }); // recordings already in the pack are kept
  fs.mkdirSync(CACHE, { recursive: true }); for (const f of fs.readdirSync(CACHE)) { const m = f.match(/^(\w+)_([\d.]+)\.mp3$/); if (m) have.set(m[1], { mp3: fs.readFileSync(path.join(CACHE, f)), sec: +m[2] }); }
  if (arg[0] === '--redo') { if (!arg[1]) throw new Error('--redo needs the words of the line'); for (const [w, t] of want) if (t.includes(arg[1])) { const h = id(w, t); have.delete(h); for (const f of fs.readdirSync(CACHE)) if (f.startsWith(h + '_')) fs.rmSync(path.join(CACHE, f)); } }
  const miss = new Map(want.map(([w, t]) => [id(w, t), [w, t]]).filter(([h]) => !have.has(h))); console.log(`${want.length} sentences, ${miss.size} to record, ${[...miss.values()].reduce((a, [, t]) => a + speakable(t).length, 0)} characters`); if (arg[0] === '--list') process.exit(0);
  const q = [...miss]; let done = 0; const t0 = Date.now(); let fail = null; await Promise.all(Array.from({ length: 6 }, async () => { while (q.length && !fail) { const [h, [w, t]] = q.shift(); try { const c = await finish(await google(speakable(t), VOICES[w])); have.set(h, c); fs.writeFileSync(path.join(CACHE, `${h}_${c.sec.toFixed(3)}.mp3`), c.mp3); if (++done % 100 === 0) console.log(`${done} of ${miss.size}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); } catch (e) { fail ??= new Error(`"${t}": ${e.message}`); } } })); if (fail) { console.error(`Stopped. ${done} recorded and kept in .voice-cache. ${fail.message}`); process.exit(1); }
  const idx = {}, parts = [], at = new Map(); let off = 0; for (const [w, t] of want) { const h = id(w, t), c = have.get(h); if (!at.has(h)) { at.set(h, off); parts.push(c.mp3); off += c.mp3.length; } idx[`${w}|${t}`] = [at.get(h), c.mp3.length, +c.sec.toFixed(3), h]; }
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(PACK, Buffer.concat(parts)); fs.writeFileSync(INDEX, JSON.stringify(idx).replace(/\],"/g, '],\n"')); console.log(`packed ${parts.length} clips, ${(off / 1e6).toFixed(1)} MB`);
}
