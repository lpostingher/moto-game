// node tests/cantina.test.mjs: os prédios do conjunto alto da vinícola cabem no contorno do mapa, não se cruzam e ficam fora das ruas
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
const three = new URL('../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s === 'three' ? { url: '${three}', shortCircuit: true } : next(s, c);`));
const { LESTE, OESTE } = await import('../src/cantina.js'), { alignLots, clearMill, clearPosto, clip, splitVinicola, walk, widenAvenue } = await import('../src/lots.js'), { closestOnSeg, inside, roadFinder, signedArea } = await import('../src/geo.js');
const map = JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url))); clearMill(map); clearPosto(map); widenAvenue(map, 'Avenida Independência'); alignLots(map, b => /^Cooperativa Agrícola Cair/.test(b.n));
const { a, b, back } = splitVinicola(map), lot = map.buildings.find(q => /^Cooperativa Vinícola Garibaldi/.test(q.n) && q.k === 'industrial').p, near = roadFinder(map.roads);
const rect = (p, q, [s0, s1, d0, d1]) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; return [[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map(([s, d]) => [p[0] + u[0] * s + u[1] * d, p[1] + u[1] * s - u[0] * d]); };
const all = [...Object.entries(LESTE).map(([n, r]) => [n, rect(a, b, r)]), ...OESTE.map((r, i) => ['nave ' + i, rect(back, a, r)])];
const out = q => inside(...q, lot) ? 0 : Math.min(...lot.map((c, i) => closestOnSeg(...q, c, lot[(i + 1) % lot.length]).d));
for (const [n, p] of all) for (const q of p) { assert.ok(out(q) < 2.5, `${n} sai ${out(q).toFixed(1)} m do contorno`); const r = near(...q, 30); assert.ok(!r || r.d > walk(r.road), `${n} na rua`); }
/** Área comum entre dois retângulos: recorta um pelos lados do outro. */
const common = (p, q) => { const c = [0, 1].map(k => q.reduce((s, v) => s + v[k], 0) / 4); q.forEach((v, i) => { const w = q[(i + 1) % 4]; let n = [w[1] - v[1], v[0] - w[0]]; if ((c[0] - v[0]) * n[0] + (c[1] - v[1]) * n[1] < 0) n = n.map(x => -x); p = p.length ? clip(p, v, n) : p; }); return p.length > 2 ? Math.abs(signedArea(p)) : 0; };
all.forEach(([n, p], i) => { for (const [m, q] of all.slice(i + 1)) assert.ok(common(p, q) < 25, `${n} e ${m} se cruzam: ${common(p, q).toFixed(0)} m²`); });
console.log('ok');
