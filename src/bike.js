import * as THREE from 'three';
import { createRider } from './rider.js';
import { finish, FINISH } from './finish.js';
import { headlight } from './night.js';
import { createDash } from './dash.js';
import { createMirrors } from './mirrors.js';
import { createSuspension, rigSuspension } from './suspension.js';

export const WHEEL = .345; // raio das rodas (m)
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);

/** Mancha de oclusão de contato: redonda, escura no meio; serve à nossa moto e aos veículos da rua. */
export function contactMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(12,16,24,.62)'); gr.addColorStop(.5, 'rgba(12,16,24,.3)'); gr.addColorStop(1, 'rgba(12,16,24,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 });
}

/** Moto + piloto a partir das cenas de moto_scrambler.glb e piloto.glb: frente em +z, origem no chão entre as rodas. contact: false nos testes, sem canvas. */
export function createBike(model, person, { contact: shade = true, maps } = {}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.add(model);
  const part = n => model.getObjectByName(n) ?? (() => { throw new Error(`peça "${n}" não está no modelo da moto`); })();
  const steer = part('Direcao'), front = part('RodaDianteira'), back = part('RodaTraseira'), rake = steer.quaternion.clone(), caster = rake.clone().invert(), tip = front.rotation.x;
  // cores e nomes vêm do arquivo; o acabamento, de finish.js
  const swap = new Map();
  model.traverse(o => { if (!o.isMesh) return; const m = o.material; if (!swap.has(m)) swap.set(m, finish(m.name, { color: m.color, emissive: m.emissive, side: m.side })); o.material = swap.get(m); o.castShadow = o.receiveShadow = true; });

  const piece = n => steer.children.find(o => o.isMesh && o.material.name === n), dash = createDash(steer, piece), mirrors = createMirrors(body, steer, piece('Vidro'));
  const susp = createSuspension(), flex = rigSuspension({ steer, chassis: part('Chassi'), arm: part('Balanca'), front }); body.rotation.order = 'ZYX'; // mergulha no próprio plano da moto, mesmo deitada
  const tail = [...swap.values()].find(m => m.name === 'LanternaVermelha');
  const pipe = new THREE.Object3D(); pipe.position.set(-.238, .705, -.72); body.add(pipe); // ponta do escapamento: inclina junto com a moto
  // farol: a lâmpada fica na direção e inclina com a moto; a mira (em root) não deita junto, senão na curva o facho cairia no chão logo à frente
  const lamp = headlight(); lamp.position.set(0, -.03, .2); steer.add(lamp); root.add(lamp.target);
  const pilot = createRider(person, maps); body.add(pilot.mesh);

  // Oclusão de contato: mancha suave no chão, acompanha a moto
  let contact = null; if (shade) {
    contact = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.7).rotateX(-Math.PI / 2), contactMaterial());
    contact.position.y = .06; root.add(contact);
  }

  const turnTo = V(0, 0, 0), turn = new THREE.Quaternion(), sweep = s => new THREE.Quaternion().setFromAxisAngle(Y, s * .27); // as manoplas apontam um pouco para trás
  const grips = s => ({ p: V(s * .32, .269, .034).applyQuaternion(steer.quaternion).add(steer.position), q: steer.quaternion.clone().multiply(caster).multiply(sweep(s)) });
  return {
    root, susp, steer, front, back, pipe, lamp, dash, mirrors, pilot, rider: pilot.mesh,
    /** v em m/s, com sinal. Devolve o erro de alcance do piloto (m), usado no teste. */
    update({ steerAngle, lean, spin, v, gas, brake, offroad, dt, rpm = 0, gear = 1, first = false, slide = 0, slip = 0, rear = spin, front: lever = brake, y = 0, pitch = 0, air = 0, bump }) {
      dash.update({ kmh: Math.abs(v) * 3.6, rpm, g: v < -.1 ? 'R' : Math.abs(v) < .3 && !gas ? 'N' : gear, brake: lever, dt });
      if (tail) tail.emissiveIntensity = FINISH.LanternaVermelha.glow * (brake ? 5 : 1); // luz de freio
      steer.quaternion.copy(rake).multiply(turn.setFromAxisAngle(Y, steerAngle)); // gira no eixo inclinado do garfo
      front.rotation.x = tip + spin; back.rotation.x = rear;
      susp.update({ v: v * Math.cos(slip), lean, y, pitch, bump, dt }); if (contact) { contact.position.y = .06 - air; contact.material.opacity = Math.max(0, 1 - air / 1.5); } flex(susp.front.c, susp.rear.c); const { h, dive } = susp.pose;
      const roll = body.rotation.z = -lean - pilot.tilt; body.rotation.x = dive; body.position.set(-Math.sin(roll) * h, Math.cos(roll) * h, 0); body.updateWorldMatrix(true, false); lamp.shadow.camera.up.setFromMatrixColumn(body.matrixWorld, 1); lamp.shadow.camera.up.y += 2; // e o facho rola só um terço da inclinação
      const aim = steerAngle + lean * .25; root.worldToLocal(lamp.getWorldPosition(lamp.target.position)).add(turnTo.set(Math.sin(aim) * 10, -.12, Math.cos(aim) * 10)); // farol de curva: olha um pouco para dentro
      return pilot.update({ steerAngle, lean, spin, v, gas, offroad: offroad || air > .1, roll, grips, dt, first, slide, slip, h, dive });
    },
  };
}
