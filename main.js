// World Rules — main game
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { LEVELS } from './levels.js';
import { aabbOf, overlaps, moveBody, clampRoom, ensureAudio, sfx } from './engine.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const QS = new URLSearchParams(location.search).get('q');
const LOWQ = QS ? QS === 'low' : (matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700);
// Poly Haven CC0 models via CDN
const gltfLoader = new GLTFLoader(); gltfLoader.setCrossOrigin('anonymous');
const PHBIN = { cardboard_box_01: '4k', ammo_box: '4k', large_castle_door: '4k', Shelf_01: '4k' };
gltfLoader.manager.setURLModifier(u => {
  let m = u.match(/Models\/gltf\/1k\/([^/]+)\/textures\/(.+)$/); if (m) return 'https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/' + m[1] + '/' + m[2];
  m = u.match(/Models\/gltf\/1k\/([^/]+)\/([^/]+\.bin)$/); if (m) return 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/' + (PHBIN[m[1]] || '8k') + '/' + m[1] + '/' + m[2];
  return u;
});
const gcache = {};
function loadModel(id) { const url = 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/' + id + '/' + id + '_1k.gltf'; return gcache[id] || (gcache[id] = new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej))); }
async function modelInstance(id) { const g = await loadModel(id); const o = SkeletonUtils.clone(g.scene); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; }
// fit model into a w x h x d box centred at origin (non-uniform allowed when d given)
function fitBox(o, w, h, d) { const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); const k = new THREE.Group(); o.position.sub(c); k.add(o); k.scale.set(w / sz.x, h / sz.y, d ? d / sz.z : w / sz.x); const wrap = new THREE.Group(); wrap.add(k); return wrap; }
function groundModel(o, h) { const b = new THREE.Box3().setFromObject(o); o.scale.multiplyScalar(h / (b.max.y - b.min.y)); const b2 = new THREE.Box3().setFromObject(o); o.position.y -= b2.min.y; const c = b2.getCenter(new THREE.Vector3()); o.position.x -= c.x; o.position.z -= c.z; const g = new THREE.Group(); g.add(o); return g; }
function swapMesh(mesh, id, w, h, d) { modelInstance(id).then(o => { mesh.add(fitBox(o, w, h, d)); mesh.material = new THREE.MeshBasicMaterial({ visible: false }); }).catch(e => console.warn('model failed', id)); }
new RGBELoader().setCrossOrigin('anonymous').load('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/small_empty_room_2_1k.hdr', t => { t.mapping = THREE.EquirectangularReflectionMapping; scene.environment = t; scene.environmentIntensity = 0.45; }, undefined, () => {});
const BG = 0x0b1018;
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 14, 40);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 120);
scene.add(new THREE.HemisphereLight(0x9fc2ff, 0x1a1f2a, 0.55));

// PBR textures (Poly Haven, CC0), UVs scaled to real metres
const tload = new THREE.TextureLoader(); tload.setCrossOrigin('anonymous');
const PH = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/';
const maxAn = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function T(slug, kind, srgb) {
  const t = tload.load(PH + slug + '/' + slug + '_' + kind + '_1k.jpg');
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAn; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function pbr(slug, o) { const mm = new THREE.MeshStandardMaterial(Object.assign({ map: T(slug, 'diff', true), normalMap: T(slug, 'nor_gl', false), roughness: 0.85, metalness: 0 }, o || {})); mm.userData.slug = slug; return mm; }
const matWall = pbr('concrete_wall_008', { color: 0xc4ccd6 });
const matFloor = pbr('concrete_tiles_02', { color: 0xbfc6cf, roughness: 0.55 });
const matCeil = pbr('white_plaster_02', { color: 0x9aa3ad });
const matStatic = pbr('painted_concrete', { color: 0xb7c3d2 });
const matBox = pbr('plywood', { color: 0xffffff, roughness: 0.65 });
const matPlat = pbr('metal_plate', { color: 0xb9a8ff, metalness: 0.75, roughness: 0.4, emissive: 0x2a1670, emissiveIntensity: 0.35 });
const matPadOff = new THREE.MeshStandardMaterial({ color: 0xd95f5f, emissive: 0xff2a2a, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.4 });
const matPadOn = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22ff77, emissiveIntensity: 1.2, roughness: 0.4, metalness: 0.4 });
const matDoor = pbr('metal_plate_02', { color: 0xbcd4ff, metalness: 0.5, roughness: 0.4, emissive: 0x1d4fb0, emissiveIntensity: 0.5 });
const matGlow = new THREE.MeshBasicMaterial({ color: 0xfff7cc });
// scale a box's UVs so one texture tile = TILE metres
const TILE = 2;
function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const sc = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * sc[f][0] / TILE, uv.getY(k) * sc[f][1] / TILE); }
  return g;
}

// ---------- state ----------
let level = null, levelIdx = 0, mode = 'menu';
let boxes = [], pads = [], platforms = [], staticCols = [], room = [12, 5, 14];
let doorMesh = null, doorOpen = false, doorAnim = 0, doorX = 6;
let exitGlow = null;
let gravityMode = 0; // 0 down, 1 up, 2 zero
let timeFrozen = false, energy = 100, maxEnergy = 100, lawUses = 0, elapsed = 0;
let yaw = 0, pitch = 0;
const player = { pos: new THREE.Vector3(), size: [0.6, 1.7, 0.6], vel: new THREE.Vector3() };
const keys = {};
let joyVec = { x: 0, y: 0 }, jumping = false;
const pushCooldown = new Map();

const progress = JSON.parse(localStorage.getItem('wr_progress') || '{"unlocked":1,"stars":{}}');
function saveProgress() { localStorage.setItem('wr_progress', JSON.stringify(progress)); }

// ---------- level build ----------
let levelGroup = null;
function clearLevel() {
  if (levelGroup) { scene.remove(levelGroup); levelGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  levelGroup = new THREE.Group(); scene.add(levelGroup);
}
function addBox3(size, pos, mat) {
  const m = new THREE.Mesh(boxGeo(size[0], size[1], size[2]), mat);
  m.castShadow = true; m.receiveShadow = true;
  m.position.set(pos[0], pos[1], pos[2]);
  levelGroup.add(m); return m;
}
let dust = null;
function buildLevel(idx) {
  levelIdx = idx; level = LEVELS[idx];
  clearLevel();
  room = level.room; doorX = room[0] / 2;
  boxes = []; pads = []; platforms = []; staticCols = [];
  doorOpen = false; doorAnim = 0; gravityMode = 0; timeFrozen = false;
  maxEnergy = level.energy || 100; energy = maxEnergy; lawUses = 0; elapsed = 0;
  const [w, h, d] = room;

  // floor + ceiling + walls
  const planeMat = (m, rx, ry) => { const c = m.clone(); const slug = m.userData.slug; c.map = T(slug, 'diff', true); c.normalMap = T(slug, 'nor_gl', false); c.map.repeat.set(rx, ry); c.normalMap.repeat.set(rx, ry); return c; };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), planeMat(matFloor, w / 2.5, d / 2.5));
  floor.rotation.x = -Math.PI / 2; floor.position.set(w / 2, 0, d / 2); floor.receiveShadow = true; levelGroup.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), planeMat(matCeil, w / 3, d / 3));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(w / 2, h, d / 2); ceil.receiveShadow = true; levelGroup.add(ceil);
  // ceiling light panels + real lights
  const panelM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 2.2 });
  const nL = Math.max(2, Math.round(d / 6));
  for (let i = 0; i < nL; i++) {
    const lz = d * (i + 0.5) / nL;
    const pan = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.6), panelM); pan.position.set(w / 2, h - 0.04, lz); levelGroup.add(pan);
    const pl = new THREE.PointLight(0xfff0dc, 26, 22, 1.6); pl.position.set(w / 2, h - 0.5, lz);
    if (i === 0 || i === nL - 1) { pl.castShadow = true; pl.shadow.mapSize.set(1024, 1024); pl.shadow.bias = -0.0008; }
    levelGroup.add(pl);
  }
  // round 3: drifting dust motes that react to gravity and time
  { const n = 260, pa = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pa[i * 3] = Math.random() * w; pa[i * 3 + 1] = Math.random() * h; pa[i * 3 + 2] = Math.random() * d; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pa, 3));
    dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff3d8, size: 0.032, transparent: true, opacity: 0.55, depthWrite: false })); dust.frustumCulled = false; dust.userData = { w, h, d }; levelGroup.add(dust); }
  const wallN = addBox3([w, h, 0.2], [w / 2, h / 2, -0.1], matWall);
  const wallS = addBox3([w, h, 0.2], [w / 2, h / 2, d + 0.1], matWall);
  const wallW = addBox3([0.2, h, d], [-0.1, h / 2, d / 2], matWall);
  const wallE = addBox3([0.2, h, d], [w + 0.1, h / 2, d / 2], matWall);

  // statics
  for (const s of level.statics) {
    const size = [s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]];
    const ctr = [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2];
    addBox3(size, ctr, matStatic);
    staticCols.push({ min: s.min.slice(), max: s.max.slice() });
  }
  // boxes
  for (const b of level.boxes) {
    const body = { pos: new THREE.Vector3(b[0], b[1], b[2]), size: [0.8, 0.8, 0.8], vel: new THREE.Vector3(), mesh: addBox3([0.8, 0.8, 0.8], [b[0], b[1] + 0.4, b[2]], matBox) };
    boxes.push(body); swapMesh(body.mesh, 'wooden_crate_01', 0.8, 0.8, 0.8);
  }
  // pads
  for (const p of level.pads) {
    const zone = p.zone || [1.8, 1.6, 1.8];
    const pad = { p: p.p, zone, pressed: false, mesh: null };
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 0.18, 24), matPadOff.clone());
    plate.position.set(p.p[0], p.p[1] + 0.09, p.p[2]); plate.castShadow = plate.receiveShadow = true;
    levelGroup.add(plate); pad.mesh = plate;
    pads.push(pad);
  }
  // platforms
  for (const pf of level.platforms) {
    const obj = {
      a: new THREE.Vector3(...pf.a), b: new THREE.Vector3(...pf.b),
      size: pf.size, speed: pf.speed, t: 0, dir: 1,
      pos: new THREE.Vector3(...pf.a),
      mesh: addBox3(pf.size, pf.a, matPlat), delta: new THREE.Vector3()
    };
    platforms.push(obj);
  }
  // door (north wall, z=0)
  doorMesh = addBox3([1.8, 2.8, 0.25], [doorX, 1.4, 0], matDoor);
  exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.8), matGlow);
  exitGlow.position.set(doorX, 1.4, -0.6); levelGroup.add(exitGlow);
  exitGlow.visible = false;

  // decor (no collision, tucked against the back and side walls)
  { const dz = room[2], dw = room[0];
    const decor = [['Barrel_01', 0.5, dz - 0.6, 1.0], ['Barrel_01', 1.3, dz - 0.5, 1.0], ['steel_frame_shelves_01', dw - 1.0, dz - 0.5, 2.0], ['portable_generator', dw - 0.7, 1.2, 0.9]];
    for (const [id, x, z, h] of decor) modelInstance(id).then(o => { const g = groundModel(o, h); g.position.x += x; g.position.z += z; levelGroup.add(g); }).catch(() => {}); }
  // player
  player.pos.set(level.spawn[0], 0, level.spawn[1]);
  player.vel.set(0, 0, 0);
  yaw = 0; pitch = 0; // face north (-z)

  // HUD
  $('levelName').textContent = level.name;
  $('hint').textContent = level.hint;
  $('gravBtn').classList.toggle('disabled', !level.laws.includes('gravity'));
  $('timeBtn').classList.toggle('disabled', !level.laws.includes('time'));
  $('timeBtn').classList.remove('timeActive');
  $('gravBtn').classList.remove('active');
  $('gravState').textContent = '↓';
  $('timeState').textContent = '▶';
  $('timeTint').style.opacity = 0;
}

// ---------- laws ----------
function cycleGravity() {
  if (!level.laws.includes('gravity') || mode !== 'play') return;
  if (energy < 25) { sfx.deny(); return; }
  energy -= 25; lawUses++;
  gravityMode = (gravityMode + 1) % 3;
  for (const b of boxes) b.vel.set(0, 0, 0);
  $('gravState').textContent = ['↓', '↑', '∅'][gravityMode];
  $('gravBtn').classList.toggle('active', gravityMode !== 0);
  sfx.law();
}
function toggleTime() {
  if (!level.laws.includes('time') || mode !== 'play') return;
  if (!timeFrozen && energy <= 2) { sfx.deny(); return; }
  timeFrozen = !timeFrozen;
  if (timeFrozen) lawUses++;
  $('timeState').textContent = timeFrozen ? '⏸' : '▶';
  $('timeBtn').classList.toggle('timeActive', timeFrozen);
  $('timeTint').style.opacity = timeFrozen ? 1 : 0;
  sfx.law();
}

// ---------- input ----------
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyG') cycleGravity();
  if (e.code === 'KeyT') toggleTime();
  if (e.code === 'KeyR' && mode === 'play') buildLevel(levelIdx);
});
addEventListener('keyup', e => keys[e.code] = false);
canvas.addEventListener('click', () => {
  ensureAudio();
  if (mode === 'play' && !isTouch && document.pointerLockElement !== canvas) canvas.requestPointerLock();
});
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas || mode !== 'play') return;
  yaw -= e.movementX * 0.0024;
  pitch = Math.max(-1.45, Math.min(1.45, pitch - e.movementY * 0.0024));
});
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('touch');
// joystick
const joy = $('joy'), knob = $('joyKnob');
let joyId = null;
joy.addEventListener('touchstart', e => { joyId = e.changedTouches[0].identifier; e.preventDefault(); }, { passive: false });
addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) {
      const r = joy.getBoundingClientRect();
      let dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy), max = r.width / 2;
      if (len > max) { dx *= max / len; dy *= max / len; }
      knob.style.left = (34 + dx) + 'px'; knob.style.top = (34 + dy) + 'px';
      joyVec = { x: dx / max, y: dy / max };
    } else if (t.identifier === lookId) {
      yaw -= (t.clientX - lookLast.x) * 0.005;
      pitch = Math.max(-1.45, Math.min(1.45, pitch - (t.clientY - lookLast.y) * 0.005));
      lookLast = { x: t.clientX, y: t.clientY };
    }
  }
}, { passive: false });
addEventListener('touchend', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) { joyId = null; joyVec = { x: 0, y: 0 }; knob.style.left = '34px'; knob.style.top = '34px'; }
    if (t.identifier === lookId) lookId = null;
  }
});
let lookId = null, lookLast = { x: 0, y: 0 };
canvas.addEventListener('touchstart', e => {
  ensureAudio();
  for (const t of e.changedTouches) {
    if (t.clientX > innerWidth * 0.35 && lookId === null) { lookId = t.identifier; lookLast = { x: t.clientX, y: t.clientY }; }
  }
}, { passive: true });
$('jumpBtn').addEventListener('touchstart', e => { e.preventDefault(); jumping = true; setTimeout(() => jumping = false, 120); }, { passive: false });
$('gravBtn').addEventListener('click', () => { ensureAudio(); cycleGravity(); });
$('timeBtn').addEventListener('click', () => { ensureAudio(); toggleTime(); });
$('restartBtn').addEventListener('click', () => buildLevel(levelIdx));
$('menuBtn').addEventListener('click', showMenu);

// ---------- menus ----------
function buildGrid() {
  const g = $('levelGrid'); g.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const b = document.createElement('button');
    b.className = 'lv' + (i + 1 > progress.unlocked ? ' locked' : '');
    const st = progress.stars[i] || 0;
    b.innerHTML = (i + 1) + '<span class="st">' + '★'.repeat(st) + '</span>';
    if (i + 1 <= progress.unlocked) b.addEventListener('click', () => startLevel(i));
    g.appendChild(b);
  });
}
function showMenu() {
  mode = 'menu';
  $('menu').classList.remove('hidden'); $('win').classList.add('hidden'); $('hud').classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  buildGrid();
}
function startLevel(i) {
  ensureAudio();
  buildLevel(i);
  mode = 'play';
  $('menu').classList.add('hidden'); $('win').classList.add('hidden'); $('hud').classList.remove('hidden');
}
function winLevel() {
  mode = 'win'; sfx.win();
  if (document.pointerLockElement) document.exitPointerLock();
  const three = lawUses <= level.parUses && elapsed <= level.par;
  const stars = three ? 3 : (elapsed <= level.par * 1.8 ? 2 : 1);
  progress.stars[levelIdx] = Math.max(progress.stars[levelIdx] || 0, stars);
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, levelIdx + 2));
  saveProgress();
  $('winStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  $('winStats').innerHTML = 'الوقت: ' + Math.round(elapsed) + ' ثانية · تبديل القوانين: ' + lawUses + (levelIdx + 1 >= LEVELS.length ? '<br><b>🎉 خلصت كل المراحل!</b>' : '');
  $('nextBtn').textContent = levelIdx + 1 >= LEVELS.length ? 'القائمة' : 'المرحلة التالية ←';
  $('win').classList.remove('hidden');
}
$('playBtn').addEventListener('click', () => startLevel(Math.min(progress.unlocked - 1, LEVELS.length - 1)));
$('levelsBtn').addEventListener('click', () => { $('levelGrid').classList.toggle('hidden'); $('helpBox').classList.add('hidden'); buildGrid(); });
$('helpBtn').addEventListener('click', () => { $('helpBox').classList.toggle('hidden'); $('levelGrid').classList.add('hidden'); });
$('nextBtn').addEventListener('click', () => { if (levelIdx + 1 >= LEVELS.length) showMenu(); else startLevel(levelIdx + 1); });
$('replayBtn').addEventListener('click', () => startLevel(levelIdx));
$('winMenuBtn').addEventListener('click', showMenu);

// ---------- game loop ----------
let composer = null;
if (!LOWQ) { composer = new EffectComposer(renderer); composer.setPixelRatio(renderer.getPixelRatio()); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.28, 0.5, 1.3)); composer.addPass(new OutputPass()); composer.setSize(innerWidth, innerHeight); }
const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (dust) { const p = dust.geometry.attributes.position, u = dust.userData, tt = performance.now() * 0.001; const vy = gravityMode === 0 ? -0.12 : gravityMode === 1 ? 0.12 : 0.0; const k = timeFrozen ? 0 : 1;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i) + Math.sin(tt * 0.3 + i) * 0.1 * dt * k, y = p.getY(i) + (vy + Math.sin(tt * 0.5 + i * 1.7) * 0.03) * dt * k, z = p.getZ(i) + Math.cos(tt * 0.25 + i * 0.7) * 0.1 * dt * k;
      if (y < 0) y += u.h; else if (y > u.h) y -= u.h; p.setXYZ(i, x, y, z); } p.needsUpdate = true;
    dust.material.color.setHex(timeFrozen ? 0xa8d4ff : 0xfff3d8); dust.material.opacity = timeFrozen ? 0.8 : 0.5; }
  if (mode === 'play') step(dt);
  if (composer) composer.render(); else renderer.render(scene, camera);
}
function step(dt) {
  elapsed += dt;
  // energy
  if (timeFrozen) { energy -= 15 * dt; if (energy <= 0) { energy = 0; toggleTime(); } }
  else energy = Math.min(maxEnergy, energy + 10 * dt);

  // platforms
  for (const pf of platforms) {
    pf.delta.set(0, 0, 0);
    if (!timeFrozen) {
      const len = pf.a.distanceTo(pf.b);
      pf.t += pf.dir * pf.speed * dt / len;
      if (pf.t > 1) { pf.t = 1; pf.dir = -1; } else if (pf.t < 0) { pf.t = 0; pf.dir = 1; }
      const np = pf.a.clone().lerp(pf.b, pf.t);
      pf.delta.copy(np).sub(pf.pos); pf.pos.copy(np);
      pf.mesh.position.copy(pf.pos);
    }
  }
  const platCols = platforms.map(pf => ({ min: [pf.pos.x - pf.size[0] / 2, pf.pos.y - pf.size[1] / 2, pf.pos.z - pf.size[2] / 2], max: [pf.pos.x + pf.size[0] / 2, pf.pos.y + pf.size[1] / 2, pf.pos.z + pf.size[2] / 2], plat: pf }));
  const doorCol = (!doorOpen || doorAnim < 1) ? [{ min: [doorX - 0.9, 0, -0.3], max: [doorX + 0.9, 2.8, 0.3] }] : [];

  // boxes
  const gAcc = gravityMode === 0 ? -14 : gravityMode === 1 ? 14 : 0;
  for (const b of boxes) {
    if (!timeFrozen) {
      b.vel.y += gAcc * dt;
      if (gravityMode !== 2) { b.vel.x *= Math.pow(0.02, dt); b.vel.z *= Math.pow(0.02, dt); }
      const cols = staticCols.concat(platCols, doorCol, boxes.filter(o => o !== b).map(o => aabbOf(o.pos, o.size)));
      moveBody(b, dt, cols);
      clampRoom(b, room, doorX, 1.8, 2.8, false);
    }
    b.mesh.position.set(b.pos.x, b.pos.y + 0.4, b.pos.z);
  }

  // player push (before move): check overlap of intended position
  const look = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  for (const b of boxes) {
    const bb = aabbOf(b.pos, b.size);
    const pb = aabbOf(player.pos, player.size);
    pb.min[0] -= 0.25; pb.max[0] += 0.25; pb.min[2] -= 0.25; pb.max[2] += 0.25;
    if (overlaps(pb, bb) && !timeFrozen) {
      const cd = pushCooldown.get(b) || 0;
      if (elapsed > cd) {
        pushCooldown.set(b, elapsed + 0.3);
        if (gravityMode === 2) { b.vel.copy(look).multiplyScalar(7); sfx.throw(); }
        else {
          const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
          b.vel.x += dir.x * 4; b.vel.z += dir.z * 4;
        }
      }
    }
  }

  // player move
  const speed = 6;
  let mx = 0, mz = 0;
  if (keys['KeyW']) mz -= 1; if (keys['KeyS']) mz += 1;
  if (keys['KeyA']) mx -= 1; if (keys['KeyD']) mx += 1;
  mx += joyVec.x; mz += joyVec.y;
  const mlen = Math.hypot(mx, mz);
  if (mlen > 1) { mx /= mlen; mz /= mlen; }
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  player.vel.x = (mx * cos - mz * sin) * speed;
  player.vel.z = (mx * -sin - mz * cos) * -speed;
  player.vel.y -= 20 * dt;
  const wantJump = keys['Space'] || jumping;
  const pCols = staticCols.concat(platCols, doorCol, boxes.map(b => aabbOf(b.pos, b.size)));
  const wasGrounded = player.pos.y <= 0.02 || nearGround(pCols);
  if (wantJump && wasGrounded) { player.vel.y = 8.5; sfx.jump(); jumping = false; }
  const res = moveBody(player, dt, pCols);
  // ride platform
  if (res.grounded && res.ground && res.ground.plat) player.pos.add(res.ground.plat.delta);
  clampRoom(player, room, doorX, 1.8, 2.8, doorAnim > 0.8);

  // camera
  camera.position.set(player.pos.x, player.pos.y + 1.55, player.pos.z);
  camera.rotation.set(0, 0, 0);
  camera.rotateY(yaw); camera.rotateX(pitch);

  // pads
  for (const pad of pads) {
    if (pad.pressed) continue;
    const z = { min: [pad.p[0] - pad.zone[0] / 2, pad.p[1] - pad.zone[1] / 2, pad.p[2] - pad.zone[2] / 2], max: [pad.p[0] + pad.zone[0] / 2, pad.p[1] + pad.zone[1] / 2, pad.p[2] + pad.zone[2] / 2] };
    let hit = overlaps(aabbOf(player.pos, player.size), z);
    if (!hit) for (const b of boxes) {
      const c = { min: [b.pos.x - 0.2, b.pos.y + 0.4 - 0.2, b.pos.z - 0.2], max: [b.pos.x + 0.2, b.pos.y + 0.6, b.pos.z + 0.2] };
      if (overlaps(c, z)) { hit = true; break; }
    }
    if (hit) {
      pad.pressed = true; pad.mesh.material = matPadOn; sfx.pad();
      if (pads.every(p => p.pressed) && !doorOpen) { doorOpen = true; exitGlow.visible = true; sfx.door(); }
    }
  }
  // door anim
  if (doorOpen && doorAnim < 1) {
    doorAnim = Math.min(1, doorAnim + dt);
    doorMesh.position.y = 1.4 + doorAnim * 2.8;
  }
  // win
  if (doorOpen && player.pos.z < -0.5) { winLevel(); return; }

  // HUD energy
  $('energyFill').style.width = (energy / maxEnergy * 100) + '%';
  $('energyTxt').textContent = Math.round(energy);
}
function nearGround(cols) {
  const feet = { min: [player.pos.x - 0.3, player.pos.y - 0.08, player.pos.z - 0.3], max: [player.pos.x + 0.3, player.pos.y + 0.05, player.pos.z + 0.3] };
  for (const c of cols) if (overlaps(feet, c)) return true;
  return false;
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
if (composer) composer.setSize(innerWidth, innerHeight);
});
renderer.setSize(innerWidth, innerHeight);
buildLevel(0);
showMenu();
tick();
