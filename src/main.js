import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildOffice, ROOM } from './office.js';
import { loadModels, createCharacter } from './characters.js';
import { EMPLOYEES, STATUS, defaultState, parseStatus, formatUpdated, formatNext } from './data.js';
import { initUI } from './ui.js';

const $ = (id) => document.getElementById(id);

// 深色西裝（炭灰／黑／海軍藍）、自然髮色；seed = 男性外型（西裝＋領帶），vrm1 = 女性外型（西裝外套＋襯衫）
const CFG = {
  ceo: { model: 'seed', hair: '#14110f', suit: '#17181d', tie: '#d9b04a', acc: null },
  crypto: { model: 'seed', hair: '#1c1410', suit: '#2a2d34', tie: '#7a1f2a', acc: 'glasses', accColor: '#c9a14a' },
  stock: { model: 'vrm1', hair: '#1a120d', suit: '#1f2430', bottom: '#14161c', shirt: '#f2efe8', female: true, acc: 'glasses', accColor: '#222222' },
  'ig-post': { model: 'vrm1', hair: '#4a2010', suit: '#2c2c31', bottom: '#17171b', shirt: '#e9e3d8', female: true, acc: null },
  reels: { model: 'vrm1', hair: '#15110e', suit: '#1a1a1f', bottom: '#111114', shirt: '#f0ece4', female: true, acc: 'headset' },
  'ig-growth': { model: 'seed', hair: '#26180f', suit: '#1d2a44', tie: '#d9b04a', acc: null },
  threads: { model: 'vrm1', hair: '#221810', suit: '#33302d', bottom: '#1a1816', shirt: '#e6ddd0', female: true, acc: null },
  trend: { model: 'seed', hair: '#14110f', suit: '#24262c', tie: '#1d2a44', acc: null },
  indicator: { model: 'seed', hair: '#2a1a10', suit: '#1a2236', tie: '#8a2230', acc: 'glasses', accColor: '#2a2a2a' },
  discord: { model: 'seed', hair: '#1a120d', suit: '#202126', tie: '#d9b04a', acc: 'headset' },
};

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

async function boot() {
  if (!hasWebGL()) { $('loading').hidden = true; $('loading').style.display = 'none'; $('nogl').hidden = false; return; }

  const canvas = $('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.background = null; // 背景由 CSS 漸層提供（不增加 draw call）
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 90);

  scene.add(new THREE.HemisphereLight(0xfff1de, 0x4a3a2c, 2.3));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
  sun.position.set(5, 7, 6);
  scene.add(sun);

  const office = buildOffice();
  scene.add(office.group);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = 1.3;
  controls.minPolarAngle = 0.35;
  controls.screenSpacePanning = false;
  controls.rotateSpeed = 0.7;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  // ---------- overview framing ----------
  const PTS = [];
  for (const x of [ROOM.x0, ROOM.x1 + 0.1]) for (const y of [0, ROOM.h + 0.1]) for (const z of [ROOM.z0, ROOM.z1 + 0.1]) PTS.push(new THREE.Vector3(x, y, z));
  // 直式取景點：牆頂、後牆底、前方地板角（略內縮，允許裁掉平台最外緣的空地）
  const PTS_P = [];
  { const { x0, x1, z0, z1, h } = ROOM, zf = z1 - 1.3, xi = 0.5;
    for (const x of [x0, x1]) for (const z of [z0]) for (const y of [0, h + 0.1]) PTS_P.push(new THREE.Vector3(x, y, z));
    PTS_P.push(new THREE.Vector3(x0, h + 0.1, zf), new THREE.Vector3(x0, 0, zf), new THREE.Vector3(x1 - xi, 0, zf), new THREE.Vector3(x1, 0, z0 + 3)); }
  const tmpCam = new THREE.PerspectiveCamera(36, 1, 0.1, 90);
  // 版面模式：desktop（原本取景）／portrait（直式手機）／landscape（橫式手機，高度很矮）
  function layoutMode(w, h) {
    if (h <= 520 && w > h) return 'landscape';
    if (w / h < 0.9) return 'portrait';
    return 'desktop';
  }
  // 各模式的取景參數：yaw/pitch、可用的 NDC 取景框（避開標題列與底部按鈕）
  const FRAME = {
    portrait: { yaw: 0.07, pitch: 1.0, XL: 0.98, YT: 0.70, YB: -0.72 },
    landscape: { yaw: 0.74, pitch: 0.6, XL: 0.97, YT: 0.80, YB: -0.97 },
  };
  function overviewPose(aspect, mode = 'desktop') {
    const fr = FRAME[mode];
    const yaw = fr ? fr.yaw : 0.74, pitch = fr ? fr.pitch : 0.55;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const target = new THREE.Vector3(-0.2, 0.9, 0.0);
    tmpCam.aspect = aspect; tmpCam.fov = camera.fov; tmpCam.updateProjectionMatrix();
    const place = (d, tg) => {
      tmpCam.position.copy(tg).addScaledVector(dir, d);
      tmpCam.lookAt(tg); tmpCam.updateMatrixWorld(); tmpCam.matrixWorldInverse.copy(tmpCam.matrixWorld).invert();
    };
    if (fr) {
      // 讓取景點的包圍盒剛好填滿取景框，並置中
      const { XL, YT, YB } = fr;
      const right = new THREE.Vector3(), up = new THREE.Vector3();
      const ext = () => {
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        for (const p of PTS_P) { const n = p.clone().project(tmpCam); x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
        return { x0, x1, y0, y1 };
      };
      let lo = 4, hi = 60, best = null;
      for (let i = 0; i < 26; i++) {
        const d = (lo + hi) / 2;
        const tg = target.clone();
        for (let k = 0; k < 3; k++) {
          place(d, tg);
          const e = ext(), cx = (e.x0 + e.x1) / 2, cy = (e.y0 + e.y1) / 2 - (YT + YB) / 2;
          const hh = d * Math.tan(THREE.MathUtils.degToRad(tmpCam.fov / 2));
          right.setFromMatrixColumn(tmpCam.matrixWorld, 0); up.setFromMatrixColumn(tmpCam.matrixWorld, 1);
          tg.addScaledVector(right, cx * hh * aspect).addScaledVector(up, cy * hh);
        }
        place(d, tg);
        const e = ext();
        const ok = (e.x1 - e.x0) / 2 <= XL && (e.y1 - e.y0) / 2 <= (YT - YB) / 2;
        if (ok) { hi = d; best = { d, tg: tg.clone() }; } else lo = d;
      }
      if (best) return { pos: best.tg.clone().addScaledVector(dir, best.d), target: best.tg, dist: best.d };
    }
    let lo = 4, hi = 60;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      place(d, target);
      let ok = true;
      for (const p of PTS) {
        const n = p.clone().project(tmpCam);
        if (Math.abs(n.x) > 0.8 || n.y > 0.72 || n.y < -0.78) { ok = false; break; }
      }
      if (ok) hi = d; else lo = d;
    }
    return { pos: target.clone().addScaledVector(dir, hi), target, dist: hi };
  }

  let overview = overviewPose(1);
  let curMode = 'desktop';
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const mode = layoutMode(w, h);
    if (mode !== curMode) { curMode = mode; userMoved = false; }
    document.body.dataset.layout = mode;
    overview = overviewPose(camera.aspect, mode);
    controls.maxDistance = overview.dist * 1.25;
    controls.minDistance = 1.8;
    if (state.selected >= 0) { const p = closeupPose(state.selected); camera.position.copy(p.pos); controls.target.copy(p.target); fly = null; controls.enabled = true; }
    else if (!userMoved) { camera.position.copy(overview.pos); controls.target.copy(overview.target); }
  }
  let userMoved = false;
  const state = { selected: -1 };

  // ---------- characters ----------
  const lt = $('loadText'), lb = $('loadBar');
  let models;
  try {
    models = await loadModels((l, t) => {
      const p = Math.min(1, l / t);
      lb.style.width = (p * 100).toFixed(0) + '%';
      lt.textContent = `載入角色 ${(l / 1048576).toFixed(1)} / ${(t / 1048576).toFixed(1)} MB（${(p * 100).toFixed(0)}%）`;
    });
  } catch (e) {
    console.error(e);
    lt.textContent = '角色載入失敗，請重新整理頁面';
    return;
  }
  const chars = EMPLOYEES.map((emp, i) => {
    const cfg = { ...CFG[emp.id], phase: i * 1.7 + 0.5 };
    const ch = createCharacter(models[cfg.model], cfg, office.seats[i]);
    scene.add(ch.group, ch.mug);
    return ch;
  });
  const hitMeshes = chars.map((c) => c.hit);

  // ---------- UI ----------
  let data = defaultState();
  const ui = initUI({
    chars, onSelect: (i) => select(i), onClose: () => deselect(),
  });

  function applyData() {
    EMPLOYEES.forEach((e, i) => { chars[i].setStatus(data.map[e.id].status); });
    ui.setData(data);
  }
  async function fetchStatus() {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}status.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const parsed = parseStatus(await r.json());
      if (parsed.failed) throw new Error('invalid');
      data = parsed;
    } catch (e) {
      if (data.updatedAt === null && data.failed !== false) data = defaultState();
      data = { ...data, fetchFailed: true };
      applyData();
      return;
    }
    applyData();
  }
  applyData();
  fetchStatus();
  setInterval(fetchStatus, 60000);

  // ---------- fly ----------
  let fly = null;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function flyTo(pos, target, dur = 0.9) {
    fly = { t0: performance.now(), dur: dur * 1000, p0: camera.position.clone(), t0v: controls.target.clone(), p1: pos.clone(), t1: target.clone() };
    controls.enabled = false;
  }
  function closeupPose(i) {
    const s = office.seats[i];
    const f = new THREE.Vector3(Math.sin(s.ry), 0, Math.cos(s.ry));
    const side = new THREE.Vector3(Math.cos(s.ry), 0, -Math.sin(s.ry));
    const target = s.pos.clone().addScaledVector(f, 0.05).setY(1.0);
    const sd = s.pos.z + side.z * -1.5 > ROOM.z1 - 0.5 ? 1.5 : -1.5;
    const pos = s.pos.clone().addScaledVector(f, 1.9).addScaledVector(side, sd).setY(2.1);
    pos.x = Math.min(ROOM.x1 - 0.3, Math.max(ROOM.x0 + 0.4, pos.x)); pos.z = Math.min(ROOM.z1 - 0.3, Math.max(ROOM.z0 + 0.4, pos.z));
    // 讓角色避開資訊卡
    tmpCam.aspect = camera.aspect; tmpCam.position.copy(pos); tmpCam.lookAt(target); tmpCam.updateMatrixWorld();
    const d = pos.distanceTo(target);
    const visH = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    const shift = new THREE.Vector3();
    if (curMode === 'landscape') shift.add(new THREE.Vector3(1, 0, 0).applyQuaternion(tmpCam.quaternion).multiplyScalar(visW * Math.min(0.26, (Math.min(window.innerWidth * 0.42, 360) / window.innerWidth) / 2)));
    else if (window.innerWidth >= 760) shift.add(new THREE.Vector3(1, 0, 0).applyQuaternion(tmpCam.quaternion).multiplyScalar(visW * 0.17));
    else shift.add(new THREE.Vector3(0, 1, 0).applyQuaternion(tmpCam.quaternion).multiplyScalar(-visH * 0.2));
    return { pos: pos.add(shift), target: target.add(shift) };
  }
  function select(i) {
    state.selected = i;
    const p = closeupPose(i);
    flyTo(p.pos, p.target);
    ui.openCard(i, data);
    document.body.classList.add('has-card');
  }
  function deselect() {
    state.selected = -1;
    userMoved = false;
    flyTo(overview.pos, overview.target);
    ui.closeCard();
    document.body.classList.remove('has-card');
  }

  // ---------- tap vs drag ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
    down = null;
    if (moved > 8 || dt > 600) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(hitMeshes, false);
    if (hits.length) select(hitMeshes.indexOf(hits[0].object));
  });
  controls.addEventListener('start', () => { userMoved = true; });

  // ---------- loop ----------
  let last = performance.now();
  const minT = new THREE.Vector3(-3.0, -0.5, -3.5), maxT = new THREE.Vector3(3.0, 2.2, 3.5);
  const v = new THREE.Vector3(), before = new THREE.Vector3();
  let raf = 0, time = 0, firstFrame = true;
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min((now - last) / 1000, 0.05); last = now;
    time += dt;
    if (fly) {
      const k = Math.min(1, (performance.now() - fly.t0) / fly.dur), e = ease(k);
      camera.position.lerpVectors(fly.p0, fly.p1, e);
      controls.target.lerpVectors(fly.t0v, fly.t1, e);
      if (k >= 1) { fly = null; controls.enabled = true; }
    }
    controls.update();
    if (!fly) {
      before.copy(controls.target);
      controls.target.clamp(minT, maxT);
      camera.position.add(v.copy(controls.target).sub(before));
    }
    camera.position.y = Math.max(camera.position.y, 0.5);
    for (const c of chars) c.update(dt, time);
    renderer.render(scene, camera);
    ui.updateLabels(camera, canvas, state.selected);
    if (firstFrame) { firstFrame = false; $('loading').classList.add('done'); setTimeout(() => ($('loading').style.display = 'none'), 800); }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); frame(); }
  });
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => { setTimeout(resize, 120); setTimeout(resize, 450); });
  resize();
  camera.position.copy(overview.pos); controls.target.copy(overview.target); controls.update();
  frame();

  window.__office = { THREE, scene, camera, controls, chars, select, deselect, renderer, office };
}

boot();
