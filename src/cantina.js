import * as THREE from 'three';
import { wallKit } from './parts.js';
import { RODO } from './rodoviaria.js';

// Vinícola Garibaldi, o conjunto alto atrás da frente baixa (enoturismo.js). Modelo próprio, olhando a vista aérea do site da vinícola, tirada do sudoeste (nenhuma foto entra no jogo).
// Da foto, com alturas e posições medidas depois de achar a posição da câmera: o pavilhão comprido de chapa cinza-amarronzada sobre parede clara, telhado baixo com faixas escuras e exaustores, cinco janelinhas,
// o silo branco na esquina, o portão com toldo; o prédio claro de três andares com dois telhados em pirâmide e faixa envidraçada; a torre com caixa-d'água; o bloco de telhado marrom ao lado.
// Do mapa: o contorno. O prédio claro foi puxado uns 17 m para oeste em relação à foto, para caber nele. Deduzido: tudo a oeste do pavilhão (naves de duas águas; a foto não mostra) e as paredes voltadas para a Av. Rio Branco.
export const CANTINA = { sheet: '#94877c', sheet2: '#8d8076', strip: '#7d7168', roof: '#bcb3a6', dark: '#4a4642', base: '#c4c1ba', white: '#e9e7e3', hip: '#aaa193', brown: '#8a4b35', zinc: '#a9adae', cap: '#cfcdc8', gate: '#5f6467', glass: RODO.glass, yard: '#777a7c' };
const C = CANTINA;
/** Pavilhão e prédios do leste: s = m a partir do canto sudoeste do contorno do pavilhão, ao longo da frente; d = m para dentro. */
export const LESTE = { pavilhao: [17.5, 95.7, 0, 33.5], anexo: [0, 17.3, 0, 33], claro: [17.5, 46, 36, 55], torre: [46, 52.4, 36, 43], marrom: [5, 17.4, 36, 50] };
/** Naves deduzidas: s = m a partir da ponta oeste, ao longo dos fundos da frente baixa; d = m para dentro. */
export const OESTE = [[0, 65.5, .2, 20], [65.5, 130, .2, 20], [0, 65.5, 20.2, 40], [65.5, 130, 20.2, 40], [1, 26, 40.2, 68], [36, 84, 40.2, 54], [84.2, 131, 40.2, 54]];
// janelas do prédio claro e da torre, medidas na foto: [s, largura, altura acima do chão, alto]
const J = [[33.75, 2.2, 8.3, 1.1], [37.6, 1, 8.7, 1.1], [38.9, 1, 8.6, 1.1], [42.7, 1.9, 8.3, 1.1], [22.3, 1.2, 4.7, 1.7], [24.9, 1.5, 5.1, 1], [26.6, 1, 5.5, 1], [28.2, 1.1, 5.5, 1], [31.8, 1.5, 4.9, 1.3], [33.9, 1.5, 4.9, 1.3], [37.7, 2, 5, 1.4], [40.5, 2.1, 4.8, 1.5], [44.5, 1.5, 4.4, 2]];

/** k: ferramentas de world.js { B, D, H, scene, ribbon, solids, heads, trees }; frame: { o, u, a, b, back } de splitVinicola */
export function buildCantina(k, { a, b, back }) {
  const { B, D, H, ribbon, solids, heads, trees } = k, { at, sheet, bar, edge } = wallKit(k), neg = q => q.map(c => -c);
  /** Eixos a partir de p na direção de q, com d para o norte. */
  const axes = (p, q) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = [u[1], -u[0]], F = (s, d) => [p[0] + u[0] * s + n[0] * d, p[1] + u[1] * s + n[1] * d];
    return { u, n, F, g: (s, d) => H(...F(s, d)), V: (s, d, y) => { const c = F(s, d); return [c[0], y, c[1]]; }, box: (s, d, y, w, h, t, color, batch = B) => { const c = F(s, d); batch.box(c[0], y, c[1], u, w, h, t, color); } };
  };
  /** Bloco [s0, s1, d0, d1]: colisão e as quatro paredes. top: altura a partir do ponto mais alto do chão, ou cota fixa. */
  const block = (f, [s0, s1, d0, d1], color, top, fixed) => {
    const { F, g, u, n } = f, ys = [[s0, d0], [s1, d0], [s0, d1], [s1, d1]].map(q => g(...q)), low = Math.min(...ys) - .6, y = fixed ?? Math.max(...ys) + top; solids.push([F(s0, d0), F(s1, d0), F(s1, d1), F(s0, d1)]);
    const e = { low, y, S: edge(F(s0, d0), F(s1, d0), neg(n)), N: edge(F(s0, d1), F(s1, d1), n), W: edge(F(s0, d0), F(s0, d1), neg(u)), E: edge(F(s1, d0), F(s1, d1), u) };
    for (const q of [e.S, e.N, e.W, e.E]) sheet(q, 0, q.l, low, y, 0, color); return e;
  };
  /** Duas águas com a cumeeira ao longo de s. */
  const gable = ({ V, u, n }, [s0, s1, d0, d1], y, rise, color, wall, over = .5) => {
    const m = (d0 + d1) / 2, r = m - d0 + over; for (const q of [-1, 1]) B.quad(V(s0 - over, m + r * q, y), V(s1 + over, m + r * q, y), V(s1 + over, m, y + rise), V(s0 - over, m, y + rise), color, [n[0] * q * rise / r, 1, n[1] * q * rise / r]);
    for (const [s, q] of [[s0, -1], [s1, 1]]) B.tri(V(s, d0, y), V(s, d1, y), V(s, m, y + rise), wall, [u[0] * q, 0, u[1] * q]);
  };
  const hip = ({ V, u, n }, s0, s1, d0, d1, y, rise, color, over = .3) => { // pirâmide
    const c = V((s0 + s1) / 2, (d0 + d1) / 2, y + rise), a0 = s0 - over, a1 = s1 + over, b0 = d0 - over, b1 = d1 + over, i = rise / (s1 - s0) * 2, j = rise / (d1 - d0) * 2;
    B.tri(V(a0, b0, y), V(a1, b0, y), c, color, [-n[0] * j, 1, -n[1] * j]); B.tri(V(a0, b1, y), V(a1, b1, y), c, color, [n[0] * j, 1, n[1] * j]); B.tri(V(a0, b0, y), V(a0, b1, y), c, color, [-u[0] * i, 1, -u[1] * i]); B.tri(V(a1, b0, y), V(a1, b1, y), c, color, [u[0] * i, 1, u[1] * i]);
  };
  const pane = (e, s, y, w, h, n = 1) => { sheet(e, s - w / 2 - .1, s + w / 2 + .1, y - .1, y + h + .1, .04, C.gate, D); sheet(e, s - w / 2, s + w / 2, y, y + h, .07, C.glass, D); for (let i = 1; i < n; i++) bar(e, s - w / 2 + w * i / n, y, .07, h, .05, C.cap, .07, D); };

  // ---------- pavilhão de chapa ----------
  const E = axes(a, b), [P0, P1, , PD] = LESTE.pavilhao, crest = E.g(P1, 0) + 11.5, pav = block(E, LESTE.pavilhao, C.base, 0, crest - .2);
  for (const [e, s0, d0] of [[pav.S, P0, 0], [pav.N, P0, PD]]) for (let i = 0, m = 12, w = e.l / m; i < m; i++) { const y = E.g(s0 + w * (i + .5), d0) + 2.9, c = at(e, w * (i + .5), y, .16); B.box(c[0], y, c[2], e.u, w, crest - y, .32, i % 3 === 1 ? C.sheet2 : C.sheet); }
  for (const [e, s] of [[pav.W, P0], [pav.E, P1]]) { const y = Math.max(E.g(s, 0), E.g(s, PD)) + 2.9, c = at(e, e.l / 2, y, .16); B.box(c[0], y, c[2], e.u, e.l + .6, crest - y, .32, C.sheet); }
  gable(E, [P0, P1, 0, PD], crest, 1.5, C.roof, C.sheet, .2);
  { const m = PD / 2, bays = 13, w = (P1 - P0) / bays; for (let i = 0; i <= bays; i++) for (const q of [-1, 1]) { const s = Math.min(P1 - .3, Math.max(P0 + .3, P0 + w * i)), d0 = m + q * (m + .2); B.quad(E.V(s - .35, d0, crest + .05), E.V(s + .35, d0, crest + .05), E.V(s + .35, m, crest + 1.55), E.V(s - .35, m, crest + 1.55), C.strip, [E.n[0] * q * .09, 1, E.n[1] * q * .09]); }
    for (let i = 0; i < bays; i++) for (const q of [-1, 1]) if ((i + (q > 0)) % 4) E.box(P0 + w * (i + .5), m + q * m * .55, crest + .6, .7, .75, .7, C.dark, D); } // exaustores
  const S = pav.S, fy = s => E.g(s, 0);
  for (const s of [78.8, 81.2, 83.4, 85.6, 87.6]) { const y = fy(s) + 5; sheet(S, s - P0 - .6, s - P0 + .6, y, y + 1.25, .36, C.dark, D); }
  for (const s of [25, 33, 47.6, 58, 71, 80, 89]) bar(S, s - P0, pav.low, .35, fy(s) + 2.9 - pav.low, .12, C.cap);
  for (const [s, w] of [[38, 3.6], [52, 5.5], [66, 3.6]]) { const y = fy(s); sheet(S, s - P0 - w / 2, s - P0 + w / 2, y - .4, y + 2.75, .06, s === 52 ? C.dark : C.gate); for (let h = .4; h < 2.7; h += .4) bar(S, s - P0, y + h, w, .03, .03, C.dark, .06, D); }
  { const c = at(S, 44 - P0, fy(44) + 2.6, 1); B.box(c[0], c[1], c[2], E.u, 5, .14, 2, C.cap); heads.push(E.F(44, -1.4)); sheet(S, 44 - P0 - 1, 44 - P0 + 1, fy(44) - .3, fy(44) + 2.3, .06, C.gate); }
  { const [x, z] = E.F(93.4, -1.75), y = fy(93.4); B.box(x, y - .5, z, E.u, 2.6, .8, 2.6, C.base); solids.push([E.F(92.1, -3), E.F(94.7, -3), E.F(94.7, 0), E.F(92.1, 0)]); // silo
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 8.4, 28).translate(0, 4.2, 0), new THREE.MeshStandardMaterial({ color: '#eceae5', roughness: .55 })); m.position.set(x, y + .3, z); const lid = new THREE.Mesh(new THREE.ConeGeometry(1.32, .55, 28).translate(0, 8.65, 0), m.material); for (const q of [m, lid]) { q.position.copy(m.position); q.castShadow = q.receiveShadow = true; k.scene.add(q); } }
  for (const d of [-1.6, -4.4]) ribbon([E.F(33, d), E.F(71, d)], 3.2, 3, C.yard, false); ribbon([E.F(52, -3), E.F(52, -19)], 6, 3, C.yard, false); // pátio dos portões e acesso (deduzido)
  for (const [s, d, size] of [[62, -9, 1.3], [77, -5.5, 1.25], [87, -4.6, 1.1]]) { const [x, z] = E.F(s, d); trees.push({ x, z, t: 0, s: size }); }

  // ---------- anexo baixo, prédio claro, torre e bloco de telhado marrom ----------
  { const r = LESTE.anexo, e = block(E, r, C.white, 3.6); gable(E, r, e.y, 1.2, C.zinc, C.white, .3); }
  const [c0, c1, cd, c2] = LESTE.claro, gy = E.g(c1, cd), w = block(E, LESTE.claro, C.white, 0, gy + 10.4), m = (c0 + c1) / 2, sy = s => s - c0;
  for (const [x0, x1] of [[c0, m], [m, c1]]) hip(E, x0, x1, cd, c2, w.y, 2.3, C.hip, .15);
  for (const [e, h] of [[w.W, .7], [w.N, .45], [w.E, .45]]) { const c = at(e, e.l / 2, w.y, -.14); B.box(c[0], c[1], c[2], e.u, e.l, h, .28, C.cap); } bar(w.S, w.S.l / 2, w.y - .12, w.S.l + .3, .16, .3, C.cap);
  pane(w.S, sy(26), gy + 8.2, 8.8, 2.5, 7); for (let i = 0; i < 5; i++) pane(w.S, sy(29.2 + i * 2.95), gy + .9, 2.7, 2.4, 2); for (const [s, wd, y, h] of J) pane(w.S, sy(s), gy + y, wd, h, wd > 1.3 ? 2 : 1);
  bar(w.S, sy(19.8), w.low, 1, w.y + .4 - w.low, .55, C.white); bar(w.S, sy(30.6), w.low, .12, w.y - w.low, .12, C.cap, 0, D); bar(w.S, sy(38.4), w.low, .12, w.y - w.low, .12, C.cap, 0, D); sheet(w.S, sy(20.6), sy(23), gy + .2, gy + 2.5, .06, C.cap, D);
  for (let f = 0; f < 3; f++) for (let s = 2.4; s < w.N.l - 1; s += 3.4) if (f || Math.abs(s - 12.6) > 1) pane(w.N, s, E.g(c0 + s, c2) + 1 + f * 3 > w.y - 1.8 ? w.y - 1.8 : E.g(m, c2) + 1 + f * 3, 1.6, 1.3, 2); // frente para a Av. Rio Branco: deduzida
  for (const q of [w.W, w.E]) for (const s of [16.8]) for (const y of [4.8, 8]) pane(q, s, gy + y, 1.4, 1.3, 2);
  { const y = E.g(c0 + 12.6, c2); sheet(w.N, 11.5, 13.7, y - .3, y + 2.4, .06, C.gate); const c = at(w.N, 12.6, y + 2.6, .7); B.box(c[0], c[1], c[2], E.u, 3, .16, 1.4, C.cap); heads.push(E.F(c0 + 12.6, c2 + 1)); }
  { const r = LESTE.torre, t = block(E, r, C.white, 0, gy + 14.4), [s0, s1, d0, d1] = r, sm = (s0 + s1) / 2; E.box(sm, (d0 + d1) / 2, t.y, s1 - s0 + .2, .22, d1 - d0 + .2, C.cap);
    for (const [s, wd, y, h] of [[2.7, 1.4, 8.5, 1.4], [2.9, 2.5, 5, 1.5], [2, 1.5, 1.1, 1.1], [4.6, .9, 1, .9]]) for (const q of [t.S, t.N]) pane(q, s, gy + y, wd, h, wd > 2 ? 3 : 1); for (const y of [2, 5.5, 9]) pane(t.E, 3.5, gy + y, 1.2, 1.2);
    E.box(sm + .4, (d0 + d1) / 2, t.y + .2, 2.4, 3.6, 2.4, C.white); E.box(sm + .4, (d0 + d1) / 2, t.y + 3.8, 2.6, .14, 2.6, C.cap); } // caixa-d'água
  { const r = LESTE.marrom, e = block(E, r, C.white, 7.4), [s0, s1, d0, d1] = r; hip(E, s0, s1, d0, d1, e.y, 4.6, C.brown, .6); for (const s of [2.2, 6.9, 10.6]) for (const y of [1.1, 5.1]) for (const q of [e.S, e.N, e.W]) pane(q, s, e.y - 7.4 + y, 1.9, 1.4, 2); }
  for (const [s0, s1] of [[5, 34]]) E.box((s0 + s1) / 2, 34.8, crest - 5, s1 - s0, .14, 2.4, C.dark); // coberta estreita entre o pavilhão e os prédios

  // ---------- naves a oeste (deduzidas) ----------
  const O = axes(back, a);
  for (const r of OESTE) { const e = block(O, r, C.white, 5), [s0, s1, d0, d1] = r, across = d1 - d0 > s1 - s0; if (across) { const T = axes(O.F(s1, 0), O.F(s1, 1)); gable(T, [d0, d1, 0, s1 - s0], e.y, 2.6, C.zinc, C.white); } else gable(O, r, e.y, 2.4, C.zinc, C.white);
    for (const q of [e.S, e.N, e.W, e.E]) { bar(q, q.l / 2, e.low, q.l, 1.1, .05, C.base); for (let s = 3.2; s < q.l - 1.5; s += 5) pane(q, s, e.y - 1.75, 2.2, 1, 3); } }
}
