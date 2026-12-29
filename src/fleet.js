import * as THREE from 'three';
import { contactMaterial } from './bike.js';

// Frota: carros e motos de assets/veiculos.bin (feito por tools/build_vehicles.html; autores e licenças em assets/veiculos_LICENSE.md).
// Cada modelo é um só desenho instanciado por distância: perto, completo; longe, simples. Frente em +z, origem no chão.
const NEAR = 42, FAR = 330, MAX = 96; // m até onde vai a versão completa e até onde se desenha; veículos por modelo
/** Medidas de cada modelo (m): comprimento, largura da carroceria e altura. `w` é a frequência na rua. */
export const MODELS = {
  logan: { l: 4.25, wide: 1.74, h: 1.55, w: 3 }, punto: { l: 3.84, wide: 1.66, h: 1.42, w: 3 }, hatch: { l: 4.04, wide: 1.7, h: 1.52, w: 4 }, duster: { l: 4.31, wide: 1.82, h: 1.68, w: 3 }, amarok: { l: 5.25, wide: 1.95, h: 1.8, w: 1.6 }, furgao: { l: 5, wide: 2.05, h: 2.25, w: 1 },
  fusca: { l: 4.07, wide: 1.55, h: 1.63, w: 1 }, kombi: { l: 4.5, wide: 1.72, h: 1.95, w: .8 }, seda: { l: 4.55, wide: 1.76, h: 1.5, w: 3 }, civic: { l: 4.07, wide: 1.7, h: 1.32, w: 1.2 }, picape: { l: 4.9, wide: 1.72, h: 1.58, w: 1 },
  dt125: { l: 2.15, wide: .6, h: 1.3, w: 0, moto: true }, r3: { l: 2.09, wide: .6, h: 1.15, w: 0, moto: true }, derbi: { l: 1.75, wide: .6, h: 1.2, w: 0, moto: true },
};
/** Cores das ruas do Brasil: branco, prata, preto e cinza na maioria. Fusca e Kombi têm as da época. */
const PAINT = ['#f2f3f2', '#f2f3f2', '#e9eae8', '#a9aeb1', '#a9aeb1', '#8b9195', '#15171a', '#15171a', '#3a3f45', '#4b5157', '#8e1f22', '#7a1a1e', '#1d3f73', '#28557f'], OLD = ['#d9d2bd', '#3b8c9e', '#a33a2c', '#5f7f5a', '#e3b04a', '#f0ede2', '#27527a'];
export const paintFor = (model, r) => { const a = /fusca|kombi/.test(model) ? OLD : model === 'furgao' ? PAINT.slice(0, 4) : PAINT; return a[r() * a.length | 0]; };

/** Rodas e suspensão no shader. A matriz de cada veículo é a do corpo, que a mola mexe; o que é da roda (w = 1; no garfo, entre 0 e 1) desfaz esse movimento e fica no chão. iPose: metros rodados, descida, mergulho, rolagem. */
const RIG = `attribute vec4 iPose; uniform vec2 uWheel[5];
vec3 wheel(vec3 v, float k, vec2 c) { if (k < .5) return v; float a = iPose.x / uWheel[int(k)].x, s = sin(a), o = cos(a); v.yz -= c; v.yz = vec2(v.y * o - v.z * s, v.y * s + v.z * o); v.yz += c; return v; }
vec3 unspring(vec3 v, float w) { if (w <= 0.) return v; vec3 q = v; q.y -= iPose.y; float s = sin(iPose.z), o = cos(iPose.z); q.yz = vec2(q.y * o + q.z * s, q.z * o - q.y * s); s = sin(iPose.w); o = cos(iPose.w); q.xy = vec2(q.x * o + q.y * s, q.y * o - q.x * s); return mix(v, q, w); }
`, axles = list => Array.from({ length: 5 }, (_, i) => new THREE.Vector2(...(list[i - 1] ?? [0, 0]))); // cada roda é [altura do eixo = raio, z]

export async function createFleet(scene, { base = './assets/', night }) {
  const [head, bin] = await Promise.all([fetch(base + 'veiculos.json').then(r => r.json()), fetch(base + 'veiculos.bin').then(r => r.arrayBuffer())]), kinds = {}, M = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), tint = new THREE.Color();
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  await Promise.all(Object.entries(head).map(async ([name, m]) => {
    const map = m.map ? await new THREE.TextureLoader().loadAsync(`${base}veiculo_${name}.webp`) : white; if (m.map) { map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; }
    if (m.wheels.length) { const z = m.wheels.map(q => q[1]); MODELS[name].axle = { front: Math.max(...z), rear: Math.min(...z) }; }
    const wheels = axles(m.wheels), material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
    material.onBeforeCompile = sh => {
      sh.uniforms.uSkin = { value: map }; sh.uniforms.uWheel = { value: wheels };
      sh.vertexShader = 'attribute vec4 aCol, aMat; attribute vec3 iTint; varying vec4 vCol, vMat; varying vec3 vTint; varying vec2 vSkin;\n' + RIG + sh.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  float wk = floor(aMat.z * 255. + .5); vec2 wc = uWheel[int(wk)]; objectNormal = wheel(objectNormal, wk, vec2(0.));')
        .replace('#include <begin_vertex>', 'vec3 transformed = unspring(wheel(position, wk, wc), step(.5, wk)); vCol = aCol; vMat = aMat; vTint = iTint; vSkin = uv;');
      sh.fragmentShader = 'uniform sampler2D uSkin; varying vec4 vCol, vMat; varying vec3 vTint; varying vec2 vSkin; float paint;\n' + sh.fragmentShader // a pele tem a cor à esquerda (2/3) e a máscara da pintura à direita
        .replace('#include <map_fragment>', 'vec3 skin = vMat.w > .5 ? texture2D(uSkin, vec2(vSkin.x * .6667, vSkin.y)).rgb : vec3(1.); paint = vMat.w > .5 ? sqrt(texture2D(uSkin, vec2(.6667 + vSkin.x * .3333, vSkin.y)).r) : vCol.a; diffuseColor.rgb = vCol.rgb * vCol.rgb * skin * mix(vec3(1.), vTint, paint);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMat.x, .24, paint);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vMat.y * .85, .12, paint);');
    }; material.customProgramCacheKey = () => 'frota'; material.envMapIntensity = 1.15;
    kinds[name] = m.lod.map((l, near) => {
      const g = new THREE.BufferGeometry(), at = (C, n, k) => new C(bin, l.at[k], n), P = at(Int16Array, l.n * 3, 0); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, v => v / 8000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(Int8Array, l.n * 3, 1), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(at(Uint16Array, l.n * 2, 2), 2, true)); g.setAttribute('aCol', new THREE.BufferAttribute(at(Uint8Array, l.n * 4, 3), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(at(Uint8Array, l.n * 4, 4), 4, true)); g.setIndex(new THREE.BufferAttribute(at(Uint16Array, l.i, 5), 1));
      const col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), pose = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('iTint', col); g.setAttribute('iPose', pose); const mesh = new THREE.InstancedMesh(g, material, MAX); for (const a of [mesh.instanceMatrix, col, pose]) a.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.name = `${name}${near ? ' longe' : ''}`; scene.add(mesh); return [{ mesh, col, pose }];
    });
  }));
  // luzes de quem está andando: farol e lanterna, e a poça de luz no asfalto
  const lampMat = new THREE.MeshBasicMaterial(), lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), lampMat, 200), glow = document.createElement('canvas'); glow.width = 64; glow.height = 128; { const c = glow.getContext('2d'), k = c.createRadialGradient(32, 40, 2, 32, 40, 40); k.addColorStop(0, '#fff'); k.addColorStop(.5, '#555'); k.addColorStop(1, '#000'); c.fillStyle = '#000'; c.fillRect(0, 0, 64, 128); c.setTransform(1, 0, 0, 1.7, 0, -6); c.fillStyle = k; c.fillRect(0, 0, 64, 80); }
  const poolMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glow), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: '#6b5f45', polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }), pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 11).rotateX(-Math.PI / 2).translate(0, .24, 5.5), poolMat, 60);
  lamp.setColorAt(0, tint); for (const m of [lamp, pool]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  const blot = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), contactMaterial(), 200); blot.frustumCulled = false; blot.count = 0; scene.add(blot); // sombra de contato: sem ela o veículo parece flutuar
  const back = new THREE.Vector3(), LAMP = new THREE.Matrix4(), hot = new THREE.Color(3.2, 3, 2.5), red = new THREE.Color(1.5, .05, .03), stop = new THREE.Color(4, .15, .08);
  return {
    kinds,
    /** Modelo feito de várias malhas { geometry, material, paint }, igual de perto e de longe; paint: a que recebe a cor. wheels: [altura do eixo, z]; a geometria traz aRig: número da roda (0 = nenhuma) e quanto acompanha a roda. */
    add(name, parts, wheels) { const uWheel = { value: axles(wheels) }, all = parts.map(({ geometry, material, paint }) => { const pose = new THREE.InstancedBufferAttribute(new Float32Array(12 * 4), 4); pose.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute('iPose', pose);
      material.onBeforeCompile = sh => { sh.uniforms.uWheel = uWheel; sh.vertexShader = 'attribute vec2 aRig;\n' + RIG + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = wheel(objectNormal, aRig.x, vec2(0.));').replace('#include <begin_vertex>', 'vec3 transformed = unspring(wheel(position, aRig.x, uWheel[int(aRig.x)]), aRig.y);'); }; material.customProgramCacheKey = () => 'moto da rua';
      const mesh = new THREE.InstancedMesh(geometry, material, 12); if (paint) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(36), 3); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.name = name; scene.add(mesh); return { mesh, col: mesh.instanceColor, pose }; }); kinds[name] = [all, all]; },
    /** list: { model, m: Matrix4 do corpo, ground?: a do chão, pose?: { h, dive, roll }, tint: Color, spin? (m rodados), moves?, brake? }; eye: câmera; mirrors: os retrovisores estão à vista. */
    draw(list, eye, mirrors) {
      for (const k of Object.values(kinds)) for (const l of k.flat()) l.mesh.count = 0; let lamps = 0, pools = 0, blots = 0; const dark = night?.() > .02; eye.getWorldDirection(back);
      for (const v of list) {
        p.setFromMatrixPosition(v.m); const dx = p.x - eye.position.x, dz = p.z - eye.position.z, d = Math.hypot(dx, dz); if (d > FAR || d > (mirrors ? 130 : 25) && dx * back.x + dz * back.z < d * .1) continue; // fora do quadro: nem a sombra aparece
        const parts = kinds[v.model][d < (MODELS[v.model].moto ? NEAR * .6 : NEAR) ? 0 : 1]; if (parts[0].mesh.count >= parts[0].mesh.instanceMatrix.count) continue;
        const q = MODELS[v.model]; if (d < 90 && blots < 200) { LAMP.makeScale(q.wide * (q.moto ? 1.4 : 1.35), 1, q.l * 1.25).setPosition(0, .06, 0).premultiply(v.ground ?? v.m); blot.setMatrixAt(blots++, LAMP); }
        for (const { mesh, col, pose } of parts) { const i = mesh.count++; mesh.setMatrixAt(i, v.m); if (col) v.tint.toArray(col.array, i * 3); pose.setXYZW(i, v.spin ?? 0, v.pose?.h ?? 0, v.pose?.dive ?? 0, v.pose?.roll ?? 0); }
        if (v.moves && (dark || q.moto)) { /* moto anda de farol aceso também de dia */ const y = q.h * .42, z = q.l / 2 - .1; for (const [x, zz, c, s, yy = y] of q.moto ? [[0, q.head[1], hot, .06, q.head[0]], [0, q.tail[1], v.brake ? stop : red, .03, q.tail[0]]] : [[q.wide * .36, z, hot, .085], [-q.wide * .36, z, hot, .085], [q.wide * .4, -z, v.brake ? stop : red, .07], [-q.wide * .4, -z, v.brake ? stop : red, .07]]) if (lamps < 200) { LAMP.makeScale(s, s, s).setPosition(x, yy, zz).premultiply(v.m); lamp.setMatrixAt(lamps, LAMP); lamp.setColorAt(lamps++, c); }
          if (dark && d < 160 && pools < 60) { LAMP.makeTranslation(0, 0, q.l / 2 - .6).premultiply(v.ground ?? v.m); pool.setMatrixAt(pools++, LAMP); } }
      }
      for (const k of Object.values(kinds)) for (const { mesh, col, pose } of k.flat()) { mesh.visible = mesh.count > 0; if (!mesh.visible) continue; mesh.instanceMatrix.needsUpdate = true; if (col) col.needsUpdate = true; pose.needsUpdate = true; }
      blot.count = blots; blot.visible = blots > 0; if (blots) blot.instanceMatrix.needsUpdate = true; lamp.count = lamps; pool.count = pools; lamp.visible = lamps > 0; pool.visible = pools > 0; if (lamps) lamp.instanceMatrix.needsUpdate = lamp.instanceColor.needsUpdate = true; if (pools) pool.instanceMatrix.needsUpdate = true;
    },
  };
}
