import * as THREE from 'three';
import { wallKit, vehicles, glowing, FONT } from './parts.js';

// Mercado Ortafrutti (Av. Independência, 944). Modelo próprio, olhando a foto da fachada no site da rede e a vista aérea do site da vinícola (nenhuma foto entra no jogo).
// Da fachada: marquise cinza com luminárias no forro, faixa vinho com o letreiro verde, canto e pilares de tijolo à vista, maçã na parede, vitrines altas, porta automática, correntes, carrinhos e extremosas.
// Da vista aérea: telhado baixo de duas águas atrás da mureta, partido em dois, e o pátio asfaltado a leste, até os fundos. Do mapa: o contorno e o acesso de serviço.
// Deduzido: medidas, a parte oeste da fachada (cortada na foto), paredes laterais, fundos, vagas e carros do pátio, e o número de extremosas.
export const ORTA = { brick: '#b3694d', wine: '#5b1f3d', fascia: '#5c646b', soffit: '#3a3f44', frame: '#454c51', glass: '#3f5a66', wall: '#c3c5c4', cap: '#8f979b', roof: '#c2bcb0', floor: '#c2bcb1', patio: '#75787b', line: '#e2b63c', steel: '#b4babd', green: '#35b234' };
const C = ORTA, W = 19.1, L = 51.4, BACK = 36, YARD = -11.2, FRONT = -6.1; // m: frente e fundo do prédio; onde o telhado se parte; borda leste do pátio e borda do piso com a calçada
/** [s, t]: s = m para oeste a partir da esquina nordeste do prédio (negativo: pátio), t = m para dentro (negativo: piso da frente). */
export const EXTREMOSAS = [[-1.6, -5.6, 1.05], [2.6, -5.6, .95], [6.2, -5.6, 1.1], [13.4, -5.6, 1], [17.4, -5.6, 1.08]];
const STALL = 2.6, FIRST = 4;
export const CARS = [['hatch', 0], ['logan', 1], ['duster', 3], ['punto', 6], ['amarok', 8]].map(([model, i]) => ({ model, s: -3.1, t: FIRST + STALL * (i + .5) }));

/** Maçã do logotipo: contorno vinho à esquerda e verde à direita, miolo amarelo, folha. */
function apple(g, w, h) {
  const half = side => { g.beginPath(); g.moveTo(w * .5, h * .34); g.bezierCurveTo(w * (.5 + side * .2), h * .2, w * (.5 + side * .47), h * .3, w * (.5 + side * .46), h * .58); g.bezierCurveTo(w * (.5 + side * .44), h * .86, w * (.5 + side * .22), h * 1.02, w * .5, h * .95); g.closePath(); g.fill(); };
  g.fillStyle = '#a01f4e'; half(-1); g.fillStyle = '#35a53a'; half(1);
  g.fillStyle = '#f2b13a'; g.beginPath(); g.moveTo(w * .5, h * .46); g.bezierCurveTo(w * .7, h * .36, w * .82, h * .5, w * .76, h * .66); g.bezierCurveTo(w * .7, h * .86, w * .58, h * .87, w * .5, h * .83); g.bezierCurveTo(w * .42, h * .87, w * .3, h * .86, w * .24, h * .66); g.bezierCurveTo(w * .18, h * .5, w * .3, h * .36, w * .5, h * .46); g.fill();
  g.fillStyle = '#35a53a'; g.beginPath(); g.moveTo(w * .5, h * .3); g.quadraticCurveTo(w * .5, h * .06, w * .76, h * .02); g.quadraticCurveTo(w * .76, h * .24, w * .5, h * .3); g.fill(); g.beginPath(); g.moveTo(w * .48, h * .28); g.quadraticCurveTo(w * .28, h * .24, w * .27, h * .1); g.quadraticCurveTo(w * .46, h * .1, w * .48, h * .28); g.fill();
}

/** k: ferramentas de world.js { B, D, H, scene, ribbon, solids, roofs, heads, trees }. Devolve os carros do pátio, no formato de parkCars. */
export function buildOrtafrutti(k, lot) {
  const { B, D, H, scene, ribbon, solids, roofs, heads, trees } = k, { at, sheet, bar, edge, text, plate } = wallKit(k); solids.push(lot);
  const byZ = [...lot].sort((a, b) => a[1] - b[1]), [nw, ne] = byZ.slice(0, 2).sort((a, b) => a[0] - b[0]), [sw, se] = byZ.slice(2).sort((a, b) => a[0] - b[0]);
  const P = (s, t) => { const a = s / W, b = t / L; return [0, 1].map(i => (ne[i] * (1 - a) + nw[i] * a) * (1 - b) + (se[i] * (1 - a) + sw[i] * a) * b); }, g = (s, t) => H(...P(s, t)) + .16;
  const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, u = unit(ne, nw), v = unit(ne, se), neg = q => q.map(c => -c);
  const front = edge(ne, nw, neg(v)), east = edge(ne, se, neg(u)), west = edge(nw, sw, u), rear = edge(se, sw, v), y0 = g(9, 0), low = Math.min(...lot.map(q => H(...q))) - .6;
  const box = (s, t, y, a, h, b, color, batch = B) => { const c = P(s, t); batch.box(c[0], y, c[1], u, a, h, b, color); }, rect = (s0, s1, t0, t1) => [P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)];

  // ---------- piso da frente e pátio: faixas sobrepostas, que acompanham o relevo ----------
  for (const s of [-1.4, -4.2, -7, -9.7]) ribbon([P(s, FRONT), P(s, L + .5)], 3.1, 3, C.patio, false);
  ribbon([[-13.4, -5.9], [-12.7, 35.2], [-14.3, 45.6], [-22, 59]].map(q => P(...q)), 4.6, 3, C.patio, false); // o acesso de serviço, que na foto é asfaltado como o pátio
  ribbon([P(-12.3, 34), P(-12.3, L + .5)], 3.1, 3, C.patio, false); // a cunha entre o pátio e o acesso, onde ele faz a curva
  for (const t of [-1.5, -4.6]) ribbon([P(YARD + .1, t), P(W + .4, t)], 3.2, 4, C.floor, false), ribbon([P(YARD + .1, t), P(W + .4, t)], 3.2, 3, C.floor, false); // a de baixo abre espaço na calçada; a de cima cobre o asfalto do pátio
  const paint = (a, b, w = .11, c = C.line) => ribbon([P(...a), P(...b)], w, 5, c, false);
  for (let i = 0; i <= 11; i++) paint([-.5, FIRST + STALL * i], [-5.4, FIRST + STALL * i]); // vagas junto à parede
  for (const s of [12, 14.6, 17.2]) paint([s, -4.9], [s, -.8]); paint([15.9, -4.7], [15.9, -1], 1.9, '#2f6fae'); // a azul é a de cadeirante

  // ---------- paredes, muretas e telhado ----------
  const eave = y0 + 6.1, top = y0 + 7.25; sheet(east, 0, L, low, top, 0, C.wall); sheet(west, 0, L, low, eave + .1, 0, C.wall); sheet(rear, 0, rear.l, low, eave + .1, 0, C.wall); sheet(front, 0, W, y0 + 4.7, top, 0, C.wall);
  for (let t = 5.8; t < L - 1; t += 5.8) { bar(east, t, low, .1, top - low, .04, C.cap, 0, D); bar(west, t, low, .1, eave - low, .04, C.cap, 0, D); }
  const slope = (t0, t1, y, rise) => { for (const [s0, s1] of [[0, W / 2], [W, W / 2]]) { const V = (s, t, h) => { const p = P(s, t); return [p[0], h, p[1]]; }; B.quad(V(s0, t0, y), V(s1, t0, y + rise), V(s1, t1, y + rise), V(s0, t1, y), C.roof, [(s0 ? u : neg(u))[0] * .1, 1, (s0 ? u : neg(u))[1] * .1]); } };
  slope(0, BACK, eave, .75); slope(BACK, L, eave - .35, .75);
  for (const [t, h] of [[.18, top], [BACK, y0 + 7.05], [L - .18, y0 + 6.75]]) box(W / 2, t, eave - .5, W - .06, h - eave + .5, .28, C.cap); // testeiras que escondem as águas
  { const c = at(east, L / 2, eave - .5, -.17); B.box(c[0], c[1], c[2], east.u, L, top - eave + .6, .28, C.cap); }

  // ---------- fachada: canto e pilares de tijolo, vitrines e porta ----------
  const brick = (a, b, y = y0 + 6.4, d = .3) => bar(front, (a + b) / 2, low, b - a, y - low, d, C.brick); brick(0, 2.1); brick(W - 2.1, W); for (const s of [5.1, 12.9]) brick(s - .3, s + .3, y0 + 4.9);
  bar(east, 1.55, low, 3.1, y0 + 6.4 - low, .12, C.brick); // o tijolo dobra a esquina
  const glass = (a, b, sill) => {
    if (sill) bar(front, (a + b) / 2, low, b - a, y0 + sill - low, .2, C.brick); sheet(front, a, b, y0 + (sill || -.4), y0 + 4.8, .04, C.glass); const n = Math.round((b - a) / 1.25);
    for (let i = 0; i <= n; i++) bar(front, a + (b - a) * i / n, y0 + sill, i % n ? .05 : .14, 4.8 - sill, .08, C.frame, .04); bar(front, (a + b) / 2, y0 + 3.15, b - a, .2, .14, C.frame, .04); bar(front, (a + b) / 2, y0 + sill, b - a, .1, .12, C.frame, .04);
  };
  glass(2.1, 4.8, .55); glass(5.4, 12.6, 0); glass(13.2, W - 2.1, .55);
  for (const s of [7.3, 10.5]) bar(front, s, y0 - .3, .2, 3.1, .3, C.frame, .06); bar(front, 8.9, y0 + 2.7, 3.4, .22, .3, C.frame, .06); bar(front, 8.9, y0, .06, 2.7, .08, C.steel, .1); for (const s of [8.75, 9.05]) bar(front, s, y0 + .95, .04, .35, .06, C.steel, .16, D);
  const band = text(6, .3, 512, (q, w, h) => { q.fillStyle = 'rgba(240,244,242,.92)'; q.font = `800 ${h * .8}px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; for (let i = 0; i < 4; i++) q.fillText('Ortafrutti', w * (.125 + i * .25), h / 2); }); plate(front, 9, y0 + 1.35, .13, 7, .35, band, 1); // adesivo nos vidros
  bar(front, W / 2, y0 + 4.75, W - 4.2, 1.7, .22, C.wine, .1); for (let s = 4.6; s < W - 2.2; s += 2.5) sheet(front, s - .012, s + .012, y0 + 4.75, y0 + 6.45, .33, '#431630', D);
  const name = text(5.4, 1.25, 1024, (q, w, h) => { q.fillStyle = C.green; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 ${h * .86}px "Arial Rounded MT Bold",${FONT}`; q.fillText('Ortafrutti', w / 2, h * .54, w * .97); }); plate(front, 9, y0 + 5.62, .36, 5.4, 1.25, name, 4);
  const logo = text(1.25, 1.5, 384, apple); plate(front, 1.05, y0 + 3.5, .34, 1.25, 1.5, logo, 3);

  // marquise: avança sobre o piso e passa da esquina do pátio
  const S0 = -1.7, S1 = W + .5, T0 = -3, under = y0 + 6.45, rim = rect(S0, S1, T0, .3); box((S0 + S1) / 2, (T0 + .3) / 2, under, S1 - S0, .95, .3 - T0, C.fascia); B.quad(...rim.map(q => [q[0], under - .01, q[1]]), C.soffit, [0, -1, 0]); roofs.push({ p: rim, y: under });
  for (let s = S0 + 2.4; s < S1; s += 2.4) D.box(...((c, y) => [c[0], y, c[1]])(P(s, T0 + .02), under), v, .02, .95, .03, C.soffit); // emendas das chapas
  for (let s = -.6; s < S1; s += 2.35) { box(s, -1.7, under - .13, .16, .13, .16, C.soffit, D); const p = rect(s - .06, s + .06, -1.76, -1.64); B.quad(...p.map(q => [q[0], under - .14, q[1]]), '#fffbe6', [0, -1, 0]); } for (const s of [1, 9, 17]) heads.push(P(s, -1.8));

  // ---------- lado do pátio e fundos (deduzidos) ----------
  { const y = t => g(-.3, t); for (const t of [40.5, 46]) { sheet(east, t - 1.6, t + 1.6, y(t) - .4, y(t) + 3.1, .05, C.steel); for (let h = .3; h < 3; h += .3) bar(east, t, y(t) + h, 3.2, .03, .03, C.cap, .05, D); } const c = at(east, 43.2, y(43) + 3.5, 1); B.box(c[0], c[1], c[2], east.u, 9.6, .16, 2, C.fascia); roofs.push({ p: rect(-2, 0, 38.4, 48), y: c[1] }); bar(east, 35.2, y(35) - .3, 1.1, 2.5, .06, C.frame); }

  // ---------- correntes, carrinhos ----------
  const kit = vehicles(scene), M = new THREE.Matrix4(), I = new THREE.Matrix4(), post = [[.4, -.9], [.4, -3], [2.6, -3], [4.8, -3], [4.8, -.9]].map(([s, t]) => { const [x, z] = P(s, t), y = g(s, t); solids.push(rect(s - .1, s + .1, t - .1, t + .1)); return [x, y, z]; });
  for (const p of post) { M.makeTranslation(...p); kit.add(new THREE.CylinderGeometry(.035, .035, 1, 12).translate(0, .5, 0), C.steel, M); kit.add(new THREE.CylinderGeometry(.03, .16, .24, 16).translate(0, .12, 0), '#8b9194', M); kit.add(new THREE.SphereGeometry(.05, 10, 8).translate(0, 1.02, 0), C.steel, M); }
  for (let i = 1; i < post.length; i++) { const [a, b] = [post[i - 1], post[i]], q = Array.from({ length: 9 }, (_, j) => { const f = j / 8; return new THREE.Vector3(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + .92 - Math.sin(Math.PI * f) * .32, a[2] + (b[2] - a[2]) * f); }); kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 16, .014, 5), '#4a4f52', I); }
  const cart = (s, t) => { // frente para a parede leste, encaixados em fila
    const p = P(s, t); M.makeRotationY(Math.atan2(-u[0], -u[1])).setPosition(p[0], g(s, t), p[1]); const b = (w, h, l, x, y, z, c = C.steel) => kit.add(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c, M);
    for (const x of [-.25, .25]) { b(.03, .03, .85, x, .22, 0); b(.03, .75, .03, x, .58, -.4); for (const y of [.55, .72, .9]) b(.014, .014, .8, x, y, 0); for (let z = -.3; z < .4; z += .14) b(.012, .4, .012, x, .72, z); for (const z of [-.36, .38]) b(.05, .14, .14, x, .08, z, '#3b4043'); }
    for (let x = -.18; x < .25; x += .12) { b(.012, .4, .012, x, .72, .4); b(.012, .012, .8, x, .52, 0); } b(.5, .02, .02, 0, .92, .4); b(.56, .05, .05, 0, .97, -.44, C.green);
  };
  for (let i = 0; i < 5; i++) cart(12 + i * .34, -.75); solids.push(rect(11.5, 13.9, -1.1, -.4)); kit.done();

  // ---------- extremosas, num canteiro quadrado cada uma ----------
  for (const [s, t, size] of EXTREMOSAS) { const [x, z] = P(s, t); trees.push({ x, z, t: 4, s: size }); box(s, t, H(x, z) - .1, .95, .33, .95, '#6b5240'); }

  const turn = Math.atan2(u[0], u[1]); return CARS.map(({ model, s, t }) => { const [x, z] = P(s, t); return { model, x, z, h: turn }; }); // de frente para a parede
}

/** Extremosa (Lagerstroemia indica) florida: troncos finos e claros, folhas por dentro e cachos cor-de-rosa por fora. tint, blob e cyl: ferramentas de greenery(), em world.js. */
export function extremosa({ blob, cyl }, fine) {
  const parts = [[-.14, .1], [.16, .06], [.02, -.16]].map(([x, z], i) => cyl(.05, .08, 1.9, 0, ['#b7a08a', '#a98f79', '#bfa994'][i], fine ? 6 : 4).rotateZ(-x * 1.4).rotateX(z * 1.4).translate(x * 1.6, .95, z * 1.6));
  parts.push(blob(.95, 0, 2.55, 0, '#5d8a45', fine), blob(.7, .55, 2.35, .3, '#6a9a4e', fine), blob(.7, -.5, 2.4, -.35, '#557f40', fine));
  for (let i = 0; i < 46; i++) { const y = 1 - i / 33, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)); parts.push(blob(.2 + (i * 7 % 5) * .03, Math.cos(a) * q * 1.12, 2.55 + y * .98, Math.sin(a) * q * 1.12, ['#d9589c', '#c9478c', '#e683b6', '#d04f94'][i % 4], fine ? 1 : 0)); }
  return parts;
}
