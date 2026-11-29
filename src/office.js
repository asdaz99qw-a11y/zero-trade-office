import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EMPLOYEES } from './data.js';
import {
  floorTex, rugTex, haloLinearTex, haloRadialTex, blobTex, wallTex, WALL_CELLS, cellUV,
  skylineTex, atlasTex, atlasCellUV,
} from './textures.js';

export const ROOM = { x0: -3.4, x1: 2.8, z0: -4.4, z1: 4.2, h: 3.2 };
export const SEAT_H = 0.46;
const DESK_TOP = 0.75;
const GOLD = '#d9b04a';

// ---------- helpers ----------
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, ord = 'XYZ') =>
  new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, ord)), _s.set(sx, sy, sz));

// 依材質收集靜態幾何，最後合併成一個 draw call
class Coll {
  constructor({ color = true, uv = false } = {}) { this.color = color; this.uv = uv; this.list = []; this.base = null; }
  g(geo0, hex, m) {
    const geo = geo0.index ? geo0.toNonIndexed() : geo0.clone();
    const mm = this.base ? this.base.clone().multiply(m) : m;
    geo.applyMatrix4(mm);
    if (!this.uv) geo.deleteAttribute('uv');
    if (this.color) {
      const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    this.list.push(geo);
    return geo;
  }
  box(hex, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) { return this.g(new THREE.BoxGeometry(w, h, d), hex, M(x, y, z, rx, ry, rz)); }
  cyl(hex, rt, rb, h, x, y, z, seg = 12, rx = 0, ry = 0, rz = 0) { return this.g(new THREE.CylinderGeometry(rt, rb, h, seg), hex, M(x, y, z, rx, ry, rz)); }
  ball(hex, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) { return this.g(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 3)), hex, M(x, y, z, 0, 0, 0, sx, sy, sz)); }
  ico(hex, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) { return this.g(new THREE.IcosahedronGeometry(1, 0), hex, M(x, y, z, rx, ry, rz, sx, sy, sz)); }
  cone(hex, r, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 5) { return this.g(new THREE.ConeGeometry(r, h, seg), hex, M(x, y, z, rx, ry, rz)); }
  merged() { const m = mergeGeometries(this.list, false); this.list.forEach((g) => g.dispose()); return m; }
}

function stripGeo(p0, p1, dir, width, intensity = 1) {
  // p0-p1 為最亮的邊，往 dir 方向淡出
  const a = p0, b = p1, c = p1.clone().addScaledVector(dir, width), d = p0.clone().addScaledVector(dir, width);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, d].flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(12).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return { geo: g, intensity };
}
function planeUV(geo, uv) { // 把 PlaneGeometry 的 uv 重新對應到圖集區塊
  const a = geo.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, uv.u0 + a.getX(i) * (uv.u1 - uv.u0), uv.v0 + a.getY(i) * (uv.v1 - uv.v0));
  return geo;
}

// ---------- chair（共用幾何，之後以 InstancedMesh 重複）----------
function chairGeometry() {
  const c = new Coll();
  const leather = '#16120f', trim = GOLD, dark = '#0d0c0b';
  c.cyl('#1a1612', 0.03, 0.03, 0.3, 0, 0.2, 0, 8);
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 2 / 5 + 0.3;
    c.box('#2a2218', 0.3, 0.03, 0.05, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, -a);
    c.ball(dark, 0.032, Math.cos(a) * 0.29, 0.035, Math.sin(a) * 0.29, 1, 1, 1, 6);
    c.ball(trim, 0.02, Math.cos(a) * 0.29, 0.06, Math.sin(a) * 0.29, 1, 1, 1, 6);
  }
  c.box(leather, 0.52, 0.09, 0.5, 0, SEAT_H - 0.045, -0.02);
  c.box(trim, 0.52, 0.012, 0.014, 0, SEAT_H - 0.012, 0.235);
  c.box(trim, 0.014, 0.012, 0.5, 0.26, SEAT_H - 0.012, -0.02);
  c.box(trim, 0.014, 0.012, 0.5, -0.26, SEAT_H - 0.012, -0.02);
  c.box('#2a2218', 0.05, 0.22, 0.05, 0, SEAT_H + 0.07, -0.27, 0, -0.15);
  c.box(leather, 0.5, 0.6, 0.075, 0, SEAT_H + 0.4, -0.33, 0, -0.1);
  c.box(trim, 0.5, 0.016, 0.082, 0, SEAT_H + 0.705, -0.355, 0, -0.1);
  c.box(trim, 0.012, 0.56, 0.082, 0.245, SEAT_H + 0.4, -0.33, 0, -0.1);
  c.box(trim, 0.012, 0.56, 0.082, -0.245, SEAT_H + 0.4, -0.33, 0, -0.1);
  return c.merged();
}

function monitorGeometry() { // 朝 +z，原點在桌面
  const c = new Coll();
  c.cyl('#0c0c0d', 0.075, 0.09, 0.012, 0, 0.006, 0, 14);
  c.box('#0c0c0d', 0.035, 0.15, 0.02, 0, 0.085, -0.02);
  c.box('#08080a', 0.4, 0.27, 0.026, 0, 0.2, 0);
  c.box(GOLD, 0.4, 0.008, 0.03, 0, 0.068, 0.002);
  return c.merged();
}
function keyboardGeometry() {
  const c = new Coll();
  c.box('#1b1916', 0.36, 0.014, 0.12, 0, 0.007, 0);
  c.box('#2b2824', 0.33, 0.006, 0.095, 0, 0.016, 0);
  c.box('#1b1916', 0.05, 0.02, 0.08, 0.27, 0.01, 0.01);
  return c.merged();
}
function lampGeometry() {
  const c = new Coll();
  c.cyl(GOLD, 0.05, 0.055, 0.012, 0, 0.006, 0, 14);
  c.cyl(GOLD, 0.006, 0.006, 0.2, 0, 0.11, 0, 6);
  c.cyl('#ffe7a8', 0.026, 0.06, 0.075, 0, 0.23, 0, 12);
  return c.merged();
}

// ---------- 主要建構 ----------
export function buildOffice() {
  const root = new THREE.Group();
  const { x0, x1, z0, z1, h } = ROOM;
  const dark = new Coll(), gold = new Coll({ color: false }), glow = new Coll(), haloL = new Coll({ uv: true }), haloR = new Coll({ uv: true });
  const decals = new Coll({ color: false, uv: true }), blobs = new Coll({ color: false, uv: true });
  const GL = '#ffc860'; // 發光金

  // ----- 平台與地板 -----
  const PX0 = x0 - 0.3, PX1 = x1 + 0.3, PZ1 = z1 + 0.3, PZ0 = z0 - 0.0;
  dark.box('#0b0907', PX1 - PX0, 0.4, PZ1 - PZ0, (PX0 + PX1) / 2, -0.205, (PZ0 + PZ1) / 2);
  // 外緣 LED（頂邊 + 側面）
  const sx = PX1 - PX0, sz = PZ1 - PZ0;
  glow.box(GL, 0.05, 0.03, sz, PX1 - 0.03, 0.012, (PZ0 + PZ1) / 2);
  glow.box(GL, sx, 0.03, 0.05, (PX0 + PX1) / 2, 0.012, PZ1 - 0.03);
  glow.box(GL, 0.012, 0.025, sz, PX1 + 0.004, -0.19, (PZ0 + PZ1) / 2);
  glow.box(GL, sx, 0.025, 0.012, (PX0 + PX1) / 2, -0.19, PZ1 + 0.004);
  glow.box('#a9822c', 0.012, 0.02, sz, PX1 + 0.004, -0.33, (PZ0 + PZ1) / 2);
  glow.box('#a9822c', sx, 0.02, 0.012, (PX0 + PX1) / 2, -0.33, PZ1 + 0.004);
  // 光暈（往內淡出）
  const addL = (p0, p1, dir, w, k) => { const s = stripGeo(p0, p1, dir, w); haloL.g(s.geo, new THREE.Color(k, k, k), M()); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  addL(V(PX1 - 0.03, 0.006, PZ0), V(PX1 - 0.03, 0.006, PZ1 - 0.03), V(-1, 0, 0), 1.3, 0.55);
  addL(V(PX0, 0.006, PZ1 - 0.03), V(PX1 - 0.03, 0.006, PZ1 - 0.03), V(0, 0, -1), 1.3, 0.55);
  // 側面外擴光暈（地面下方，製造懸浮感）
  haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.5, 0.5, 0.5), M((PX0 + PX1) / 2 + 0.5, -0.45, (PZ0 + PZ1) / 2 + 0.6, -Math.PI / 2, 0, 0, 13, 15, 1));

  const ftex = floorTex();
  const floorMat = new THREE.MeshLambertMaterial({ map: ftex, color: 0xffffff, emissive: 0xffffff, emissiveMap: ftex, emissiveIntensity: 0.55 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  floor.userData.noPick = true;
  root.add(floor);
  // 平台頂面（包含外緣 0.3m 的暗面）
  dark.box('#120d09', PX1 - PX0, 0.01, PZ1 - PZ0, (PX0 + PX1) / 2, -0.012, (PZ0 + PZ1) / 2);

  const rugTexture = rugTex();
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 7.8), new THREE.MeshLambertMaterial({ map: rugTexture }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(-0.05, 0.008, 0.0);
  root.add(rug);

  // ----- 牆 -----
  const wallC = '#15110d';
  dark.box(wallC, x1 - x0 + 0.3, h, 0.2, (x0 + x1) / 2 - 0.15, h / 2, z0 - 0.1);       // 北牆（招牌牆）
  dark.box(wallC, 0.2, h, z1 - z0, x0 - 0.1, h / 2, (z0 + z1) / 2);                    // 西牆（窗牆）
  dark.box('#0b0907', x1 - x0 + 0.5, 0.06, 0.3, (x0 + x1) / 2 - 0.15, h + 0.03, z0 - 0.1); // 牆頂蓋
  dark.box('#0b0907', 0.3, 0.06, z1 - z0, x0 - 0.1, h + 0.03, (z0 + z1) / 2);
  // 牆板
  for (let x = x0 + 0.1, i = 0; x < x1 - 0.2; x += 0.6, i++) dark.box(i % 2 ? '#1d1711' : '#221b14', 0.56, h - 0.3, 0.05, x + 0.28, 0.2 + (h - 0.3) / 2, z0 + 0.025);
  for (let z = z0 + 0.1, i = 0; z < z1 - 0.2; z += 0.6, i++) dark.box(i % 2 ? '#1d1711' : '#221b14', 0.05, h - 0.3, 0.56, x0 + 0.025, 0.2 + (h - 0.3) / 2, z + 0.28);
  dark.box('#0a0807', x1 - x0, 0.2, 0.08, (x0 + x1) / 2, 0.1, z0 + 0.04);
  dark.box('#0a0807', 0.08, 0.2, z1 - z0, x0 + 0.04, 0.1, (z0 + z1) / 2);
  // 牆頂與轉角 LED
  glow.box(GL, x1 - x0, 0.03, 0.04, (x0 + x1) / 2, h - 0.1, z0 + 0.045);
  glow.box(GL, 0.04, 0.03, z1 - z0, x0 + 0.045, h - 0.1, (z0 + z1) / 2);
  glow.box(GL, 0.03, h - 0.1, 0.03, x0 + 0.035, (h - 0.1) / 2 + 0.05, z0 + 0.035);
  glow.box(GL, 0.03, h - 0.1, 0.03, x1 - 0.04, (h - 0.1) / 2 + 0.05, z0 + 0.04);
  glow.box(GL, 0.03, h - 0.1, 0.03, x0 + 0.035, (h - 0.1) / 2 + 0.05, z1 - 0.04);
  // 牆面洗牆光（頂部往下淡出）
  addL(V(x0, h - 0.11, z0 + 0.06), V(x1, h - 0.11, z0 + 0.06), V(0, -1, 0), 0.75, 0.55);
  addL(V(x0 + 0.06, h - 0.11, z0), V(x0 + 0.06, h - 0.11, z1), V(0, -1, 0), 0.75, 0.55);
  // 筒燈光錐（假）
  for (let i = 0; i < 7; i++) {
    const x = x0 + 0.9 + i * 1.05;
    haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.38, 0.38, 0.38), M(x, h - 0.65, z0 + 0.07, 0, 0, 0, 0.55, 1.2, 1));
    gold.cyl('#d9b04a', 0.035, 0.035, 0.02, x, h - 0.12, z0 + 0.1, 8);
  }
  for (let i = 0; i < 7; i++) {
    const z = z0 + 1.0 + i * 1.12;
    haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.38, 0.38, 0.38), M(x0 + 0.07, h - 0.65, z, 0, Math.PI / 2, 0, 0.55, 1.2, 1));
  }

  // ----- 北牆：招牌 + 行情螢幕（共用貼圖）-----
  const CX = 0.75;
  dark.box('#060504', 4.0, 1.15, 0.08, CX, 2.65, z0 + 0.075);
  glow.box(GL, 4.0, 0.025, 0.02, CX, 2.07, z0 + 0.12);
  glow.box('#8a6a22', 4.0, 0.012, 0.02, CX, 3.2 - 0.62 + 0.0, z0 + 0.12);
  dark.box('#050607', 3.5, 1.75, 0.09, CX, 1.28, z0 + 0.08);
  glow.box('#b8902f', 3.5, 0.016, 0.02, CX, 0.4, z0 + 0.13);
  glow.box('#b8902f', 0.016, 1.75, 0.02, CX - 1.75, 1.28, z0 + 0.13);
  glow.box('#b8902f', 0.016, 1.75, 0.02, CX + 1.75, 1.28, z0 + 0.13);
  decals.g(planeUV(new THREE.PlaneGeometry(3.7, 0.925), cellUV(WALL_CELLS.sign)), null, M(CX, 2.65, z0 + 0.13));
  decals.g(planeUV(new THREE.PlaneGeometry(3.4, 1.7), cellUV(WALL_CELLS.tv)), null, M(CX, 1.28, z0 + 0.13));
  haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.28, 0.28, 0.28), M(CX, 2.65, z0 + 0.09, 0, 0, 0, 5.4, 2.0, 1));
  // 螢幕下方的低櫃
  dark.box('#0e0b09', 3.6, 0.38, 0.4, CX, 0.19 + 0.0, z0 + 0.28);
  glow.box('#8a6a22', 3.6, 0.012, 0.02, CX, 0.38, z0 + 0.49);

  // ----- 西牆：窗 -----
  const WZ = -2.15, WH = 1.7;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.4), new THREE.MeshBasicMaterial({ map: skylineTex(), toneMapped: false }));
  sky.rotation.y = Math.PI / 2; sky.position.set(x0 + 0.065, WH, WZ);
  root.add(sky);
  // 窗框
  dark.box('#0b0a08', 0.1, 0.12, 3.74, x0 + 0.07, WH + 1.26, WZ);
  dark.box('#0b0a08', 0.14, 0.1, 3.74, x0 + 0.09, WH - 1.25, WZ);
  dark.box('#0b0a08', 0.1, 2.5, 0.12, x0 + 0.07, WH, WZ - 1.81);
  dark.box('#0b0a08', 0.1, 2.5, 0.12, x0 + 0.07, WH, WZ + 1.81);
  dark.box('#0b0a08', 0.06, 2.4, 0.06, x0 + 0.075, WH, WZ - 3.5 / 6);
  dark.box('#0b0a08', 0.06, 2.4, 0.06, x0 + 0.075, WH, WZ + 3.5 / 6);
  glow.box('#c79c3a', 0.02, 0.016, 3.5, x0 + 0.13, WH - 1.2, WZ);
  glow.box('#c79c3a', 0.02, 0.016, 3.5, x0 + 0.13, WH + 1.2, WZ);
  // Ø 面板
  const PZc = 0.5;
  dark.box('#050505', 0.07, 2.3, 1.2, x0 + 0.08, 1.85, PZc);
  glow.box(GL, 0.02, 2.3, 0.015, x0 + 0.12, 1.85, PZc - 0.6);
  glow.box(GL, 0.02, 2.3, 0.015, x0 + 0.12, 1.85, PZc + 0.6);
  glow.box(GL, 0.02, 0.015, 1.2, x0 + 0.12, 3.0, PZc);
  glow.box(GL, 0.02, 0.015, 1.2, x0 + 0.12, 0.7, PZc);
  decals.g(planeUV(new THREE.PlaneGeometry(0.95, 0.95), cellUV(WALL_CELLS.logo)), null, M(x0 + 0.125, 1.95, PZc, 0, Math.PI / 2, 0));
  haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.25, 0.25, 0.25), M(x0 + 0.1, 1.95, PZc, 0, Math.PI / 2, 0, 1.8, 2.8, 1));

  // 書櫃
  {
    const bz0 = 1.35, bw = 1.7, bh = 2.05, bd = 0.38, bx = x0 + bd / 2 + 0.07;
    dark.box('#1c140e', bd, bh, 0.05, bx, bh / 2, bz0);
    dark.box('#1c140e', bd, bh, 0.05, bx, bh / 2, bz0 + bw);
    dark.box('#110d09', 0.04, bh, bw, x0 + 0.1, bh / 2, bz0 + bw / 2);
    const cols = ['#6b1d27', '#1d2c4a', '#3d4a2a', '#5a3a1e', '#d8cdb0', '#b38a2e', '#24473a', '#2a2a30', '#7a2a1a', '#33264a'];
    let ci = 0;
    for (let s = 0; s < 5; s++) {
      const y = 0.08 + s * 0.48;
      dark.box('#1c140e', bd, 0.04, bw, bx, y, bz0 + bw / 2);
      if (s < 4) {
        let z = bz0 + 0.07;
        while (z < bz0 + bw - 0.12) {
          const bwid = 0.03 + ((ci * 7) % 4) * 0.012, bhh = 0.24 + ((ci * 5) % 5) * 0.03;
          if (ci % 11 === 10) { z += 0.12; ci++; continue; }
          dark.box(cols[ci % cols.length], bd * 0.8, bhh, bwid, x0 + 0.1 + bd * 0.4, y + 0.02 + bhh / 2, z + bwid / 2, 0, 0, ci % 13 === 0 ? 0.1 : 0);
          z += bwid + 0.004; ci++;
        }
      }
    }
    glow.box(GL, 0.02, 0.014, bw, bx + bd / 2 - 0.02, bh - 0.04, bz0 + bw / 2);
    haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.22, 0.22, 0.22), M(x0 + 0.1, bh - 0.3, bz0 + bw / 2, 0, Math.PI / 2, 0, bw * 1.4, 1.2, 1));
  }
  // 公牛雕像 + 基座
  {
    const bx = x0 + 0.5, bz = 3.55;
    dark.box('#0a0908', 0.7, 0.55, 0.9, bx, 0.275, bz);
    glow.box(GL, 0.72, 0.014, 0.014, bx, 0.56, bz + 0.45);
    glow.box(GL, 0.014, 0.014, 0.92, bx + 0.355, 0.56, bz);
    glow.box(GL, 0.72, 0.014, 0.014, bx, 0.02, bz + 0.45);
    haloL.g(stripGeo(V(bx - 0.36, 0.006, bz + 0.46), V(bx + 0.36, 0.006, bz + 0.46), V(0, 0, 1), 0.5).geo, new THREE.Color(0.6, 0.6, 0.6), M());
    // 低多邊形公牛（朝 +z，稍微轉向房間）
    const by = 0.55, a = 0.35;
    const L = new THREE.Matrix4().compose(V(bx, by, bz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), V(1, 1, 1));
    gold.base = L;
    gold.ico('#', 0, 0.3, 0, 0.17, 0.17, 0.3);
    gold.ico('#', 0, 0.35, 0.16, 0.18, 0.2, 0.17);
    gold.ico('#', 0, 0.28, -0.2, 0.15, 0.15, 0.17);
    gold.ico('#', 0, 0.3, 0.37, 0.085, 0.09, 0.14, 0.35);
    gold.ico('#', 0, 0.24, 0.47, 0.06, 0.05, 0.06, 0.2);
    for (const sx2 of [-1, 1]) {
      gold.cone('#', 0.018, 0.17, sx2 * 0.11, 0.42, 0.36, 0, 0, sx2 * -1.0);
      gold.cone('#', 0.02, 0.07, sx2 * 0.09, 0.34, 0.31, 0.3, 0, sx2 * -1.4, 4);
      gold.cone('#', 0.035, 0.26, sx2 * 0.09, 0.14, 0.2, Math.PI, 0, 0, 5);
      gold.cone('#', 0.035, 0.26, sx2 * 0.09, 0.14, -0.22, Math.PI, 0, 0, 5);
    }
    gold.cone('#', 0.012, 0.22, 0, 0.3, -0.38, -0.5, 0, 0, 4);
    gold.base = null;
    // 公牛前方的光暈
    haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.28, 0.28, 0.28), M(bx, by + 0.3, bz, 0, Math.PI / 2, 0, 1.2, 1.0, 1));
  }

  // ----- 盆栽 -----
  function plant(x, z, s, sq) {
    const pot = '#14110d';
    if (sq) { dark.box(pot, 0.4 * s, 0.42 * s, 0.4 * s, x, 0.21 * s, z); dark.box('#2a2015', 0.36 * s, 0.02, 0.36 * s, x, 0.42 * s, z); gold.box('#', 0.42 * s, 0.015, 0.42 * s, x, 0.42 * s, z); }
    else { dark.cyl(pot, 0.19 * s, 0.14 * s, 0.4 * s, x, 0.2 * s, z, 12); gold.cyl('#', 0.195 * s, 0.195 * s, 0.015, x, 0.4 * s, z, 12); }
    const gs = ['#2f6b3a', '#3f8a4a', '#245a30', '#4b9a52'];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + 0.3, t = 0.45 + (i % 3) * 0.28, Ll = (0.36 + (i % 4) * 0.05) * s;
      const dir = V(Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t));
      const base = V(x, 0.42 * s, z);
      const pos = base.clone().addScaledVector(dir, Ll);
      dark.g(new THREE.SphereGeometry(1, 6, 4), gs[i % 4], M(pos.x, pos.y, pos.z, -t, a, 0, 0.09 * s, 0.016 * s, Ll, 'YXZ'));
    }
  }
  plant(x0 + 0.55, z0 + 0.6, 1.5, false);
  plant(x1 - 0.65, z1 - 0.7, 1.05, true);
  plant(x0 + 0.5, 0.0, 1.1, false);

  // ----- 座位配置 -----
  const seats = [];
  const A_Z = [-1.3, -0.1, 1.1, 2.3], B_Z = [-1.9, -0.7, 0.5, 1.7, 2.9];
  const layout = [{ x: -1.4, z: -3.75, ry: 0, ceo: true }];
  A_Z.forEach((z) => layout.push({ x: -1.2, z, ry: Math.PI / 2 }));
  B_Z.forEach((z) => layout.push({ x: 1.2, z, ry: -Math.PI / 2 }));
  const MON = [3, 3, 2, 2, 3, 2, 3, 2, 3, 2];
  const CELLS = [4, 0, 1, 2, 5, 3, 0, 1, 2, 3];

  // 桌子（L 形雙人長桌 + CEO 桌）
  const topC = '#1a140f';
  const deskTop = (cx, cz, w, d, glowSides) => {
    dark.box(topC, w, 0.05, d, cx, DESK_TOP - 0.025, cz);
    gold.box('#', w + 0.012, 0.012, d + 0.012, cx, DESK_TOP - 0.052, cz);
    for (const [gx, gz, gw, gd] of glowSides) glow.box(GL, gw, 0.016, gd, gx, DESK_TOP + 0.002, gz);
  };
  const dzc = (-2.5 + 3.5) / 2, dzl = 6.0;
  deskTop(0, dzc, 1.56, dzl, [[-0.775, dzc, 0.012, dzl], [0.775, dzc, 0.012, dzl], [0, 3.5 - 0.003, 1.56, 0.012]]);
  dark.box('#120e0a', 0.22, 0.7, dzl - 0.2, 0, 0.35, dzc);             // 中央桌身
  dark.box('#16110c', 1.4, 0.68, 0.06, 0, 0.35, 3.42);                // 桌尾前板
  dark.box('#1c1610', 0.5, 0.64, 0.5, -0.5, 0.33, 3.2);               // 抽屜櫃
  dark.box('#1c1610', 0.5, 0.64, 0.5, 0.5, 0.33, 3.2);
  decals.g(planeUV(new THREE.PlaneGeometry(0.8, 0.8), cellUV(WALL_CELLS.deskLogo)), null, M(0, 0.38, 3.455));
  glow.box(GL, 1.0, 0.012, 0.012, 0, 0.7, 3.46);
  glow.box(GL, 1.0, 0.012, 0.012, 0, 0.06, 3.46);
  glow.box(GL, 0.012, 0.66, 0.012, -0.5, 0.38, 3.46);
  glow.box(GL, 0.012, 0.66, 0.012, 0.5, 0.38, 3.46);
  haloL.g(stripGeo(V(-0.7, 0.006, 3.5), V(0.7, 0.006, 3.5), V(0, 0, 1), 0.55).geo, new THREE.Color(0.7, 0.7, 0.7), M());
  // CEO 桌（更寬，靠北牆）
  deskTop(-1.4, -2.915, 2.0, 0.83, [[-1.4, -3.33 + 0.003, 2.0, 0.012], [-2.4 + 0.003, -2.915, 0.012, 0.83]]);
  dark.box('#120e0a', 1.9, 0.7, 0.1, -1.4, 0.35, -2.85);
  dark.box('#1c1610', 0.44, 0.62, 0.7, -2.1, 0.32, -2.9);
  dark.box('#1c1610', 0.44, 0.62, 0.7, -0.7, 0.32, -2.9);
  glow.box(GL, 1.9, 0.014, 0.012, -1.4, 0.02, -2.495);
  // 桌上小物（金色）：CEO 桌上的名牌
  gold.box('#', 0.22, 0.05, 0.02, -0.95, DESK_TOP + 0.03, -2.78, 0.0, -0.1);

  // 實例化物件
  const chairs = [], mons = [], kbs = [], lamps = [], tumblers = [];
  const screenGeos = [];
  const blobList = [];
  const E = new THREE.Euler();
  EMPLOYEES.forEach((emp, i) => {
    const l = layout[i];
    const pos = new THREE.Vector3(l.x, 0, l.z);
    const ry = l.ry;
    const base = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(E.set(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    // chair
    chairs.push(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(E.set(0, ry + ((i % 3) - 1) * 0.06, 0)), l.ceo ? new THREE.Vector3(1.12, 1.12, 1.12) : new THREE.Vector3(1, 1, 1)));
    // monitors
    const n = MON[i];
    const xs = n === 3 ? [-0.38, 0, 0.38] : [-0.22, 0.22];
    const mz = 0.95;
    xs.forEach((xo, k) => {
      const yaw = n === 3 ? Math.sign(xo) * 0.3 : Math.sign(xo) * 0.12;
      const mm = base.clone().multiply(M(xo, DESK_TOP, mz - (n === 3 && xo ? 0.05 : 0), 0, Math.PI + yaw, 0));
      mons.push(mm);
      const cell = CELLS[(i + k) % CELLS.length];
      const uv = atlasCellUV(n === 3 && k === 1 && i === 0 ? 4 : cell, { x: ((i * 37 + k * 53) % 100) / 100, y: ((i * 17 + k * 29) % 100) / 100 });
      const sg = planeUV(new THREE.PlaneGeometry(0.37, 0.24), uv);
      sg.applyMatrix4(mm.clone().multiply(M(0, 0.2, 0.0145)));
      screenGeos.push(sg);
    });
    kbs.push(base.clone().multiply(M(0, DESK_TOP, 0.62, 0, 0, 0)));
    lamps.push(base.clone().multiply(M(0.6, DESK_TOP, 0.62)));
    tumblers.push(base.clone().multiply(M(-0.58, DESK_TOP + 0.06, 0.66)));
    const lp = new THREE.Vector3(0.6, DESK_TOP + 0.24, 0.62).applyMatrix4(base);
    haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.6, 0.6, 0.6), M(lp.x, lp.y, lp.z, 0, Math.PI / 4, 0, 0.5, 0.5, 1));
    haloR.g(new THREE.PlaneGeometry(1, 1), new THREE.Color(0.6, 0.6, 0.6), M(lp.x, lp.y, lp.z, 0, -Math.PI / 4, 0, 0.5, 0.5, 1));
    blobList.push([pos.x, pos.z, 1.1, 1.1, 0.0]);
    seats.push({ id: emp.id, pos, ry, desk: { w: 1.56, d: 1.56 } });
  });
  // 地面陰影
  blobList.push([0, dzc, 2.9, dzl + 1.0, 0], [-1.4, -2.9, 3.4, 1.8, 0], [x0 + 0.5, 3.55, 1.2, 1.4, 0], [x0 + 0.55, z0 + 0.6, 1.3, 1.3, 0], [x1 - 0.65, z1 - 0.7, 1.0, 1.0, 0]);
  for (const [bx, bz, bw, bd] of blobList) blobs.g(planeUV(new THREE.PlaneGeometry(bw, bd), { u0: 0, u1: 1, v0: 0, v1: 1 }), null, M(bx, 0.014, bz, -Math.PI / 2));

  // ----- 組裝 mesh -----
  const mk = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.userData.noPick = true; m.frustumCulled = false; root.add(m); return m; };
  mk(dark.merged(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2a1a }), 'static-dark');
  mk(gold.merged(), new THREE.MeshPhongMaterial({ color: GOLD, specular: 0xfff0b0, shininess: 70, flatShading: true }), 'static-gold');
  mk(glow.merged(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 'static-glow');
  const wt = wallTex();
  mk(decals.merged(), new THREE.MeshBasicMaterial({ map: wt, toneMapped: false }), 'wall-decals');
  const addHalo = (c, tex, name) => {
    const m = mk(c.merged(), new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), name);
    m.renderOrder = 3; return m;
  };
  addHalo(haloL, haloLinearTex(), 'halo-linear');
  addHalo(haloR, haloRadialTex(), 'halo-radial');
  const bm = mk(blobs.merged(), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.8 }), 'blobs');
  bm.renderOrder = 1;

  const phong = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x6a5524, shininess: 35 });
  const inst = (geo, mat, mats, name) => {
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = name; im.userData.noPick = true;
    root.add(im); return im;
  };
  inst(chairGeometry(), phong, chairs, 'chairs');
  inst(monitorGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), mons, 'monitors');
  inst(keyboardGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), kbs, 'keyboards');
  inst(lampGeometry(), new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xfff0b0, shininess: 60, emissive: 0x3a2808 }), lamps, 'lamps');
  const tg = new THREE.CylinderGeometry(0.03, 0.026, 0.12, 12);
  const tm = inst(tg, new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x888888, shininess: 60 }), tumblers, 'tumblers');
  const tcol = ['#15130f', '#c9cdd2', GOLD, '#15130f', '#2a2f3a'];
  tumblers.forEach((_, i) => tm.setColorAt(i, new THREE.Color(tcol[i % tcol.length])));
  tm.instanceColor.needsUpdate = true;
  mk(mergeGeometries(screenGeos, false), new THREE.MeshBasicMaterial({ map: atlasTex(), toneMapped: false, color: 0xe6e6e6 }), 'screens');

  return { group: root, seats };
}
