import * as THREE from 'three';

// Suspensão: cada roda tem mola e amortecedor. Compressão em metros, positiva = afundada, 0 = moto parada com o piloto.
export const SUSP = {
  front: { dive: .0052, hz: 1.9, damp: .3, min: -.05, max: .1 },  // dive: m de curso por m/s² de freada; hz: rapidez da mola; damp: 0 balança para sempre, 1 não balança
  rear: { dive: -.0042, hz: 2.1, damp: .32, min: -.06, max: .065 }, // sinal trocado: afunda ao acelerar, levanta ao frear
  corner: .035, // quanto as duas afundam com o peso da curva
};
/** Carros do trânsito: mola mais mole e carroceria que rola para fora da curva. Valores estimados. */
export const CAR = {
  front: { dive: .006, hz: 1.5, damp: .3, min: -.06, max: .08 },
  rear: { dive: -.005, hz: 1.6, damp: .3, min: -.06, max: .08 },
  corner: 0, roll: { lean: .009, hz: 1.5, damp: .3, min: -.07, max: .07 }, // em radianos; lean: rad por m/s² de curva
};
export const MOUNT = .36; // quanto o amortecedor da moto anda por metro de roda
const AXLE = { front: .72, rear: -.72 }, clamp = THREE.MathUtils.clamp, STEP = 1 / 240;

/** Um passo de mola e amortecedor em w (c, u). rise: quanto o chão subiu no quadro; goal: compressão de repouso. */
function spring(w, rise, goal, dt) {
  const n = Math.ceil(dt / STEP), h = dt / n, k = 2 * Math.PI * w.hz;
  for (let i = 0; i < n; i++) { w.c += rise / n - w.u * h; w.u += (k * k * (w.c - goal) + 2 * w.damp * k * (rise / dt - w.u)) * h; if (w.c < w.min || w.c > w.max) { w.c = clamp(w.c, w.min, w.max); w.u = rise / dt; } } // fim de curso
}

/** Só a física. y e pitch: chão sob a moto; o corpo tem inércia, então degraus e lombadas entram na mola em vez de sacudir tudo. */
export function createSuspension(spec = SUSP, axle = AXLE) {
  const wheel = k => ({ ...spec[k], z: axle[k], c: 0, u: 0, g: null, bump: 0 }), front = wheel('front'), rear = wheel('rear'), roll = spec.roll ? { ...spec.roll, c: 0, u: 0, g: null } : null; let v0 = null; // c: compressão; u: velocidade vertical do corpo; g: altura do chão; bump: ondulação sob a roda (ela sobe, o corpo não)
  return {
    front, rear,
    /** Só nos carros: side é a aceleração de curva (m/s², + para a esquerda) e slope, a inclinação lateral do chão (rad, + com a esquerda mais alta). */
    update({ v, lean = 0, y = 0, pitch = 0, bump, dt, side = 0, slope = 0 }) {
      if (!(dt > 0)) return; const acc = clamp((v - (v0 ?? v)) / dt, -40, 12); v0 = v; // -40: a batida também afunda a frente
      for (const w of [front, rear]) {
        w.bump = bump?.(w.z) ?? 0; const g = y + Math.tan(pitch) * w.z + w.bump; let rise = g - (w.g ?? g); w.g = g; if (Math.abs(rise) > .6) { rise = 0; w.c = w.u = 0; } // teleporte (tecla R)
        spring(w, rise, -acc * w.dive + spec.corner * (1 / Math.cos(clamp(lean, -1, 1)) - 1), dt);
      }
      if (roll) { const rise = slope - (roll.g ?? slope); roll.g = slope; spring(roll, rise, -side * roll.lean, dt); }
    },
    /** Quanto o corpo desce (h, no meio da moto) e mergulha (rad, positivo = frente para baixo) e, nos carros, rola (rad, positivo = tomba para a direita). */
    get pose() { const f = front.c - front.bump, r = rear.c - rear.bump, t = (f - r) / (front.z - rear.z); return { h: -(r - t * rear.z), dive: Math.atan(t), roll: roll ? -roll.c : 0 }; },
  };
}

/** Desloca só alguns vértices em y, de acordo com weight(x, y, z) 0..1; devolve a função que aplica os metros. */
function stretch(mesh, weight) {
  const g = mesh.geometry = mesh.geometry.clone(), p = g.attributes.position, d = new Float32Array(p.count * 3); let n = 0;
  for (let i = 0; i < p.count; i++) n += (d[i * 3 + 1] = weight(p.getX(i), p.getY(i), p.getZ(i))) > 0;
  if (!n) throw new Error(`suspensão: nada para mover em ${mesh.material.name}`);
  g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)]; g.morphTargetsRelative = true; mesh.updateMorphTargets(); return m => mesh.morphTargetInfluences[0] = m;
}

/** Liga a física às peças do modelo. As medidas são as do arquivo da moto (m, no espaço de cada peça). */
export function rigSuspension({ steer, chassis, arm, front }) {
  const mesh = (o, n) => o.children.find(m => m.isMesh && m.material.name === n), ramp = (a, b) => y => clamp((b - y) / (b - a), 0, 1), low = y0 => (x, y) => +(y < y0);
  const sleeve = ramp(-.327, -.178); // sanfona (e mangueira do freio): presa em cima, sobe embaixo
  const fork = [stretch(mesh(steer, 'PretoFosco'), low(-.32)), stretch(mesh(steer, 'Aluminio'), low(-.215)), stretch(mesh(steer, 'Pintura'), low(-.19)), stretch(mesh(steer, 'Borracha'), (x, y) => sleeve(y))]; // canelas e pinça; suportes; para-lama
  const coil = ramp(.43, .676), shock = (x, y, z) => Math.abs(x) > .105 && Math.abs(x) < .1765 && y > .36 && y < .75 && z > -.62 && z < -.465 ? coil(y) : 0; // amortecedor: preso em cima no quadro, embaixo na balança
  const shocks = ['Pintura', 'Cromo', 'Aluminio', 'Motor'].map(n => stretch(mesh(chassis, n), shock));
  const y0 = front.position.y, rake = new THREE.Vector3(0, 1, 0).applyQuaternion(steer.quaternion).y, reach = Math.abs(arm.children.find(o => !o.isMesh).position.z);
  return (cf, cr) => {
    const up = cf / rake, a = Math.asin(cr / reach); front.position.y = y0 + up; for (const f of fork) f(up);
    arm.rotation.x = a; for (const f of shocks) f(Math.sin(a) * MOUNT);
  };
}
