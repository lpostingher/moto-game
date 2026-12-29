// node tests/vinicola.test.mjs: o lote ao lado do Ortafrutti ainda tem o tamanho para que vinicola.js foi desenhado, e os tanques cabem no pátio sem se encostar
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
const three = new URL('../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s === 'three' ? { url: '${three}', shortCircuit: true } : next(s, c);`));
const { TANKS, TANK, YARD } = await import('../src/vinicola.js'), { alignLots, clearMill, clearPosto, widenAvenue } = await import('../src/lots.js');
const map = JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url))); clearMill(map); clearPosto(map); widenAvenue(map, 'Avenida Independência'); alignLots(map, b => /^Cooperativa Agrícola Cair/.test(b.n));
const lots = map.buildings.filter(b => /^Cooperativa Vin[ií]cola Garibaldi$/i.test(b.n) && b.k !== 'industrial'); assert.equal(lots.length, 1);
const p = lots[0].p, size = k => Math.max(...p.map(q => q[k])) - Math.min(...p.map(q => q[k])); assert.equal(p.length, 4);
assert.ok(Math.abs(size(0) - 47) < 2 && Math.abs(size(1) - 71) < 2, `lote de ${size(0)} x ${size(1)} m`);
assert.equal(TANKS.length, 18); const [s0, s1, t0, t1] = YARD, m = TANK.r + .5;
TANKS.forEach(([s, t], i) => { assert.ok(s > s0 + m && s < s1 - m && t > t0 + m && t < t1 - m, 'tanque fora do pátio'); for (const [a, b] of TANKS.slice(i + 1)) assert.ok(Math.hypot(a - s, b - t) > TANK.r * 2 + .3, 'tanques encostados'); });
console.log('ok');
