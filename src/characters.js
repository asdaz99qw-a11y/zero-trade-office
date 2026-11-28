import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VRMLoaderPlugin } from '@pixiv/three-vrm';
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

const HEAD_MESHES = { seed: ['head', 'hair'], vrm1: ['Face', 'Hair'] };

function prepareTemplate(vrm, key) {
  const scene = vrm.scene;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (o.name.startsWith('robo_arm')) o.visible = false; // 非人形骨架的機械臂，不隨動畫，故隱藏
    if (Array.isArray(o.material)) o.material = o.material[0]; // 關閉 MToon 描邊（省一倍 draw call）
  });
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
  return {
    key, vrm, idx, s, dy, hipsY: hips.y, headY: head.y,
    headTop: box.max.y - head.y, headR: Math.min(size.x, size.z) / 2 * 0.98, headCZ: ctr.z - head.z,
    headCY: ctr.y - head.y, headFront: box.max.z - head.z, headX: ctr.x - head.x, headBottom: box.min.y - head.y,
    blinks,
  };
}

// ---------- accessories ----------
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
function addAcc(group, type, tpl, color) {
  const R = tpl.headR, top = tpl.headTop, cy = tpl.headCY, cz = tpl.headCZ, fz = tpl.headFront;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(...s); group.add(m); return m;
  };
  const eyeY = tpl.headBottom + (top - tpl.headBottom) * 0.42;
  switch (type) {
    case 'headset': {
      const m = lam('#2b2b33'), c = lam(color);
      add(new THREE.TorusGeometry(R * 1.04, 0.012, 6, 20, Math.PI), m, 0, cy, cz);
      for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), c, sx * R * 1.06, cy - 0.005, cz, 0, 0, Math.PI / 2);
      add(new THREE.TorusGeometry(0.07, 0.006, 5, 10, Math.PI * 0.8), m, R * 1.0, cy - 0.04, cz + 0.02, Math.PI / 2, 0, 0.0);
      add(new THREE.SphereGeometry(0.014, 8, 6), c, R * 0.9, cy - 0.065, fz - 0.01);
      break;
    }
    case 'glasses': case 'glasses-sq': {
      const m = lam(color), rad = 0.036;
      for (const sx of [-1, 1]) {
        if (type === 'glasses') add(new THREE.TorusGeometry(rad, 0.005, 6, 18), m, sx * 0.05, eyeY, fz + 0.004);
        else add(new THREE.TorusGeometry(rad * 0.95, 0.005, 4, 4), m, sx * 0.05, eyeY, fz + 0.004, 0, 0, Math.PI / 4, [1.1, 0.8, 1]);
        add(new THREE.CylinderGeometry(0.004, 0.004, R * 1.7, 4), m, sx * R * 0.96, eyeY, fz - R * 0.85 + 0.0, Math.PI / 2, 0, 0);
      }
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 4), m, 0, eyeY + 0.008, fz + 0.004, 0, 0, Math.PI / 2);
      break;
    }
    case 'cap': {
      const m = lam(color), r = R * 1.12;
      add(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, top - r * 0.92 + 0.012, cz, 0, 0, 0, [1, 0.92, 1.06]);
      add(new THREE.SphereGeometry(1, 14, 6), lam('#ffffff'), 0, top - r * 0.92 + 0.02, fz + 0.03, 0, 0, 0, [R * 0.78, 0.014, R * 0.62]);
      add(new THREE.SphereGeometry(0.016, 8, 6), lam('#D4AF37'), 0, top + 0.004, cz);
      break;
    }
    case 'cat': {
      const m = lam(color), inner = lam('#ffd0e0');
      add(new THREE.TorusGeometry(R * 1.04, 0.012, 6, 20, Math.PI), lam('#ffffff'), 0, cy, cz);
      for (const sx of [-1, 1]) {
        add(new THREE.ConeGeometry(0.05, 0.1, 4), m, sx * R * 0.62, top + 0.015, cz, 0, Math.PI / 4, sx * -0.28);
        add(new THREE.ConeGeometry(0.03, 0.07, 4), inner, sx * R * 0.62, top + 0.005, cz + 0.014, 0, Math.PI / 4, sx * -0.28);
      }
      break;
    }
    case 'bunny': {
      const m = lam(color), inner = lam('#ffc4d6');
      add(new THREE.TorusGeometry(R * 1.04, 0.012, 6, 20, Math.PI), lam('#ffffff'), 0, cy, cz);
      for (const sx of [-1, 1]) {
        add(new THREE.CapsuleGeometry(0.03, 0.15, 4, 8), m, sx * R * 0.5, top + 0.1, cz, 0, 0, sx * -0.25);
        add(new THREE.CapsuleGeometry(0.016, 0.1, 4, 8), inner, sx * R * 0.5, top + 0.1, cz + 0.02, 0, 0, sx * -0.25);
      }
      break;
    }
    case 'bow': {
      const m = lam(color);
      for (const sx of [-1, 1]) add(new THREE.ConeGeometry(0.045, 0.09, 8), m, sx * R * 0.55 + sx * 0.04, top - 0.03, cz + R * 0.35, 0, 0, sx * -Math.PI / 2 * 1.0);
      add(new THREE.SphereGeometry(0.02, 8, 6), lam('#D4AF37'), R * 0.55, top - 0.03, cz + R * 0.35);
      break;
    }
    case 'flower': {
      const m = lam(color);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(new THREE.SphereGeometry(0.022, 8, 6), m, R * 0.75 + Math.cos(a) * 0.03, top - 0.06 + Math.sin(a) * 0.03, fz - 0.06); }
      add(new THREE.SphereGeometry(0.018, 8, 6), lam('#ffe14d'), R * 0.75, top - 0.06, fz - 0.05);
      break;
    }
    case 'crown': {
      const m = lam('#D4AF37');
      add(new THREE.CylinderGeometry(R * 0.55, R * 0.6, 0.035, 12, 1, true), m, 0, top - 0.005, cz + 0.01).material.side = THREE.DoubleSide;
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(new THREE.ConeGeometry(0.014, 0.04, 6), m, Math.cos(a) * R * 0.55, top + 0.03, cz + 0.01 + Math.sin(a) * R * 0.55); }
      add(new THREE.SphereGeometry(0.012, 8, 6), lam('#ff5c8a'), 0, top + 0.01, cz + R * 0.58);
      break;
    }
  }
}

// ---------- mug ----------
function makeMug() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.085, 12), lam('#ffffff'));
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.005, 12), lam('#6b3f22')); coffee.position.y = 0.04;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 10, Math.PI), lam('#ffffff')); handle.rotation.z = -Math.PI / 2; handle.position.x = 0.04;
  g.add(body, coffee, handle);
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
    const p = 0.5 + 0.5 * Math.sin(t * 0.8 + ph);
    putLR(a, 'UA', [0.0, 0, -0.0]);
    putLR(a, 'UA', [0.1, 0, 1.15 + p * 0.35]);
    putLR(a, 'LA', [0, 0, 0]);
    putLR(a, 'Hand', [0, 0, 0]);
    put(a, 'spine', [-0.1 - p * 0.08, 0, 0]); put(a, 'chest', [-0.12 - p * 0.1, 0, 0]);
    put(a, 'neck', [-0.1, 0, 0]); put(a, 'head', [-0.15 - p * 0.1, 0, 0]);
  },
  relax(a, t, ph) {
    seated(a);
    putLR(a, 'UA', [-0.35, -0.3, -1.5]); putLR(a, 'LA', [0, -0.55, 0]); putLR(a, 'Hand', [1.0, 0, 0]);
    put(a, 'spine', [-0.1, 0, 0]); put(a, 'chest', [-0.06, 0, 0]);
    put(a, 'head', [-0.02, Math.sin(t * 0.6 + ph) * 0.5, Math.sin(t * 0.37 + ph) * 0.06]);
    put(a, 'neck', [0.0, Math.sin(t * 0.6 + ph) * 0.2, 0]);
  },
};
const POSE_NAMES = Object.keys(POSES);

// ---------- instance ----------
const _E = new THREE.Euler(), _Qd = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

export function createCharacter(tpl, cfg, seat) {
  const clone = SkeletonUtils.clone(tpl.vrm.scene);
  const holder = new THREE.Group();
  holder.add(clone);
  clone.updateMatrixWorld(true);
  const nodes = [];
  clone.traverse((o) => nodes.push(o));

  // 材質：複製並染色
  const tint = (names, hex, shadeMul = 0.72) => {
    clone.traverse((o) => {
      if (!o.isMesh || !o.material || !names.includes(o.material.name)) return;
      const m = o.material.clone();
      m.name = o.material.name;
      m.color.set(hex);
      if (m.shadeColorFactor) m.shadeColorFactor.set(hex).multiplyScalar(shadeMul);
      o.material = m;
    });
  };
  if (tpl.key === 'seed') { tint(['hair'], cfg.hair); tint(['huku_bake'], cfg.cloth); }
  else { tint(['Hair_00_HAIR', 'HairBack_00_HAIR'], cfg.hair); tint(['Tops_01_CLOTH'], cfg.cloth); tint(['Bottoms_01_CLOTH'], cfg.bottom || cfg.cloth, 0.7); }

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
  addAcc(acc, cfg.acc, tpl, cfg.accColor);
  if (cfg.acc2) addAcc(acc, cfg.acc2, tpl, cfg.accColor2);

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
