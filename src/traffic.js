// Trânsito e pedestres da avenida (sem Three.js, ver avenue.js e o teste em tests/avenida.test.mjs).
import { LANES } from './avenue.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const PULL = 1.9, EASE = 2.6, HARD = 8.5, ROOM = 3, TIME = 1.15; // aceleração, freada confortável e máxima (m/s²); folga parado (m) e em tempo (s)
const HIDE = 150; // m: carro novo só entra na avenida se a moto estiver mais longe que isto da ponta

/** fleet: [{ name, l, wide, moto? }]. ponytail: só a avenida tem trânsito, e ninguém dobra nas ruas laterais. */
export function createTraffic(plan, fleet, random) {
  const { len, P } = plan, limit = new Float32Array(len + 1).fill(99);
  for (let i = 4; i < len - 4; i++) { const a = plan.dir(i - 3), b = plan.dir(i + 3), k = Math.abs(a[0] * b[1] - a[1] * b[0]) / 6; limit[i] = Math.sqrt(1.9 / Math.max(k, 1e-4)); } // curva: até 1,9 m/s² de lado
  for (let i = len - 1; i >= 0; i--) limit[i] = Math.min(limit[i], Math.sqrt(limit[i + 1] ** 2 + 2 * 1.6)); // e freia antes dela
  const cars = fleet.map((m, i) => ({ ...m, model: m.name, lane: i % 2, off: LANES[i % 2], s: (i + .2 + random() * .5) * len / fleet.length, v: 8, v0: 9.5 + random() * 3.5, spin: 0, brake: false, held: false, stuck: 0, wait: 0, patience: 1.2, quiet: 0, honk: null, x: 0, z: 0, h: 0, near: 999 }));
  const place = c => { const k = c.l * .3, a = P(c.s - k, c.off), b = P(c.s + k, c.off); c.x = (a[0] + b[0]) / 2; c.z = (a[1] + b[1]) / 2; c.h = Math.atan2(b[0] - a[0], b[1] - a[1]); };
  cars.forEach(place);
  const idm = (v, gap, dv, room = ROOM) => { const want = room + Math.max(0, v * TIME + v * dv / (2 * Math.sqrt(PULL * EASE))); return PULL * (want / Math.max(gap, .1)) ** 2; };
  const hold = c => { c.held = true; c.s = -99; c.v = 0; c.x = c.z = 1e5; };
  return {
    cars, hold,
    /** Tira do caminho quem está em cima da moto (largada e tecla R). */
    clear(bike, r = 11) { for (const c of cars) if (!c.held && Math.hypot(c.x - bike.x, c.z - bike.z) < r) hold(c); },
    /** Empurra pos para fora dos carros em movimento; devolve a normal, como o collider de geo.js. */
    hit(pos, r) {
      let hit = null; for (const c of cars) { const dx = pos.x - c.x, dz = pos.z - c.z; if (dx * dx + dz * dz > 20) continue; const fx = Math.sin(c.h), fz = Math.cos(c.h), f = dx * fx + dz * fz, e = dx * fz - dz * fx, a = c.l / 2, b = c.wide / 2, qf = clamp(f, -a, a), qe = clamp(e, -b, b); let nf = f - qf, ne = e - qe, d = Math.hypot(nf, ne);
        if (d >= r) continue; if (d > 1e-5) { nf /= d; ne /= d; } else { const f1 = a - Math.abs(f), e1 = b - Math.abs(e); nf = f1 < e1 ? Math.sign(f) || 1 : 0; ne = f1 < e1 ? 0 : Math.sign(e) || 1; d = -Math.min(f1, e1); }
        const nx = nf * fx + ne * fz, nz = nf * fz - ne * fx; pos.x += nx * (r - d); pos.z += nz * (r - d); hit = { nx, nz, car: c }; }
      return hit;
    },
    step(dt, bike) {
      const way = bike.h - (bike.slip ?? 0), bvx = Math.sin(way) * bike.v, bvz = Math.cos(way) * bike.v, lanes = [0, 1].map(l => cars.filter(c => !c.held && c.lane === l).sort((a, b) => a.s - b.s));
      for (const c of cars) if (c.held) { const [x, z] = P(1); if (Math.hypot(bike.x - x, bike.z - z) < HIDE || lanes[c.lane][0]?.s < 22 + random() * 20) continue; Object.assign(c, { held: false, s: c.l, v: 9, off: LANES[c.lane], stuck: 0 }); lanes[c.lane].unshift(c); place(c); }
      for (const lane of lanes) lane.forEach((c, i) => {
        const lead = lane[i + 1], top = Math.min(c.v0, limit[clamp(Math.round(c.s), 0, len)]); let slow = (c.v / top) ** 4 * PULL, block = 0, shut = false, scare = false; c.honk = null; c.quiet -= dt; if (lead) { const q = idm(c.v, lead.s - c.s - (lead.l + c.l) / 2, c.v - lead.v); slow = Math.max(slow, q); if (lead.v < 2) block = q; }
        for (const q of lanes[1 - c.lane]) if (q.s > c.s && q.s < c.s + 25 && Math.abs(q.off - c.off) < (q.wide + c.wide) / 2 + .2) slow = Math.max(slow, idm(c.v, q.s - c.s - (q.l + c.l) / 2, c.v - q.v, .5)); // no meio da troca de faixa, ainda conta quem está na outra
        // a moto na frente, agora ou daqui a pouco
        const fx = Math.sin(c.h), fz = Math.cos(c.h), dx = bike.x - c.x, dz = bike.z - c.z, f = dx * fx + dz * fz, e = dx * fz - dz * fx, ev = bvx * fz - bvz * fx, shift = -(LANES[c.lane] - c.off); c.near = Math.hypot(dx, dz);
        if (f > 0 && f < 60) { const wide = c.wide / 2 + .55, t = clamp(f / Math.max(4, c.v), 0, 1.1), cut = Math.abs(e) < wide || e * (e + ev * t) < 0 || Math.abs(e + ev * t) < wide, bv = Math.max(0, bvx * fx + bvz * fz), gap = f - c.l / 2 - 1.05, swing = Math.abs(shift) > .15 && c.v < 3.5 && gap > 1.5; if (cut && !swing) { const q = idm(c.v, gap, c.v - bv, 4.4); slow = Math.max(slow, q); if (bv < 2) block = Math.max(block, q); shut = bv < 1 && c.v < 1.5 && gap < 9; scare = q > 7.5 && c.v > 5; } else if (cut) slow = Math.max(slow, PULL * .5); }
        for (const k of plan.crossings) for (const w of [0, 1]) if (k.claims[w]) { const d = k.s[w] - 2.6 - c.s - c.l / 2; if (d > -.6 && d < 70 && (d > c.v * c.v / (2 * 6) - .3 || c.v < 1)) slow = Math.max(slow, idm(c.v, d + .7, c.v, .9)); } // faixa: a vez é do pedestre
        // buzina: a moto trancando a rua, ou uma fechada. Se ela espera um pedestre na faixa, ninguém reclama
        if (shut && plan.crossings.some(k => [0, 1].some(w => k.claims[w] && k.s[w] > c.s && k.s[w] < c.s + 22))) shut = false;
        c.wait = shut ? c.wait + dt : 0; if (!shut) c.patience = 1.1 + (c.v0 % 1) * .9; if (c.quiet <= 0 && (scare || c.wait > c.patience)) { c.honk = scare ? 'fechada' : c.wait < 4 ? 'toque' : 'impaciente'; c.quiet = scare ? 5 : 2.6 + random() * 3; }
        c.a = clamp(PULL - slow, -HARD, PULL); c.stuck = block > PULL * .6 && c.v < 1.2 ? c.stuck + dt : Math.max(0, c.stuck - dt);
        if (c.stuck > 2.5 && Math.abs(c.off - LANES[c.lane]) < .1) { const o = 1 - c.lane; if (lanes[o].every(q => q.s < c.s - c.l - 7 - q.v * 1.7 || q.s > c.s + 9 + c.l) && !(f < 0 && f > -14 && Math.abs(e + LANES[c.lane] - LANES[o]) < 1.6) && !(f > 0 && f < 14 && Math.abs(e - LANES[c.lane] + LANES[o]) < 1.3)) { c.lane = o; c.stuck = 0; } } // parado atrás de alguém: passa para a outra faixa
      });
      for (const c of cars) if (!c.held) {
        c.v = Math.max(0, c.v + c.a * dt); c.brake = c.a < -.7 || c.v < .3; c.s += c.v * dt; c.spin += c.v * dt; /* metros rodados: cada roda divide pelo próprio raio, em fleet.js */ const o = LANES[c.lane] - c.off; c.off += Math.sign(o) * Math.min(Math.abs(o), c.v * .8 * dt, 1.4 * dt); if (c.s > len - 5) hold(c); else place(c);
      }
    },
  };
}

const STROLL = .13; // chance de atravessar ao passar por uma faixa
/** ways: footway(). Cada pessoa anda em (a, b): metros ao longo do passeio ou da faixa, metros de lado. */
export function createWalkers(plan, ways, n, random) {
  const { P, sides, crossings } = plan, people = [], W = (c, s) => ways[c][Math.round(s) - sides[c][0]];
  const lane = p => p.dir > 0 ? 5.2 + p.k * .35 : 6 + p.k * .35, spot = p => p.x3 ? [p.x3.A[0] + (p.x3.B[0] - p.x3.A[0]) * p.a / p.x3.l - (p.x3.B[1] - p.x3.A[1]) / p.x3.l * p.b, p.x3.A[1] + (p.x3.B[1] - p.x3.A[1]) * p.a / p.x3.l + (p.x3.B[0] - p.x3.A[0]) / p.x3.l * p.b] : P(p.a, p.b);
  const ashore = p => { const i = plan.near(p.x, p.z, p.c), o = P(i), u = plan.dir(i), qx = p.x - o[0], qz = p.z - o[1]; p.a = i + qx * u[0] + qz * u[1]; p.b = qz * u[0] - qx * u[1]; }; // da faixa de volta ao passeio
  for (let i = 0, guard = 0; i < n && guard < n * 40; guard++) { const c = i % 2, a = sides[c][0] + 6 + random() * (sides[c][1] - sides[c][0] - 12), w = W(c, a); if (!w || people.some(p => p.c === c && Math.abs(p.a - a) < 4)) continue; const p = { c, a, b: 0, k: random(), dir: random() < .5 ? 1 : -1, pace: 1.05 + random() * .45, x3: null, idle: 0, last: null, v: 0, h: 0, x: 0, z: 0, near: 999, work: false }; p.b = clamp(lane(p), ...w); [p.x, p.z] = spot(p); const u = plan.dir(a); p.h = Math.atan2(u[0] * p.dir, u[1] * p.dir); people.push(p); i++; }
  return { people, step(dt, bike, cars = []) {
    const way = bike.h - (bike.slip ?? 0), bx = Math.sin(way) * bike.v, bz = Math.cos(way) * bike.v, vv = bx * bx + bz * bz; for (const k of crossings) k.claims.fill(0);
    const safe = (k, w) => cars.every(c => { const d = k.s[w] - 2.6 - c.s - c.l / 2; return c.held || d < -c.l - 4.2 || c.v < .5 && d > -.7 || d > c.v * c.v / 5 + 3; }) && (() => { const m = plan.P(k.s[w]), dx = m[0] - bike.x, dz = m[1] - bike.z, d = Math.hypot(dx, dz); return vv < .5 ? d > 3 : d > 60 || dx * bx + dz * bz < 0 && d > 5 || d > Math.sqrt(vv) * 5; })();
    for (const p of people) {
      const x0 = p.x, z0 = p.z, u = p.x3 ? [(p.x3.B[0] - p.x3.A[0]) / p.x3.l, (p.x3.B[1] - p.x3.A[1]) / p.x3.l] : plan.dir(p.a), n = [-u[1], u[0]]; let go = p.pace * p.dir, want, face = null, quick = .55;
      if (p.x3) { // atravessando: espera no meio-fio e de novo no canteiro
        const k = p.x3; want = (p.k - .5) * 1.8; for (const w of [0, 1]) { const [r0, r1] = k.road[w], ahead = p.dir > 0 ? r0 - p.a : p.a - r1, on = p.a > r0 && p.a < r1; if (on) { k.claims[w]++; go *= 1.12; } else if (ahead >= 0 && ahead < .7) { k.claims[w]++; if (!safe(k, w)) { go = 0; face = Math.atan2(u[0] * p.dir, u[1] * p.dir); } } }
      } else if (p.idle > 0) { p.idle -= dt; go = 0; want = 6.6; face = p.side; }
      else { want = lane(p); if (random() < dt * .006) { p.idle = 4 + random() * 10; const o = random() < .6 ? -1 : 1; p.side = Math.atan2(n[0] * o, n[1] * o) + random() - .5; } // para um pouco, olhando a rua ou a vitrine
        for (const q of people) if (q !== p && !q.x3 && q.c === p.c && q.dir === p.dir && !q.idle) { const d = (q.a - p.a) * p.dir; if (d > 0 && d < 1.3) go = Math.min(p.pace, q.pace * .9) * p.dir; } }
      // a moto: ponto mais próximo do caminho dela no próximo segundo e pouco
      const rx = p.x - bike.x, rz = p.z - bike.z, t = vv > .04 ? clamp((rx * bx + rz * bz) / vv, 0, 1.4) : 0, ex = rx - bx * t, ez = rz - bz * t, e = Math.hypot(ex, ez) || 1e-3, room = vv > .04 ? 1.35 + Math.min(1, Math.sqrt(vv) * .08) : .85; p.near = Math.hypot(rx, rz); let da = 0, db = 0;
      if (e < room) { let nx = ex / e, nz = ez / e; if (e < .05) { const l = Math.sqrt(vv) || 1; nx = -bz / l; nz = bx / l; } const v = 3.4 * clamp((room - e) / .5, .25, 1); da = (nx * u[0] + nz * u[1]) * v; db = (nx * n[0] + nz * n[1]) * v; go = 0; face = Math.atan2(-rx, -rz); quick = 0; }
      if (vv <= .04 && p.near < 1.7 && !p.idle && go) quick = 1.2, want = p.b + Math.sign((rx * n[0] + rz * n[1]) || 1) * .5; // contorna a moto parada
      const lim = p.x3 ? [-1.2, 1.2] : W(p.c, p.a) ?? [p.b, p.b]; want = clamp(want, ...lim);
      let a = p.a + (go + da) * dt; const o = want - p.b, move = quick || go ? Math.sign(o) * Math.min(Math.abs(o), quick * dt) : 0; p.b = clamp(p.b + move + db * dt, ...(p.x3 && Math.abs(p.b) <= 1.25 || !p.x3 && p.b >= lim[0] - .05 && p.b <= lim[1] + .05 ? lim : [Math.min(p.b, lim[0]), Math.max(p.b, lim[1])]));
      if (p.x3) { const k = p.x3; if (a <= 0 && p.dir < 0 || a >= k.l && p.dir > 0) { p.c = p.dir > 0 ? 1 : 0; p.x3 = null; ashore(p); p.dir = random() < .5 ? 1 : -1; p.last = k; } else p.a = clamp(a, -1.6, k.l + 1.6); }
      else {
        const next = W(p.c, a + Math.sign(a - p.a) * .6), out = a < sides[p.c][0] + 5 || a > sides[p.c][1] - 5; if (!next || out || next[0] > p.b + 1.6 || next[1] < p.b - 1.6) { if (go) p.dir *= -1; a = p.a; }
        const k = crossings.find(k => (k.s[p.c] - p.a) * (k.s[p.c] - a) <= 0 && a !== p.a); p.a = a; if (k && k !== p.last) { p.last = k; if (random() < STROLL) { const ax = k.B[0] - k.A[0], az = k.B[1] - k.A[1], qx = p.x - k.A[0], qz = p.z - k.A[1]; p.x3 = k; p.dir = p.c ? -1 : 1; p.a = (qx * ax + qz * az) / k.l; p.b = (qz * ax - qx * az) / k.l; } }
      }
      const [tx, tz] = spot(p); p.x = tx; p.z = tz; const mx = p.x - x0, mz = p.z - z0, moved = Math.hypot(mx, mz) / (dt || 1); p.v += (Math.min(moved, 3.4) - p.v) * Math.min(1, 8 * dt);
      if (moved > .25 && moved < 6 && !(face !== null && moved < .5)) face = Math.atan2(mx, mz); if (face !== null) p.h += wrap(face - p.h) * Math.min(1, 6 * dt);
    }
  } };
}
