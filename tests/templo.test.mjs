// node tests/templo.test.mjs: o prédio entre o Ortafrutti e a vinícola é reconhecido no mapa, só ele, e ainda tem o tamanho para que templo.js foi desenhado
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
const three = new URL('../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s === 'three' ? { url: '${three}', shortCircuit: true } : next(s, c);`));
const { W, L, isTemplo } = await import('../src/templo.js'), { alignLots, clearMill, clearPosto, widenAvenue } = await import('../src/lots.js');
const map = JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url))); clearMill(map); clearPosto(map); widenAvenue(map, 'Avenida Independência'); alignLots(map, b => /^Cooperativa Agrícola Cair/.test(b.n));
const [{ p }, ...more] = map.buildings.filter(isTemplo); assert.ok(!more.length && p.length === 4);
const size = i => Math.max(...p.map(q => q[i])) - Math.min(...p.map(q => q[i])); assert.ok(Math.abs(size(0) - W) < 1 && Math.abs(size(1) - L) < 1, `prédio de ${size(0)} x ${size(1)} m`);
console.log('ok');
