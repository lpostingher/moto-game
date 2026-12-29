import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { createWater, NO_MIRROR } from './water.js';
import { bakeOcclusion, bakeLamps } from './ao.js';
import { LAMPS } from './night.js';
import { wetU, wetGLSL } from './wet.js';
import { createStatue } from './statue.js';
import { createForest } from './forest.js';
import { CAIRU, buildCairu } from './cairu.js';
import { RODO, buildRodoviaria } from './rodoviaria.js';
import { ESTACAO, buildEstacao } from './estacao.js';
import { POSTO, buildPosto } from './posto.js';
import { buildVinicola, VINICOLA } from './vinicola.js';
import { buildOrtafrutti, extremosa, ORTA } from './ortafrutti.js';
import { CANTINA, buildCantina } from './cantina.js';
import { ENO, buildEnoturismo } from './enoturismo.js';
import { buildTemplo, isTemplo } from './templo.js';
import { LUNA, buildLuna } from './luna.js';
import { CASAS, HALF as RUA_HALF, MESA, gradePraca, planCentro } from './centro.js';
import { PRACA_COR, buildPraca } from './praca.js';
import { RUA_COR, buildCasa, buildMobilia } from './casario.js';
import { gradeYard } from './patio.js';
import { gradeRoads } from './grade.js';
import { createVerge } from './verge.js';
import { alignLots, aprons, clearMill, clearPosto, intrusion, splitVinicola, walk, widenAvenue } from './lots.js';
import { createSidewalk, ROAD, TOP } from './sidewalk.js';
import { planAvenue, parkCars, outline, HALF, LANES, PARK, PATH } from './avenue.js';
import { MODELS } from './fleet.js';
import { buildBarriers } from './barrier.js';
import { glowing } from './parts.js';
import { ID, FIRST_GROUND, SIZES } from './surfaces.js';
import { GLOW, glowMaps } from './glow.js';
import { heightFn, roadFinder, collider, inside, signedArea, closestOnSeg, clamp } from './geo.js';

const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (r, a) => a[r() * a.length | 0];
const AV = 'Avenida Independência';

const WALLS = ['#f7d9a8', '#f4b88a', '#f2e4c4', '#b9d8c2', '#a9cfe0', '#f0a99a', '#e9c6d3', '#fbe38e', '#d8dfe3', '#fff1dc'];
const WOOD = ['#d98d5f', '#7fb3a1', '#e0b65c', '#8fb0cf', '#c96f5a', '#efe2c0'];
const TILES = ['#c4553a', '#b54a35', '#d06a45', '#a8503f'];
const ACCENT = ['#2f7d6b', '#a03a28', '#2c5c94', '#e09a2b', '#6b4a7d'];
const GLASS = '#a5dcee', GLASS2 = '#8ccbe2', SHOP = '#8ccbe3', WHITE = '#fffaf0', STONE = '#9a938a';

// Só lugares públicos/comerciais do OpenStreetMap; nomes de casas particulares ficam de fora.
// goal: conta como ponto da cidade a descobrir.
const PLACES = [
  [/^Cooperativa Vin[ií]cola Garibaldi$/i, 'Vinícola Garibaldi', '#6d1f35', true], [/Vinícola Peterlongo/, 'Vinícola Peterlongo', '#234a37', true],
  [/^Caitá/, 'Caitá Supermercados', '#c23a2b', true], [/^Supermercado Coop/, 'Supermercado Cairú', '#1f7a4a', true],
  [/^Igreja Santo Ant/, 'Igreja Santo Antônio', null, true], [/^Estátua de Gius/, 'Estátua de Giuseppe Garibaldi', null, true],
  [/^Maria Fumaça/, 'Maria Fumaça', null, true], [/^Praça Martini/, 'Praça Martini & Rossi', null, true], [/^Parque da Barragem/, 'Parque da Barragem', null, true],
  [/^FISUL/, 'FISUL', '#25508f', true], [/^Estação Rodo/, 'Rodoviária', '#2c5c94', true], [/^Praça das Rosas/, 'Praça das Rosas', null, true],
  [/^Tramontina Garibaldi/, 'Tramontina', '#22479b'], [/^Centro Logístico/, 'Tramontina', '#22479b'], [/^EMEF/, 'EMEF Visconde de Cairu', '#2f7d6b'],
  [/^Panvel/, 'Panvel', '#2465ad'], [/^Mercado Orta/, 'Mercado Ortafrutti', '#3b8a3e'], [/^Lojas Certel/, 'Lojas Certel', '#1c6b46'],
  [/^Clube 31/, 'Clube 31 de Outubro', '#7a2f2f'], [/^Posto SIM/, 'Posto SIM', '#004f9f'], [/^Café Luna Park/, 'Café Luna Park', '#957765', true], [/^Centro Histórico/, 'Centro Histórico', null, true],
];

// A cor diz o material: cada uma recebe o seu mapa de normais (padrão: reboco)
const CURB = '#b4afa3', SILL = TOP + .02; // SILL: soleira das portas, rente à calçada
const COBBLE = '#8f8a82', SURF = { [STONE]: ID.stone, [GLASS]: ID.window, [GLASS2]: ID.window, [SHOP]: ID.shop, '#fff2b8': ID.lamp, '#fffbe6': ID.lamp, '#6fa8d6': ID.smooth, '#b0654a': ID.brick,
  [COBBLE]: ID.cobble, '#5d636b': ID.asphalt, '#777a7c': ID.asphalt, '#d9d0bd': ID.slab, '#7fc257': ID.grass, '#b8ad98': ID.asphalt, '#a99b86': ID.asphalt };
for (const c of [...TILES, '#b9583e', '#b9685a']) SURF[c] = ID.tile;
for (const c of WOOD) SURF[c] = ID.wood;
for (const c of ['#8fa3ad', '#7d97a6', CAIRU.fascia]) SURF[c] = ID.metal;
SURF[CAIRU.brick] = ID.brick; SURF[CAIRU.zinc] = ID.metal; for (const c of ['tray', 'pane', 'ledge']) SURF[CAIRU[c]] = ID.smooth; SURF[CAIRU.glass] = ID.shop; SURF[RODO.glass] = SURF[ESTACAO.glass] = ID.window; for (const c of ['tile', 'tile2']) SURF[ESTACAO[c]] = ID.tile; SURF[ESTACAO.curb] = ID.stone; SURF[ESTACAO.pave] = ID.slab; for (const c of ['brown', 'green', 'steel']) SURF[ESTACAO[c]] = ID.smooth; SURF[ESTACAO.door] = ID.wood;
SURF[POSTO.floor] = ID.asphalt; SURF[POSTO.glass] = ID.shop; for (const c of ['blue', 'green', 'dark', 'steel', 'panel', 'light']) SURF[POSTO[c]] = ID.smooth;
for (const c of VINICOLA.roof) SURF[c] = ID.metal; for (const c of ['steel', 'door', 'gate', 'dark']) SURF[VINICOLA[c]] = ID.smooth; SURF[VINICOLA.yard] = ID.asphalt;
SURF[ORTA.brick] = ID.brick; SURF[ORTA.glass] = ID.shop; SURF[ORTA.roof] = ID.metal; for (const c of ['floor', 'patio']) SURF[ORTA[c]] = ID.asphalt; for (const c of ['wine', 'fascia', 'soffit', 'frame', 'cap', 'steel']) SURF[ORTA[c]] = ID.smooth;
for (const c of ['sheet', 'sheet2', 'strip', 'roof', 'zinc']) SURF[CANTINA[c]] = ID.metal; SURF[CANTINA.brown] = ID.tile; for (const c of ['dark', 'gate']) SURF[CANTINA[c]] = ID.smooth;
SURF[ENO.brick] = ID.brick; SURF[ENO.tile] = ID.tile; for (const c of ENO.rock) SURF[c] = ID.stone; SURF[ENO.pave] = ID.slab; SURF[ENO.sheet] = ID.metal; for (const c of ['black', 'gate', 'board']) SURF[ENO[c]] = ID.smooth;
SURF[LUNA.roof] = ID.tile; for (const c of ['wood', 'pot']) SURF[LUNA[c]] = ID.smooth;
for (const c of Object.values(CASAS)) if (c.roof) SURF[c.roof] ??= parseInt(c.roof.slice(1, 3), 16) - parseInt(c.roof.slice(5), 16) > 24 ? ID.tile : ID.metal; // avermelhado: telha; cinza: zinco
for (const c of ['ouro', 'aco']) SURF[PRACA_COR[c]] = ID.smooth; SURF[PRACA_COR.topo] = ID.grass; SURF[RUA_COR.piso] = ID.checker; for (const c of ['iron', 'bench', 'table', 'pot']) SURF[RUA_COR[c]] = ID.smooth;
const GLOSS = 1; // brilho geral: 0 deixa tudo fosco, 1 usa o mapa de rugosidade
const AO = 1; // oclusão de ambiente: 0 desliga, 1 é o normal
const aoU = { uOcc: { value: null }, uGround: { value: null }, uRect: { value: null }, uGrid: { value: null }, uGlowMap: { value: null }, uGlow: GLOW, uLamps: { value: null }, uLampOn: LAMPS }; // preenchido no fim de buildWorld
const SCATTER = { value: 1 }; // luz espalhada no ar (raios de sol, névoa dourada, folhas contra a luz): 0 desliga
const sunU = { uScatter: SCATTER, uSunDir: { value: null } };
const BUS_GATE = 19; // m para cada lado da rodoviária em que o canteiro abre (dedução: o tamanho exato do vão não foi medido)
const DETAIL = 260; // m: até onde se desenham janelas e enfeites dos prédios
const NORMAL_POWER = 1.35; // 0 desliga o relevo; acima de 1 exagera, no espírito cartoon

// Ruído procedural por superfície: [tamanho da mancha (m), força, tamanho do grão (m), força], cor puxada nas manchas.
const NOISE = {
  grass: [[16, .16, .35, .2], '#c9c04e'], road: [[7, .13, .07, .2], '#8a8478'],
  wall: [[2.6, .09, .12, .07], '#b9a98c'], leaf: [[1.1, .22, .16, .2], '#a9c94a'],
};
function noisy(material, kind, maps) {
  const [[big, bigAmp, fine, fineAmp], tint] = NOISE[kind], wet = kind === 'road' ? wetGLSL(ID.grass) : { head: '', surface: '', mirror: '' };
  material.customProgramCacheKey = () => 'cidade' + !!wet.head; // sem isto o Three.js usaria nas ruas o mesmo programa das paredes
  material.onBeforeCompile = sh => {
    sh.uniforms.uNoise = { value: new THREE.Vector4(1 / big, bigAmp, 1 / fine, fineAmp) };
    sh.uniforms.uTint = { value: new THREE.Color(tint) };
    Object.assign(sh.uniforms, aoU, sunU, kind === 'road' && wetU);
    sh.uniforms.uMaps = { value: maps }; sh.uniforms.uSizes = { value: SIZES }; sh.uniforms.uPower = { value: NORMAL_POWER };
    // grama e folha são fixas; prédios e ruas trazem o id no alfa da cor
    sh.uniforms.uSurf = { value: { grass: ID.grass, leaf: ID.leaf }[kind] ?? 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        varying vec3 vNoiseP; varying vec3 vWN; flat varying int vSurf; varying float vAo; uniform int uSurf;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 nP = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          nP = instanceMatrix * nP;
        #endif
        vNoiseP = (modelMatrix * nP).xyz;
        vSurf = uSurf; vAo = 1.;
        #ifdef USE_COLOR_ALPHA
          int packed_ = int(color.a * 255. + .5); vSurf = packed_ & 15; vAo = float(packed_ >> 4) / 15.;
        #endif
        vec3 wn = normal;
        #ifdef USE_INSTANCING
          wn = mat3(instanceMatrix) * wn;
        #endif
        vWN = mat3(modelMatrix) * wn;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        varying vec3 vNoiseP; varying vec3 vWN; flat varying int vSurf; uniform sampler2DArray uMaps; uniform float uSizes[${SIZES.length}]; uniform float uPower;
        varying float vAo; uniform sampler2D uOcc; uniform sampler2D uGround; uniform vec4 uRect; uniform vec2 uGrid; uniform vec3 uSunDir; uniform float uScatter; uniform sampler2DArray uGlowMap; uniform float uGlow, uLampOn; uniform sampler2D uLamps;
        uniform vec4 uNoise; uniform vec3 uTint;
        float nHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float nVal(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
          return mix(mix(mix(nHash(i), nHash(i + e.yxx), f.x), mix(nHash(i + e.xyx), nHash(i + e.yyx), f.x), f.y),
                     mix(mix(nHash(i + e.xxy), nHash(i + e.yxy), f.x), mix(nHash(i + e.xyy), nHash(i + e.yyy), f.x), f.y), f.z);
        }
        ${wet.head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float patches;
        {
          vec3 q = vNoiseP * uNoise.x, g = vNoiseP * uNoise.z;
          patches = nVal(q) * .65 + nVal(q * 2.7 + 9.) * .35;
          // o grão some com a distância, senão cintila
          float px = max(length(dFdx(g)), length(dFdy(g))), grain = (nVal(g) - .5) * (1. - smoothstep(.35, 1.1, px));
          diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (.35 + dot(diffuseColor.rgb, vec3(.6))), uNoise.y * smoothstep(.45, .8, patches));
          if (vSurf == ${ID.checker}) diffuseColor.rgb *= mix(.93, mod(floor(vNoiseP.x / .4) + floor(vNoiseP.z / .4), 2.) < .5 ? .76 : 1.1, 1. - smoothstep(.4, 1., length(fwidth(vNoiseP.xz)) / .4));
          diffuseColor.rgb *= 1. + (patches - .5) * uNoise.y * 1.6 + grain * uNoise.w * 1.6;
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 N = normalize(vWN), P = vNoiseP * uSizes[vSurf], bent; float L = float(vSurf), ao, rough;
          if (vSurf == ${ID.leaf}) { // copa: três projeções misturadas
            vec3 w = abs(N); w /= w.x + w.y + w.z;
            vec4 a = texture(uMaps, vec3(P.zy, L)), b = texture(uMaps, vec3(P.xz, L)), c = texture(uMaps, vec3(P.xy, L));
            vec3 d = w.x * vec3(0., a.yx * 2. - 1.) + w.z * vec3(c.xy * 2. - 1., 0.); vec2 e = w.y * (b.xy * 2. - 1.);
            bent = N + (d + vec3(e.x, 0., e.y)) * uPower; ao = w.x * a.a + w.y * b.a + w.z * c.a; rough = w.x * a.b + w.y * b.b + w.z * c.b;
          } else {
            // paredes e telhados: u na horizontal, v subindo a superfície; chão: visto de cima
            bool ground = vSurf >= ${FIRST_GROUND} || abs(N.y) > .9995;
            vec3 T = ground ? vec3(1., 0., 0.) : normalize(vec3(N.z, 0., -N.x)), U = ground ? vec3(0., 0., -1.) : cross(N, T);
            vec4 m = texture(uMaps, vec3(dot(P, T), dot(P, U), L)); vec2 d = m.xy * 2. - 1.;
            bent = N * sqrt(max(.05, 1. - dot(d, d))) + (T * d.x + U * d.y) * uPower; ao = m.a; rough = m.b;
          }
          normal = normalize((viewMatrix * vec4(bent, 0.)).xyz) * (gl_FrontFacing ? 1. : -1.);
          // as mesmas manchas da cor marcam onde o uso poliu a superfície
          if (vSurf < ${ID.window} && vSurf != ${ID.smooth} || vSurf > ${ID.lamp}) rough += (patches - .5) * .3;
          roughnessFactor = clamp(1. - (1. - rough) * ${GLOSS.toFixed(2)}, .05, 1.);
          // Relevo miúdo demais para o pixel vira rugosidade, em vez de pontinhos piscando
          vec3 nx = dFdx(normal), ny = dFdy(normal);
          roughnessFactor = sqrt(min(1., roughnessFactor * roughnessFactor + min(.35, .5 * (dot(nx, nx) + dot(ny, ny)))));
          metalnessFactor = vSurf == ${ID.metal} ? .55 : 0.;
          diffuseColor.rgb *= mix(1., mix(.72, 1.06, ao), min(uPower, 1.));
        }
        ${wet.surface}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vSurf == ${ID.lamp}) totalEmissiveRadiance += diffuseColor.rgb * 1.5 * uGlow;
        else if (vSurf == ${ID.window} || vSurf == ${ID.shop}) { // interior: mapa de emissão projetado na parede e recuado atrás do vidro
          vec3 N = normalize(vWN), T = normalize(vec3(N.z, 0., -N.x) + vec3(1e-5)), ray = normalize(vNoiseP - cameraPosition);
          vec2 g = (vNoiseP.xz - uRect.xy) * uRect.zw; bool shop = vSurf == ${ID.shop};
          float high = vNoiseP.y - texture2D(uGround, (g * (uGrid - 1.) + .5) / uGrid).r - ${SILL.toFixed(2)};
          vec2 q = vec2(dot(vNoiseP, T) + floor(dot(vNoiseP, N) * .5) * 2.8, high) + clamp(vec2(dot(ray, T), ray.y) / max(.25, -dot(ray, N)), -1.2, 1.2) * (shop ? .7 : .35);
          vec3 e = texture(uGlowMap, vec3(q / (shop ? vec2(8.4, 3.1) : vec2(11.2, 12.4)), shop ? 1. : 0.)).rgb;
          diffuseColor.rgb *= 1. - .8 * smoothstep(0., .35, max(e.r, max(e.g, e.b))) * min(uGlow, 1.); totalEmissiveRadiance += e * uGlow;
        }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        ${wet.mirror}
        {
          vec3 ray = vNoiseP - cameraPosition; float dist = length(ray); ray /= dist;
          float toSun = dot(ray, uSunDir), air = .5 * (1. - exp(-.0016 * max(0., dist - 45.))); // névoa distante; o ar próximo é da luz volumétrica
          float phase = .05 + .95 * pow(.5 + .5 * toSun, 4.); // forte olhando para o sol, quase nada de costas
          gl_FragColor.rgb += vec3(1., .84, .58) * air * phase * uScatter;
          if (vSurf == ${ID.leaf}) gl_FragColor.rgb += diffuseColor.rgb * vec3(1.5, 1.5, .5) * pow(max(toSun, 0.), 3.) * vAo * .9 * uScatter; // folha translúcida
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        {
          vec3 N = normalize(vWN); vec2 m = (vNoiseP.xz - uRect.xy) * uRect.zw; float o = vAo;
          float high = max(0., vNoiseP.y - texture2D(uGround, (m * (uGrid - 1.) + .5) / uGrid).r);
          if (vSurf == ${ID.leaf}) o *= mix(.45, 1., smoothstep(-.8, .7, N.y)) * (1. - .4 * exp(-high * 1.5)); // copa escura por baixo
          else if (abs(N.y) < .5) { // parede: vizinhos à frente + encontro com o chão
            float front = texture2D(uOcc, (vNoiseP.xz + N.xz * 2.2 - uRect.xy) * uRect.zw).g;
            o *= 1. - .75 * smoothstep(.22, .85, front) * (1. - smoothstep(3., 11., high));
            o *= 1. - .5 * exp(-high * 1.3);
          } else { // chão: contato com paredes e troncos + entorno fechado
            vec2 c = texture2D(uOcc, m).rg; float low = vSurf >= ${FIRST_GROUND} ? 1. : 1. - smoothstep(.4, 2.2, high);
            o *= 1. - low * min(.85, .55 * c.r + 1.5 * c.g);
          }
          o = mix(1., o, ${AO.toFixed(2)});
          reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o;
          reflectedLight.directDiffuse *= mix(1., o, .4); // exagero cartoon: também marca um pouco sob o sol
          if (uLampOn > 0.) { // postes: poça no chão, meia-luz nas paredes, nada acima da lâmpada
            float up = N.y > .5 ? 1. : .55; reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .72, .4) * texture2D(uLamps, m).r * up * o * (1. - smoothstep(4.5, 7.5, high)) * uLampOn;
          }
        }`);
  };
  return material;
}

/** Acumula triângulos coloridos em blocos de 160 m (um draw call por bloco). */
class Batch {
  constructor() { this.c = new Map(); this.col = new Map(); }
  rgb(hex) {
    let c = this.col.get(hex);
    if (!c) { const k = new THREE.Color(hex); this.col.set(hex, c = [k.r * 255, k.g * 255, k.b * 255]); }
    return c;
  }
  // `n`: direção para onde a face deve olhar
  tri(a, b, c, color, n) { this.face([a, b, c], color, n); }
  quad(a, b, c, d, color, n, ao) { this.face([a, b, c, d], color, n, ao); }
  // ao = oclusão por vértice (0..1), para beirais e toldos
  face(v, color, n, ao = [1, 1, 1, 1]) {
    // Newell: vale para triângulo, quadrado e quadrado levemente torto (rua no relevo)
    let x = 0, y = 0, z = 0;
    v.forEach((p, i) => { const q = v[(i + 1) % v.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); });
    const l = Math.hypot(x, y, z); if (l < 1e-7) return;
    if (n && x * n[0] + y * n[1] + z * n[2] < 0) { v.reverse(); ao = ao.slice(0, v.length).reverse(); x = -x; y = -y; z = -z; }
    const k = Math.floor(v[0][0] / 160) + ',' + Math.floor(v[0][2] / 160);
    let g = this.c.get(k); if (!g) this.c.set(k, g = { p: [], n: [], c: [], i: [] });
    const q = this.rgb(color), id = SURF[color] ?? ID.plaster, o = g.p.length / 3;
    v.forEach((w, i) => { g.p.push(w[0], w[1], w[2]); g.n.push(x / l * 127, y / l * 127, z / l * 127, 0); g.c.push(q[0], q[1], q[2], id | Math.round(ao[i] * 15) << 4); });
    g.i.push(o, o + 1, o + 2); if (v.length > 3) g.i.push(o, o + 2, o + 3);
  }
  // caixa orientada: u = eixo horizontal (x,z); y = base
  box(x, y, z, u, sx, sy, sz, color) {
    const [ux, uz] = u, vx = -uz, vz = ux, P = (i, j, k) => [x + ux * sx / 2 * i + vx * sz / 2 * k, y + sy * j, z + uz * sx / 2 * i + vz * sz / 2 * k];
    this.quad(P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), color, [0, 1, 0]);
    for (const s of [-1, 1]) {
      this.quad(P(s, 0, -1), P(s, 0, 1), P(s, 1, 1), P(s, 1, -1), color, [ux * s, 0, uz * s]);
      this.quad(P(-1, 0, s), P(1, 0, s), P(1, 1, s), P(-1, 1, s), color, [vx * s, 0, vz * s]);
    }
  }
  build(material, scene, cast, out = []) {
    for (const g of this.c.values()) {
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
      b.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(g.n), 4, true));
      b.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(g.c), 4, true)); // alfa = id da superfície + oclusão, 4 bits cada (4 bytes: alinhado para a GPU)
      b.setIndex(g.i);
      const m = new THREE.Mesh(b, material); m.castShadow = cast; m.receiveShadow = true; scene.add(m); out.push(m);
    }
    this.c.clear();
  }
}

function signTexture(text, bg, fg, w = 512, h = 96) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = h * .56; do g.font = `800 ${s--}px ui-rounded,"SF Pro Rounded","Trebuchet MS",sans-serif`; while (g.measureText(text).width > w - 40);
  g.fillText(text, w / 2, h / 2 + 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Retângulo orientado de menor área
function obb(p) {
  let best;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) continue;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], s = p.map(q => q[0] * u[0] + q[1] * u[1]), t = p.map(q => -q[0] * u[1] + q[1] * u[0]);
    const s0 = Math.min(...s), s1 = Math.max(...s), t0 = Math.min(...t), t1 = Math.max(...t), A = (s1 - s0) * (t1 - t0);
    if (!best || A < best.A) { const cs = (s0 + s1) / 2, ct = (t0 + t1) / 2; best = { A, u, hl: (s1 - s0) / 2, hw: (t1 - t0) / 2, x: cs * u[0] - ct * u[1], z: cs * u[1] + ct * u[0] }; }
  }
  if (best.hw > best.hl) { best.u = [-best.u[1], best.u[0]]; [best.hl, best.hw] = [best.hw, best.hl]; }
  return best;
}

function resample(p, step) {
  const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}

export function buildWorld(map, scene, maps, sky, renderer) {
  const yard = gradeYard(map); // antes de tudo: muda relevo, rua e pista da estação
  clearMill(map); clearPosto(map); widenAvenue(map, AV); gradeRoads(map, yard, AV); gradePraca(map);
  const centro = planCentro(map); // casas da Rua Buarque de Macedo
  alignLots(map, b => b.casa || /^Cooperativa Agrícola Cair/.test(b.n) || yard?.has(...b.p[0])); // a Cairú e a estação têm modelo próprio, já no lugar
  const cellar = splitVinicola(map); // a frente baixa da vinícola vira um prédio à parte
  sunU.uSunDir.value = sky.sun; aoU.uGlowMap.value = glowMaps(maps.anisotropy);
  const nearRoad = roadFinder(map.roads), lakes = map.areas.filter(a => a.k === 'water');
  // Aterro: rua, trilha ou trilho que atravessa a água fica seco
  const causeway = (x, z) => nearRoad(x, z, 8)?.d < 2.5 || map.rails.some(p => p.some((q, i) => i && closestOnSeg(x, z, p[i - 1], q).d < 5));
  const wet = (x, z) => lakes.some(a => inside(x, z, a.p)) && !causeway(x, z);
  for (const a of lakes) carve(a);
  const H = heightFn(map), X1 = map.x0 + (map.nx - 1) * map.cell, Z1 = map.z0 + (map.nz - 1) * map.cell;
  const bounds = { x0: map.x0 + 6, x1: X1 - 6, z0: map.z0 + 6, z1: Z1 - 6 };
  const inMap = (x, z) => x > map.x0 && x < X1 && z > map.z0 && z < Z1;
  const solids = [], covers = [], roofs = [], trees = [], landmarks = [], heads = [], yardCars = []; // heads: lâmpadas dos postes [x, z]; roofs: coberturas abertas { p, y } onde não chove
  const std = (kind, o) => noisy(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), kind, maps);
  const B = new Batch(), D = new Batch(), details = [], pavement = [], layers = [0, 1, 2, 3, 4, 5].map(() => new Batch()), OFF = [.06, .1, .13, .16, .2, TOP + .02], pave = createSidewalk(nearRoad); // 5: canteiro central
  const G = (x, z, o = 0) => [x, H(x, z) + o, z];
  let forest, verge, stop, posto; // estação: { x, z, stack }

  const plan = planAvenue(map, nearRoad); // caminho dos carros, travessias e esquinas
  terrain(); roads(); rails();
  const blds = map.buildings.map((b, i) => prepare(b, b.i ?? i)), cairu = blds.find(b => /^Cooperativa Agrícola Cair/.test(b.n));
  if (cairu) cairu.front = cairu.edges.find(e => e.l > 80) ?? cairu.front; // a loja olha para a avenida, não para a rótula
  const depot = yard ? blds.filter(b => yard.has(b.o.x, b.o.z)) : []; // prédio, cobertura e casinha: feitos juntos
  if (yard) { const main = blds.indexOf(depot.find(b => b.area > 200)); stop = buildEstacao({ B, D, H, scene, ribbon, solids, covers, roofs, trees, heads, yard, nearRoad }, map.buildings[main].p, map.rails.find(p => p.length > 12 && p.some(q => yard.has(...q)))); }
  places();
  for (const b of blds) if (!depot.includes(b)) building(b);
  sidewalks(); if (centro) buildMobilia({ B, D, H, solids, heads, free: (x, z) => !pave.open(x, z) && !(nearRoad(x, z, 1)?.d < .05) && !collides(x, z) }, centro);
  if (centro?.praca) buildPraca({ B, D, H, scene, solids, roofs, heads, trees, flat, piso: (q, color) => { for (let i = 2; i < q.length; i++) layers[5].tri(G(...q[0], OFF[5]), G(...q[i - 1], OFF[5]), G(...q[i], OFF[5]), color, [0, 1, 0]); } }, centro.praca);
  const parked = parkCars(plan, { nearRoad, open: (x, z) => pave.open(x, z), free: (x, z) => !wet(x, z) && !collides(x, z), random: rng(2024), models: Object.entries(MODELS).map(([name, m]) => ({ name, ...m })) });
  for (const c of yardCars) parked.push({ ...c, l: MODELS[c.model].l, wide: MODELS[c.model].wide });
  buildBarriers({ B, D, H, scene, bounds, roads: map.roads, solids, floor: (x, z) => pave.height(x, z), free: (x, z) => !wet(x, z) && !lakes.some(a => inside(x, z, a.p)) && !solids.some(p => inside(x, z, p)) });
  greenery();

  const wallMat = std('wall', { shadowSide: THREE.DoubleSide });
  B.build(wallMat, scene, true); D.build(wallMat, scene, true, details);
  // Janelas, floreiras e afins somem longe: ali são menores que um pixel ou dois
  for (const m of details) { m.geometry.computeBoundingSphere(); m.layers.set(NO_MIRROR); }
  const lod = eye => { forest.update(eye); verge.update(eye); for (const m of details) { const b = m.geometry.boundingSphere; m.visible = b.center.distanceTo(eye) - b.radius < DETAIL; } };
  layers.forEach((l, i) => l.build(std('road', { polygonOffset: true, polygonOffsetFactor: -i - 1, polygonOffsetUnits: -(i + 1) * 2 }), scene, false, pavement));
  const ao = bakeOcclusion(map, solids, covers, trees);
  aoU.uOcc.value = ao.occ; aoU.uGround.value = ao.ground; aoU.uRect.value = ao.rect; aoU.uGrid.value = ao.grid; aoU.uLamps.value = bakeLamps(map, heads, roofs.map(({ p, y }) => { const c = [0, 1].map(k => p.reduce((s, q) => s + q[k], 0) / p.length); return { p, h: y - H(...c) }; }));
  // Só o que está perto da margem entra no reflexo do lago
  const waters = [], c = new THREE.Vector3(); scene.traverse(o => { if (o.far) waters.push(o); });
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh || o.far) return; const s = o.isInstancedMesh ? o.boundingSphere ?? (o.computeBoundingSphere(), o.boundingSphere) : o.geometry.boundingSphere ?? (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); if (s.radius < 200 && waters.every(w => w.far(c.copy(s.center).applyMatrix4(o.matrixWorld)) - s.radius > 160)) o.layers.set(NO_MIRROR); });
  const solid = collider([...solids, ...parked.map(p => outline(p, -.08))]);
  return { H, floor: (x, z) => pave.height(x, z), paved: (x, z) => pave.open(x, z) && !yard?.has(x, z), bounds, nearRoad, landmarks, trees, solid, wet, plan, parked, scatter: SCATTER, posto, shelter: { uLamps: aoU.uLamps, uGround: aoU.uGround, uRect: aoU.uRect, uGrid: aoU.uGrid }, lod, verge, pavement, stack: stop?.stack };

  function collides(x, z) { return solids.some(p => inside(x, z, p)); }
  // O SRTM não separa água de margem: aqui o fundo desce e a margem sobe em relação ao nível (mediana dentro do lago)
  function carve(lake) {
    const nodes = map.h.map((h, k) => ({ k, x: map.x0 + (k % map.nx) * map.cell, z: map.z0 + (k / map.nx | 0) * map.cell }));
    const deep = nodes.filter(n => inside(n.x, n.z, lake.p)); if (!deep.length) return;
    lake.level = deep.map(n => map.h[n.k]).sort((a, b) => a - b)[deep.length >> 1];
    for (const n of deep) map.h[n.k] = causeway(n.x, n.z) ? Math.max(map.h[n.k], lake.level + .5) : lake.level - 1.5;
    for (const n of nodes) if (!deep.includes(n) && lake.p.some((q, i) => closestOnSeg(n.x, n.z, q, lake.p[(i + 1) % lake.p.length]).d < 15)) map.h[n.k] = Math.max(map.h[n.k], lake.level + .4);
  }

  // ---------- terreno ----------
  function terrain() {
    const pos = [], col = [], idx = [], c = new THREE.Color(), r = rng(5);
    const areas = map.areas.map(a => ({ ...a, tint: /forest|wood/.test(a.k) ? '#5f9f4f' : a.k === 'vineyard' ? '#a8b860' : a.k === 'park' ? '#86c95c' : /industrial|railway/.test(a.k) ? '#c0b68f' : null })).filter(a => a.tint);
    for (let j = 0; j < map.nz; j++) for (let i = 0; i < map.nx; i++) {
      const x = map.x0 + i * map.cell, z = map.z0 + j * map.cell;
      pos.push(x, map.h[j * map.nx + i], z);
      c.set(yard?.has(x, z, 9) ? '#8ccb5e' : areas.find(a => inside(x, z, a.p))?.tint || '#8fc764').offsetHSL(0, 0, (r() - .5) * .035); col.push(c.r, c.g, c.b);
      if (i < map.nx - 1 && j < map.nz - 1) { const k = j * map.nx + i; idx.push(k, k + map.nx, k + 1, k + 1, k + map.nx, k + map.nx + 1); }
    }
    mesh(pos, col, idx);
    // Morros da serra em volta (inventados: só cenário além da área mapeada)
    const p2 = [], c2 = [], i2 = [], S = 60, nx = 72, nz = 58, ox = -S * nx / 2, oz = -S * nz / 2;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = ox + i * S, z = oz + j * S, dx = Math.max(map.x0 - x, x - X1, 0), dz = Math.max(map.z0 - z, z - Z1, 0), d = Math.hypot(dx, dz);
      const hill = d * .13 * (1 + .55 * Math.sin(x * .0061 + 1) * Math.cos(z * .0052) + .3 * Math.sin(x * .017 + z * .013));
      p2.push(x, H(x, z) + (d > 0 ? Math.min(hill, 170) - .4 : -9), z);
      c.set('#86bd62').lerp(new THREE.Color('#5d9a5d'), clamp(d / 700, 0, 1)); c2.push(c.r, c.g, c.b);
      if (i < nx && j < nz) { const k = j * (nx + 1) + i; i2.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    }
    mesh(p2, c2, i2);
    function mesh(p, cl, ix) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
      g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, std('grass')); m.receiveShadow = true; scene.add(m);
    }
    for (const a of lakes) if (a.level !== undefined) scene.add(createWater(a.p, a.level, sky, aoU));
  }
  function flat(batch, p, y, color) {
    const v = p.map(q => new THREE.Vector2(...q));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) batch.tri([p[a][0], y, p[a][1]], [p[b][0], y, p[b][1]], [p[c][0], y, p[c][1]], color, [0, 1, 0]);
  }

  // ---------- ruas ----------
  function ribbon(p, w, layer, color, caps = true, under = false) { // under: forro que não abre espaço na calçada
    const q = resample(p, 5), L = [], R = [];
    q.forEach((c, i) => {
      const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)];
      const d1 = dir(a, c) || dir(c, b), d2 = dir(c, b) || d1, nx = -(d1[1] + d2[1]), nz = d1[0] + d2[0], l = Math.hypot(nx, nz) || 1;
      const m = Math.min(1.6, 1 / Math.max(.4, l / 2)) * w / 2;
      L.push([c[0] + nx / l * m, c[1] + nz / l * m]); R.push([c[0] - nx / l * m, c[1] - nz / l * m]);
    });
    // calçada: só guarda a faixa, desenhada em sidewalks(); pistas, entradas e trilhos abrem espaço nela
    const keep = layer === 'walk' ? pave.strip : under ? null : w >= 3 && layer < 4 || yard && w >= 2 && layer === 2 && yard.has(...p[0]) ? pave.cut : null, convex = v => { const s = v.map((a, i) => { const b = v[(i + 1) % 4], c = v[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); }); return s.every(k => k > 0) || s.every(k => k < 0); };
    for (let i = 1; i < q.length; i++) if (inMap(...q[i]) && inMap(...q[i - 1])) {
      const v = [L[i - 1], R[i - 1], R[i], L[i]]; if (keep) for (const k of convex(v) ? [v] : [[v[0], v[1], v[2]], [v[0], v[2], v[3]]]) keep(k);
      if (layer !== 'walk') patch(...v);
    }
    if (keep && caps) for (const c of [q[0], q[q.length - 1]]) if (inMap(...c)) keep(Array.from({ length: 12 }, (_, k) => [c[0] + Math.cos(k * Math.PI / 6) * w / 2, c[1] + Math.sin(k * Math.PI / 6) * w / 2]));
    if (layer === 'walk') return;
    // onde o relevo dobra, divide o piso em pedaços menores: senão a grama ou a camada de baixo atravessa
    function patch(a, b, c, d, deep = 0) {
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], h = [a, b, c, d].map(q => H(...q)), ab = m(a, b), bc = m(b, c), cd = m(c, d), da = m(d, a), o = m(ab, cd);
      if (deep < 3 && (Math.abs(H(...o) - (h[0] + h[2]) / 2) > .025 || [[ab, 0, 1], [bc, 1, 2], [cd, 2, 3], [da, 3, 0]].some(([q, i, j]) => Math.abs(H(...q) - (h[i] + h[j]) / 2) > .025))) { patch(a, ab, o, da, deep + 1); patch(ab, b, bc, o, deep + 1); patch(o, bc, c, cd, deep + 1); patch(da, o, cd, d, deep + 1); }
      else layers[layer].quad(...[a, b, c, d].map(q => G(...q, OFF[layer])), color, [0, 1, 0]);
    }
    if (caps) for (const c of [q[0], q[q.length - 1]]) if (inMap(...c)) for (let k = 0; k < 12; k++) {
      const f = a => G(c[0] + Math.cos(a) * w / 2, c[1] + Math.sin(a) * w / 2, OFF[layer]);
      layers[layer].tri(G(...c, OFF[layer]), f(k * Math.PI / 6), f((k + 1) * Math.PI / 6), color, [0, 1, 0]);
    }
  }
  /** Piso elevado e meio-fio, no que sobrou das faixas depois de abrir ruas e entradas. */
  function sidewalks() {
    const over = intrusion(map); for (const p of solids) if (!yard?.has(...p[0])) for (const q of aprons(over, p)) pave.pad(q); for (const h of centro?.houses ?? []) h.casa.pads.forEach(pave.pad); if (centro?.praca) for (const t of THREE.ShapeUtils.triangulateShape(centro.praca.map(q => new THREE.Vector2(...q)), [])) pave.pad(t.map(i => centro.praca[i]));
    if (centro?.praca) centro.praca.forEach((a, i, p) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = 2.6 * Math.sign(signedArea(p)) / l, n = [(b[1] - a[1]) * k, (a[0] - b[0]) * k]; if (over([[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]], n.map(v => v / 2.6))?.v > -2.5) pave.pad([a, b, [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]); }); // a rua faz curva: calçada até encostar na praça // sem fresta de grama entre a calçada e as paredes
    const { pieces, edges } = pave.build(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const old = (x, z) => centro && Math.hypot(x - centro.houses[0].casa.mid[0], z + 240) < 260 && centro.C.off([x, z]) < RUA_HALF + 3.4; // centro histórico: ladrilho xadrez e guia amarela
    const drape = (a, b, c, deep = 0) => { // divide onde o relevo dobra
      const e = [[a, b], [b, c], [c, a]].map(([p, q]) => ({ m: mid(p, q), d: Math.abs(H(...mid(p, q)) - (H(...p) + H(...q)) / 2) }));
      if (deep < 3 && e.some(q => q.d > .03)) { const [x, y, z] = e.map(q => q.m); drape(a, x, z, deep + 1); drape(x, b, y, deep + 1); drape(z, y, c, deep + 1); drape(x, y, z, deep + 1); } else layers[0].tri(G(...a, TOP), G(...b, TOP), G(...c, TOP), centro?.praca && inside((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, centro.praca) ? PRACA_COR.rejunte : old((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3) ? RUA_COR.piso : '#d9d0bd', [0, 1, 0]);
    };
    for (const p of pieces) for (let i = 2; i < p.length; i++) drape(p[0], p[i - 1], p[i]);
    for (const [a, b] of edges) { const q = resample([a, b], 2.5), n = [b[1] - a[1], 0, a[0] - b[0]]; for (let i = 1; i < q.length; i++) layers[0].quad(G(...q[i - 1], -.05), G(...q[i], -.05), G(...q[i], TOP), G(...q[i - 1], TOP), old(...a) && old(...b) ? RUA_COR.guia : CURB, n); }
  }
  function dir(a, b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l > 1e-6 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : null; }

  function roads() {
    const nodes = new Map(), key = q => q[0] + ',' + q[1];
    for (const r of map.roads) for (const q of r.p) (nodes.get(key(q)) || nodes.set(key(q), new Set()).get(key(q))).add(r);
    const cross = [];
    for (const [k, s] of nodes) if (new Set([...s].map(r => r.n || r)).size > 1 && [...s].some(r => r.w >= 6)) cross.push(k.split(',').map(Number));
    const farCross = (x, z, d) => cross.every(c => Math.abs(c[0] - x) > d || Math.abs(c[1] - z) > d);

    for (const r of map.roads) {
      const main = r.w >= 7.5, small = r.w < 5;
      const tar = r.s === 'cobblestone' ? COBBLE : small ? '#b8ad98' : main ? '#5d636b' : '#777a7c';
      if (walk(r)) { ribbon(r.p, r.w + walk(r) * 2, 'walk'); ribbon(r.p, r.w + .6, 0, tar, true, true); } // o forro fecha as frestas do asfalto e a quina com o meio-fio
      ribbon(r.p, r.w, main && !r.low ? 3 : 2, tar); // low: rua que chega na Buarque de Macedo, por baixo do paralelepípedo
      if (small || r.k === 'living_street' || r.s === 'cobblestone' || r.n === AV && r.one) continue; // a avenida tem pintura própria, abaixo
      // faixa tracejada: branca em mão única, amarela em mão dupla
      const q = resample(r.p, 3);
      for (let i = 2; i < q.length; i += 3) if (inMap(...q[i]) && farCross(...q[i], 9)) {
        const d = dir(q[i - 1], q[i]); if (d) strip(q[i - 1], d, 3, .16, r.one ? WHITE : '#f4c430');
      }
    }
    function strip(c, d, len, w, color) {
      const n = [-d[1], d[0]], f = (s, t) => G(c[0] + d[0] * len * s + n[0] * w * t / 2, c[1] + d[1] * len * s + n[1] * w * t / 2, OFF[4]);
      layers[4].quad(f(0, -1), f(1, -1), f(1, 1), f(0, 1), color, [0, 1, 0]);
    }

    // Avenida: canteiro central em toda a extensão, com árvores e os postes; só abre nos cruzamentos, nas travessias e, num vão maior, em frente à rodoviária
    const av = map.roads.filter(r => r.n === AV && r.one), east = av.filter(r => r.p.at(-1)[0] > r.p[0][0]), west = av.filter(r => !east.includes(r)), bus = map.pois.find(q => /Rodovi/.test(q.n)), lamps = [], signed = new Set();
    let run = [], gate = [], n = 0;
    const flush = () => { if (run.length > 2) ribbon(run.map(m => m.q), Math.min(...run.map(m => m.g)), 5, '#7fc257', false); run = []; }, shut = () => { if (gate.length > 1) ribbon(gate.map(m => m.q), Math.max(3, ...gate.map(m => m.g + 1.4)), 3, '#5d636b', false); gate = []; }; // gate: asfalto no vão
    for (const q of resample(east.sort((a, b) => a.p[0][0] - b.p[0][0]).flatMap(r => r.p), 2)) {
      let best; for (const o of west) for (let i = 1; i < o.p.length; i++) { const c = closestOnSeg(q[0], q[1], o.p[i - 1], o.p[i]); if (!best || c.d < best.d) best = c; }
      const gap = best.d - HALF * 2 - .5, m = [(q[0] + best.x) / 2, (q[1] + best.z) / 2], spot = { q: m, g: gap }, d = [(q[1] - best.z) / best.d, (best.x - q[0]) / best.d]; // d: sentido leste
      if (gap < .5 || gap > 14) { flush(); shut(); continue; }
      if (nearRoad(...m, 6, o => o.n !== AV && o.w >= 6)?.d < 1.5 || bus && Math.abs(m[0] - bus.x) < BUS_GATE) { flush(); gate.push(spot); continue; }
      if (gate.length) { gate.push(spot); shut(); }
      if (plan.crossings.some(k => closestOnSeg(...m, k.A, k.B).d < 2.6)) { flush(); continue; }
      if (run.length > 3 && Math.abs(gap - run[0].g) > .5) { const last = run.at(-1); flush(); run.push(last); } // acompanha a largura
      run.push(spot); n++;
      if (n % 16 === 4) lamps.push([...m, d]); else if (n % 8 === 0) trees.push({ x: m[0], z: m[1], t: 0, s: .72 });
    } flush(); shut();

    // pintura: faixa tracejada entre as pistas de rolamento, linha contínua das vagas, faixas de segurança com a linha de retenção
    const zebra = (at, u, w, along = 3) => { const n = [-u[1], u[0]]; for (let t = -w / 2 + .55; t < w / 2 - .2; t += 1) strip([at[0] + n[0] * t - u[0] * along / 2, at[1] + n[1] * t - u[1] * along / 2], u, along, .5, WHITE); };
    plan.sides.forEach(([a, b], c) => { const nearZebra = (s, m) => plan.crossings.some(k => s > k.s[c] - m && s < k.s[c] + 3), line = (s, d, len, w) => { const p = plan.P(s, d); if (inMap(...p)) strip(p, plan.dir(s + len / 2), len, w, WHITE); };
      for (let s = a + 2; s < b - 3; s++) { const open = nearRoad(...plan.P(s, HALF + .5), 6, o => o.n !== AV)?.d < 2.5; if (s % 8 < 3 && !open && !nearZebra(s, 5.5)) line(s, (LANES[0] + LANES[1]) / 2, 1.02, .13); if (!open && !nearZebra(s, 5)) line(s, PARK, 1.02, .1); }
      for (const k of plan.crossings) { zebra(plan.P(k.s[c]), plan.dir(k.s[c]), HALF * 2); for (let d = -HALF + .3; d < PARK - .2; d += .7) { const p = plan.P(k.s[c] - 3.4, d + .35), u = plan.dir(k.s[c]); strip([p[0] + u[1] * .35, p[1] - u[0] * .35], [-u[1], u[0]], .72, .35, WHITE); } } });
    for (const k of plan.crossings) { const at = t => [k.A[0] + (k.B[0] - k.A[0]) * t / k.l, k.A[1] + (k.B[1] - k.A[1]) * t / k.l]; ribbon([at(k.road[0][1] - .4), at(k.road[1][0] + .4)], 3.6, 1, '#cfc6b3', false, true); } // piso no canteiro
    for (const k of plan.corners) { const t = PATH / k.out, p = [k.q[0] + k.d[0] * t, k.q[1] + k.d[1] * t]; if (inMap(...p)) zebra(p, k.d, k.w, 2.6); }

    if (centro?.praca) { // Presidente Vargas no nível da praça, com uma rampa em cada ponta
      const { x0, x1, z, w, ramp } = MESA, up = x => ROAD + (TOP + .02 - ROAD) * clamp(Math.min(x - x0, x1 - x) / ramp, 0, 1), xs = [x0, x0 + ramp, ...Array.from({ length: 21 }, (_, i) => x0 + ramp + (x1 - x0 - 2 * ramp) * (i + 1) / 21), x1];
      for (let i = 1; i < xs.length; i++) for (let j = 0; j < 4; j++) { const [a, b] = [xs[i - 1], xs[i]], [c, d] = [z - w / 2 + w * j / 4, z - w / 2 + w * (j + 1) / 4]; layers[5].quad(G(a, c, up(a)), G(b, c, up(b)), G(b, d, up(b)), G(a, d, up(a)), COBBLE, [0, 1, 0]); }
      pave.table = (x, q) => x > x0 && x < x1 && Math.abs(q - z) < w / 2 ? up(x) : 0;
    }
    for (const j of centro?.cross ?? []) zebra(j.q, j.u, j.w, 2.6);

    for (const r of av) {
      for (let i = 0; i < r.p.length; i++) {
        const c = r.p[i], o = [...nodes.get(key(c))].find(o => o.n !== AV && o.w >= 6); if (!o) continue;
        const d = dir(r.p[Math.max(0, i - 1)], r.p[Math.min(r.p.length - 1, i + 1)]), n = [-d[1], d[0]];
        const back = [c[0] - d[0] * (o.w / 2 + 2), c[1] - d[1] * (o.w / 2 + 2)];
        if (!o.n || signed.has(o.n + (c[0] / 60 | 0))) continue;
        signed.add(o.n + (c[0] / 60 | 0));
        const x = back[0] + n[0] * (r.w / 2 + .9), z = back[1] + n[1] * (r.w / 2 + .9), y = H(x, z);
        B.box(x, y, z, d, .1, 3.3, .1, '#5b6770');
        const plate = new THREE.MeshLambertMaterial({ map: signTexture(o.n, '#17479e', '#ffffff', 480, 96) });
        for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .46), plate); p.position.set(x + d[0] * .08 * s, y + 3, z + d[1] * .08 * s); p.rotation.y = Math.atan2(d[0] * s, d[1] * s); scene.add(p); } // uma face para cada lado: por trás o nome não sai espelhado
      }
    }
    for (const [x, z, d] of lamps) { // no canteiro, com um braço para cada pista
      const y = H(x, z); B.box(x, y, z, d, .18, 7.2, .18, '#5b6770'); B.box(x, y + 7.1, z, d, .12, .12, 4.6, '#5b6770');
      for (const s of [-1, 1]) { const lx = x + d[1] * 2.3 * s, lz = z - d[0] * 2.3 * s; heads.push([lx, lz]); B.box(lx, y + 6.96, lz, d, .3, .16, .7, '#fff2b8'); }
    }
  }

  function rails() {
    for (const p of map.rails) {
      let bed = []; const lay = () => { if (bed.length > 1) ribbon(bed, 3.4, 1, '#a99b86', false); bed = []; };
      for (const q of resample(p, 5)) yard?.has(...q) ? lay() : bed.push(q); lay(); // no pátio, os dormentes ficam na grama
      const q = resample(p, 1.1);
      for (let i = 1; i < q.length; i++) if (inMap(...q[i])) { const d = dir(q[i - 1], q[i]); if (!d) continue; const [x, z] = q[i], y = H(x, z) - (yard?.has(x, z) ? .12 : 0);
        B.box(x, y + .1, z, d, .28, .12, 2.1, '#7a5638');
        for (const s of [-.6, .6]) B.box(x - d[1] * s, y + .2, z + d[0] * s, d, 1.15, .13, .09, '#7d8790'); }
    }
  }

  // ---------- prédios ----------
  function prepare(b, i) {
    let p = b.p.filter((q, k) => k === 0 || Math.hypot(q[0] - b.p[k - 1][0], q[1] - b.p[k - 1][1]) > .2);
    if (signedArea(p) < 0) p = p.slice().reverse();
    let front = null;
    const edges = p.map((a, k) => {
      const c = p[(k + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-6, u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l], n = [u[1], -u[0]];
      const e = { a, c, l, u, n, m: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] };
      const r = nearRoad(e.m[0] + n[0] * 2, e.m[1] + n[1] * 2, 60, o => o.w >= 6);
      e.score = (r ? r.d : 60) - Math.min(l, 20) * .8 - (r?.road.n === AV && r.d < 25 ? 20 : 0); // quem está na avenida olha para ela
      if (!front || e.score < front.score) front = e;
      return e;
    });
    const o = obb(p), area = Math.abs(signedArea(p));
    return { i, p, edges, front, o, area, k: b.k, n: b.n, casa: b.casa, fit: area / o.A, r: rng(i * 7919 + 13), sign: null };
  }

  function places() {
    const done = {};
    const list = [...map.pois].sort((a, b) => (a.t === 'node') - (b.t === 'node')); // contorno do prédio vale mais que o ponto
    for (const poi of list) {
      const pl = PLACES.find(q => q[0].test(poi.n)); if (!pl) continue;
      const [, label, bg, goal] = pl;
      if (/Estátua/.test(label)) [poi.x, poi.z] = statue(poi.x, poi.z);
      if (label === 'Maria Fumaça' && stop) { poi.x = stop.x; poi.z = stop.z; }
      if (bg || label.startsWith('Igreja')) {
        let best, bd = 45;
        for (const b of blds) { const d = inside(poi.x, poi.z, b.p) ? -1 : Math.min(...b.edges.map(e => closestOnSeg(poi.x, poi.z, e.a, e.c).d)); if (d < bd && b.k !== 'roof') { bd = d; best = b; } }
        if (best && !best.sign && !(done[label] && poi.t === 'node')) { best.sign = { label, bg }; poi.x = best.front.m[0]; poi.z = best.front.m[1]; }
      }
      if (goal && !done[label]) landmarks.push({ n: label, x: poi.x, z: poi.z, r: /Parque|Vinícola/.test(label) ? 75 : 48 });
      done[label] = true;
    }
  }

  function building(b) {
    const { p, edges, o, r, front, area } = b, ys = p.map(q => H(...q)), low = Math.min(...ys) - .6;
    let y0 = H(...front.m) + SILL;
    if (b.k === 'roof') { canopy(o, Math.max(...ys) + 4.4, '#f4efe2'); return; }
    if (b.sign?.label === 'Rodoviária') return buildRodoviaria({ B, D, H, scene, ribbon, solids, covers, roofs }, p); // a plataforma coberta fica livre para a moto
    if (b.sign?.label === 'Posto SIM') { posto = buildPosto({ B, D, H, scene, ribbon, solids, roofs, heads }, p); return; } // o contorno é o terreno todo: o pátio fica livre
    if (b.sign?.label === 'Mercado Ortafrutti') { yardCars.push(...buildOrtafrutti({ B, D, H, scene, ribbon, solids, roofs, heads, trees }, p)); return; }
    if (cellar && b.k === 'industrial' && /^Cooperativa Vinícola Garibaldi/.test(b.n)) return buildCantina({ B, D, H, scene, ribbon, solids, heads, trees }, cellar);
    if (b.k === 'enoturismo') return buildEnoturismo({ B, D, H, scene, ribbon, solids, roofs, heads, trees }, cellar);
    if (isTemplo(b)) return buildTemplo({ B, D, H, scene, ribbon, solids, roofs, heads }, p);
    if (b.sign?.label === 'Vinícola Garibaldi' && b.k !== 'industrial') return buildVinicola({ B, D, H, scene, flat, solids, heads }, p); // o industrial é o conjunto do outro lado da avenida: ver buildCantina
    solids.push(p);
    if (b === cairu) return buildCairu({ B, D, H, scene, prepare, flat, roof, ribbon, solids });
    if (b.casa && !b.casa.luna) return buildCasa({ B, D, H, scene, flat, solids, street: e => { const q = nearRoad(e.m[0] + e.n[0], e.m[1] + e.n[1], 5, walk); if (!q) return false; const v = [q.x - e.m[0], q.z - e.m[1]]; return q.d < walk(q.road) + 2.6 && v[0] * e.n[0] + v[1] * e.n[1] > .3 * Math.hypot(...v); } }, b);
    if (b.casa || b.sign?.label === 'Café Luna Park') return buildLuna({ B, D, H, scene, flat, roof, solids }, b);
    if (b.sign?.label.startsWith('Igreja')) return church(b, y0, low);
    const winery = /Vin/.test(b.sign?.label || ''), big = area > 1100 && !/apart|residential/.test(b.k) && !/^Ed\. /.test(b.n);
    const tower = /apartments/.test(b.k) || /^Ed\. |Residencial/.test(b.n) || (!big && !b.sign && area > 330 && r() < (b.o.x < -450 ? .3 : .1));
    const shed = area < 50, house = !tower && !big && !shed && area < 300 && !b.sign;
    const floors = tower ? 4 + (r() * 4 | 0) : big || shed ? 1 : house ? (r() < .5 ? 2 : 1) : 2 + (r() * 2 | 0);
    const fh = big ? 7.5 : shed ? 2.6 : 3.1, top = y0 + floors * fh;
    const wall = winery ? '#e9c9a0' : big ? pick(r, ['#d9e1e4', '#e8dcc4', '#c5d5dc']) : pick(r, WALLS), accent = b.sign?.bg || pick(r, ACCENT);
    const colono = house && floors === 2 && r() < .45; // porão de pedra + madeira colorida, típico da serra
    const upper = colono ? pick(r, WOOD) : wall, lower = colono ? STONE : wall;
    const shop = !house && !big && !shed, pitched = b.fit > .8 && (house || shed || (shop && floors < 3 && r() < .5) || (big && o.hw < 45));
    const wq = (e, s0, s1, a, c, off, color, dark = 1) => { // retângulo na parede: s = metros ao longo, a..c = altura
      const f = (s, y) => [e.a[0] + e.u[0] * s + e.n[0] * off, y, e.a[1] + e.u[1] * s + e.n[1] * off];
      (off > 0 ? D : B).quad(f(s0, a), f(s1, a), f(s1, c), f(s0, c), color, [e.n[0], 0, e.n[1]], [1, 1, dark, dark]);
    };
    const wb = (e, s, y, w, h, d, color) => D.box(e.a[0] + e.u[0] * s + e.n[0] * d / 2, y, e.a[1] + e.u[1] * s + e.n[1] * d / 2, e.u, w, h, d, color);

    for (const e of edges) {
      wq(e, 0, e.l, low, y0 + .45, 0, STONE);
      wq(e, 0, e.l, y0 + .45, y0 + Math.min(fh, 3.1), 0, lower);
      const eave = pitched ? top - 1 : top; // sombra suave embaixo do beiral
      if (floors > 1 || fh > 3.1) wq(e, 0, e.l, y0 + Math.min(fh, 3.1), eave, 0, upper);
      if (pitched) wq(e, 0, e.l, eave, top, floors > 1 || fh > 3.1 ? 0 : .01, upper, .3);
      if (floors > 1) for (let f = 1; f < floors; f++) if (e.l > 1.5) wb(e, e.l / 2, y0 + f * fh - .1, e.l, .18, .1, WHITE);
      if (e.l < 2.4) continue;
      if (big) {
        const n = Math.min(40, e.l / 6 | 0), s = e.l / n;
        for (let i = 0; i < n; i++) {
          if (winery) { const c = (i + .5) * s; wq(e, c - 1.25, c + 1.25, y0 + .6, y0 + 4.2, .04, '#8d5a3a'); wq(e, c - 1, c + 1, y0 + .6, y0 + 3.9, .07, i % 3 ? GLASS2 : '#6d3b26'); wb(e, c, y0 + 4.2, 2.9, .35, .16, '#b9694a'); }
          else if (e === front && i % 3 === 1) { wq(e, (i + .5) * s - 2, (i + .5) * s + 2, y0, y0 + 4, .05, accent); for (let k = 1; k < 5; k++) wq(e, (i + .5) * s - 2, (i + .5) * s + 2, y0 + k * .8, y0 + k * .8 + .06, .08, WHITE); }
          wq(e, i * s + .8, (i + 1) * s - .8, y0 + 5.2, y0 + 6.4, .05, WHITE); wq(e, i * s + .95, (i + 1) * s - .95, y0 + 5.33, y0 + 6.27, .08, GLASS);
        }
        continue;
      }
      const n = shed ? 1 : Math.max(1, (e.l - .8) / (tower ? 3.1 : 2.8) | 0), s = e.l / n, door = n / 2 | 0;
      for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        const c = (i + .5) * s, y = y0 + f * fh, isDoor = e === front && f === 0 && i === door;
        if (shop && f === 0 && e === front && !isDoor) { // vitrine
          wq(e, c - s / 2 + .2, c + s / 2 - .2, y + .4, y + 2.5, .04, WHITE); wq(e, c - s / 2 + .32, c + s / 2 - .32, y + .52, y + 2.38, .07, SHOP, .45); continue;
        }
        if (isDoor) {
          wq(e, c - .68, c + .68, y, y + 2.35, .05, WHITE); wq(e, c - .54, c + .54, y, y + 2.2, .08, accent); wq(e, c - .3, c + .3, y + 1.3, y + 1.95, .1, GLASS);
          wb(e, c, y - .3, 1.8, .32, .8, '#c9bfae'); if (house) { wb(e, c, y + 2.5, 2.1, .14, 1.1, pick(r, TILES)); }
          continue;
        }
        if (shed) continue;
        const a = y + 1, w = .55;
        wq(e, c - w - .12, c + w + .12, a - .12, a + 1.37, .04, WHITE);
        wq(e, c - w, c - .04, a, a + 1.25, .07, GLASS); wq(e, c + .04, c + w, a, a + 1.25, .07, GLASS2);
        if (e === front && tower && f > 0 && i % 2 === 0) { wb(e, c, y + .05, 2.3, .16, 1.1, WHITE); wb(e, c, y + .2, 2.3, .75, .08, WHITE); D.box(e.a[0] + e.u[0] * c + e.n[0] * 1.05, y + .2, e.a[1] + e.u[1] * c + e.n[1] * 1.05, e.u, 2.3, .8, .08, accent); }
        else {
          wb(e, c, a - .22, 1.5, .12, .22, WHITE);
          if (house) { for (const q of [-1, 1]) wq(e, c + q * (w + .33) - .2, c + q * (w + .33) + .2, a - .05, a + 1.3, .06, accent); if (e === front) { wb(e, c, a - .16, 1.2, .2, .3, '#8a5a3b'); for (const q of [-.4, 0, .4]) wb(e, c + q, a + .03, .26, .2, .28, pick(r, ['#f05a6e', '#ffd23f', '#ff8fb1'])); } }
        }
      }
      if (shop && e === front) { // toldo listrado
        const m = Math.max(2, Math.round(e.l / .7)), t = e.l / m;
        for (let i = 0; i < m; i++) { const f = (s, y, d) => [e.a[0] + e.u[0] * s + e.n[0] * d, y, e.a[1] + e.u[1] * s + e.n[1] * d], col = i % 2 ? WHITE : accent;
          B.quad(f(i * t, y0 + 2.95, .05), f((i + 1) * t, y0 + 2.95, .05), f((i + 1) * t, y0 + 2.6, 1.15), f(i * t, y0 + 2.6, 1.15), col, [e.n[0], 2, e.n[1]]);
          B.quad(f(i * t, y0 + 2.6, 1.15), f((i + 1) * t, y0 + 2.6, 1.15), f((i + 1) * t, y0 + 2.35, 1.15), f(i * t, y0 + 2.35, 1.15), col, [e.n[0], 0, e.n[1]]); }
      }
    }

    if (pitched) {
      const tile = big ? (winery ? '#b9583e' : pick(r, ['#8fa3ad', '#7d97a6', '#b9685a'])) : pick(r, TILES);
      roof(o, top, big ? .6 : shed ? .25 : .6, big ? o.hw * .22 : Math.min(o.hw * .68, 4), house && r() < .5, tile, upper);
      if (house && r() < .5) { const q = (r() - .5) * o.hl; B.box(o.x + o.u[0] * q - o.u[1] * o.hw * .4, top, o.z + o.u[1] * q + o.u[0] * o.hw * .4, o.u, .7, Math.min(o.hw * .68, 4) + .6, .7, '#b0654a'); }
    } else {
      flat(B, p, top, big ? '#b9c2c4' : '#c9b8a2');
      for (const e of edges) { B.box(e.m[0], top - .15, e.m[1], e.u, e.l + .3, .85, .3, b.sign || tower ? accent : WHITE); }
      if (tower) { B.box(o.x, top, o.z, o.u, 4, 2.4, 3.2, wall); B.box(o.x, top + 2.4, o.z, o.u, 2, 1.3, 2, '#5b9bd0'); }
    }
    if (b.sign) sign(b.sign, front, big ? y0 + 4.45 : y0 + 3.15);
  }

  function roof(o, y, ov, rise, hip, color, wall) {
    const [ux, uz] = o.u, L = o.hl + ov, W = o.hw + ov, P = (s, t, h) => [o.x + ux * s - uz * t, y + h, o.z + uz * s + ux * t];
    B.box(o.x, y - .1, o.z, o.u, L * 2, .22, W * 2, WHITE);
    const e = .12, R = hip ? Math.max(L - W, .01) : L;
    for (const s of [-1, 1]) {
      const n = [-uz * s, 1, ux * s];
      B.quad(P(-L, W * s, e), P(L, W * s, e), P(R, 0, rise), P(-R, 0, rise), color, n);
      if (hip) B.tri(P(L * s, -W, e), P(L * s, W, e), P(R * s, 0, rise), color, [ux * s, 1, uz * s]);
      else { B.tri(P((L - .35) * s, -W + .3, e), P((L - .35) * s, W - .3, e), P((L - .35) * s, 0, rise - .12), wall, [ux * s, 0, uz * s]);
        B.quad(P(-L, W * s, e), P(L, W * s, e), P(R, 0, rise), P(-R, 0, rise), color, n.map(v => -v)); }
    }
    B.box(o.x, y + rise - .08, o.z, o.u, R * 2 + .2, .2, .32, color);
  }

  function sign(s, e, y) {
    const w = clamp(e.l * .75, 3, 13), h = w / 5.4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowing(signTexture(s.label, s.bg, '#fffaf0')));
    m.position.set(e.m[0] + e.n[0] * 1.2, y + h / 2, e.m[1] + e.n[1] * 1.2); m.rotation.y = Math.atan2(e.n[0], e.n[1]); scene.add(m);
    B.box(e.m[0] + e.n[0] * .6, y, e.m[1] + e.n[1] * .6, e.u, w, h, 1.15, s.bg);
  }

  function canopy(o, y, color) {
    const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [o.x + o.u[0] * o.hl * s - o.u[1] * o.hw * t, o.z + o.u[1] * o.hl * s + o.u[0] * o.hw * t]);
    covers.push(rim); roofs.push({ p: rim, y }); B.quad(...rim.map(q => [q[0], y, q[1]]), color, [0, -1, 0]); // forro: Batch.box não tem face de baixo
    B.box(o.x, y, o.z, o.u, o.hl * 2, .7, o.hw * 2, color);
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = o.x + o.u[0] * o.hl * .7 * s - o.u[1] * o.hw * .6 * t, z = o.z + o.u[1] * o.hl * .7 * s + o.u[0] * o.hw * .6 * t; B.box(x, H(x, z), z, o.u, .4, y - H(x, z), .4, WHITE); }
  }

  function church(b, y0, low) {
    const { edges, o, front: e } = b, wall = '#f6e3bd', top = y0 + 6.5;
    for (const q of edges) {
      B.quad([q.a[0], low, q.a[1]], [q.c[0], low, q.c[1]], [q.c[0], top, q.c[1]], [q.a[0], top, q.a[1]], wall, [q.n[0], 0, q.n[1]]);
      for (let s = 2; s < q.l - 1; s += 3) { const x = q.a[0] + q.u[0] * s, z = q.a[1] + q.u[1] * s; B.box(x, y0 + 1.6, z, q.u, 1.1, 3, .2, WHITE); B.box(x, y0 + 1.75, z, q.u, .8, 2.7, .28, '#6fa8d6'); }
    }
    roof(o, top, .5, Math.min(o.hw * .9, 5), false, '#b54a35', wall);
    const x = e.m[0] - e.n[0] * 1.8, z = e.m[1] - e.n[1] * 1.8, w = 4, T = y0 + 13, u = e.u, n = e.n;
    B.box(x, low, z, u, w, T - low, w, '#fbeccb'); B.box(x, T, z, u, w + .6, .4, w + .6, WHITE);
    B.box(x, y0 + 9.6, z, u, 1.6, 2.4, w + .1, '#5b4a3f'); B.box(x, y0 + 9.6, z, u, w + .1, 2.4, 1.6, '#5b4a3f');
    B.box(x + n[0] * .1, y0, z + n[1] * .1, u, 1.9, 3, w, '#7a4a30');
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + (u[0] * s + n[0] * t) * 2.2, T + .4, z + (u[1] * s + n[1] * t) * 2.2]);
    for (let i = 0; i < 4; i++) { const a = C[i], c = C[(i + 1) % 4]; B.tri(a, c, [x, T + 6, z], '#b54a35', [(a[0] + c[0]) / 2 - x, .5, (a[2] + c[2]) / 2 - z]); }
    B.box(x, T + 5.8, z, u, .16, 2, .16, '#f0c23b'); B.box(x, T + 7, z, u, 1.1, .16, .16, '#f0c23b');
    solids.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + (u[0] * s + n[0] * t) * 2, z + (u[1] * s + n[1] * t) * 2]));
  }

  function statue(x, z) {
    const ring = map.roads.find(r => r.p.length > 8 && Math.hypot(r.p[0][0] - r.p.at(-1)[0], r.p[0][1] - r.p.at(-1)[1]) < .1 && inside(x, z, r.p));
    if (ring) [x, z] = [0, 1].map(k => { const v = ring.p.map(q => q[k]); return (Math.min(...v) + Math.max(...v)) / 2; }); // o ponto do mapa cai fora do centro da rótula
    const { root, bed, radius } = createStatue(std('leaf')); root.position.set(x, H(x, z), z); root.rotation.y = 1.2; scene.add(root); // de costas para a avenida, olhando para os trilhos e para quem entra na cidade
    for (const o of bed.children) if (o.isInstancedMesh) o.layers.set(NO_MIRROR);
    const up = new THREE.Vector3(H(x - radius, z) - H(x + radius, z), 2 * radius, H(x, z - radius) - H(x, z + radius)).normalize().applyQuaternion(root.quaternion.clone().invert()); bed.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    solids.push(Array.from({ length: 12 }, (_, i) => [x + Math.cos(i * Math.PI / 6) * radius, z + Math.sin(i * Math.PI / 6) * radius]));
    return [x, z];
  }
  // ---------- árvores ----------
  function greenery() {
    const r = rng(42), hitB = collider(solids);
    const free = (x, z, m) => inMap(x, z) && !yard?.has(x, z, 6) && !pave.open(x, z) && !pave.padded(x, z) && !hitB({ x, z }, m) && !(nearRoad(x, z, 12)?.d < 3) && !lakes.some(a => inside(x, z, a.p)) && !map.rails.some(p => p.some((q, i) => i && closestOnSeg(x, z, p[i - 1], q).d < 4));
    const put = (x, z, t, s) => trees.push({ x, z, t, s });
    for (const a of map.areas) {
      const w = /forest|wood/.test(a.k) ? 9 : a.k === 'park' ? 15 : a.k === 'vineyard' ? 3 : 0; if (!w) continue;
      const xs = a.p.map(q => q[0]), zs = a.p.map(q => q[1]);
      for (let x = Math.max(map.x0, Math.min(...xs)); x < Math.min(X1, Math.max(...xs)); x += w) for (let z = Math.max(map.z0, Math.min(...zs)); z < Math.min(Z1, Math.max(...zs)); z += w === 3 ? 1.6 : w) {
        const px = w === 3 ? x : x + (r() - .5) * w * .8, pz = w === 3 ? z : z + (r() - .5) * w * .8;
        if (inside(px, pz, a.p) && free(px, pz, 2)) w === 3 ? B.box(px, H(px, pz) + .1, pz, [1, 0], .8, 1.5, 1.62, r() < .5 ? '#6fa33f' : '#7fb548') : put(px, pz, r() < .3 ? 1 : 0, .8 + r() * .6);
      }
    }
    // Quintais: posições inventadas, o OpenStreetMap não tem árvores mapeadas aqui
    for (let x = map.x0 + 10; x < X1; x += 24) for (let z = map.z0 + 10; z < Z1; z += 24) { const px = x + r() * 20, pz = z + r() * 20; if (r() < .62 && free(px, pz, 2.2)) put(px, pz, r() < .22 ? 1 : 0, .65 + r() * .55); }

    // Beira das ruas: fora de calçada, prédio, água, trilho e do pátio da estação
    const bare = (x, z) => inMap(x, z) && !pave.open(x, z) && !pave.padded(x, z) && !yard?.has(x, z, .5) && !hitB({ x, z }, .25) && !lakes.some(a => inside(x, z, a.p)) && [0, 2, 3].every(c => !(nearRoad(x, z, 6, o => walk(o) === c)?.d < c + .1)) && !map.rails.some(p => p.some((q, i) => i && closestOnSeg(x, z, p[i - 1], q).d < 2.2));
    verge = createVerge({ scene, roads: map.roads.filter(o => o.k !== 'steps'), H, free: bare, random: rng(77), material: std('grass') });

    const tint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [k.r, k.g, k.b][i % 3]), 3)); g.deleteAttribute('uv'); return g; };
    const cyl = (a, b, h, y, c, s = 7) => tint(new THREE.CylinderGeometry(a, b, h, s).translate(0, y, 0), c), blob = (q, x, y, z, c, fine = 2) => tint(new THREE.IcosahedronGeometry(q, fine).translate(x, y, z), c);
    // cada modelo em duas versões: completa e simples (para longe, ver forest.js)
    const [round, round2] = [2, 1].map(q => mergeGeometries([cyl(.18, .28, 2.4, 1.1, '#8a5f3f', q === 2 ? 7 : 4), blob(1.5, 0, 3.5, 0, '#5dab48', q), blob(1.05, .85, 2.9, .35, '#6fbd52', q), blob(.95, -.8, 3.1, -.4, '#53a043', q)]));
    // Araucária: tronco alto e copa em taça
    const arau = mergeGeometries([cyl(.2, .36, 9, 4.5, '#7d5a44'), cyl(2.9, .7, .9, 8.6, '#3f7d4a', 9), cyl(2.3, .5, .8, 9.5, '#4a8c52', 9), cyl(1.3, .3, .7, 10.2, '#5a9a5c', 9), cyl(1.6, .4, .5, 7.5, '#3a7345', 9)]);
    // Palmeira: folhas arqueadas, cada uma uma fita dobrada em V
    const frond = a => { const v = [], q = (t, w) => [Math.cos(a) * t * 2.9 - Math.sin(a) * w, 6.9 + Math.sin(t * 2.6) * 1.15 - t * t * 1.5 - Math.abs(w) * .5, Math.sin(a) * t * 2.9 + Math.cos(a) * w]; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const w = t => s * .5 * Math.sin(Math.PI * Math.min(1, t + .12)), t0 = i / 6, t1 = (i + 1) / 6, A = q(t0, 0), B0 = q(t1, 0), C0 = q(t1, w(t1)), D0 = q(t0, w(t0)); for (const f of s > 0 ? [A, C0, B0, A, D0, C0] : [A, B0, C0, A, C0, D0]) v.push(...f); for (const f of s > 0 ? [A, B0, C0, A, C0, D0] : [A, C0, B0, A, D0, C0]) v.push(f[0], f[1] - .02, f[2]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.length / 3 * 2, 2)); g.computeVertexNormals(); return tint(g, '#5c9a44'); };
    const palm = mergeGeometries([cyl(.15, .26, 6.9, 3.4, '#9a8468', 9), ...Array.from({ length: 13 }, (_, i) => frond(i * 2.4))]);
    // Hortênsia: moita com bolas de flor azuis
    const [bush, bush2] = [1, 0].map(fine => mergeGeometries([tint(new THREE.IcosahedronGeometry(1, 1).scale(1, .75, 1).translate(0, .5, 0), '#4c8c40'), ...Array.from({ length: 13 }, (_, i) => { const y = 1 - i / 14, a = i * 2.4, q = Math.sqrt(1 - y * y); return tint(new THREE.IcosahedronGeometry(.27, fine).translate(Math.cos(a) * q * .92, .5 + y * .72, Math.sin(a) * q * .92), ['#7d9fe6', '#94b4f0', '#8f8fe0'][i % 3]); })]));
    forest = createForest({ scene, renderer, trees, H, random: r, leaf: o => std('leaf', o), kinds: [[round, round2], [arau, arau], [palm, palm], [bush, bush2], [2, 0].map(q => mergeGeometries(extremosa({ blob, cyl }, q)))].map(([full, simple]) => ({ full, simple })) });
  }
}
