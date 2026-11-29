import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SEAT_H } from './office.js';

const MODEL_URL = { seed: 'models/seed-san.vrm', vrm1: 'models/vrm1-sample.vrm' };

// 內部骨架代號 -> VRM humanoid 名稱
const BONES = {
  hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head',
  lUA: 'leftUpperArm', lLA: 'leftLowerArm', lHand: 'leftHand',
  rUA: 'rightUpperArm', rLA: 'rightLowerArm', rHand: 'rightHand',
  lUL: 'leftUpperLeg', lLL: 'leftLowerLeg', lFoot: 'leftFoot',
  rUL: 'rightUpperLeg', rLL: 'rightLowerLeg', rFoot: 'rightFoot',
};
const KEYS = Object.keys(BONES);
const IDX = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const POSE_LEN = KEYS.length * 3 + 3;

// ---------- loading ----------
export function loadModels(onProgress) {
  const prog = { seed: [0, 1], vrm1: [0, 1] };
  const report = () => {
    const l = prog.seed[0] + prog.vrm1[0], t = prog.seed[1] + prog.vrm1[1];
    onProgress && onProgress(l, t);
  };
  const one = (key) => new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.register((p) => new VRMLoaderPlugin(p));
    loader.load(`${import.meta.env.BASE_URL}${MODEL_URL[key]}`, (gltf) => {
      prog[key][0] = prog[key][1]; report();
      resolve(prepareTemplate(gltf.userData.vrm, key));
    }, (e) => {
      // e.total 可能為 0（壓縮傳輸），用估計值
      prog[key] = [e.loaded, e.total || 4.7e6]; report();
    }, reject);
  });
  return Promise.all([one('seed'), one('vrm1')]).then(([seed, vrm1]) => ({ seed, vrm1 }));
}

// 隱藏的材質（Seed-san 的背包、手腕機械配件、發光元件）
const HIDE_MATS = {
  seed: ['backpack_metal', 'backpack_nm', 'backpack_plastic', 'armgear_plastic', 'robo_face', 'glass', 'green_emit', 'anim_logo', 'arm_mat', 'arm_plastic', 'wear_metal'],
  vrm1: [],
};
const HEAD_MESHES = { seed: ['head', 'hair'], vrm1: ['Face', 'Hair'] };

function prepareTemplate(vrm, key) {
  const scene = vrm.scene;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (o.name.startsWith('robo_arm')) o.visible = false; // 非人形骨架的機械臂，不隨動畫，故隱藏
    if (Array.isArray(o.material)) o.material = o.material[0]; // 關閉 MToon 描邊（省一倍 draw call）
    if (HIDE_MATS[key].includes(o.material && o.material.name)) o.visible = false; // 背包、機械配件
  });
  if (key === 'seed') {
    // 皮膚貼圖裡畫有青色手套指尖：把青色像素改為深炭灰
    scene.traverse((o) => {
      const m = o.isMesh && o.material;
      if (!m || m.name !== 'body_bake' || !m.map || m.map.userData.recolored) return;
      const old = m.map, img = old.image;
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        const r = a[i], gg = a[i + 1], b = a[i + 2];
        if (b > r + 25 && gg > r + 25 && Math.abs(gg - b) < 70) { a[i] = 30; a[i + 1] = 30; a[i + 2] = 34; }
      }
      g.putImageData(d, 0, 0);
      const t = new THREE.CanvasTexture(c);
      t.flipY = old.flipY; t.colorSpace = old.colorSpace; t.wrapS = old.wrapS; t.wrapT = old.wrapT; t.channel = old.channel; t.anisotropy = 4;
      t.userData.recolored = true;
      scene.traverse((q) => { if (q.isMesh && q.material && q.material.name === 'body_bake') { q.material.map = t; if (q.material.shadeMultiplyTexture === old) q.material.shadeMultiplyTexture = t; } });
    });
  }
  scene.updateMatrixWorld(true);
  const list = [];
  scene.traverse((o) => list.push(o));
  const idx = {};
  for (const k of KEYS) {
    const n = vrm.humanoid.getRawBoneNode(BONES[k]);
    idx[k] = list.indexOf(n);
    if (idx[k] < 0) throw new Error('missing bone ' + k);
  }
  const wp = (k) => list[idx[k]].getWorldPosition(new THREE.Vector3());
  const hipJoint = wp('lUL'), knee = wp('lLL'), ankle = wp('lFoot'), head = wp('head'), hips = wp('hips');
  const shin = knee.distanceTo(ankle);
  const s = (SEAT_H + 0.075) / (shin + ankle.y);
  const dy = (SEAT_H + 0.075) / s - hipJoint.y;

  const box = new THREE.Box3();
  for (const n of HEAD_MESHES[key]) {
    const m = scene.getObjectByName(n);
    if (m) box.union(new THREE.Box3().setFromObject(m));
  }
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());

  // blink morph binds
  const blinks = [];
  const ex = vrm.expressionManager && vrm.expressionManager.getExpression('blink');
  if (ex && ex._binds) {
    for (const b of ex._binds) {
      if (!b.primitives) continue;
      for (const prim of b.primitives) {
        const mi = list.indexOf(prim);
        if (mi >= 0) blinks.push({ mi, index: b.index, weight: b.weight ?? 1 });
      }
    }
  }
  const outfit = buildOutfit(scene, list, idx, wp);
  return {
    key, vrm, idx, s, dy, hipsY: hips.y, outfit, headY: head.y,
    headTop: box.max.y - head.y, headR: Math.min(size.x, size.z) / 2 * 0.98, headCZ: ctr.z - head.z,
    headCY: ctr.y - head.y, headFront: box.max.z - head.z, headX: ctr.x - head.x, headBottom: box.min.y - head.y,
    blinks,
  };
}


// ---------- 西裝配件幾何（領口、領帶、翻領）：沿身體表面取樣，掛在 chest 骨 ----------
function buildOutfit(scene, list, idx, wp) {
  const targets = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const mn = (o.material && o.material.name) || '';
    if (/hair/i.test(mn) || /hair/i.test(o.name)) return;
    if (/eye|brow|mouth|lash/i.test(mn)) return;
    targets.push(o);
  });
  const rc = new THREE.Raycaster();
  const hitAt = (ox, oy, oz, dx, dy, dz) => {
    rc.set(new THREE.Vector3(ox, oy, oz), new THREE.Vector3(dx, dy, dz)); rc.far = 5;
    const h = rc.intersectObjects(targets, false);
    return h.length ? h[0].point : null;
  };
  const N = wp('neck'), C = wp('chest'), Hp = wp('hips');
  const u = Math.max(0.6, Math.min(1.6, (N.y - Hp.y) / 0.5));
  const cx = N.x;
  const frontZ = (x, y) => { const p = hitAt(x, y, 2, 0, 0, -1); return p ? p.z : N.z + 0.06; };
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const subdiv = (a, b, c, d, out) => {
    if (d === 0) { out.push(a, b, c); return; }
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    subdiv(a, ab, ca, d - 1, out); subdiv(ab, b, bc, d - 1, out); subdiv(ca, bc, c, d - 1, out); subdiv(ab, bc, ca, d - 1, out);
  };
  const mk = (kind, tris, off, depth = 2) => {
    const pts = [];
    for (const t of tris) subdiv(t[0], t[1], t[2], depth, pts);
    const arr = new Float32Array(pts.length * 3);
    pts.forEach((q, i) => {
      const x = cx + q[0] * u, y = N.y + q[1] * u;
      arr[i * 3] = x - C.x; arr[i * 3 + 1] = y - C.y; arr[i * 3 + 2] = frontZ(x, y) + off * u - C.z;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.computeVertexNormals();
    return { kind, geo: g };
  };
  const P = (x, y) => [x, y];
  const S = [-1, 1];
  const parts = [];
  parts.push(mk('shirt', [[P(-0.078, 0.012), P(0.078, 0.012), P(0, -0.25)]], 0.004));
  for (const sg of S) {
    const A = P(sg * 0.078, 0.012), B = P(sg * 0.15, 0.0), Cc = P(sg * 0.08, -0.31), Pp = P(sg * 0.004, -0.255);
    parts.push(mk('lapel', [[A, B, Cc], [A, Cc, Pp]], 0.008));
  }
  parts.push(mk('tie', [
    [P(-0.017, 0.0), P(0.017, 0.0), P(0.013, -0.045)], [P(-0.017, 0.0), P(0.013, -0.045), P(-0.013, -0.045)],
    [P(-0.013, -0.045), P(0.013, -0.045), P(0.027, -0.205)], [P(-0.013, -0.045), P(0.027, -0.205), P(0, -0.235)], [P(-0.013, -0.045), P(0, -0.235), P(-0.027, -0.205)],
  ], 0.017, 1));
  // 領口環
  {
    const y = N.y + 0.012 * u;
    const f = hitAt(cx, y, 2, 0, 0, -1), b = hitAt(cx, y, -2, 0, 0, 1), sd = hitAt(cx + 1, y, N.z, -1, 0, 0);
    const zf = f ? f.z : N.z + 0.05, zb = b ? b.z : N.z - 0.05;
    const hw = sd ? Math.abs(sd.x - cx) : 0.05;
    const g = new THREE.CylinderGeometry(1.0, 1.08, 0.04 * u, 18, 1, true).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(cx - C.x, y + 0.004 - C.y, (zf + zb) / 2 - C.z), new THREE.Quaternion(),
      new THREE.Vector3(hw + 0.007, 1, (zf - zb) / 2 + 0.007)));
    g.deleteAttribute('uv');
    parts.push({ kind: 'ring', geo: g });
  }
  parts.forEach((p) => { if (p.geo.attributes.uv) p.geo.deleteAttribute('uv'); });
  return parts;
}

function outfitMesh(parts, cols) {
  const geos = [];
  for (const p of parts) {
    const c = cols[p.kind];
    if (c == null) continue;
    const g = p.geo.clone();
    const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geos.push(g);
  }
  const m = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }));
  m.frustumCulled = false;
  return m;
}

// ---------- accessories（僅保留低調的細框眼鏡與耳機）----------
function addAcc(group, type, tpl, color) {
  const R = tpl.headR, top = tpl.headTop, cy = tpl.headCY, cz = tpl.headCZ, fz = tpl.headFront;
  const geos = [];
  const add = (geo0, hex, x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => {
    const g = geo0.toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...s)));
    g.deleteAttribute('uv');
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geos.push(g);
  };
  const eyeY = tpl.headBottom + (top - tpl.headBottom) * 0.42;
  if (type === 'headset') {
    const blk = '#141414', gd = '#d9b04a';
    add(new THREE.TorusGeometry(R * 1.04, 0.012, 6, 20, Math.PI), blk, 0, cy, cz);
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), blk, sx * R * 1.06, cy - 0.005, cz, 0, 0, Math.PI / 2);
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.028, 0.028, 0.034, 12), gd, sx * R * 1.08, cy - 0.005, cz, 0, 0, Math.PI / 2);
    add(new THREE.TorusGeometry(0.07, 0.006, 5, 10, Math.PI * 0.8), blk, R * 1.0, cy - 0.04, cz + 0.02, Math.PI / 2, 0, 0.0);
    add(new THREE.SphereGeometry(0.014, 8, 6), blk, R * 0.9, cy - 0.065, fz - 0.01);
  } else if (type === 'glasses') {
    const rad = 0.034;
    for (const sx of [-1, 1]) {
      add(new THREE.TorusGeometry(rad, 0.0035, 5, 18), color, sx * 0.05, eyeY, fz + 0.004);
      add(new THREE.CylinderGeometry(0.0028, 0.0028, R * 1.7, 4), color, sx * R * 0.96, eyeY, fz - R * 0.85, Math.PI / 2, 0, 0);
    }
    add(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4), color, 0, eyeY + 0.008, fz + 0.004, 0, 0, Math.PI / 2);
  }
  if (!geos.length) return;
  const m = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.frustumCulled = false;
  group.add(m);
}

const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
// ---------- mug ----------
function makeMug() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.085, 12), lam('#1b1815'));
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0405, 0.0405, 0.008, 12), lam('#d9b04a')); rim.position.y = 0.038;
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.005, 12), lam('#4a2a16')); coffee.position.y = 0.04;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 10, Math.PI), lam('#1b1815')); handle.rotation.z = -Math.PI / 2; handle.position.x = 0.04;
  g.add(body, rim, coffee, handle);
  g.visible = false;
  return g;
}

// ---------- poses ----------
const mirror = (v) => [v[0], -v[1], -v[2]];
function put(a, key, v) { a[IDX[key] * 3] = v[0]; a[IDX[key] * 3 + 1] = v[1]; a[IDX[key] * 3 + 2] = v[2]; }
function putLR(a, key, v) { put(a, 'l' + key, v); put(a, 'r' + key, mirror(v)); }
function addTo(a, key, v) { const i = IDX[key] * 3; a[i] += v[0]; a[i + 1] += v[1]; a[i + 2] += v[2]; }
const sstep = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export const TUNE = {
  UA: [-0.62, 0, -1.22], LA: [0, -1.05, 0], HAND: [1.25, 0, 0],
};

function seated(a) {
  a.fill(0);
  putLR(a, 'UL', [-1.52, 0, 0.07]);
  putLR(a, 'LL', [1.45, 0, 0]);
  putLR(a, 'Foot', [0.12, 0, 0]);
  put(a, 'spine', [0.06, 0, 0]); put(a, 'chest', [0.05, 0, 0]); put(a, 'neck', [0.03, 0, 0]);
  putLR(a, 'UA', TUNE.UA); putLR(a, 'LA', TUNE.LA); putLR(a, 'Hand', TUNE.HAND);
}

const POSES = {
  work(a, t, ph) {
    seated(a);
    const k1 = Math.sin(t * 15 + ph), k2 = Math.sin(t * 13 + ph * 2 + 2);
    const look = Math.pow(Math.max(0, Math.sin(t * 0.45 + ph)), 3);
    addTo(a, 'head', [0.02 + look * 0.2 + Math.sin(t * 4.2 + ph) * 0.012, Math.sin(t * 0.3 + ph) * 0.06, 0]);
    addTo(a, 'neck', [look * 0.05, 0, 0]);
    addTo(a, 'spine', [Math.sin(t * 0.8 + ph) * 0.012, 0, 0]);
    addTo(a, 'lLA', [0, -0.05 * k1, 0]); addTo(a, 'rLA', [0, 0.05 * k2, 0]);
    addTo(a, 'lHand', [0, 0, 0.14 * k1]); addTo(a, 'rHand', [0, 0, -0.14 * k2]);
    addTo(a, 'lUA', [0.03 * k1, 0, 0]); addTo(a, 'rUA', [0.03 * k2, 0, 0]);
  },
  sched(a, t, ph) {
    seated(a);
    // 左手托下巴
    put(a, 'lUA', [-1.04, -0.41, -1.43]); put(a, 'lLA', [0, -2.1, 0]); put(a, 'lHand', [0.3, 0, 0.2]);
    const nod = Math.pow(Math.max(0, Math.sin(t * 0.55 + ph)), 10);
    const w = Math.sin(t * 7 + ph);
    addTo(a, 'head', [0.04 + nod * 0.16, 0.0, 0.1 + Math.sin(t * 0.4 + ph) * 0.03]);
    addTo(a, 'spine', [0.04, 0, 0]);
    addTo(a, 'rLA', [0, 0.06 * w, 0]); addTo(a, 'rHand', [0, 0, -0.12 * w]);
    addTo(a, 'rUA', [0.02 * w, 0, 0]);
  },
  coffee(a, t, ph) {
    seated(a);
    const sip = sstep(Math.sin(t * 0.9 + ph) * 1.6 + 0.2);
    put(a, 'lUA', [-0.34 - sip * 0.82, -0.12 - sip * 0.34, -1.51 - sip * 0.04]);
    put(a, 'lLA', [0, -1.81 - sip * 0.31, 0]);
    put(a, 'lHand', [0.5, 0, 0.1 - sip * 0.3]);
    addTo(a, 'head', [-0.06 * sip, 0.12, 0]);
    addTo(a, 'neck', [-0.05 * sip, 0, 0]);
    addTo(a, 'spine', [-0.03 * sip, 0, 0]);
    put(a, 'rUA', [-0.35, 0.3, 1.5]); put(a, 'rLA', [0, 0.55, 0]);
    a._sip = sip;
  },
  stretch(a, t, ph) {
    seated(a);
    // 沉穩的肩頸放鬆：手留在桌面，上身微微後仰、頭左右輕轉
    const p = 0.5 + 0.5 * Math.sin(t * 0.7 + ph);
    put(a, 'spine', [-0.03 - p * 0.03, 0, 0]); put(a, 'chest', [-0.03 - p * 0.03, 0, 0]);
    put(a, 'neck', [-0.02, Math.sin(t * 0.7 + ph) * 0.12, 0]); put(a, 'head', [-0.03 - p * 0.04, Math.sin(t * 0.7 + ph) * 0.22, Math.sin(t * 0.7 + ph) * 0.05]);
  },
  relax(a, t, ph) {
    seated(a);
    putLR(a, 'UA', [-0.35, -0.3, -1.5]); putLR(a, 'LA', [0, -0.55, 0]); putLR(a, 'Hand', [1.0, 0, 0]);
    put(a, 'spine', [-0.04, 0, 0]); put(a, 'chest', [-0.03, 0, 0]);
    put(a, 'head', [-0.02, Math.sin(t * 0.6 + ph) * 0.3, Math.sin(t * 0.37 + ph) * 0.04]);
    put(a, 'neck', [0.0, Math.sin(t * 0.6 + ph) * 0.12, 0]);
  },
};
const POSE_NAMES = Object.keys(POSES);

// ---------- instance ----------
const _E = new THREE.Euler(), _Qd = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

export function createCharacter(tpl, cfg, seat) {
  cfg = { ...cfg, flat: ['huku_bake', 'body_nm', 'Tops_01_CLOTH', 'Bottoms_01_CLOTH', 'Shoes_01_CLOTH'] };
  const clone = SkeletonUtils.clone(tpl.vrm.scene);
  const holder = new THREE.Group();
  holder.add(clone);
  clone.updateMatrixWorld(true);
  const nodes = [];
  clone.traverse((o) => nodes.push(o));

  // 材質：複製並重新染色（深色西裝、自然髮色）
  const tint = (names, hex, shadeMul = 0.72) => {
    clone.traverse((o) => {
      if (!o.isMesh || !o.material || !names.includes(o.material.name)) return;
      const m = o.material.clone();
      m.name = o.material.name;
      m.color.set(hex);
      if (cfg.flat && cfg.flat.includes(m.name)) {
        m.map = null; m.normalMap = null; m.shadeMultiplyTexture = null; m.emissiveMap = null;
        if (m.matcapFactor) m.matcapFactor.set(0, 0, 0);
        if (m.parametricRimColorFactor) m.parametricRimColorFactor.set(0, 0, 0);
        if (m.rimMultiplyTexture) m.rimMultiplyTexture = null;
      }
      if (m.shadeColorFactor) m.shadeColorFactor.set(hex).multiplyScalar(shadeMul);
      if (m.emissive) m.emissive.set(0x000000);
      o.material = m;
    });
  };
  if (tpl.key === 'seed') { tint(['hair'], cfg.hair, 0.8); tint(['huku_bake'], cfg.suit, 0.8); tint(['body_nm'], cfg.sleeve || cfg.suit, 0.8); }
  else { tint(['Hair_00_HAIR', 'HairBack_00_HAIR'], cfg.hair, 0.8); tint(['Tops_01_CLOTH'], cfg.suit, 0.8); tint(['Bottoms_01_CLOTH', 'Shoes_01_CLOTH'], cfg.bottom || cfg.suit, 0.8); }

  // 骨架資料
  const bones = KEYS.map((k) => {
    const node = nodes[tpl.idx[k]];
    const rwq = node.getWorldQuaternion(new THREE.Quaternion());
    return { node, rq: node.quaternion.clone(), rwq, rwqInv: rwq.clone().invert(), rpos: node.position.clone(), pinv: node.parent.matrixWorld.clone().invert() };
  });
  const hips = bones[IDX.hips];
  const seatWorld = new THREE.Vector3(0, tpl.dy, -0.05 / tpl.s);
  const seatLocal = _v.copy(seatWorld).applyMatrix4(hips.pinv).sub(_v2.set(0, 0, 0).applyMatrix4(hips.pinv)).clone();
  const wob = new THREE.Vector3();

  // 配件
  const headB = bones[IDX.head];
  const acc = new THREE.Group();
  acc.quaternion.copy(headB.rwqInv);
  headB.node.add(acc);
  if (cfg.acc) addAcc(acc, cfg.acc, tpl, cfg.accColor);

  // 襯衫領口、領帶、翻領（沿身體表面取樣，掛在 chest 骨）
  const chestB = bones[IDX.chest];
  const lighten = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString();
  const cols = { shirt: cfg.shirt || '#ece8df', ring: cfg.shirt || '#ece8df', collar: cfg.shirt || '#ece8df', lapel: lighten(cfg.suit, 0.06), tie: cfg.female ? null : cfg.tie };
  if (cfg.female) { cols.ring = cols.collar = cols.shirt; }
  const outfit = outfitMesh(tpl.outfit, cols);
  outfit.quaternion.copy(chestB.rwqInv);
  chestB.node.add(outfit);

  // blink
  const blinkMeshes = tpl.blinks.map((b) => ({ mesh: nodes[b.mi], index: b.index, weight: b.weight }));

  holder.position.copy(seat.pos);
  holder.rotation.y = seat.ry;
  holder.scale.setScalar(tpl.s);

  // 點擊用隱形膠囊
  const hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.85, 2, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.95, 0.12);
  hit.scale.setScalar(1 / tpl.s);
  holder.add(hit);

  const mug = makeMug();
  const ph = cfg.phase;
  const out = new Float32Array(POSE_LEN);
  const tmp = new Float32Array(POSE_LEN);
  const w = Object.fromEntries(POSE_NAMES.map((n) => [n, 0]));
  w.relax = 1;
  let status = 'idle';
  let nextBlink = 1 + Math.random() * 3, blinkT = -1;
  let sipAmt = 0;

  const ch = {
    id: seat.id, group: holder, hit, mug, seat, tpl,
    anchor: new THREE.Vector3(seat.pos.x, (tpl.headY + tpl.dy) * tpl.s + 0.34, seat.pos.z),
    setStatus(s) { status = s; },
    update(dt, t) {
      const tt = t + ph * 3.7;
      // 目標權重
      const tgt = { work: 0, sched: 0, coffee: 0, stretch: 0, relax: 0 };
      if (ch.force) tgt[ch.force] = 1;
      else if (status === 'working') tgt.work = 1;
      else if (status === 'scheduled') tgt.sched = 1;
      else { const c = Math.floor(tt / 9) % 3; tgt[['relax', 'coffee', 'stretch'][c]] = 1; }
      const k = 1 - Math.exp(-dt * 2.6);
      let sum = 0;
      for (const n of POSE_NAMES) { w[n] += (tgt[n] - w[n]) * k; sum += w[n]; }
      out.fill(0);
      sipAmt = 0;
      for (const n of POSE_NAMES) {
        const wn = w[n] / sum;
        if (wn < 0.002) continue;
        POSES[n](tmp, tt, ph);
        if (n === 'coffee') sipAmt = (tmp._sip || 0) * wn;
        for (let i = 0; i < POSE_LEN; i++) out[i] += tmp[i] * wn;
      }
      // 套用骨架
      for (let i = 1; i < KEYS.length; i++) apply(bones[i], out, i);
      apply(bones[0], out, 0);
      wob.set(out[KEYS.length * 3], out[KEYS.length * 3 + 1], out[KEYS.length * 3 + 2]);
      hips.node.position.copy(hips.rpos).add(seatLocal).add(wob);

      // 眨眼
      nextBlink -= dt;
      let bv = 0;
      if (nextBlink <= 0) { blinkT = 0; nextBlink = 2 + Math.random() * 4; }
      if (blinkT >= 0) { blinkT += dt; const p = blinkT / 0.16; bv = p >= 1 ? 0 : 1 - Math.abs(p * 2 - 1); if (p >= 1) blinkT = -1; }
      for (const b of blinkMeshes) if (b.mesh && b.mesh.morphTargetInfluences) b.mesh.morphTargetInfluences[b.index] = bv * b.weight;

      // 馬克杯
      const showMug = w.coffee / sum > 0.25;
      mug.visible = showMug;
      if (showMug) {
        holder.updateMatrixWorld(true);
        bones[IDX.lHand].node.getWorldPosition(mug.position);
        mug.position.y += 0.02;
        mug.rotation.set(0, seat.ry + 0.4, 0);
        mug.rotateX(-sipAmt * 0.5);
      }
    },
  };
  function apply(b, arr, i) {
    _E.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2], 'XYZ');
    _Qd.setFromEuler(_E);
    b.node.quaternion.copy(b.rq).multiply(b.rwqInv).multiply(_Qd).multiply(b.rwq);
  }
  ch.update(0.016, 0); // 初始姿勢
  return ch;
}
