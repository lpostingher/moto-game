// Alinhamento dos prédios (sem Three.js). O contorno do mapa erra alguns metros e a largura das ruas é estimada: aqui cada prédio fica paralelo à rua e atrás da calçada.
import { closestOnSeg, inside, signedArea, clamp, Grid } from './geo.js';

/** Largura da calçada (m) de cada lado da rua. */
export const walk = r => r.w >= 7.5 ? 3 : r.w >= 5 ? 2 : 0;

const TURN = .26, SNAP = 1.4, MOVE = 7, EPS = .02; // giro máximo (rad); folga (m) até a calçada que é fechada; recuo máximo (m)
const center = p => [0, 1].map(k => p.reduce((s, q) => s + q[k], 0) / p.length), shift = (p, x, z) => p.map(q => [q[0] + x, q[1] + z]);
const turn = (p, a, o) => { const c = Math.cos(a), s = Math.sin(a); return p.map(q => [o[0] + (q[0] - o[0]) * c - (q[1] - o[1]) * s, o[1] + (q[0] - o[0]) * s + (q[1] - o[1]) * c]); };
const rim = (p, step = 1) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); });
/** Parte de um polígono do lado (q - c)·n >= 0. */
export const clip = (p, c, n) => { const s = p.map(q => (q[0] - c[0]) * n[0] + (q[1] - c[1]) * n[1]), out = []; p.forEach((a, i) => { const j = (i + 1) % p.length, b = p[j]; if (s[i] >= 0) out.push(a); if (s[i] >= 0 !== s[j] >= 0) { const t = s[i] / (s[i] - s[j]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return out; };

/** Quanto o contorno p entra na faixa de rua + calçada: { v (m, negativo = folga), n (para fora da rua), c, r } no pior ponto. */
export function intrusion(map) {
  const g = new Grid(20); for (const r of map.roads) if (walk(r)) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > .05) g.add({ a, b, r: r.w / 2 + walk(r) }, a[0], a[1], b[0], b[1]); }
  return (p, wall) => { // wall: normal da parede, quando p é um ponto só
    let w = null; const m = wall ? [p[0][0] - wall[0], p[0][1] - wall[1]] : center(p);
    for (const q of rim(p)) for (const s of g.near(q[0], q[1], 12)) { const c = closestOnSeg(q[0], q[1], s.a, s.b); if (!w || s.r - c.d > w.v) w = { v: s.r - c.d, c: [c.x, c.z], q, ...s }; }
    if (!w || w.v < -9) return null;
    const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l], end = [w.a, w.b].some(e => Math.hypot(e[0] - w.c[0], e[1] - w.c[1]) < .01), d = Math.hypot(w.q[0] - w.c[0], w.q[1] - w.c[1]);
    let n = [-u[1], u[0]]; if (n[0] * (m[0] - w.c[0]) + n[1] * (m[1] - w.c[1]) < 0) n = [u[1], -u[0]]; // para o lado onde o prédio está
    if (end && d > 1) { const e = [(w.q[0] - w.c[0]) / d, (w.q[1] - w.c[1]) / d]; if (e[0] * n[0] + e[1] * n[1] > 0) n = e; } // ponta ou dobra da rua
    return { v: w.v, n, c: w.c, r: w.r, u };
  };
}

/** Piso entre a calçada e as paredes p de um prédio encostado nela: quadriláteros da parede até a calçada, onde o vão é menor que `gap` (m). over: ver intrusion. */
export function aprons(over, p, gap = 3) {
  const near = over(p); if (!near || near.v < -SNAP) return []; const out = [], m = signedArea(p) > 0 ? 1 : -1;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [u[1] * m, -u[0] * m], k = Math.max(1, Math.round(l / 1.5)); let last = null; // n: para fora da parede
    for (let j = 0; j <= k; j++) {
      const q = [a[0] + u[0] * l * j / k, a[1] + u[1] * l * j / k], w = over([q], n), face = w ? -(w.n[0] * n[0] + w.n[1] * n[1]) : 0, d = w ? -w.v / Math.max(face, .1) : 99, on = face > .8 && d < gap ? { in: [q[0] - n[0] * .1, q[1] - n[1] * .1], out: [q[0] + n[0] * Math.max(.05, d + .4), q[1] + n[1] * Math.max(.05, d + .4)] } : null; // só paredes de frente para a rua
      if (on && last) out.push([last.in, on.in, on.out, last.out]); last = on;
    }
  });
  return out;
}

/** Rua Cairu e esquina com a avenida: no mapa elas passam por dentro do moinho da cooperativa, que tem modelo em posição fixa. Aqui quem se afasta é a rua. Chamar antes de gradeRoads. */
export function clearMill(map) {
  const road = map.roads.find(r => r.n === 'Rua Cairu'), i = road?.p.findIndex(q => q[0] === 636.28); if (!(i > 1)) return;
  const node = road.p[i - 1], moved = [638, -39.4]; for (const r of map.roads) r.p = r.p.map(q => q[0] === node[0] && q[1] === node[1] ? moved : q); // a viela que chega nela vem junto
  road.p.splice(i - 2, 3, [626.5, -64.5], moved, [641.6, -29.6], [651, -2], [651.6, 11]);
  const av = map.roads.find(r => r.p[0][0] === 645.83 && r.p[1][0] === 491.96); av?.p.splice(1, 0, [638, 18.6], [622, 19.7], [604, 19.3]); // e a pista da avenida, na esquina do oitão
}

/** Posto SIM: tira a alça que o mapa desenha dentro do terreno. Ali o piso é um pátio só. */
export const clearPosto = map => { const at = [[515.07, 32.94], [479.06, 33.51]]; map.roads = map.roads.filter(r => !(r.w === 4 && r.p.some(q => at.some(a => a[0] === q[0] && a[1] === q[1])))); };

/** Avenida: no mapa as duas pistas quase se encostam em alguns trechos, mas o canteiro central existe nela inteira. Afasta uma da outra até `min` m entre os eixos; as ruas que chegam nelas vêm junto. */
export function widenAvenue(map, name, min = 10) {
  const av = map.roads.filter(r => r.n === name && r.one), side = [1, -1].map(k => av.filter(r => k * (r.p.at(-1)[0] - r.p[0][0]) > 0)); // leste (sul), oeste (norte)
  for (const r of av) r.p = r.p.flatMap((b, i) => { const a = r.p[i - 1]; if (!a) return [b]; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12); return Array.from({ length: n }, (_, k) => k === n - 1 ? b : [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n]); });
  const across = (q, rs) => { let m; for (const r of rs) for (let i = 1; i < r.p.length; i++) { const c = closestOnSeg(q[0], q[1], r.p[i - 1], r.p[i]); if (!m || c.d < m.d) m = c; } return m; };
  const lack = side[0].flatMap(r => r.p.map(q => [q[0], Math.max(0, min - across(q, side[1]).d)])), mean = (x, w, f) => f(lack.filter(q => Math.abs(q[0] - x) <= w).map(q => q[1]));
  const wide = x => { let t = 0; for (let k = -2; k <= 2; k++) t += mean(x + k * 12, 26, a => Math.max(0, ...a)); return t / 5 * clamp((643 - x) / 45, 0, 1); }; // na rótula, as pistas voltam ao lugar
  const moved = new Map(); side.forEach((rs, k) => { for (const r of rs) for (const q of r.p) { const c = across(q, side[1 - k]), part = clamp((520 - q[0]) / 60, 0, 1) * .5, d = wide(q[0]) * (k ? part : 1 - part); if (d > .01) moved.set(q.join(), [q[0] + (q[0] - c.x) / c.d * d, q[1] + (q[1] - c.z) / c.d * d]); } }); // perto da Cairú, que tem modelo em posição fixa, só a pista sul se mexe
  for (const r of map.roads) r.p = r.p.map(q => moved.get(q.join()) ?? q);
}

/** Ajusta map.buildings no lugar; skip(b): prédio com modelo próprio, em coordenadas fixas. */
export function alignLots(map, skip = () => false) {
  const over = intrusion(map), all = map.buildings.filter(b => !skip(b)), g = new Grid(40), box = p => [0, 1].flatMap(k => [Math.min(...p.map(q => q[k])), Math.max(...p.map(q => q[k]))]);
  for (const b of map.buildings) { const [x0, x1, z0, z1] = box(b.p); g.add(b, x0 - MOVE, z0 - MOVE, x1 + MOVE, z1 + MOVE); }
  const hits = (p, b) => { // pontos do contorno (30 cm para dentro) que caem em outro prédio, e vice-versa
    const m = center(p), inset = (q, o) => { const l = Math.hypot(o[0] - q[0], o[1] - q[1]) || 1; return [q[0] + (o[0] - q[0]) * .3 / l, q[1] + (o[1] - q[1]) * .3 / l]; }, [x0, x1, z0, z1] = box(p); let n = 0;
    const mine = rim(p).map(q => inset(q, m)); for (const o of g.near(m[0], m[1], Math.max(x1 - x0, z1 - z0) / 2 + 1)) if (o !== b) { const c = box(o.p); if (c[0] > x1 || c[1] < x0 || c[2] > z1 || c[3] < z0) continue; const k = center(o.p); for (const q of mine) n += inside(q[0], q[1], o.p); for (const q of rim(o.p)) n += inside(...inset(q, k), p); }
    return n;
  };
  const out = p => { const s = [0, 0]; for (let i = 0; i < 10; i++) { const w = over(p); if (!w || w.v <= EPS) return { p, s, ok: true }; const d = w.v + EPS / 2; p = shift(p, w.n[0] * d, w.n[1] * d); s[0] += w.n[0] * d; s[1] += w.n[1] * d; if (Math.hypot(...s) > MOVE) break; } return { p, s, ok: false }; };
  const square = p => { // gira em torno da fachada que olha para a rua mais próxima, até ficar paralela a ela
    let best; const w = over(p); if (!w || w.v < -SNAP - 2) return p;
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3.5) return; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = (m[0] - w.c[0]) * w.n[0] + (m[1] - w.c[1]) * w.n[1], t = Math.atan2((b[0] - a[0]) * w.u[1] - (b[1] - a[1]) * w.u[0], (b[0] - a[0]) * w.u[0] + (b[1] - a[1]) * w.u[1]), k = t - Math.PI * Math.round(t / Math.PI); if (Math.abs(k) < TURN && (!best || d < best.d)) best = { d, k, m }; });
    return best && Math.abs(best.k) > .004 ? turn(p, best.k, best.m) : p;
  };
  const stat = { moved: 0, cut: 0 }, first = new Map(all.map(b => [b, b.p])), base = new Map(all.map(b => [b, hits(b.p, b)]));
  for (let pass = 0; pass < 4; pass++) for (const b of all.map(b => ({ b, v: over(b.p)?.v ?? -9 })).filter(q => q.v > -SNAP - 2).sort((a, c) => a.v - c.v).map(q => q.b)) { // primeiro quem está atrás, para abrir espaço
    const now = over(b.p), fits = q => hits(q, b) <= base.get(b);
    for (const p0 of pass ? [b.p] : [square(b.p), b.p]) {
      let { p, s, ok } = out(p0); if (ok) { const w = over(p); if (w && w.v < 0 && w.v > -SNAP) { const q = shift(p, w.n[0] * (w.v + EPS / 2), w.n[1] * (w.v + EPS / 2)); if ((over(q)?.v ?? -1) <= EPS) p = q; } }
      if (Math.hypot(...[0, 1].map(k => center(p)[k] - center(first.get(b))[k])) <= MOVE && (over(p)?.v ?? -9) <= Math.max(EPS, now.v) && fits(p)) { b.p = p; break; }
      const part = now.v > EPS && [.75, .5, .25].map(k => shift(p0, s[0] * k, s[1] * k)).find(q => over(q).v < now.v - .1 && fits(q)); if (part) { b.p = part; break; }
    }
  }
  for (const b of all) { // sem espaço atrás: a frente é aparada rente à calçada
    const area = Math.abs(signedArea(b.p)); let w; for (let i = 0; i < 14 && (w = over(b.p)) && w.v > EPS; i++) { const p = clip(b.p, [w.c[0] + w.n[0] * (w.r - EPS / 2), w.c[1] + w.n[1] * (w.r - EPS / 2)], w.n); if (p.length < 3 || Math.abs(signedArea(p)) < area * .35) break; b.p = p; stat.cut += !i; }
    stat.moved += Math.hypot(...[0, 1].map(k => center(b.p)[k] - center(first.get(b))[k])) > .05;
  }
  return stat; // nenhum prédio sai da lista: o índice dele é a semente da aparência
}

/** Separa a parte baixa da Vinícola Garibaldi, de frente para a avenida, do conjunto alto atrás dela: no mapa os dois são um contorno só. Devolve { o: canto sudoeste, u: direção da fachada, a e b: pontas da frente do pavilhão, back: ponta oeste da divisa }, ou null. */
export function splitVinicola(map) {
  const b = map.buildings.find(b => /^Cooperativa Vinícola Garibaldi/.test(b.n) && b.k === 'industrial'); if (!b) return null;
  const p = b.p, n = p.length, low = q => q[1] > -10 && q[0] < 54, i0 = p.findIndex((q, i) => low(q) && !low(p[(i + n - 1) % n]) && q[0] < -60); if (i0 < 0) return null;
  const run = []; let i = i0; while (low(p[i % n]) && run.length < n) run.push(p[i++ % n]);
  const o = run[0], l = Math.hypot(run[1][0] - o[0], run[1][1] - o[1]), u = [(run[1][0] - o[0]) / l, (run[1][1] - o[1]) / l], back = [o[0] + u[1] * 19, o[1] - u[0] * 19];
  const rest = []; while (rest.length < n - run.length) rest.push(p[i++ % n]);
  b.p = [...rest, back]; map.buildings.push({ n: '', k: 'enoturismo', p: [...run, rest[0], back] }); return { o, u, a: rest[0], b: rest[1], back };
}
