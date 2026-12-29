import * as THREE from 'three';
import { wallKit, FONT } from './parts.js';
import { RODO } from './rodoviaria.js';

// Vinícola Garibaldi, a parte baixa de frente para a avenida (Av. Independência, 845): Complexo Enoturístico e Garibaldi Wine Bar, reformados em 2023. Modelo próprio; nenhuma foto entra no jogo.
// Da imagem do projeto de reforma (Vanja Hertcert Arquitetura, 2022): o corpo comprido ocre com telhado de barro, a posição das janelas de caixilho preto, os dois muros de pedra, a marquise fina e, na lateral, toldos e portão com janela em cima.
// Da foto do Wine Bar (Augusto Tomasi, 2023): tijolo claro, pilastra ocre, porta de vidro, cobertura de aço com telha ondulada, letreiro na vertical, totem, muro e pilares de pedra, pérgula ao lado e calçada de laje. Quando os dois diferem na cor, vale a foto.
// Do mapa: o contorno. Deduzido: medidas, em que trecho da frente fica o Wine Bar, a ponta leste e o que há atrás dos muros. O conjunto alto, atrás, está em cantina.js.
export const ENO = { wall: '#ecb67c', trim: '#d39657', brick: '#edcaac', tile: '#b05f45', black: '#22262a', glass: RODO.glass, sheet: '#aeb3b5', rock: ['#b39a86', '#a58874', '#bda793'], awning: '#d8c9a3', pave: '#cfc4b0', gate: '#4a3c33', board: '#eceff0' };
const C = ENO;
/** Corpos: s0..s1 = m ao longo da frente, a partir da esquina oeste; t = m para a rua (negativo: para dentro); eave = beiral acima do ponto mais alto do piso. */
export const PARTS = [{ s0: 0, s1: 66.7, t0: -18.9, t1: 0, eave: 4 }, { s0: 66.7, s1: 111, t0: -21, t1: 1, eave: 3.9 }, { s0: 111, s1: 126.5, t0: -22, t1: -3.4, eave: 3.3 }];
/** Muros de pedra [s0, s1, t]. Os vãos são as entradas. */
export const MUROS = [[-.2, 17.5, 3.4], [25, 45.5, 3.4], [52.4, 63, 3.4], [85, 108, 4.8]];
export const PAVE = 9; // m: até onde vai o piso de laje, já sobre a calçada
const WIN = [4.3, 9.7, 15.8, 30, 37.5, 44.5, 55, 61.5], DOORS = [20.6, 50];

/** k: ferramentas de world.js { B, D, H, scene, ribbon, solids, roofs, heads, trees }; frame: { o, u } de splitVinicola */
export function buildEnoturismo(k, { o, u }) {
  const { B, D, H, scene, ribbon, solids, roofs, heads, trees } = k, { at, sheet, bar, edge, text, plate } = wallKit(k), n = [-u[1], u[0]], neg = q => q.map(c => -c);
  const F = (s, t) => [o[0] + u[0] * s + n[0] * t, o[1] + u[1] * s + n[1] * t], g = (s, t = 0) => H(...F(s, t)), V = (s, t, y) => { const p = F(s, t); return [p[0], y, p[1]]; };
  const box = (s, t, y, a, h, b, color, batch = B) => { const c = F(s, t); batch.box(c[0], y, c[1], u, a, h, b, color); }, rect = (s0, s1, t0, t1) => [F(s0, t0), F(s1, t0), F(s1, t1), F(s0, t1)];

  // ---------- os três corpos: paredes e telhado de barro de pouca inclinação ----------
  const [A, W, E] = PARTS.map(({ s0, s1, t0, t1, eave }, i) => {
    const ys = [[s0, t0], [s1, t0], [s0, t1], [s1, t1]].map(q => g(...q)), low = Math.min(...ys) - .6, y = Math.max(g(s0, t1), g(s1, t1)) + eave, wall = i === 1 ? C.brick : C.wall; solids.push(rect(s0, s1, t0, t1));
    const e = { low, y, front: edge(F(s0, t1), F(s1, t1), n), west: edge(F(s0, t1), F(s0, t0), neg(u)), east: edge(F(s1, t1), F(s1, t0), u) };
    for (const q of [e.front, e.west, e.east]) { sheet(q, 0, q.l, low, y, 0, wall); bar(q, q.l / 2, y - .34, q.l, .34, .14, C.trim); }
    const v = .7, d = t1 - t0, r = d / 2 + v, rise = 2.5, m = (t0 + t1) / 2, a = s0 - (i ? .3 : v), b = s1 + (i === 2 ? v : .3), ra = i ? a : a + r, rb = i === 2 ? b - r * .7 : b, Y = y + .04, T = Y + rise; // água furtada só nas duas pontas do conjunto
    for (const q of [-1, 1]) { const t = m + r * q; B.quad(V(a, t, Y), V(b, t, Y), V(rb, m, T), V(ra, m, T), C.tile, [n[0] * q * rise / r, 1, n[1] * q * rise / r]); }
    if (i === 0) B.tri(V(a, m - r, Y), V(a, m + r, Y), V(ra, m, T), C.tile, [-u[0] * .3, 1, -u[1] * .3]); else B.tri(V(a, m - r, Y), V(a, m + r, Y), V(a, m, T), C.wall, [-u[0], 0, -u[1]]);
    if (i === 2) B.tri(V(b, m - r, Y), V(b, m + r, Y), V(rb, m, T), C.tile, [u[0] * .3, 1, u[1] * .3]); else B.tri(V(b, m - r, Y), V(b, m + r, Y), V(b, m, T), C.wall, [u[0], 0, u[1]]);
    box((a + b) / 2, m + r - .02, Y - .16, b - a, .17, .06, C.black); B.quad(V(a, t1, Y - .02), V(b, t1, Y - .02), V(b, m + r, Y - .02), V(a, m + r, Y - .02), C.trim, [0, -1, 0]); // calha e forro do beiral
    if (i === 0) { const c = F(a, m); B.box(c[0], Y - .16, c[1], n, r * 2, .17, .06, C.black); B.quad(V(a, m - r, Y - .02), V(s0, m - r, Y - .02), V(s0, m + r, Y - .02), V(a, m + r, Y - .02), C.trim, [0, -1, 0]); }
    return e;
  });

  // ---------- caixilhos pretos quadriculados ----------
  const grid = (e, s, y, w, h, cols, rows, sill = true) => {
    sheet(e, s - w / 2, s + w / 2, y, y + h, .05, C.glass); for (const q of [-1, 1]) bar(e, s + q * w / 2, y, .1, h, .12, C.black); for (const q of [0, h]) bar(e, s, y + q - .05, w + .1, .1, .12, C.black);
    for (let i = 1; i < cols; i++) bar(e, s - w / 2 + w * i / cols, y, .045, h, .05, C.black, .05, D); for (let i = 1; i < rows; i++) bar(e, s, y + h * i / rows, w, .045, .05, C.black, .05, D); if (sill) bar(e, s, y - .2, w + .3, .14, .2, C.trim);
  };
  const door = (e, s, y, w, h) => { grid(e, s, y, w, h, 4, 5, false); bar(e, s, y, .1, h, .1, C.black, .05); for (const q of [-.2, .2]) bar(e, s + q, y + .9, .04, .7, .05, C.sheet, .11, D); };
  for (const s of WIN) grid(A.front, s, g(s) + .55, 2.9, 2.8, 5, 5); for (const s of DOORS) { door(A.front, s, g(s) + .12, 2.6, 2.9); const c = V(s, .7, g(s) + 3.25); D.box(c[0], c[1], c[2], u, .5, .07, .2, '#fffbe6'); heads.push(F(s, 1)); }
  { const y = g(20) + 3.6; box(10.6, .65, y, 21.8, .16, 1.3, C.black); roofs.push({ p: rect(-.3, 21.5, 0, 1.3), y }); } // marquise fina, da esquina até a entrada
  { const y = g(DOORS[1]) + 3.45; box(DOORS[1], .65, y, 4.4, .14, 1.3, C.black); }

  // lateral oeste: duas janelas com toldo e o portão com janela em cima
  const shade = (e, s, y, w) => { B.quad(at(e, s - w / 2, y, .06), at(e, s + w / 2, y, .06), at(e, s + w / 2, y - .85, 1.15), at(e, s - w / 2, y - .85, 1.15), C.awning, [e.n[0], 1, e.n[1]]); B.quad(at(e, s - w / 2, y - .85, 1.15), at(e, s + w / 2, y - .85, 1.15), at(e, s + w / 2, y - 1.05, 1.15), at(e, s - w / 2, y - 1.05, 1.15), C.awning, [e.n[0], 0, e.n[1]]); for (const q of [-1, 1]) B.tri(at(e, s + q * w / 2, y, .06), at(e, s + q * w / 2, y - .85, .06), at(e, s + q * w / 2, y - .85, 1.15), C.awning, e.u.map(c => c * q).toSpliced(1, 0, 0)); };
  for (const s of [3, 7]) { const y = g(0, -s) + .3; grid(A.west, s, y, 2.5, 3.2, 4, 5); shade(A.west, s, y + 3.5, 3); }
  { const s = 14, y = g(0, -s); sheet(A.west, 9.6, 18.8, A.low, A.y - .35, .02, C.brick); sheet(A.west, s - 2, s + 2, y - .3, y + 2.9, .06, C.gate); for (let h = .35; h < 2.9; h += .35) bar(A.west, s, y + h, 4, .03, .03, C.black, .06, D); bar(A.west, s, y + 2.9, 4.3, .16, .16, C.black); grid(A.west, s, y + 3.15, 3.9, 1.7, 5, 2, false); }

  // ---------- Garibaldi Wine Bar: s medido na frente de tijolo ----------
  const f = W.front, S = PARTS[1].s0, T1 = PARTS[1].t1, y0 = g(S + 9, T1), deck = y0 + 4.35; door(f, 4.6, g(S + 4.6, T1) + .12, 3.4, 3.9); for (const s of [2.2, 7.2]) bar(f, s, W.low, 1.2, W.y - .3 - W.low, .22, C.wall);
  { const s0 = S + 6, s1 = S + 18.4, t = T1 + 3.9; const top = rect(s0, s1, T1, t); B.quad(...top.map(q => [q[0], deck, q[1]]), C.sheet, [0, -1, 0]); B.quad(...top.map(q => [q[0], deck + .3, q[1]]), C.sheet, [0, 1, 0]); roofs.push({ p: top, y: deck });
    for (const q of [T1 + .1, t]) box((s0 + s1) / 2, q, deck - .05, s1 - s0 + .1, .36, .14, C.black); for (let i = 0; i <= 3; i++) { const c = F(s0 + (s1 - s0) * i / 3, (T1 + t) / 2); B.box(c[0], deck - .05, c[1], n, t - T1, .36, .14, C.black); }
    for (const s of [s0 + 2.1, s1 - .2]) { box(s, T1 + .35, g(s, T1) - .3, .24, deck - g(s, T1) + .3, .24, C.black); } heads.push(F(S + 11, T1 + 2)); const c = V(S + 11, T1 + 2, deck - .12); D.box(c[0], c[1], c[2], u, 1.2, .06, .1, '#fffbe6'); }
  const bottle = (q, x, y, r) => { q.lineWidth = r * .07; q.beginPath(); q.arc(x, y, r, 0, 7); q.stroke(); q.beginPath(); q.moveTo(x - r * .42, y + r * .88); q.lineTo(x - r * .42, y + r * .25); q.quadraticCurveTo(x - r * .4, y - r * .02, x - r * .16, y - r * .2); q.lineTo(x - r * .16, y - r * .78); q.lineTo(x + r * .16, y - r * .78); q.lineTo(x + r * .16, y - r * .2); q.quadraticCurveTo(x + r * .4, y - r * .02, x + r * .42, y + r * .25); q.lineTo(x + r * .42, y + r * .88); q.stroke(); };
  const mark = (q, w, h, color, name) => { q.strokeStyle = q.fillStyle = color; q.textAlign = 'center'; q.textBaseline = 'middle'; bottle(q, w / 2, h * .28, h * .2); if (name) { q.font = `600 ${h * .065}px ${FONT}`; q.fillText('GARIBALDI', w / 2, h * .57, w * .8); } q.font = `700 ${h * .17}px Didot,"Bodoni 72",Georgia,serif`; q.fillText('WINE', w / 2, h * .7, w * .86); q.font = `700 ${h * .09}px ${FONT}`; q.fillText('B  A  R', w / 2, h * .86, w * .6); };
  const up = text(.55, 3, 128, (q, w, h) => { q.fillStyle = C.black; q.translate(w / 2, h / 2); q.rotate(-Math.PI / 2); q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `700 ${w * .84}px ${FONT}`; q.fillText('GARIBALDI', 0, w * .04, h * .98); }), logo = text(1.3, 1.95, 384, (q, w, h) => mark(q, w, h, C.black));
  const flatPlate = (e, s, y, off, w, h, map) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, alphaTest: .35 })); m.position.set(...at(e, s, y, off)); m.rotation.y = Math.atan2(e.n[0], e.n[1]); scene.add(m); }; // letras escuras, sem luz própria
  flatPlate(f, 11.2, y0 + 2.2, .05, .55, 3, up); flatPlate(f, 12.7, y0 + 2.2, .05, 1.3, 1.95, logo);
  { const s = S + 17, t = T1 + 2.6, y = g(s, t), sign = text(1.25, 2, 512, (q, w, h) => { q.fillStyle = C.board; q.fillRect(0, 0, w, h); mark(q, w, h, C.black, true); }), c = F(s, t); B.box(c[0], y - .2, c[1], n, 1, 4.1, .22, C.black); solids.push(rect(s - .2, s + .2, t - .5, t + .6)); const d = F(s, t + .55); B.box(d[0], y + 1.65, d[1], n, 1.31, 2.06, .3, C.board);
    for (const q of [-1, 1]) plate(edge(F(s + q * .16, t + .55), F(s + q * .16, t + 1.55), u.map(c => c * q)), 0, y + 2.68, .01, 1.25, 2, sign, 2); }

  // resto do tijolo: pilastras ocres, janelas e pérgula de aço
  for (const s of [19.4, 27, 34.6, 42.2]) bar(f, s, W.low, .8, W.y - .3 - W.low, .16, C.wall); for (const s of [23.2, 30.8, 38.4]) grid(f, s, g(S + s, T1) + .55, 2.9, 2.3, 5, 4);
  { const s0 = S + 19.6, s1 = S + 41.6, t = T1 + 3.2, N = 6, y = g(s1, T1) + 2.95; for (let i = 0; i <= N; i++) { const s = s0 + (s1 - s0) * i / N, c = F(s, (T1 + t) / 2); B.box(c[0], y, c[1], n, t - T1, .16, .1, C.black); box(s, t - .1, g(s, t) - .3, .12, y - g(s, t) + .3, .12, C.black); }
    for (const q of [T1 + .1, (T1 + t) / 2, t - .1]) box((s0 + s1) / 2, q, y, s1 - s0, .16, .1, C.black); box((s0 + s1) / 2, (T1 + t) / 2, y + .17, s1 - s0 + .3, .03, t - T1 + .2, C.sheet); B.quad(...rect(s0, s1, T1, t).map(q => [q[0], y + .165, q[1]]), C.sheet, [0, -1, 0]); roofs.push({ p: rect(s0, s1, T1, t), y }); for (const s of [s0 + 5, s1 - 5]) heads.push(F(s, T1 + 1.6)); }

  // ponta leste (deduzida)
  for (const s of [3.4, 8, 12.6]) grid(E.front, s, g(PARTS[2].s0 + s, PARTS[2].t1) + .7, 2.4, 1.9, 4, 3);

  // ---------- muros de pedra, com pilar mais alto nas pontas ----------
  for (const [a, b, t] of MUROS) { const m = Math.round((b - a) / 1.3), l = (b - a) / m; for (let i = 0; i < m; i++) { const s = a + l * (i + .5), end = i === 0 || i === m - 1; box(s, t, g(s, t) - .4, l + .04, (end ? 2.05 : 1.45) + (i * 7 % 5) * .03, end ? .62 : .46, C.rock[i * 5 % 3]); } solids.push(rect(a, b, t - .25, t + .25)); }

  // ---------- piso de laje até a calçada e caminhos das entradas ----------
  const last = PARTS[2].s1 + .5; for (const t of [5.2, 7.4]) for (const layer of [3, 4]) ribbon([F(-3, t), F(last, t)], 3.2, layer, C.pave, false); for (const [s, t] of [[20.6, 0], [50, 0], [71.3, T1], [109.6, T1]]) ribbon([F(s, t), F(s, 5)], 3.6, 3, C.pave, false);
  for (const [s, t, size] of [[7.2, 5.3, .8], [33, 5.3, .75], [41, 5.3, .8], [57, 5.3, .75], [93, 6.2, .8], [104, 6.2, .75]]) { const [x, z] = F(s, t); trees.push({ x, z, t: 0, s: size }); }
}
