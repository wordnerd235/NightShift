import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
// Regression: textureLod on a shadow sampler becomes SampleCmp in Direct3D. That fails in vertex shaders, so on Windows the rain,
// splash and steam shaders were recompiled every frame until the browser stopped the page.
test('no textureLod on a shadow sampler', () => { for (const f of fs.readdirSync('src/render')) { const s = fs.readFileSync(`src/render/${f}`, 'utf8'); const names = new Set(['tLamp', 'tSun', ...[...s.matchAll(/sampler2DShadow\s+(\w+)/g)].map((m) => m[1])]); for (const n of names) assert.ok(!new RegExp(`textureLod\\(\\s*${n}\\b`).test(s), `${f}: use SHTEX(${n}, ...)`); } });
