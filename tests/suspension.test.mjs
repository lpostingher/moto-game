// node tests/suspension.test.mjs: mergulha ao frear, agacha ao acelerar, assenta parada, e as rodas não saem do chão
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
const three = new URL('../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => s === 'three' ? { url: '${three}', shortCircuit: true } : next(s, c);`));
const { createSuspension, CAR } = await import('../src/suspension.js'), { createBike, WHEEL } = await import('../src/bike.js'), { Vector3: V } = await import('three'), { GLTFLoader } = await import('../vendor/GLTFLoader.js');
for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
  const s = createSuspension(), run = (t, a, o = {}) => { let top = 0; for (let i = 0; i < t / dt; i++) { v += a * dt; s.update({ v, dt, ...o }); top = Math.max(top, Math.abs(s.front.c)); } return top; }; let v = 0;
  run(1, 8); assert.ok(s.rear.c > .02 && s.front.c < -.02 && s.pose.dive < 0, 'agacha ao acelerar');
  run(1, -14); assert.ok(s.front.c > .05 && s.rear.c < -.03 && s.pose.dive > .05, 'mergulha ao frear');
  run(4, 0); assert.ok(Math.abs(s.front.c) + Math.abs(s.rear.c) < .001, 'assenta');
  s.update({ v, y: .13, dt }); assert.ok(s.front.c > .08 - 1e-9 && s.pose.h < -.05, 'degrau: a roda sobe, o corpo fica'); run(4, 0, { y: .13 }); assert.ok(Math.abs(s.front.c) < .001);
  s.update({ v, y: 40, dt }); assert.equal(s.front.c, 0, 'teleporte');
}
for (const dt of [1 / 60, 1 / 20]) { // carro: mesma mola, mais a rolagem da carroceria
  const s = createSuspension(CAR, { front: 1.3, rear: -1.3 }), run = (t, a, o = {}) => { for (let i = 0; i < t / dt; i++) { v += a * dt; s.update({ v, dt, ...o }); } }; let v = 12;
  run(1.5, -4); assert.ok(s.pose.dive > .005 && s.pose.dive < .04, 'carro mergulha ao frear: ' + s.pose.dive); run(4, 0); assert.ok(Math.abs(s.pose.dive) < 1e-3 && Math.abs(s.pose.h) < 1e-3, 'carro assenta');
  run(1.5, 3); assert.ok(s.pose.dive < -.004, 'carro agacha ao arrancar'); run(3, 0, { side: 3 }); assert.ok(s.pose.roll > .01 && s.pose.roll < .06, 'na curva para a esquerda tomba para a direita: ' + s.pose.roll);
  run(3, 0); assert.ok(Math.abs(s.pose.roll) < 1e-3); s.update({ v, dt, slope: .03 }); assert.ok(s.pose.roll < -.015, 'chão inclina, a carroceria demora'); run(3, 0, { slope: .03 }); assert.ok(Math.abs(s.pose.roll) < 1e-3, 'e acompanha');
}
const open = async f => { const b = readFileSync(new URL(f, import.meta.url)); return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')).scene; };
for (const file of ['../moto_scrambler.glb', '../moto_scrambler_leve.glb']) {
  const bike = createBike(await open(file), await open('../assets/piloto.glb'), { contact: false }), q = new V(); let off = 0, miss = 0, v = 26, foot = 9;
  for (const [a, lean] of [[0, 0], [-15, 0], [9, 0], [-15, .5], [-15, -.5], [-15, 0], [0, 0]]) for (let i = 0; i < 40; i++) {
    v = Math.max(0, v + a / 60); miss = Math.max(miss, bike.update({ steerAngle: 0, lean, spin: 0, v, gas: a > 0, brake: a < 0, offroad: false, dt: 1 / 60 })); bike.root.updateMatrixWorld(true);
    const roll = bike.rider.parent.rotation.z; for (const n of ['RodaDianteira', 'RodaTraseira']) { bike.root.getObjectByName(n).getWorldPosition(q); off = Math.max(off, Math.abs(-Math.sin(roll) * q.x + Math.cos(roll) * q.y - (n === 'RodaTraseira' ? .335 : WHEEL))); }
    if (v === 0 && i > 30) foot = Math.min(foot, bike.pilot.bones.footL.getWorldPosition(q).y);
  }
  console.log(file, 'roda fora do chão (m):', off.toFixed(4), 'alcance:', miss.toFixed(4), 'pé:', foot.toFixed(3)); assert.ok(off < .012 && miss < .02 && foot > .095);
}
console.log('ok');
