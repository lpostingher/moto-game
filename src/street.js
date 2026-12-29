import * as THREE from 'three';
import { clone } from '../vendor/SkeletonUtils.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { createFleet, MODELS, paintFor } from './fleet.js';
import { createTraffic, createWalkers } from './traffic.js';
import { footway } from './avenue.js';
import { walker, pose, lit } from './walker.js';
import { createSuspension, SUSP, CAR, MOUNT } from './suspension.js';
import { LAMPS } from './night.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

// A avenida viva: carros estacionados e andando, motos e pedestres. As regras de quem anda estão em traffic.js; aqui é carregar e desenhar.
const CARS = 22, BIKES = 5, PEOPLE = 44, KINDS = 10, SEE = 120; // carros e motos andando; pedestres, quantos modelos há e até onde aparecem (m)

/** A moto e o piloto do jogo congelados em malhas simples, uma por material, para os motoqueiros da rua. As rodas giram e a suspensão trabalha no shader (fleet.js): aRig diz de que roda é cada ponto e quanto ele a acompanha, com os mesmos pesos de rigSuspension. */
function freeze(bike) {
  const groups = new Map(), inv = bike.root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3(), under = (o, a) => { for (; o; o = o.parent) if (o === a) return true; return false; }, arm = bike.back.parent;
  bike.root.traverse(o => {
    if (!o.isMesh || o.material.transparent || bike.mirrors.panes.includes(o) || o.material.isMeshBasicMaterial) return; const g = o.geometry, A = g.attributes, c = A.position.count, pos = new Float32Array(c * 3), nor = new Float32Array(c * 3), uv = new Float32Array(c * 2), rig = new Float32Array(c * 2), k = under(o, bike.front) ? 1 : under(o, bike.back) ? 2 : 0, flex = g.morphAttributes.position?.[0], part = under(o, bike.steer) ? 1 : MOUNT; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M);
    for (let i = 0; i < c; i++) { rig[i * 2] = k; rig[i * 2 + 1] = k ? 1 : flex ? flex.getY(i) * part : o.parent === arm ? Math.max(0, A.position.getZ(i) / bike.back.position.z) : 0; p.fromBufferAttribute(A.position, i); n.fromBufferAttribute(A.normal, i); if (o.isSkinnedMesh) { q.copy(p).addScaledVector(n, .001); o.applyBoneTransform(i, p); o.applyBoneTransform(i, q); n.subVectors(q, p); } n.applyMatrix3(N).normalize().toArray(nor, i * 3); p.applyMatrix4(M).toArray(pos, i * 3); if (A.uv) uv.set([A.uv.getX(i), A.uv.getY(i)], i * 2); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(pos, 3)); f.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); f.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); f.setAttribute('aRig', new THREE.BufferAttribute(rig, 2)); f.setIndex(g.index ? [...g.index.array] : [...Array(c).keys()]); groups.has(o.material) ? groups.get(o.material).push(f) : groups.set(o.material, [f]);
  });
  return [...groups].map(([m, list]) => { const material = m.clone(), paint = /Pintura|capacete/.test(m.name); material.envMap = null; if (paint) { material.color.set('#fff'); material.map = null; } return { material, paint, geometry: mergeGeometries(list) }; }); // tanque e capacete recebem a cor de cada moto; envMap nulo: vale o céu da cena
}

/** Centro da lanterna traseira, [y, z] na moto. */
function tail(bike) { const box = new THREE.Box3(); bike.root.traverse(o => { if (o.isMesh && o.material.name === 'LanternaVermelha') box.expandByObject(o); }); const p = bike.root.worldToLocal(box.getCenter(new THREE.Vector3())); return [p.y, p.z]; }

export async function createStreet({ scene, world, bike }) {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, { plan, parked } = world, list = [], up = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3();
  const [fleet, ...folk] = await Promise.all([createFleet(scene, { night: () => LAMPS.value }), ...Array.from({ length: KINDS }, async (_, i) => {
    const [g, map] = await Promise.all([new GLTFLoader().loadAsync(`./assets/pessoa_${i}.glb`), new THREE.TextureLoader().loadAsync(`./assets/pessoa_${i}.webp`)]); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
    const material = lit(new THREE.MeshStandardMaterial({ map, alphaTest: .4, roughness: .85, side: THREE.DoubleSide })); g.scene.traverse(o => { if (o.isMesh) { o.material = material; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); return g.scene; })]);
  for (let i = 0; i < 20; i++) bike.update({ steerAngle: 0, lean: 0, spin: 0, v: 9, gas: false, brake: false, offroad: false, dt: .05, bump: () => 0 }); bike.root.updateMatrixWorld(true); const hub = o => { const p = bike.root.worldToLocal(o.getWorldPosition(new THREE.Vector3())); return [p.y, p.z]; }, hubs = [hub(bike.front), hub(bike.back)]; fleet.add('piloto', freeze(bike), hubs); MODELS.piloto = { l: 2.1, wide: .8, h: 1.15, moto: true, axle: { front: hubs[0][1], rear: hubs[1][1] }, head: hub(bike.lamp), tail: tail(bike) };

  /** Apoia o veículo no piso, uma roda em cada canto (a moto, só nos dois eixos). Quem anda tem mola: ground fica no chão, com as rodas, e m é o corpo em cima dela. */
  const floor = (x, z) => world.H(x, z) + world.floor(x, z), B = new THREE.Matrix4(), turn = new THREE.Euler(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function settle(v, dt = 0) {
    const q = MODELS[v.model], fx = Math.sin(v.h), fz = Math.cos(v.h), { front: a, rear: b } = q.axle ?? { front: v.l * .3, rear: -v.l * .3 }, w = v.wide * .45, f = floor(v.x + fx * a, v.z + fz * a), r = floor(v.x + fx * b, v.z + fz * b), y = r + (f - r) * -b / (a - b);
    const e = v.moves && v.moto ? 0 : floor(v.x + fz * w, v.z - fx * w) - floor(v.x - fz * w, v.z + fx * w), g = v.ground ?? v.m; Z.set(fx * (a - b), f - r, fz * (a - b)).normalize(); X.set(fz * 2 * w, e, -fx * 2 * w).normalize(); up.crossVectors(Z, X).normalize(); X.crossVectors(up, Z); g.makeBasis(X, up, Z).setPosition(v.x, y, v.z);
    if (!v.moves) return; if (!v.susp) { v.susp = createSuspension(v.moto ? SUSP : CAR, q.axle); v.pose = v.susp.pose; v.lean = 0; v.h0 = v.h; }
    const side = dt > 0 ? THREE.MathUtils.clamp(v.v * wrap(v.h - v.h0) / dt, -3, 3) : 0; v.h0 = v.h; // m/s²; o limite apara as quinas do traçado nos retornos
    if (dt > 0) { v.lean += (v.moto ? Math.atan(side / 9.8) - v.lean : 0) * Math.min(1, 5 * dt); v.susp.update({ v: v.v, lean: v.lean, y, pitch: Math.atan((f - r) / (a - b)), slope: Math.atan(e / (2 * w)), side, dt }); v.pose = v.susp.pose; }
    v.m.copy(g); if (v.moto) v.m.multiply(B.makeRotationZ(-v.lean)); v.m.multiply(B.makeRotationFromEuler(turn.set(v.pose.dive, 0, v.pose.roll)).setPosition(0, v.pose.h, 0));
  }
  for (const p of parked) { const v = { ...p, m: new THREE.Matrix4(), tint: new THREE.Color(paintFor(p.model, rnd)), spin: rnd() * 6 }; settle(v); list.push(v); }
  const names = Object.keys(MODELS).filter(k => MODELS[k].w), total = names.reduce((s, k) => s + MODELS[k].w, 0), draw = () => { let q = rnd() * total; return names.find(k => (q -= MODELS[k].w) <= 0) ?? names[0]; }, every = Math.round((CARS + BIKES) / BIKES);
  const traffic = createTraffic(plan, Array.from({ length: CARS + BIKES }, (_, i) => { const name = i % every === 2 ? 'piloto' : draw(); return { name, l: MODELS[name].l, wide: MODELS[name].wide, moto: name === 'piloto' }; }), rnd);
  for (const c of traffic.cars) { Object.assign(c, { moves: true, m: new THREE.Matrix4(), ground: new THREE.Matrix4(), tint: new THREE.Color(c.moto ? ['#d23b2b', '#f1efe8', '#2c5fb0', '#30343a', '#3f8f52'][rnd() * 5 | 0] : paintFor(c.model, rnd)) }); list.push(c); }
  const near = new Map(); for (const t of world.trees) near.set((t.x / 4 | 0) + ',' + (t.z / 4 | 0), [...(near.get((t.x / 4 | 0) + ',' + (t.z / 4 | 0)) ?? []), t]);
  const tree = (x, z) => [-1, 0, 1].some(i => [-1, 0, 1].some(j => near.get(((x / 4 | 0) + i) + ',' + ((z / 4 | 0) + j))?.some(t => Math.hypot(t.x - x, t.z - z) < .75)));
  const walkers = createWalkers(plan, footway(plan, (x, z) => !world.solid({ x, z }, .3) && !tree(x, z)), PEOPLE, rnd);
  walkers.people.forEach((p, i) => { const root = clone(folk[i % KINDS]), k = .95 + rnd() * .08; root.scale.setScalar(k); root.position.y = -100; scene.add(root); Object.assign(p, walker(root, i)); });
  let voice = null;
  return { sound(v) { voice = v; }, people: walkers.people, traffic, fleet, plan, clear: s => traffic.clear(s), hit: (s, r) => traffic.hit(s, r),
    update(dt, s, camera, mirrors = false, rain = 0) {
      if (dt > 0) { walkers.step(dt, s, traffic.cars); traffic.step(dt, s); voice?.update(traffic.cars, s, camera, rain); }
      for (const c of traffic.cars) if (c.held) c.susp = null; else settle(c, dt); /* quem reentra na avenida vem com a mola assentada */ fleet.draw(list, camera, mirrors);
      for (const p of walkers.people) { const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); p.root.visible = d < SEE; if (!p.root.visible) continue; p.root.position.set(p.x, floor(p.x, p.z), p.z); p.root.rotation.y = p.h; pose(p, dt, s); }
    } };
}
