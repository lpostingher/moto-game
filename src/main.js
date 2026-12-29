import * as THREE from 'three';
import { buildWorld } from './world.js';
import { normalMaps } from './surfaces.js';
import { softShadows, snapper } from './shadows.js';
import { createVolumetric } from './volumetric.js';
import { NO_MIRROR } from './water.js';
import { createSky } from './sky.js';
import { createLive } from './live.js';
import { createRain, createRainSound } from './rain.js';
import { createParticles } from './particles.js';
import { GLOW } from './glow.js';
import { createBike, WHEEL } from './bike.js';
import { reflect } from './finish.js';
import { createEngine, gearbox, CATCH } from './engine.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { slide } from './slide.js';
import { createMarks } from './marks.js';
import { PRESETS } from './weather.js';
import { createWet, WET } from './wet.js';
import { createBirds } from './birds.js';
import { createAttendants } from './frentistas.js';
import { createStreet } from './street.js';
import { createStreetSound } from './horns.js';
import { createOcclusion } from './occlusion.js';
import { fly, bumps, climb, thrust, AIR } from './air.js';
import { clamp, Grid } from './geo.js';

const $ = s => document.querySelector(s);
try { await start(); } catch (e) { console.error(e); $('#load').style.display = ''; $('#load').textContent = 'Não deu para abrir o jogo: ' + e.message; }

async function start() {
  const res = await fetch('./data/map.json'); if (!res.ok) throw new Error('data/map.json não encontrado. Rode tools/build_map.py');
  const map = await res.json();
  const renderer = new THREE.WebGLRenderer({ antialias: false }) /* o MSAA fica no alvo de volumetric.js */;
  // Anti-aliasing: MSAA nos contornos + imagem desenhada maior e reduzida. Se o jogo ficar lento, a resolução desce um degrau.
  const SHARP = [1.5, 1.25, 1, .75].filter(q => q <= Math.max(1.25, Math.min(devicePixelRatio, 1.5))); let level = 0, slow = 0, seen = 0;
  renderer.setPixelRatio(SHARP[0]);
  const S = 75, FAR = 320, SOFT = .045; // área com sombra (raio, m), alcance do sol e maciez das bordas
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; softShadows({ width: S * 2, depth: FAR - 1, soft: SOFT });
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const sky = await createSky('./assets/sky.hdr', renderer); // hora, clima e luz: live.js
  scene.fog = new THREE.Fog(0, 200, 1900);
  const camera = new THREE.PerspectiveCamera(62, 1, .4, 2600);
  const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const sun = new THREE.DirectionalLight(), snap = snapper(sky.sun, S * 2 / 2048); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: FAR }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .06; sun.shadow.bias = -.00012;
  scene.add(sun, sun.target);

  camera.layers.enable(NO_MIRROR);
  const world = buildWorld(map, scene, normalMaps(Math.min(8, renderer.capabilities.getMaxAnisotropy())), sky, renderer), glb = async f => (await new GLTFLoader().loadAsync(f)).scene, photo = async (f, color) => { const t = await new THREE.TextureLoader().loadAsync(f); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const hide = createOcclusion(renderer, scene, sun, world.pavement); // antes da moto e do resto que se mexe
  const [moto, person, corpo, normal, cabeca] = await Promise.all([glb(new URLSearchParams(location.search).has('leve') ? './moto_scrambler_leve.glb' : './moto_scrambler.glb'), glb('./assets/piloto.glb'), photo('./assets/piloto_corpo.jpg', true), photo('./assets/piloto_normal.jpg'), photo('./assets/piloto_cabeca.jpg', true)]);
  const staff = createAttendants({ scene, person, maps: { normal, cabeca }, world }); // antes do piloto, que põe capacete e roupa no mesmo modelo
  const bike = createBike(moto, person, { maps: { corpo, normal, cabeca } }); scene.add(bike.root);
  const volume = createVolumetric(renderer, sun, sky.sun), wet = createWet(world.pavement, world.H), birds = createBirds(scene, world.H), draw = dt => { world.lod(camera.position); hide.begin(camera); if (sun.shadow.map) wet.render(renderer, scene, camera, bike.root.position, dt); volume.render(scene, camera, bike.root.position, dt); hide.end(camera, volume.scene.depthTexture); };

  const puffs = createParticles(scene, world.H), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (calm) volume.blur.value = 0;
  scene.add(sky.dome); const rain = createRain(scene, world.shelter), ask = new URLSearchParams(location.search), clima = ask.get('clima'); // ?hora=18.5 (ou dia, tarde, noite) e ?clima=chuva fixam; sem nada, é o de Garibaldi agora
  const live = createLive({ scene, sky, sun, hemi, world, volume, bike, birds, puffs, rain, reflect, calm, hour: ask.has('noite') ? 'noite' : ask.get('hora') || 'real', weather: ask.has('seco') ? 'sol' : clima in PRESETS ? clima : 'real',
    show(text, on) { $('#live').textContent = text; $('#live').classList.toggle('on', on); } });
  live.update(0, camera.position);
  const treeGrid = new Grid(20); for (const t of world.trees) treeGrid.add(t, t.x, t.z, t.x, t.z);

  // Largada provisória: na Rua Buarque de Macedo, chegando na Praça das Rosas (à direita). No começo do centro histórico: reset(-806, -80, r => r.n === 'Rua Buarque Macedo'). Na frente do Posto SIM (à direita): reset(466, 28, eastbound). Na rua da estação, chegando pelo lado da locomotiva: reset(-118, -273). Na rodoviária: reset(-722, -36, eastbound). Na entrada da cidade, de frente para a estátua e o antigo silo: reset(671, 30, r => r.one && r.p.at(-1)[0] < r.p[0][0]). Chegando no Supermercado Cairú pela avenida: reset(534, 28, eastbound). A original: reset(-560, 0, eastbound)
  const AV = 'Avenida Independência', s = { x: 0, z: 0, h: 0, v: 0, steer: 0, lean: 0, spin: 0, rear: 0, pitch: 0, y: 0, slip: 0, sliding: false, slide: 0, free: NaN, vy: 0, air: 0, hop: false, land: 0, rough: 0, deck: 0 }; // free, vy, air, hop: salto (air.js); land: força do último pouso; deck: altura do piso sobre o relevo (calçada, rua ou grama)
  const eastbound = r => r.n === AV && r.one && r.p.at(-1)[0] > r.p[0][0];
  const reset = (x, z, ok = r => r.w >= 6) => {
    const r = world.nearRoad(x, z, 400, ok); if (!r) return;
    let h = Math.atan2(r.b[0] - r.a[0], r.b[1] - r.a[1]);
    if (!r.road.one && Math.cos(h - s.h) < 0) h += Math.PI;
    Object.assign(s, { x: r.x, z: r.z, h, v: 0, steer: 0, slip: 0, sliding: false, free: NaN, vy: 0, air: 0, hop: false });
  };
  s.h = Math.PI; reset(-880, -221, r => r.n === 'Rua Buarque Macedo');
  // Volta para onde a moto estava na última visita (localStorage); ?inicio no endereço ignora e usa a largada. Sem armazenamento ou com valor estragado, também vale a largada
  const PLACE = 'moto-garibaldi:lugar';
  if (!ask.has('inicio')) try {
    const p = JSON.parse(localStorage.getItem(PLACE)), W = world.bounds;
    if (p && [p.x, p.z, p.h].every(Number.isFinite) && p.x >= W.x0 && p.x <= W.x1 && p.z >= W.z0 && p.z <= W.z1 && !world.wet(p.x, p.z)) Object.assign(s, { x: p.x, z: p.z, h: p.h });
  } catch { /* segue da largada */ }
  const traffic = await createStreet({ scene, world, bike }); traffic.clear(s);

  const keys = new Set(), MAP = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
  let view = 0;
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/Arrow|Space/.test(e.code)) e.preventDefault();
    if (!e.repeat) { if (e.code === 'KeyC') view = (view + 1) % 3; if (e.code === 'KeyM') engine?.toggle(); if (e.code === 'KeyN') live.nextHour(); if (e.code === 'KeyT') live.nextWeather(); if (e.code === 'KeyR') { reset(s.x, s.z); traffic.clear(s); } if (e.code === 'KeyH') $('#help').hidden = !$('#help').hidden; }
    keys.add(MAP[e.code] || e.code);
  });
  addEventListener('keyup', e => keys.delete(MAP[e.code] || e.code));
  addEventListener('blur', () => keys.clear());

  // ---------- som ----------
  // O navegador só libera áudio depois de uma tecla ou clique. Sem som, o câmbio continua valendo para o mostrador.
  const silent = gearbox(), files = ['moto.wav', 'moto.json'].map(async f => { const q = await fetch('./assets/' + f); if (!q.ok) throw new Error(f + ' não encontrado'); return f.endsWith('json') ? q.json() : q.arrayBuffer(); });
  let engine = null, audio = null, gear = 1, turns = 0, running = false; for (const f of files) f.catch(() => {}); // o erro aparece em listen
  const listen = async () => {
    removeEventListener('keydown', listen); removeEventListener('pointerdown', listen);
    try { audio = new AudioContext(); audio.resume(); engine = game.engine = await createEngine(audio, ...await Promise.all(files)); live.sound(createRainSound(audio, engine.bus)); traffic.sound(createStreetSound(audio, engine.bus, engine.loops)); setTimeout(() => running = true, CATCH * 1000); } // a moto só anda depois que o motor pega
    catch (e) { console.warn('Sem som:', e); running = true; }
  };
  addEventListener('keydown', listen); addEventListener('pointerdown', listen);
  const keep = () => { if (running) try { localStorage.setItem(PLACE, JSON.stringify({ x: s.x, z: s.z, h: s.h })); } catch { /* navegador sem armazenamento */ } }; // só depois de ligar a moto: abrir e fechar não grava a largada
  addEventListener('pagehide', keep); addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
  addEventListener('visibilitychange', () => audio?.[document.hidden ? 'suspend' : 'resume']());

  function step(dt) {
    const up = s.air > .06, gas = running && keys.has('KeyW'), rev = keys.has('KeyS'), brake = keys.has('Space'), turn = keys.has('KeyA') - keys.has('KeyD');
    const road = world.nearRoad(s.x, s.z, 40), onRoad = road && (road.d < 3 || world.paved(s.x, s.z)), vmax = onRoad ? 30 : 11;
    // no ar (up) não há tração, freio nem curva
    if (gas && !s.sliding && !up) s.v += thrust(s.v, vmax) * dt;
    if (rev && !up) s.v = s.v > .2 ? Math.max(0, s.v - 15 * dt) : Math.max(-3, s.v - 5 * dt);
    if (brake && !s.sliding && !up) s.v = Math.sign(s.v) * Math.max(0, Math.abs(s.v) - 13 * dt); // freio traseiro: segura menos que os dois juntos (S)
    if (!gas && !rev && !up) s.v -= s.v * .35 * dt;
    if (s.v > vmax && !up) s.v += (vmax - s.v) * 2.5 * dt;
    const fx = Math.sin(s.h), fz = Math.cos(s.h), slope = (world.H(s.x + fx, s.z + fz) - world.H(s.x - fx, s.z - fz)) / 2;
    if (Math.abs(s.v) > .5 && !up) s.v -= slope * AIR.gravity * dt;

    s.steer += (turn - s.steer) * Math.min(1, 7 * dt);
    const av = Math.abs(s.v), yaw = up ? 0 : s.steer * Math.min(1.9, 8.5 / (av + .01)) * Math.min(1, av / 3) * Math.sign(s.v);
    if (!up) slide(s, { brake, gas, yaw, dt });
    s.slide += ((s.sliding ? s.steer : 0) - s.slide) * Math.min(1, 9 * dt);
    if (!up) s.lean += ((s.sliding ? s.steer * .42 : Math.atan(s.v * yaw / 9.8)) - s.lean) * Math.min(1, 9 * dt);
    const x0 = s.x, z0 = s.z, way = s.h - s.slip; // way: para onde ela anda de fato
    s.x = clamp(s.x + Math.sin(way) * s.v * dt, world.bounds.x0, world.bounds.x1);
    s.z = clamp(s.z + Math.cos(way) * s.v * dt, world.bounds.z0, world.bounds.z1);

    if (world.wet(s.x, s.z) && !world.wet(x0, z0)) { if (Math.abs(s.v) > 2) puffs.splash(s.x, s.y + .2, s.z, Math.abs(s.v)); s.x = x0; s.z = z0; s.v *= -.25; } // moto não nada
    let hit = world.solid(s, .6); const W = world.bounds, nx = (s.x <= W.x0) - (s.x >= W.x1), nz = (s.z <= W.z0) - (s.z >= W.z1); if (nx || nz) hit = { nx: nx / Math.hypot(nx, nz), nz: nz / Math.hypot(nx, nz) }; // o fim do mapa é uma parede como as outras
    for (const t of treeGrid.near(s.x, s.z, 1)) { const dx = s.x - t.x, dz = s.z - t.z, d = Math.hypot(dx, dz) || 1e-6; if (d < .8) { hit = { nx: dx / d, nz: dz / d }; s.x = t.x + dx / d * .8; s.z = t.z + dz / d * .8; } }
    { const c = traffic.hit(s, .5); if (c) hit = c; }
    for (const p of [...staff.people, ...traffic.people]) { const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1e-6; if (d < .7) { hit = { nx: dx / d, nz: dz / d }; s.x = p.x + dx / d * .7; s.z = p.z + dz / d * .7; } } // encurralado, sem ter para onde desviar
    if (hit) { // desliza rente à parede e perde velocidade conforme o ângulo
      const into = -(Math.sin(way) * hit.nx + Math.cos(way) * hit.nz) * Math.sign(s.v || 1);
      if (into * Math.abs(s.v) > 4) engine?.thump(into * Math.abs(s.v) / 12), puffs.crash(s.x - hit.nx * .5, s.y + .5, s.z - hit.nz * .5, hit.nx, hit.nz, Math.abs(s.v) * into);
      if (into > 0 && s.vy > 0) s.vy *= 1 - Math.min(1, into); // a parede também tira o impulso da ladeira
      if (into > 0 && s.slip) { s.v *= 1 - .85 * into; s.slip *= .5; } else if (into > 0) { s.v *= 1 - .85 * into; const tx = -hit.nz, tz = hit.nx, k = Math.sign(tx * Math.sin(s.h) + tz * Math.cos(s.h)) || 1; const d = Math.atan2(tx * k, tz * k) - s.h; if (into < .8) s.h += Math.atan2(Math.sin(d), Math.cos(d)) * .3; }
    }
    s.spin += s.v * Math.cos(s.slip) * dt / WHEEL; s.rear += (!brake ? s.v * Math.cos(s.slip) : s.sliding && gas ? 14 : 0) * dt / WHEEL; if (up && gas) s.rear += 25 * dt; // no ar ela dispara
    // o freio trava a de trás; acelerando junto, ela patina
    if (Math.hypot(s.x - x0, s.z - z0) > 2) s.free = NaN;
    const dx = Math.sin(way), dz = Math.cos(way), rate = dt > 0 ? climb(world.H, s.x, s.z, dx, dz, ((s.x - x0) * dx + (s.z - z0) * dz) / dt) : 0; // o que ela andou de fato, não s.v: contra a parede é zero
    const fall = fly(s, { ground: world.H(s.x, s.z) + (s.deck = world.floor(s.x, s.z)), rate, dt }); if (fall > 1.2) engine?.thump(fall / 6); if (fall > 2) { s.land = fall; s.v *= 1 - Math.min(.2, fall * .012); }
    s.pitch += s.air > .06 ? (Math.atan2(s.vy, Math.max(4, Math.abs(s.v))) * Math.sign(s.v || 1) - s.pitch) * Math.min(1, 1.6 * dt) : (Math.atan(slope) - s.pitch) * Math.min(1, 10 * dt); // no ar o nariz acompanha a trajetória, devagar
    s.rough += (!onRoad - s.rough) * Math.min(1, 6 * dt);
    s.gas = gas; s.brake = brake || rev; s.front = rev; s.skid = !up && onRoad && (brake && s.v > 5 || s.sliding || Math.abs(s.slip) > .25 && s.v > 2); s.offroad = !onRoad && !up;
  }

  // ---------- partículas ----------
  const pipe = new THREE.Vector3(), rear = new THREE.Vector3(), tread = new THREE.Vector3(), marks = createMarks(scene);
  function effects(dt) {
    if (dt < 1e-3) return;
    const dx = Math.sin(s.h), dz = Math.cos(s.h), v = Math.abs(s.v);
    bike.root.updateMatrixWorld(); bike.pipe.getWorldPosition(pipe); bike.root.localToWorld(rear.set(0, .1, -.75));
    if (running) puffs.exhaust(pipe, dx * (s.v * .5 - 1), dz * (s.v * .5 - 1), s.gas ? 26 - Math.min(v, 18) : 5, dt); // mais fumaça arrancando do que em velocidade
    if (s.offroad && v > 2) puffs.dust(rear, dx * s.v * .25, dz * s.v * .25, v, dt);
    if (world.stack && Math.hypot(world.stack.x - s.x, world.stack.z - s.z) < 350) puffs.steam(world.stack, dt);
    if (s.land) { const t = Math.min(s.land, 10) * .04; s.offroad ? puffs.dust(rear, dx * s.v * .25, dz * s.v * .25, 8, t) : puffs.skid(rear, t); s.land = 0; } // poeira do pouso
    if (s.skid) { puffs.skid(rear, s.sliding ? dt * 2 : dt); marks.at(tread.set(rear.x, s.y + .05, rear.z)); } else marks.stop();
    if (!calm && Math.random() < 7 * dt) { const near = [...treeGrid.near(s.x + dx * 18, s.z + dz * 18, 22)].filter(t => t.t === 0); if (near.length) puffs.leaf(near[Math.random() * near.length | 0]); }
    birds.update(dt, s, s.h); if (!calm) world.verge.time.value += dt * (.6 + Math.hypot(...live.now.wind) * .12); puffs.update(dt, renderer.domElement.height);
  }

  // ---------- câmera ----------
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), CAMS = [[6.2, 2.7], [11, 5.5]], LOOK = -.4; let first = true, peek = 0, aimH = 0; // peek: 1 = Q (esquerda), -1 = E (direita). LOOK: quanto o piloto olha para baixo, para ver o painel (rad)
  function follow(dt) {
    peek += (keys.has('KeyQ') - keys.has('KeyE') - peek) * (1 - Math.exp(-7 * dt)); const side = Math.abs(peek), mix = (a, b) => a + (b - a) * side;
    const near = view === 2 ? .28 : .4, fov = (view === 2 ? 70 : 60) + clamp(s.v, 0, 30) * (view === 2 ? .25 : .5);
    if (near !== camera.near || Math.abs(fov - camera.fov) > .05) { camera.fov += (fov - camera.fov) * (near !== camera.near ? 1 : Math.min(1, 4 * dt)); camera.near = near; camera.updateProjectionMatrix(); }
    if (view === 2) { bike.pilot.eye.getWorldPosition(camera.position); bike.pilot.eye.getWorldQuaternion(camera.quaternion); camera.rotateY(peek * 1.4); camera.rotateX(mix(LOOK, -.12)); first = true; return; }
    // derrapando, a câmera fica mais atrás do caminho do que da moto, para se ver a traseira sair
    const to = s.h - s.slip * .55 - aimH; aimH = first ? s.h : aimH + Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-(s.sliding || Math.abs(s.slip) > .1 ? 4 : 18) * dt));
    const fx = Math.sin(aimH), fz = Math.cos(aimH), d = mix(CAMS[view][0], 3.7), up = mix(CAMS[view][1], 1.35), a = aimH - peek * Math.PI / 2, eye = { x: s.x - Math.sin(a) * d, z: s.z - Math.cos(a) * d }; // Q e E giram a câmera até o lado da moto
    if (side > .02) world.solid(eye, .4); const { x, z } = eye; // sem entrar nas casas
    const want = new THREE.Vector3(x, Math.max(world.H(x, z) + 1.2, s.y + up - Math.tan(s.pitch) * d * mix(.6, 0)), z);
    const k = first ? 1 : mix(1 - Math.exp(-7 * dt), 1); first = false; // de lado acompanha sem atraso, senão a moto sai do quadro ao correr
    cam.lerp(want, k); look.lerp(new THREE.Vector3(s.x + fx * mix(7, 0), s.y + mix(1.25, .95) + Math.tan(s.pitch) * mix(7, 0), s.z + fz * mix(7, 0)), k);
    camera.position.copy(cam); camera.lookAt(look);
  }

  // ---------- HUD ----------
  const K = .5, base = document.createElement('canvas'), W = world.bounds; base.width = (W.x1 - W.x0) * 2 * K + 40; base.height = (W.z1 - W.z0) * 2 * K + 40;
  const px = (x, z) => [(x - W.x0) * 2 * K + 20, (z - W.z0) * 2 * K + 20], b = base.getContext('2d');
  b.fillStyle = '#a5d17e'; b.fillRect(0, 0, base.width, base.height);
  const poly = p => { b.beginPath(); p.forEach(q => b.lineTo(...px(...q))); };
  for (const a of map.areas.filter(a => a.k === 'water')) { poly(a.p); b.fillStyle = '#5cb8d6'; b.fill(); }
  for (const q of map.buildings) { poly(q.p); b.fillStyle = '#d8b08c'; b.fill(); }
  b.lineCap = b.lineJoin = 'round';
  for (const r of map.roads) { poly(r.p); b.lineWidth = r.n === AV ? 9 : r.w >= 6 ? 7 : 3; b.strokeStyle = r.n === AV ? '#ffd34d' : '#fff'; b.stroke(); }
  const mini = $('#mini').getContext('2d'), found = new Set(); let toastT, hudT = 0, street = '';
  function toast(t, sub) { const e = $('#toast'); e.textContent = t; const m = document.createElement('small'); m.textContent = sub; e.append(m); e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3500); }
  function hud() {
    $('#speed span').textContent = Math.round(Math.abs(s.v) * 3.6); $('#gear').textContent = !running ? 'aperte uma tecla para ligar' : s.v < -.1 ? 'ré' : gear + 'ª';
    const r = world.nearRoad(s.x, s.z, 25, r => r.n); if (r) street = r.road.n; $('#street').textContent = street;
    for (const l of world.landmarks) if (!found.has(l) && Math.hypot(l.x - s.x, l.z - s.z) < l.r) { found.add(l); toast(l.n, `Ponto da cidade ${found.size} de ${world.landmarks.length}`); }
    $('#found').textContent = `Pontos da cidade: ${found.size}/${world.landmarks.length}`;
    const [cx, cy] = px(s.x, s.z); mini.save(); mini.fillStyle = '#86bd62'; mini.fillRect(0, 0, 380, 380); mini.translate(190, 190); mini.rotate(s.h - Math.PI); mini.drawImage(base, -cx, -cy);
    for (const l of world.landmarks) { let [x, y] = px(l.x, l.z); x -= cx; y -= cy; const d = Math.hypot(x, y), k = d > 168 ? 168 / d : 1; mini.beginPath(); mini.arc(x * k, y * k, k < 1 ? 6 : 10, 0, 7); mini.fillStyle = found.has(l) ? '#3b8a3e' : '#d9402b'; mini.fill(); mini.lineWidth = 3; mini.strokeStyle = '#fff'; mini.stroke(); }
    mini.restore(); mini.beginPath(); mini.moveTo(190, 172); mini.lineTo(203, 206); mini.lineTo(190, 198); mini.lineTo(177, 206); mini.fillStyle = '#24303a'; mini.fill();
  }

  function frame(dt) {
    const n = Math.max(1, Math.ceil(Math.abs(s.v) * dt / .3)); for (let i = 0; i < n; i++) step(dt / n);
    bike.root.position.set(s.x, s.y, s.z); bike.root.rotation.set(-s.pitch, s.h, 0, 'YXZ'); bike.pilot.hideHead(view === 2);
    bike.update({ steerAngle: clamp(s.steer * clamp(.42 - Math.abs(s.v) * .018, .06, .42) * (1 - Math.abs(s.slide)) - Math.sin(s.slip) * .5, -.42, .42), slide: s.slide, slip: s.slip, rear: s.rear, front: s.front, lean: s.lean, spin: s.spin, v: s.v, gas: s.gas, brake: s.brake && s.v > -.1, offroad: s.offroad, y: s.y, pitch: s.pitch, air: s.air, bump: z => { const x = s.x + Math.sin(s.h) * z, y = s.z + Math.cos(s.h) * z, d = world.floor(x, y) - s.deck; return s.rough * bumps(x, y) + Math.sign(d) * Math.max(0, Math.abs(d) - s.air); }, dt, rpm: running ? turns : 0, gear, first: view === 2 });
    sun.target.position.set(s.x + Math.sin(s.h) * 35, s.y, s.z + Math.cos(s.h) * 35); snap(sun.target.position); sun.position.copy(sun.target.position).addScaledVector(sky.sun, 150);
    if (dt > 0) { ({ gear, rpm: turns } = (engine ? engine.update({ v: s.v, gas: s.gas, brake: s.brake, skid: s.skid, dt }) : silent.step({ v: s.v, gas: s.gas, brake: s.brake, dt }))); }
    staff.update(dt, s, camera.position); effects(dt); follow(dt); live.update(dt, camera.position); traffic.update(dt, s, camera, view === 2, live.now.rain); if ((hudT -= dt) <= 0) { hudT = .066; hud(); }
    draw(dt); bike.mirrors.render(renderer, scene, view === 2);
  }
  const size = () => { renderer.setSize(innerWidth, innerHeight); volume.resize(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  // ponytail: só desce, nunca volta a subir; evita ficar oscilando
  const adapt = ms => {
    if (ms > 250) return; // aba voltou do segundo plano
    slow += ms > 21; if (++seen < 120) return;
    if (slow > 60 && level < SHARP.length - 1) { renderer.setPixelRatio(SHARP[++level]); if (level > 1) wet.on = false; size(); }
    seen = slow = 0;
  };
  let last; renderer.setAnimationLoop(t => { const ms = t - (last ?? t); last = t; adapt(ms); frame(Math.min(.05, ms / 1000)); });
  window.game = { GLOW, staff, street: traffic, WET, wet, live, rain, birds, hide, bike, volume, size, puffs, adapt, scene, sky, s, frame, keys, view: v => view = v, world, renderer, camera, 
    shot(p, t) { camera.position.set(...p); camera.lookAt(...t); camera.updateMatrixWorld(); draw(); } }; // para testes no console
  $('#load').style.display = 'none';
}
