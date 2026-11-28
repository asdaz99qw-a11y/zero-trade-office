import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EMPLOYEES } from './data.js';

const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
export const ROOM = { x0: -3.9, x1: 3.9, z0: -4.6, z1: 4.4, h: 3.3 };
export const SEAT_H = 0.46;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// ---------- textures ----------
function floorTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const rows = 22, rh = h / rows;
    const base = ['#f6e1c0', '#f2d8b4', '#f8e6c9', '#efd2ab'];
    for (let r = 0; r < rows; r++) {
      let x = -((r * 173) % 260);
      while (x < w) {
        const len = 220 + ((r * 97 + x * 13) % 180);
        g.fillStyle = base[(r * 3 + Math.floor(x / 50) + 400) % 4];
        g.fillRect(x, r * rh, len, rh);
        g.fillStyle = 'rgba(160,110,60,.25)';
        g.fillRect(x, r * rh, 2, rh);
        x += len;
      }
      g.fillStyle = 'rgba(160,110,60,.22)';
      g.fillRect(0, r * rh, w, 2);
    }
  });
}
function rugTex() {
  return canvasTex(256, 1024, (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
    rr(g, 6, 6, w - 12, h - 12, 40); g.fillStyle = '#ffd9e4'; g.fill();
    rr(g, 6, 6, w - 12, h - 12, 40); g.lineWidth = 8; g.strokeStyle = '#D4AF37'; g.stroke();
    rr(g, 26, 26, w - 52, h - 52, 28); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w / 2, 110 + i * 100, 22, 0, 7); g.fill(); }
    g.fillStyle = '#D4AF37'; g.font = `bold 70px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Ø', w / 2, h / 2);
  });
}
function skyTex() {
  return canvasTex(512, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#6cc4ff'); gr.addColorStop(0.6, '#bfe8ff'); gr.addColorStop(1, '#fff1d6');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(400, 70, 5, 400, 70, 90);
    sun.addColorStop(0, 'rgba(255,250,210,1)'); sun.addColorStop(1, 'rgba(255,250,210,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.92)';
    for (const [cx, cy, s] of [[90, 80, 1], [260, 120, .8], [430, 190, .9], [160, 200, .7]]) {
      for (const [dx, dy, r] of [[0, 0, 28], [30, 8, 22], [-30, 10, 20], [10, -14, 20]]) {
        g.beginPath(); g.arc(cx + dx * s, cy + dy * s, r * s, 0, 7); g.fill();
      }
    }
    const cols = ['#c9dcf2', '#d6c9f2', '#f2d0dc', '#cfe8e0'];
    let x = 0, i = 0;
    while (x < w) { const bw = 34 + (i * 29) % 40, bh = 50 + (i * 53) % 90; g.fillStyle = cols[i % 4]; g.fillRect(x, h - bh, bw, bh); x += bw + 4; i++; }
  });
}
function signTex() {
  return canvasTex(1024, 256, (g, w, h) => {
    rr(g, 8, 8, w - 16, h - 16, 40); g.fillStyle = '#0d0b07'; g.fill();
    rr(g, 8, 8, w - 16, h - 16, 40); g.lineWidth = 8; g.strokeStyle = '#D4AF37'; g.stroke();
    rr(g, 26, 26, w - 52, h - 52, 30); g.lineWidth = 2; g.strokeStyle = 'rgba(212,175,55,.5)'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 130px ${FONT}`;
    g.shadowColor = 'rgba(255,200,60,.9)'; g.shadowBlur = 26;
    const gr = g.createLinearGradient(0, 60, 0, 200);
    gr.addColorStop(0, '#fff0a8'); gr.addColorStop(0.5, '#D4AF37'); gr.addColorStop(1, '#a8801a');
    g.fillStyle = gr;
    g.fillText('零界 Ø TRADE', w / 2, h / 2 + 6);
    g.shadowBlur = 0;
  });
}
function chartTex() {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#10151f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * h / 6); g.lineTo(w, i * h / 6); g.stroke(); }
    let y = 200, x = 24;
    for (let i = 0; i < 22; i++) {
      const up = Math.sin(i * 1.7) + i * 0.08 > 0.1;
      const hgt = 14 + Math.abs(Math.sin(i * 2.3)) * 34;
      const o = y; y += (up ? -1 : 1) * hgt * 0.6 - 2;
      g.strokeStyle = g.fillStyle = up ? '#2ee59d' : '#ff6b8a';
      g.beginPath(); g.moveTo(x + 6, Math.min(o, y) - 12); g.lineTo(x + 6, Math.max(o, y) + 12); g.stroke();
      g.fillRect(x, Math.min(o, y), 12, Math.abs(o - y) + 3);
      x += 22;
    }
    g.fillStyle = '#D4AF37'; g.font = `bold 26px ${FONT}`; g.fillText('Ø  市場教室', 18, 34);
  });
}

// ---------- screens ----------
const SCREEN = {
  candles(g, w, h, seed = 0) {
    g.fillStyle = '#0f1724'; g.fillRect(0, 0, w, h);
    let y = h * 0.6, x = 12;
    for (let i = 0; i < 18; i++) {
      const up = Math.sin(i * 1.3 + seed) > -0.2;
      const hh = 8 + Math.abs(Math.sin(i * 2.1 + seed)) * 22;
      const o = y; y += (up ? -1 : 1) * hh * 0.5;
      g.strokeStyle = g.fillStyle = up ? '#34e0a1' : '#ff7a95';
      g.beginPath(); g.moveTo(x + 5, Math.min(o, y) - 8); g.lineTo(x + 5, Math.max(o, y) + 8); g.stroke();
      g.fillRect(x, Math.min(o, y), 10, Math.abs(o - y) + 3);
      x += 13.5;
    }
  },
  line(g, w, h) {
    g.fillStyle = '#10243a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5ac8fa'; g.lineWidth = 4; g.beginPath();
    for (let i = 0; i <= 20; i++) { const x = 10 + i * 11.5, y = h * 0.7 - i * 3 + Math.sin(i * .9) * 16; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = 'rgba(90,200,250,.35)';
    for (let i = 0; i < 16; i++) g.fillRect(14 + i * 14, h - 10 - ((i * 37) % 28), 9, (i * 37) % 28 + 6);
  },
  grid(g, w, h) {
    g.fillStyle = '#fff6fa'; g.fillRect(0, 0, w, h);
    const cs = ['#ffb3c7', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff', '#ffadad'];
    const s = Math.min(w, h) / 3 - 4;
    for (let i = 0; i < 9; i++) { g.fillStyle = cs[i]; rr(g, 6 + (i % 3) * (s + 4) + (w - h) / 2, 4 + Math.floor(i / 3) * (s + 4), s, s, 6); g.fill(); }
  },
  timeline(g, w, h) {
    g.fillStyle = '#1c1530'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#000'; g.fillRect(12, 10, w * 0.4, h * 0.45);
    g.fillStyle = '#ff7eb6'; g.beginPath(); g.moveTo(40, 30); g.lineTo(40, 60); g.lineTo(65, 45); g.fill();
    const cs = ['#7c5cff', '#ff7eb6', '#ffd166', '#5ac8fa'];
    for (let r = 0; r < 3; r++) { let x = 12; for (let i = 0; i < 5; i++) { const ww = 20 + ((i * 31 + r * 17) % 36); g.fillStyle = cs[(i + r) % 4]; rr(g, x, h * 0.62 + r * 15, ww, 11, 4); g.fill(); x += ww + 4; } }
    g.fillStyle = '#fff'; g.fillRect(w * 0.5, h * 0.55, 3, h * 0.45);
  },
  bars(g, w, h) {
    g.fillStyle = '#fff8e8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { const bh = 14 + i * 11 + (i % 2) * 8; g.fillStyle = i === 7 ? '#ff7eb6' : '#ffc46b'; rr(g, 16 + i * 29, h - 10 - bh, 20, bh, 5); g.fill(); }
    g.fillStyle = '#ff7eb6'; g.beginPath(); g.arc(w - 36, 30, 16, 0, 7); g.fill();
  },
  chat(g, w, h) {
    g.fillStyle = '#eef6ff'; g.fillRect(0, 0, w, h);
    const rows = [[0, 150, '#fff'], [1, 120, '#7ad7a0'], [0, 170, '#fff'], [1, 100, '#7ad7a0'], [0, 130, '#fff']];
    rows.forEach(([me, ww, c], i) => { g.fillStyle = c; rr(g, me ? w - ww - 14 : 14, 10 + i * 29, ww, 22, 11); g.fill(); });
  },
  trend(g, w, h) {
    g.fillStyle = '#fff1f6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff5c8a'; g.lineWidth = 5; g.beginPath(); g.moveTo(12, h - 20);
    g.bezierCurveTo(60, h - 30, 90, h - 80, w - 12, 18); g.stroke();
    const cs = ['#ffd6e0', '#d6f0ff', '#e6ffd6'];
    for (let i = 0; i < 3; i++) { g.fillStyle = cs[i]; rr(g, 12 + i * 60, 12, 52, 18, 9); g.fill(); }
  },
  osc(g, w, h) {
    g.fillStyle = '#0c1a1a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
    for (const f of [0.3, 0.7]) { g.beginPath(); g.moveTo(0, h * f); g.lineTo(w, h * f); g.stroke(); }
    g.lineWidth = 3;
    g.strokeStyle = '#7dffb0'; g.beginPath(); for (let x = 0; x < w; x += 3) { const y = h * 0.4 + Math.sin(x * 0.09) * 18 + Math.sin(x * 0.03) * 8; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.strokeStyle = '#ffd166'; g.beginPath(); for (let x = 0; x < w; x += 3) { const y = h * 0.75 + Math.sin(x * 0.05 + 1) * 12; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  },
  discord(g, w, h) {
    g.fillStyle = '#2b2d4a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#23253d'; g.fillRect(0, 0, 44, h);
    const cs = ['#8ea1ff', '#ffb36b', '#6be0a5', '#ff8fb1'];
    for (let i = 0; i < 4; i++) { g.fillStyle = cs[i]; g.beginPath(); g.arc(22, 20 + i * 30, 11, 0, 7); g.fill(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = cs[i % 4]; g.beginPath(); g.arc(62, 18 + i * 24, 8, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; rr(g, 76, 12 + i * 24, 60 + ((i * 37) % 80), 10, 5); g.fill(); }
  },
  ceo(g, w, h) {
    g.fillStyle = '#15120c'; g.fillRect(0, 0, w, h);
    const cs = ['#D4AF37', '#22c55e', '#f59e0b', '#94a3b8'];
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,255,255,.08)'; rr(g, 10 + (i % 2) * 66, 10 + Math.floor(i / 2) * 50, 60, 44, 6); g.fill(); g.fillStyle = cs[i]; g.beginPath(); g.arc(24 + (i % 2) * 66, 26 + Math.floor(i / 2) * 50, 6, 0, 7); g.fill(); g.fillRect(18 + (i % 2) * 66, 38 + Math.floor(i / 2) * 50, 44, 5); }
    g.strokeStyle = '#D4AF37'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 8; i++) { const x = 150 + i * 14, y = h - 20 - i * 9 - (i % 2) * 8; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  },
};
const SCREEN_FOR = {
  ceo: SCREEN.ceo, crypto: (g, w, h) => SCREEN.candles(g, w, h, 0), stock: SCREEN.line, 'ig-post': SCREEN.grid,
  reels: SCREEN.timeline, 'ig-growth': SCREEN.bars, threads: SCREEN.chat, trend: SCREEN.trend, indicator: SCREEN.osc, discord: SCREEN.discord,
};

const PASTEL = ['#ffb3c7', '#b8e3ff', '#c5f0c9', '#ffe29a', '#d9c6ff', '#ffc9a8', '#aeeadf', '#ffd0ef', '#cfe0ff', '#f3f0a0'];

export function buildOffice() {
  const root = new THREE.Group();
  const geos = [];
  let base = new THREE.Matrix4();
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
  const P = new THREE.Vector3(), S = new THREE.Vector3();

  function part(geo0, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const geo = geo0.index ? geo0.toNonIndexed() : geo0;
    eu.set(rx, ry, rz); q.setFromEuler(eu);
    tmp.compose(P.set(x, y, z), q, S.set(sx, sy, sz)).premultiply(base);
    geo.applyMatrix4(tmp);
    geo.deleteAttribute('uv');
    const c = new THREE.Color(hex), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geos.push(geo);
  }
  const box = (hex, w, h, d, x, y, z, r = 0.02, ry = 0) => part(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), hex, x, y, z, 0, ry, 0);
  const cyl = (hex, rt, rb, h, x, y, z, seg = 14) => part(new THREE.CylinderGeometry(rt, rb, h, seg), hex, x, y, z);
  const ball = (hex, r, x, y, z, sx = 1, sy = 1, sz = 1) => part(new THREE.SphereGeometry(r, 12, 9), hex, x, y, z, 0, 0, 0, sx, sy, sz);

  // --- room shell ---
  const { x0, x1, z0, z1, h } = ROOM;
  box('#fff1e0', x1 - x0 + 0.3, h, 0.2, (x0 + x1) / 2 - 0.15, h / 2, z0 - 0.1, 0.02);        // back wall
  box('#ffe6ee', 0.2, h, z1 - z0, x0 - 0.1, h / 2, (z0 + z1) / 2, 0.02);                      // left wall
  box('#d7f0e3', x1 - x0, 1.0, 0.06, (x0 + x1) / 2, 0.5, z0 + 0.03, 0.02);                    // wainscot back
  box('#d7f0e3', 0.06, 1.0, z1 - z0, x0 + 0.03, 0.5, (z0 + z1) / 2, 0.02);
  box('#ffffff', x1 - x0, 0.1, 0.09, (x0 + x1) / 2, 1.02, z0 + 0.045, 0.03);                  // rail
  box('#ffffff', 0.09, 0.1, z1 - z0, x0 + 0.045, 1.02, (z0 + z1) / 2, 0.03);
  box('#ffffff', x1 - x0, 0.12, 0.08, (x0 + x1) / 2, 0.06, z0 + 0.04, 0.03);                  // baseboard
  box('#ffffff', 0.08, 0.12, z1 - z0, x0 + 0.04, 0.06, (z0 + z1) / 2, 0.03);
  box('#f1dcc0', x1 - x0 + 0.5, 0.3, z1 - z0 + 0.5, (x0 + x1) / 2 - 0.1, -0.15, (z0 + z1) / 2 - 0.1, 0.05); // floor slab
  box('#D4AF37', x1 - x0 + 0.5, 0.05, 0.05, (x0 + x1) / 2 - 0.1, 0.01, z1 + 0.18, 0.02); // gold front trim
  box('#D4AF37', 0.05, 0.05, z1 - z0 + 0.5, x1 + 0.13, 0.01, (z0 + z1) / 2 - 0.1, 0.02);

  // windows frames (glass is separate textured planes)
  function windowFrame(cx, cy, w, hh, onLeftWall) {
    const t = 0.07;
    const f = (bw, bh, ox, oy) => onLeftWall
      ? box('#ffffff', 0.08, bh, bw, x0 + 0.04, cy + oy, cx + ox, 0.02)
      : box('#ffffff', bw, bh, 0.08, cx + ox, cy + oy, z0 + 0.04, 0.02);
    f(w + t * 2, t, 0, hh / 2 + t / 2); f(w + t * 2, t, 0, -hh / 2 - t / 2);
    f(t, hh, -w / 2 - t / 2, 0); f(t, hh, w / 2 + t / 2, 0);
    f(0.045, hh, 0, 0); f(w, 0.045, 0, 0);
    f(w + 0.3, 0.06, 0, -hh / 2 - t - 0.03);
  }
  windowFrame(-2.65, 1.95, 2.0, 1.35, false);
  windowFrame(-1.4, 1.95, 2.4, 1.35, true);

  // --- plants ---
  function plant(x, z, s = 1, tall = false) {
    cyl('#ffffff', 0.2 * s, 0.15 * s, 0.32 * s, x, 0.16 * s, z, 12);
    cyl('#7a5230', 0.18 * s, 0.18 * s, 0.03, x, 0.31 * s, z, 12);
    const gs = ['#7fd48a', '#5cc477', '#9be29a', '#6dcf8a'];
    const n = tall ? 6 : 4;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, r = 0.13 * s;
      ball(gs[i % 4], (tall ? 0.2 : 0.22) * s, x + Math.cos(a) * r, (0.5 + i * (tall ? 0.19 : 0.1)) * s, z + Math.sin(a) * r, 1, tall ? 1.3 : 1, 1);
    }
  }
  plant(x0 + 0.5, z0 + 0.5, 1.5, true);
  plant(x1 - 0.5, z0 + 0.5, 1.4, true);
  plant(x1 - 0.45, z1 - 0.45, 1.1);
  plant(x0 + 0.45, z1 - 0.45, 1.1);

  // --- bookshelf (back wall, right) ---
  {
    const bx = 3.2, bz = z0 + 0.25;
    box('#f3d9b1', 1.1, 1.4, 0.4, bx, 0.7, bz, 0.03);
    for (let r = 0; r < 3; r++) {
      box('#fff4e0', 0.98, 0.34, 0.34, bx, 0.28 + r * 0.46, bz + 0.03, 0.01);
      let x = bx - 0.42;
      for (let i = 0; i < 7; i++) {
        const bw = 0.07 + ((i * 7 + r * 3) % 4) * 0.015, bh = 0.2 + ((i * 5 + r) % 4) * 0.03;
        box(PASTEL[(i + r * 3) % 10], bw, bh, 0.22, x + bw / 2, 0.13 + r * 0.46 + bh / 2 + 0.02, bz + 0.05, 0.01);
        x += bw + 0.02;
      }
    }
  }

  // --- coffee corner (left wall) ---
  {
    const cx = x0 + 0.4, cz0 = 1.2;
    box('#ffffff', 0.7, 0.88, 2.4, cx, 0.44, cz0 + 1.2, 0.03);
    box('#8b6b4a', 0.76, 0.05, 2.46, cx, 0.9, cz0 + 1.2, 0.02);
    box('#f0b9a0', 0.02, 0.5, 0.9, cx + 0.355, 0.42, cz0 + 0.7, 0.01);
    box('#f0b9a0', 0.02, 0.5, 0.9, cx + 0.355, 0.42, cz0 + 1.7, 0.01);
    // machine
    const mx = cx - 0.05, mz = cz0 + 0.55;
    box('#e8384f', 0.34, 0.42, 0.4, mx, 1.14, mz, 0.04);
    box('#2b2b33', 0.36, 0.1, 0.42, mx, 1.37, mz, 0.03);
    box('#2b2b33', 0.12, 0.1, 0.2, mx + 0.19, 0.99, mz, 0.02);
    box('#ffffff', 0.1, 0.07, 0.1, mx + 0.19, 0.96, mz, 0.02);
    cyl('#D4AF37', 0.025, 0.025, 0.04, mx + 0.19, 1.2, mz + 0.1, 8);
    ball('#ffee9a', 0.03, mx + 0.19, 1.28, mz - 0.1);
    // jug and kettle
    cyl('#bfe9ff', 0.12, 0.12, 0.34, cx, 1.1, cz0 + 1.45, 14);
    cyl('#7ccaf0', 0.12, 0.12, 0.06, cx, 1.31, cz0 + 1.45, 14);
    box('#fff4e0', 0.3, 0.1, 0.34, cx, 0.97, cz0 + 2.0, 0.03);
    // mugs
    [['#ffb3c7', 0.0], ['#b8e3ff', 0.14], ['#ffe29a', 0.28]].forEach(([c, o], i) => {
      cyl(c, 0.04, 0.035, 0.08, cx + 0.05 - o * 0.2, 0.97, cz0 + 2.0 + 0.12 + o, 10);
    });
    // shelf + cups
    box('#f3d9b1', 0.3, 0.05, 1.8, x0 + 0.17, 1.9, cz0 + 1.2, 0.02);
    for (let i = 0; i < 6; i++) cyl(PASTEL[i * 2 % 10], 0.045, 0.04, 0.09, x0 + 0.2, 1.97, cz0 + 0.45 + i * 0.25, 10);
    box('#ff9ab0', 0.2, 0.2, 0.2, x0 + 0.17, 2.05, cz0 + 1.9, 0.04);
  }

  // --- clock ---
  part(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 24), '#D4AF37', x0 + 0.05, 2.7, 0.3, 0, 0, Math.PI / 2);
  part(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 24), '#ffffff', x0 + 0.06, 2.7, 0.3, 0, 0, Math.PI / 2);
  box('#15120c', 0.02, 0.15, 0.025, x0 + 0.1, 2.75, 0.3, 0.005);
  box('#15120c', 0.02, 0.025, 0.11, x0 + 0.1, 2.7, 0.35, 0.005);

  // --- seats ---
  const seats = [];
  const COLS = [{ x: -1.62, ry: Math.PI / 2 }, { x: 1.62, ry: -Math.PI / 2 }];
  const ZS = [-3.1, -1.55, 0, 1.55, 3.1];
  const screens = [];
  const blobs = [];
  const itemKinds = ['cactus', 'cat', 'lamp', 'books', 'bear', 'duck', 'trophy', 'notes', 'plant', 'robot'];

  EMPLOYEES.forEach((emp, i) => {
    const col = COLS[i < 5 ? 0 : 1], z = ZS[i % 5];
    const pos = new THREE.Vector3(col.x, 0, z);
    const isCeo = emp.id === 'ceo';
    base = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, col.ry, 0)), new THREE.Vector3(1, 1, 1));
    const baseM = base.clone();
    const pc = PASTEL[i % 10];
    const gold = '#D4AF37';

    // chair
    cyl('#5b5466', 0.05, 0.05, 0.28, 0, 0.17, 0, 8);
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI * 2 / 5 + 0.3;
      part(new RoundedBoxGeometry(0.3, 0.035, 0.055, 2, 0.015), '#5b5466', Math.cos(a) * 0.15, 0.045, Math.sin(a) * 0.15, 0, -a, 0);
      ball('#2e2a36', 0.035, Math.cos(a) * 0.29, 0.035, Math.sin(a) * 0.29);
    }
    box(pc, 0.5, 0.09, 0.5, 0, SEAT_H - 0.045, -0.02, 0.04);
    box(pc, 0.48, 0.5, 0.07, 0, SEAT_H + 0.33, -0.3, 0.05);
    box('#5b5466', 0.06, 0.2, 0.05, 0, SEAT_H + 0.06, -0.26, 0.015);
    if (isCeo) { box(gold, 0.5, 0.03, 0.09, 0, SEAT_H + 0.6, -0.3, 0.015); }

    // desk
    const dw = isCeo ? 1.5 : 1.25, dd = isCeo ? 0.88 : 0.78, dz = 0.42 + dd / 2, top = 0.75;
    const topColor = isCeo ? '#27221a' : '#fffaf0';
    box(topColor, dw, 0.05, dd, 0, top - 0.025, dz, 0.02);
    box(isCeo ? gold : '#c4b3ee', dw + 0.01, 0.03, 0.03, 0, top - 0.05, 0.42 + 0.01, 0.01);
    if (isCeo) { box(gold, dw + 0.02, 0.012, dd + 0.02, 0, top - 0.055, dz, 0.005); }
    box(isCeo ? '#3a3226' : '#d9ccf5', 0.05, top - 0.05, dd - 0.06, -dw / 2 + 0.05, (top - 0.05) / 2, dz, 0.015);
    box(isCeo ? '#3a3226' : '#d9ccf5', 0.05, top - 0.05, dd - 0.06, dw / 2 - 0.05, (top - 0.05) / 2, dz, 0.015);
    box(isCeo ? '#3a3226' : '#d9ccf5', dw - 0.1, 0.4, 0.03, 0, top - 0.3, 0.42 + dd - 0.05, 0.01);
    // drawer unit (character's right = local -x)
    box(pc, 0.3, 0.46, dd - 0.12, -dw / 2 + 0.25, 0.25, dz, 0.02);
    box('#ffffff', 0.12, 0.025, 0.02, -dw / 2 + 0.25, 0.32, 0.42 + 0.07, 0.01);
    // keyboard + mouse
    box('#ffffff', 0.42, 0.025, 0.14, 0, top + 0.012, 0.58, 0.01);
    box('#d9d4e0', 0.38, 0.01, 0.1, 0, top + 0.028, 0.58, 0.004);
    box('#ffffff', 0.06, 0.03, 0.09, 0.34, top + 0.015, 0.6, 0.015);
    // monitor
    const mz = 0.42 + dd - 0.22;
    cyl('#d9d4e0', 0.09, 0.11, 0.025, 0, top + 0.012, mz, 14);
    box('#d9d4e0', 0.05, 0.2, 0.04, 0, top + 0.12, mz + 0.02, 0.01);
    box(isCeo ? '#15120c' : '#fdfdff', 0.62, 0.4, 0.04, 0, top + 0.37, mz + 0.05, 0.02);
    if (isCeo) box(gold, 0.64, 0.02, 0.045, 0, top + 0.165, mz + 0.05, 0.005);
    screens.push({ id: emp.id, base: baseM.clone(), z: mz + 0.05 - 0.0205, y: top + 0.37 });

    // personal item (desk, character's left = +x side)
    const ix = dw / 2 - 0.2, iz = 0.42 + dd - 0.25, iy = top;
    switch (itemKinds[i]) {
      case 'cactus': cyl('#ffffff', 0.05, 0.04, 0.07, ix, iy + 0.035, iz, 10); ball('#5cc477', 0.05, ix, iy + 0.12, iz, 1, 1.5, 1); ball('#5cc477', 0.025, ix + 0.05, iy + 0.12, iz, 1, 1.5, 1); break;
      case 'cat': ball('#ffffff', 0.07, ix, iy + 0.07, iz, 1, 0.9, 1); ball('#ffffff', 0.055, ix, iy + 0.17, iz); box('#ffb3c7', 0.03, 0.04, 0.02, ix - 0.035, iy + 0.23, iz, 0.01); box('#ffb3c7', 0.03, 0.04, 0.02, ix + 0.035, iy + 0.23, iz, 0.01); break;
      case 'lamp': cyl('#ffffff', 0.06, 0.07, 0.02, ix, iy + 0.01, iz, 12); box('#D4AF37', 0.02, 0.28, 0.02, ix, iy + 0.15, iz, 0.005); cyl('#fff0a8', 0.03, 0.09, 0.09, ix, iy + 0.3, iz, 12); break;
      case 'books': box('#ffb3c7', 0.2, 0.04, 0.15, ix, iy + 0.02, iz, 0.01); box('#b8e3ff', 0.18, 0.04, 0.14, ix + 0.01, iy + 0.06, iz, 0.01); box('#ffe29a', 0.19, 0.04, 0.14, ix, iy + 0.1, iz, 0.01); break;
      case 'bear': ball('#c9915f', 0.06, ix, iy + 0.06, iz); ball('#c9915f', 0.05, ix, iy + 0.15, iz); ball('#c9915f', 0.02, ix - 0.04, iy + 0.2, iz); ball('#c9915f', 0.02, ix + 0.04, iy + 0.2, iz); break;
      case 'duck': ball('#ffe14d', 0.06, ix, iy + 0.06, iz, 1.2, 1, 1); ball('#ffe14d', 0.04, ix, iy + 0.14, iz - 0.03); box('#ff9f43', 0.04, 0.015, 0.04, ix, iy + 0.14, iz - 0.08, 0.005); break;
      case 'trophy': cyl('#D4AF37', 0.05, 0.025, 0.1, ix, iy + 0.12, iz, 10); cyl('#6b5316', 0.05, 0.05, 0.04, ix, iy + 0.02, iz, 10); cyl('#D4AF37', 0.02, 0.02, 0.06, ix, iy + 0.07, iz, 8); break;
      case 'notes': box('#fff58f', 0.1, 0.01, 0.1, ix, iy + 0.005, iz, 0.003); box('#ffb3c7', 0.1, 0.01, 0.1, ix + 0.03, iy + 0.015, iz + 0.02, 0.003, 0.3); break;
      case 'plant': cyl('#ffffff', 0.05, 0.04, 0.07, ix, iy + 0.035, iz, 10); ball('#7fd48a', 0.07, ix, iy + 0.13, iz); ball('#5cc477', 0.05, ix + 0.04, iy + 0.18, iz); break;
      case 'robot': box('#e8edf5', 0.1, 0.1, 0.09, ix, iy + 0.07, iz, 0.03); box('#e8edf5', 0.07, 0.06, 0.07, ix, iy + 0.17, iz, 0.03); ball('#5ac8fa', 0.012, ix - 0.02, iy + 0.17, iz - 0.036); ball('#5ac8fa', 0.012, ix + 0.02, iy + 0.17, iz - 0.036); break;
    }
    // mug on desk (character's right)
    cyl('#ffffff', 0.04, 0.035, 0.08, -dw / 2 + 0.55, top + 0.04, 0.62, 10);
    cyl('#7a4a2a', 0.034, 0.034, 0.005, -dw / 2 + 0.55, top + 0.079, 0.62, 10);

    blobs.push({ x: pos.x, z: pos.z, r: 0.5, a: 0.0 });
    blobs.push({ x: pos.x + Math.sin(col.ry) * (0.42 + dd / 2), z: pos.z + Math.cos(col.ry) * (0.42 + dd / 2), rx: dd, rz: dw, ry: col.ry });

    seats.push({ id: emp.id, pos, ry: col.ry, desk: { w: dw, d: dd } });
  });
  base = new THREE.Matrix4();

  // merged static mesh (toon, vertex colors)
  const grad = new THREE.DataTexture(new Uint8Array([170, 215, 255]), 3, 1, THREE.RedFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const staticMesh = new THREE.Mesh(merged, mat);
  root.add(staticMesh);

  // floor
  const ftex = floorTex(); ftex.repeat.set(1, 1);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ map: ftex }));
  floor.rotation.x = -Math.PI / 2; floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  root.add(floor);
  // rug
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 7.6), new THREE.MeshLambertMaterial({ map: rugTex(), transparent: true }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.012, 0); root.add(rug);

  // glass, sign, chart (unlit)
  const basic = (map, w, hh, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  const sky = skyTex();
  basic(sky, 2.0, 1.35, -2.65, 1.95, z0 + 0.085, 0);
  basic(sky, 2.4, 1.35, x0 + 0.085, 1.95, -1.4, Math.PI / 2);
  basic(signTex(), 3.0, 0.75, 0.0, 2.5, z0 + 0.09, 0);
  // chart screen frame + display
  const frameGeo = new RoundedBoxGeometry(1.6, 1.0, 0.06, 2, 0.04);
  const frame = new THREE.Mesh(frameGeo, new THREE.MeshToonMaterial({ color: '#15120c', gradientMap: grad }));
  frame.position.set(2.65, 2.2, z0 + 0.04); root.add(frame);
  basic(chartTex(), 1.48, 0.9, 2.65, 2.2, z0 + 0.075, 0);

  // monitors screens
  for (const s of screens) {
    const tex = canvasTex(256, 160, SCREEN_FOR[s.id]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const mm = new THREE.Matrix4().makeTranslation(0, s.y, s.z).premultiply(s.base);
    m.applyMatrix4(mm);
    m.matrixAutoUpdate = true;
    m.rotateY(Math.PI);
    root.add(m);
  }

  // blob shadows
  const bt = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(90,60,40,.38)'); gr.addColorStop(1, 'rgba(90,60,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const bg = [];
  for (const b of blobs) {
    const g = new THREE.PlaneGeometry(b.r ? b.r * 2.4 : b.rx * 1.5, b.r ? b.r * 2.4 : b.rz * 1.5);
    g.rotateX(-Math.PI / 2);
    if (b.ry) g.rotateY(b.ry);
    g.translate(b.x, 0.02, b.z);
    bg.push(g);
  }
  const blobMesh = new THREE.Mesh(mergeGeometries(bg), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false }));
  blobMesh.renderOrder = 1;
  root.add(blobMesh);

  return { group: root, seats };
}
