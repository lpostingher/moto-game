import { wallKit } from './parts.js';
import { ORTA } from './ortafrutti.js';
import { RODO } from './rodoviaria.js';

// Prédio cinza e estreito entre o Mercado Ortafrutti e a Vinícola Garibaldi (Av. Independência). Modelo próprio, olhando a vista aérea do site da vinícola, tirada do sudoeste (nenhuma foto entra no jogo).
// Da foto: caixa de painéis cinza-claros com juntas à vista, telhado baixo de duas águas, mureta mais alta do lado do Ortafrutti, parede dos fundos lisa com uma janelinha escura.
// Do mapa: o contorno e o uso, "templo religioso", sem nome nem religião; por isso não há letreiro nem símbolo. Deduzido: medidas, toda a frente (porta, vidros, marquise, piso) e as laterais.
const C = { ...ORTA, wall: '#dfdfdb', glass: RODO.glass }, EAVE = 6.4, RISE = .7, TOP = 7.5; // m acima do piso da frente: beiral, subida até a cumeeira, topo da mureta
export const W = 10.9, L = 25; // m: frente e fundo
export const isTemplo = b => b.k === 'place_of_worship' && b.p.some(q => Math.hypot(q[0] - 106, q[1] - 39.5) < 4);

/** k: ferramentas de world.js { B, D, H, ribbon, solids, roofs, heads } */
export function buildTemplo(k, lot) {
  const { B, D, H, ribbon, solids, roofs, heads } = k, { at, sheet, bar, edge } = wallKit(k); solids.push(lot);
  const byZ = [...lot].sort((a, b) => a[1] - b[1]), [nw, ne] = byZ.slice(0, 2).sort((a, b) => a[0] - b[0]), [sw, se] = byZ.slice(2).sort((a, b) => a[0] - b[0]);
  const P = (s, t) => { const a = s / W, b = t / L; return [0, 1].map(i => (nw[i] * (1 - a) + ne[i] * a) * (1 - b) + (sw[i] * (1 - a) + se[i] * a) * b); }; // s = para leste, t = para o sul
  const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, u = unit(nw, ne), v = unit(nw, sw), neg = q => q.map(c => -c);
  const front = edge(nw, ne, neg(v)), rear = edge(sw, se, v), west = edge(nw, sw, neg(u)), east = edge(ne, se, u), y0 = H(...P(W / 2, 0)) + .16, low = Math.min(...lot.map(q => H(...q))) - .6;
  const eave = y0 + EAVE, top = y0 + TOP, V = (s, t, y) => { const p = P(s, t); return [p[0], y, p[1]]; };

  for (const t of [-1.5, -4.6]) for (const layer of [3, 4]) ribbon([P(-.3, t), P(W + 1.5, t)], 3.2, layer, C.floor, false); // piso da frente, emendado no do Ortafrutti; a camada de baixo abre espaço na calçada

  // ---------- paredes de painéis, telhado e muretas ----------
  sheet(west, 0, west.l, low, eave, 0, C.wall); for (const [e, h] of [[front, top], [rear, top], [east, top]]) { sheet(e, 0, e.l, low, h, 0, C.wall); const c = at(e, e.l / 2, eave - .1, -.13); B.box(c[0], c[1], c[2], e.u, e.l, h - eave + .16, .24, C.cap); }
  for (const e of [front, rear, west, east]) for (let i = 0, n = Math.round(e.l / (e.l > 15 ? 5 : 3.65)); i <= n; i++) bar(e, e.l * i / n, low, .09, (e === west ? eave : top) - low, .04, C.cap, 0, D);
  for (const [a, b, n] of [[-.15, W / 2, -1], [W, W / 2, 1]]) B.quad(V(a, .2, eave), V(b, .2, eave + RISE), V(b, L - .2, eave + RISE), V(a, L - .2, eave), C.roof, [u[0] * n * .13, 1, u[1] * n * .13]);
  { const c = at(west, west.l / 2, eave - .14, .08); B.box(c[0], c[1], c[2], west.u, west.l, .16, .2, C.cap); } // calha do lado da vinícola

  // ---------- janelinha dos fundos ----------
  bar(rear, 5.2, y0 + 3.5, 1.9, 1.15, .05, C.cap); for (const s of [4.75, 5.65]) bar(rear, s, y0 + 3.6, .82, .95, .05, C.soffit, .03);

  // ---------- frente (deduzida): porta dupla de vidro sob marquise e quatro vidros altos ----------
  const pane = (s, y, w, h) => { bar(front, s, y - .08, w + .16, h + .16, .06, C.frame); sheet(front, s - w / 2, s + w / 2, y, y + h, .08, C.glass); };
  const m = W / 2; pane(m, y0, 2.6, 2.7); for (const s of [m - 1.3, m, m + 1.3]) bar(front, s, y0, .07, 2.7, .06, C.frame, .07); for (const s of [m - .16, m + .16]) bar(front, s, y0 + .9, .04, .5, .06, C.steel, .13, D);
  for (const s of [1.4, 2.7, W - 2.7, W - 1.4]) { pane(s, y0 + .8, .75, 4.2); bar(front, s, y0 + 2.9, .75, .06, .05, C.frame, .08); }
  { const y = y0 + 3.05, c = P(m, -.8); B.box(c[0], y, c[1], u, 3.8, .26, 1.6, C.fascia); roofs.push({ p: [P(m - 1.9, -1.6), P(m + 1.9, -1.6), P(m + 1.9, 0), P(m - 1.9, 0)], y }); const q = P(m, -.8); D.box(q[0], y - .05, q[1], u, .5, .05, .2, '#fffbe6'); heads.push(q); }
}
