import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildOffice, ROOM } from './office.js';
import { loadModels, createCharacter } from './characters.js';
import { EMPLOYEES, STATUS, defaultState, parseStatus, formatUpdated, formatNext } from './data.js';
import { initUI } from './ui.js';

const $ = (id) => document.getElementById(id);

const CFG = {
  ceo: { model: 'vrm1', hair: '#9a86d9', cloth: '#34323f', bottom: '#34323f', acc: 'crown', accColor: '#D4AF37' },
  crypto: { model: 'seed', hair: '#7fd8ff', cloth: '#ffe6a0', acc: 'glasses', accColor: '#D4AF37' },
  stock: { model: 'vrm1', hair: '#ff9fb8', cloth: '#bfe3ff', bottom: '#7f8fb8', acc: 'glasses-sq', accColor: '#2b2b33' },
  'ig-post': { model: 'seed', hair: '#ffb3d9', cloth: '#ffd1e8', acc: 'bow', accColor: '#ff5c8a' },
  reels: { model: 'vrm1', hair: '#8fe8c5', cloth: '#c8b6ff', bottom: '#6a5acd', acc: 'headset', accColor: '#ff7eb6' },
  'ig-growth': { model: 'seed', hair: '#ffcf8a', cloth: '#9be7c4', acc: 'cap', accColor: '#ff8a5c' },
  threads: { model: 'vrm1', hair: '#e8d5ff', cloth: '#ffd6a5', bottom: '#8a6a5a', acc: 'cat', accColor: '#f6a6c8' },
  trend: { model: 'seed', hair: '#ffa6a6', cloth: '#cfe8ff', acc: 'flower', accColor: '#ffffff' },
  indicator: { model: 'vrm1', hair: '#9ab8ff', cloth: '#d8f5c0', bottom: '#556b8d', acc: 'glasses', accColor: '#5a7bd8' },
  discord: { model: 'seed', hair: '#b9a6ff', cloth: '#ffb9a6', acc: 'bunny', accColor: '#ffffff' },
};

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

async function boot() {
  if (!hasWebGL()) { $('loading').hidden = true; $('loading').style.display = 'none'; $('nogl').hidden = false; return; }

  const canvas = $('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0xffe9d6);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffe9d6);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9c0, 1.5));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.9);
  sun.position.set(4, 8, 5);
  scene.add(sun);

  const office = buildOffice();
  scene.add(office.group);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = 1.38;
  controls.minPolarAngle = 0.15;
  controls.screenSpacePanning = false;
  controls.rotateSpeed = 0.7;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  // ---------- overview framing ----------
  const PTS = [];
  for (const x of [-2.25, 2.25]) for (const y of [0, 1.9]) for (const z of [-3.8, 3.8]) PTS.push(new THREE.Vector3(x, y, z));
  const tmpCam = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
  function overviewPose(aspect) {
    const portrait = aspect < 0.9;
    const yaw = portrait ? 0.22 : 0.5, pitch = portrait ? 1.1 : 0.72;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const target = new THREE.Vector3(0, 0.5, portrait ? 0.2 : 0.0);
    tmpCam.aspect = aspect; tmpCam.fov = camera.fov; tmpCam.updateProjectionMatrix();
    let lo = 4, hi = 40;
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      tmpCam.position.copy(target).addScaledVector(dir, d);
      tmpCam.lookAt(target); tmpCam.updateMatrixWorld(); tmpCam.matrixWorldInverse.copy(tmpCam.matrixWorld).invert();
      let ok = true;
      for (const p of PTS) {
        const n = p.clone().project(tmpCam);
        if (Math.abs(n.x) > 0.96 || n.y > (portrait ? 0.8 : 0.78) || n.y < -0.9) { ok = false; break; }
      }
      if (ok) hi = d; else lo = d;
    }
    const d = hi * 1.0;
    return { pos: target.clone().addScaledVector(dir, d), target, dist: d };
  }

  let overview = overviewPose(1);
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    overview = overviewPose(camera.aspect);
    controls.maxDistance = overview.dist * 1.2;
    controls.minDistance = 2.0;
    if (!state.selected && !userMoved) { camera.position.copy(overview.pos); controls.target.copy(overview.target); }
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
    let sd = -1.7;
    if (Math.abs(s.pos.z + side.z * sd) > 3.9) sd = -sd; // 避免相機跑到牆外
    const pos = s.pos.clone().addScaledVector(f, 1.9).addScaledVector(side, sd).setY(1.9);
    // 讓角色避開資訊卡
    tmpCam.aspect = camera.aspect; tmpCam.position.copy(pos); tmpCam.lookAt(target); tmpCam.updateMatrixWorld();
    const d = pos.distanceTo(target);
    const visH = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visW = visH * camera.aspect;
    const shift = new THREE.Vector3();
    if (window.innerWidth >= 760) shift.add(new THREE.Vector3(1, 0, 0).applyQuaternion(tmpCam.quaternion).multiplyScalar(visW * 0.17));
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
  const minT = new THREE.Vector3(-3.4, -1.0, -4.0), maxT = new THREE.Vector3(3.4, 2.2, 4.0);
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
    camera.position.y = Math.max(camera.position.y, 0.4);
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
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  resize();
  camera.position.copy(overview.pos); controls.target.copy(overview.target); controls.update();
  frame();

  window.__office = { THREE, scene, camera, controls, chars, select, deselect, renderer, office };
}

boot();
