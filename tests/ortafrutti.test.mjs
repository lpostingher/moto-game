// node tests/ortafrutti.test.mjs: o contorno do mapa ainda tem o tamanho para que ortafrutti.js foi desenhado; carros nas vagas sem se encostar; extremosas fora da rua e da porta
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
const three = new URL('../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s === 'three' ? { url: '${three}', shortCircuit: true } : next(s, c);`));
const { CARS, EXTREMOSAS } = await import('../src/ortafrutti.js'), { MODELS } = await import('../src/fleet.js'), { alignLots, clearMill, clearPosto, widenAvenue } = await import('../src/lots.js'), { roadFinder } = await import('../src/geo.js');
const map = JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url))); clearMill(map); clearPosto(map); widenAvenue(map, 'Avenida Independência'); alignLots(map, b => /^Cooperativa Agrícola Cair/.test(b.n));
const [{ p }, ...more] = map.buildings.filter(b => /^Mercado Orta/.test(b.n)); assert.ok(!more.length && p.length === 4);
const x1 = Math.max(...p.map(q => q[0])), z0 = Math.min(...p.map(q => q[1])), w = x1 - Math.min(...p.map(q => q[0])), l = Math.max(...p.map(q => q[1])) - z0; assert.ok(Math.abs(w - 19.4) < 1 && Math.abs(l - 51.5) < 1, `prédio de ${w} x ${l} m`);
const near = roadFinder(map.roads), at = (s, t) => [x1 - .5 - s, z0 + .1 + t]; // o prédio está a menos de 1° dos eixos
for (const [s, t] of EXTREMOSAS) { assert.ok(near(...at(s, t), 20).d > 2.5, 'extremosa na rua ou no meio da calçada'); assert.ok(s < 6.9 || s > 10.9, 'extremosa na frente da porta'); }
CARS.forEach((c, i) => { const m = MODELS[c.model]; assert.ok(c.s + m.l / 2 < -.2, 'carro na parede'); assert.ok(near(...at(c.s - m.l / 2, c.t), 20).d > 3, 'carro no acesso'); for (const o of CARS.slice(i + 1)) assert.ok(Math.abs(c.t - o.t) > (m.wide + MODELS[o.model].wide) / 2 + .3, 'carros encostados'); });
console.log('ok');
