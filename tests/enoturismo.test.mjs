// node tests/enoturismo.test.mjs: a frente baixa da vinícola sai inteira do contorno do mapa; os corpos cabem nela; muros fora das entradas, da calçada e das paredes
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
const three = new URL('../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s === 'three' ? { url: '${three}', shortCircuit: true } : next(s, c);`));
const { MUROS, PARTS } = await import('../src/enoturismo.js'), { alignLots, clearMill, clearPosto, splitVinicola, walk, widenAvenue } = await import('../src/lots.js'), { inside, roadFinder, signedArea } = await import('../src/geo.js');
const map = JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url))); clearMill(map); clearPosto(map); widenAvenue(map, 'Avenida Independência'); alignLots(map, b => /^Cooperativa Agrícola Cair/.test(b.n));
const area = p => Math.abs(signedArea(p)), big = map.buildings.find(b => /^Cooperativa Vinícola Garibaldi/.test(b.n) && b.k === 'industrial'), before = area(big.p), { o, u } = splitVinicola(map), lot = map.buildings.at(-1);
assert.equal(lot.k, 'enoturismo'); assert.ok(Math.abs(area(big.p) + area(lot.p) - before) < before * .01, 'a divisão perdeu ou repetiu terreno');
const F = (s, t) => [o[0] + u[0] * s - u[1] * t, o[1] + u[1] * s + u[0] * t], near = roadFinder(map.roads);
for (const { s0, s1, t0, t1 } of PARTS) { assert.ok(inside(...F((s0 + s1) / 2, (t0 + t1) / 2), lot.p)); const w = area([F(s0, t0), F(s1, t0), F(s1, t1), F(s0, t1)]); assert.ok(w > 0); }
const total = PARTS.reduce((s, p) => s + (p.s1 - p.s0) * (p.t1 - p.t0), 0); assert.ok(Math.abs(total / area(lot.p) - 1) < .08, `corpos ${total | 0} m², terreno ${area(lot.p) | 0} m²`);
for (const [a, b, t] of MUROS) { for (let s = a; s <= b; s += .5) { const r = near(...F(s, t), 30); assert.ok(r.d > walk(r.road), `muro na calçada em s = ${s}`); const p = PARTS.find(p => s >= p.s0 && s < p.s1) ?? PARTS[0]; assert.ok(t - p.t1 > 1.5, 'muro na parede'); } for (const s of [20.6, 50, 71.3]) assert.ok(s < a - 1 || s > b + .9, `muro na frente da porta ${s}`); }
console.log('ok');
