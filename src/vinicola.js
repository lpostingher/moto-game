import * as THREE from 'three';
import { wallKit } from './parts.js';

// Cooperativa Vinícola Garibaldi, os pavilhões ao lado do Mercado Ortafrutti (entre a avenida e a Rua Vicente Faraon). O conjunto principal, do outro lado da avenida, está em enoturismo.js e cantina.js.
// Modelo próprio, olhando a vista aérea do site da vinícola, tirada do sudoeste (nenhuma foto entra no jogo).
// Da foto: dois telhados em arco lado a lado, manchados pelo tempo; o de leste vai de rua a rua, o de oeste para no meio e dá lugar ao pátio murado com três filas de seis tanques de inox
// ligadas por passarelas; paredes brancas com janelinhas no alto, portão cinza no muro de trás e janela escura no oitão sul.
// Do mapa: o contorno. Deduzido: a frente para a avenida (portões, janelas e letreiro, que a foto não mostra), a parede do lado do Ortafrutti e as medidas.
export const VINICOLA = { wall: '#ece9e2', cap: '#cdbfa6', roof: ['#bfb7aa', '#b5ada1', '#aaa297', '#9f978d', '#948c83', '#898279'], rim: '#5b554f', dark: '#30363a', gate: '#99968f', door: '#7e868a', steel: '#b9bfc1', yard: '#a7a197', wine: '#6d1f35' };
const C = VINICOLA, W = 47, L = 71, MID = 23.4, SPLIT = 37, RISE = 5.4; // m: largura e fundo do lote; divisa dos arcos; onde o arco de oeste acaba; altura do arco
export const TANK = { r: 2.2, h: 8.8, cone: .85 };
/** Centro de cada tanque: [m a partir do lado oeste, m a partir da avenida]. */
export const TANKS = [4.4, 10.7, 17].flatMap(s => Array.from({ length: 6 }, (_, i) => [s, 41.2 + i * 5]));
export const YARD = [0, MID, SPLIT, L];

/** k: ferramentas de world.js { B, D, H, scene, flat, solids, heads } */
export function buildVinicola(k, lot) {
  const { B, D, H, scene, flat, solids, heads } = k, { at, sheet, bar, edge, text, plate } = wallKit(k); solids.push(lot);
  const byZ = [...lot].sort((a, b) => a[1] - b[1]), [nw, ne] = byZ.slice(0, 2).sort((a, b) => a[0] - b[0]), [sw, se] = byZ.slice(2).sort((a, b) => a[0] - b[0]);
  const P = (s, t) => { const a = s / W, b = t / L; return [0, 1].map(i => (nw[i] * (1 - a) + ne[i] * a) * (1 - b) + (sw[i] * (1 - a) + se[i] * a) * b); }; // s = para leste, t = para o sul; segue o contorno mesmo torto
  const wall = (s0, t0, s1, t1, side) => { const a = P(s0, t0), b = P(s1, t1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return edge(a, b, [-(b[1] - a[1]) / l * side, (b[0] - a[0]) / l * side]); }; // side 1: olha para a direita de quem anda de a para b
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  let floor = -1e9; for (let s = 0; s <= MID; s += 3) for (let t = SPLIT; t <= L; t += 3) floor = Math.max(floor, H(...P(s, t))); floor += .1; // o pátio é nivelado pelo ponto mais alto: o terreno sobe uns 4 m da avenida até a rua de trás
  const eave = floor + 3.2, low = Math.min(...lot.map(q => H(...q))) - .6, crest = floor + 3.4;

  // ---------- pavilhões em arco ----------
  function vault(s0, s1, t0, t1) {
    const N = 20, a = (s1 - s0) / 2, R = (a * a + RISE * RISE) / (2 * RISE), phi = Math.asin(a / R), over = .35, len = t1 - t0 + over * 2, m = Math.round(len / 3), stain = Array(N).fill(0);
    const q = Array.from({ length: N + 1 }, (_, i) => { const f = -phi + 2 * phi * i / N; return [s0 + a + R * Math.sin(f), eave + RISE - R * (1 - Math.cos(f)), f]; }), T = j => t0 - over + len * j / m, V = (i, t, dy = 0) => { const [x, z] = P(q[i][0], t); return [x, q[i][1] + dy, z]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < N; i++) { // claro na cumeeira, escuro nas abas; as manchas (stain) mudam aos poucos ao longo do telhado
      const f = (q[i][2] + q[i + 1][2]) / 2, tone = Math.min(5, Math.max(0, Math.round(Math.abs(f) / phi * 3.6 + (stain[i] = stain[i] * .75 + (rnd() - .5) * 1.1)))), n = P(q[i][0] + Math.sin(f), T(j)), o = P(q[i][0], T(j));
      B.quad(V(i, T(j), .12), V(i + 1, T(j), .12), V(i + 1, T(j + 1), .12), V(i, T(j + 1), .12), C.roof[tone], [n[0] - o[0], Math.cos(f), n[1] - o[1]]);
    }
    for (const [t, d] of [[t0, -1], [t1, 1]]) { // oitões, com a borda escura do telhado
      const e = wall(s0, t, s1, t, d), tip = d < 0 ? T(0) : T(m), g = q.map(c => (c[0] - s0) / (s1 - s0) * e.l), base = t > SPLIT - 1 && t < L - 1 ? floor - .3 : low;
      for (let i = 0; i < N; i++) { B.quad(at(e, g[i], base), at(e, g[i + 1], base), at(e, g[i + 1], q[i + 1][1]), at(e, g[i], q[i][1]), C.wall, [e.n[0], 0, e.n[1]]);
        B.quad(V(i, tip, .12), V(i + 1, tip, .12), V(i + 1, tip, -.14), V(i, tip, -.14), C.rim, [e.n[0], 0, e.n[1]]); B.quad(V(i, tip, -.14), V(i + 1, tip, -.14), V(i + 1, t, -.14), V(i, t, -.14), C.rim, [0, -1, 0]); }
    }
  }
  vault(0, MID, 0, SPLIT); vault(MID, W, 0, L);
  const west = wall(0, 0, 0, L, 1), east = wall(W, 0, W, L, -1), inner = wall(MID, SPLIT, MID, L, 1), north = wall(0, 0, W, 0, -1), south = wall(0, L, MID, L, 1), gable = wall(MID, L, W, L, 1);
  sheet(west, 0, SPLIT, low, eave, 0, C.wall); sheet(east, 0, east.l, low, eave, 0, C.wall); sheet(inner, 0, inner.l, floor - .3, eave, 0, C.wall);
  const hole = (e, s, y, w, h) => { sheet(e, s - w / 2 - .1, s + w / 2 + .1, y - .1, y + h + .1, .03, C.cap, D); sheet(e, s - w / 2, s + w / 2, y, y + h, .06, C.dark, D); };
  for (const e of [west, east]) for (let s = 4.5; s < e.l - 3; s += 8) hole(e, s, eave - 1.9, .95, 1.1);
  hole(gable, gable.l * .55, eave + 1.9, 2.1, 1.3);

  // ---------- frente para a avenida (deduzida) ----------
  for (const [a, b] of [[0, MID], [MID, W]]) {
    const c = (a + b) / 2, y = H(...P(c, 0)) + .16, w = 5, h = 4.4; bar(north, c, y + h, w + .5, .28, .2, C.cap); sheet(north, c - w / 2, c + w / 2, y - .4, y + h, .06, C.door);
    for (let s = c - w / 2 + .5; s < c + w / 2 - .1; s += .5) sheet(north, s - .02, s + .02, y, y + h, .09, C.rim, D); bar(north, c, y, .1, h, .06, C.rim, .06); // portão de correr, de chapa frisada
    for (const s of [-8.4, -5, 5, 8.4]) hole(north, c + s, eave - 1.9, 1.5, 1.1);
    const lamp = at(north, c, y + h + .75, .3); D.box(lamp[0], lamp[1], lamp[2], north.u, .5, .16, .4, '#fffbe6'); heads.push(P(c, -1.2));
  }
  sheet(north, 0, north.l, low, H(...P(MID, 0)) + .75, .04, '#b5afa4'); for (const s of [.2, MID, W - .2]) bar(north, s, low, .4, eave - low, .16, C.wall);
  const name = text(11, 1.7, 1024, (g, w, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.wine; g.font = `600 ${h * .3}px Georgia,"Times New Roman",serif`; g.fillText('COOPERATIVA VINÍCOLA', w / 2, h * .2, w * .9); g.font = `700 ${h * .66}px Georgia,"Times New Roman",serif`; g.fillText('GARIBALDI', w / 2, h * .68, w * .96); });
  plate(north, (MID + W) / 2, eave + 1.5, .1, 11, 1.7, name, 2);

  // ---------- pátio dos tanques ----------
  flat(B, [P(0, SPLIT), P(MID, SPLIT), P(MID, L), P(0, L)], floor, C.yard);
  const thick = (e, s0, s1) => { sheet(e, s0, s1, low, crest, 0, C.wall); const back = { ...e, n: e.n.map(v => -v) }; sheet(back, s0, s1, floor - .2, crest, .3, C.wall); const c = at(e, (s0 + s1) / 2, crest, -.15); B.box(c[0], c[1], c[2], e.u, s1 - s0 + .1, .16, .5, C.cap); };
  thick(west, SPLIT, west.l); thick(south, 0, south.l);
  { const y = H(...P(11.5, L)) + .1; sheet(south, 9, 14, y - .4, crest - .1, .05, C.gate); for (let s = 9.6; s < 14; s += .6) sheet(south, s - .02, s + .02, y, crest - .1, .08, C.door, D); }

  // inox: um desenho só, repetido; emendas horizontais e reflexo do céu
  const skin = text(1, 1, 256, (g, w, h) => { g.fillStyle = '#d6d3cd'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x++) { g.fillStyle = `rgba(90,84,76,${(.06 + .06 * Math.sin(x / w * Math.PI * 8)).toFixed(3)})`; g.fillRect(x, 0, 1, h); } g.fillStyle = 'rgba(70,66,60,.35)'; for (let i = 1; i < 6; i++) g.fillRect(0, h * i / 6, w, 1); }); skin.wrapS = THREE.RepeatWrapping;
  const steel = new THREE.MeshStandardMaterial({ map: skin, metalness: .9, roughness: .27 }), M = new THREE.Matrix4(), body = new THREE.CylinderGeometry(TANK.r, TANK.r, TANK.h, 36, 1, true).translate(0, TANK.h / 2, 0), lid = new THREE.CylinderGeometry(.3, TANK.r + .06, TANK.cone, 36).translate(0, TANK.h + TANK.cone / 2, 0), neck = new THREE.CylinderGeometry(.28, .28, .45, 16).translate(0, TANK.h + TANK.cone + .2, 0);
  for (const g of [body, lid, neck]) { const mesh = new THREE.InstancedMesh(g, steel, TANKS.length); TANKS.forEach(([s, t], i) => { const [x, z] = P(s, t); mesh.setMatrixAt(i, M.makeRotationY(i * 1.3).setPosition(x, floor, z)); }); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); scene.add(mesh); }

  // passarelas com guarda-corpo sobre cada fila e duas ligações entre elas
  const deck = floor + TANK.h + TANK.cone + .1, walk = (s0, t0, s1, t1, w = .8) => {
    const a = P(s0, t0), b = P(s1, t1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1], u[0]], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; B.box(c[0], deck, c[1], u, l, .12, w, C.steel);
    for (const q of [-1, 1]) { const o = n.map(v => v * q * w / 2); for (const h of [.55, 1.05]) D.box(c[0] + o[0], deck + h, c[1] + o[1], u, l, .05, .05, C.steel); for (let i = 0, m = Math.ceil(l / 2.5); i <= m; i++) D.box(a[0] + u[0] * l * i / m + o[0], deck, a[1] + u[1] * l * i / m + o[1], u, .05, 1.08, .05, C.steel); }
  };
  const rows = [4.4, 10.7, 17].map(s => s + .75), t0 = TANKS[0][1] - 1.8, t1 = TANKS[5][1] + 1; for (const s of rows) walk(s, t0, s, t1);
  for (const t of [48.7, 58.7]) for (const i of [0, 1]) walk(rows[i] + .4, t, rows[i + 1] - .4, t, .7);
  for (const q of [-.3, .3]) { const [x, z] = P(rows[0] + q, t0 - .4); B.box(x, floor, z, north.u, .07, deck - floor + 1, .07, C.steel); } for (let y = floor + .3; y < deck; y += .32) { const [x, z] = P(rows[0], t0 - .4); D.box(x, y, z, north.u, .6, .04, .04, C.steel); } // escada de marinheiro
}
