// 全部為程序化 CanvasTexture（自製，無外部圖檔）
import * as THREE from 'three';

export const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
export const GOLD = '#d9b04a';

export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = opts.aniso ?? 4;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  return t;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ---------- 地板：深色木地板 ----------
export function floorTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(7);
    const rows = 14, rw = w / rows;
    const base = ['#2b1a0f', '#241509', '#33200f', '#1e120a', '#2a190d'];
    for (let c = 0; c < rows; c++) {
      let y = -r() * 300;
      while (y < h) {
        const len = 260 + r() * 300;
        g.fillStyle = base[Math.floor(r() * base.length)];
        g.fillRect(c * rw, y, rw, len);
        // 木紋
        for (let k = 0; k < 9; k++) {
          g.strokeStyle = `rgba(${r() > 0.5 ? '255,200,140' : '0,0,0'},${0.03 + r() * 0.05})`;
          g.lineWidth = 1 + r() * 1.5;
          const x = c * rw + 3 + r() * (rw - 6);
          g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (r() - 0.5) * 8, y + len * 0.3, x + (r() - 0.5) * 8, y + len * 0.7, x + (r() - 0.5) * 4, y + len); g.stroke();
        }
        g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(c * rw, y, rw, 2);
        y += len;
      }
      g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(c * rw, 0, 2, h);
      g.fillStyle = 'rgba(255,190,120,.05)'; g.fillRect(c * rw + 2, 0, 1, h);
    }
  }, { repeat: [3, 3.6], aniso: 8 });
}

// ---------- 地毯 ----------
export function rugTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#38352f'; g.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 5000; i++) {
      const v = 45 + r() * 35;
      g.fillStyle = `rgba(${v},${v - 2},${v - 6},.5)`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
  }, { repeat: [3, 4] });
}

// ---------- 光暈 ----------
export function haloLinearTex() { // v=1 最亮 → v=0 透明（上方為亮）
  return canvasTex(8, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,196,80,1)'); gr.addColorStop(0.25, 'rgba(255,170,50,.45)'); gr.addColorStop(1, 'rgba(255,150,30,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { aniso: 1 });
}
export function haloRadialTex() {
  return canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,205,110,1)'); gr.addColorStop(0.3, 'rgba(255,170,60,.45)'); gr.addColorStop(1, 'rgba(255,140,30,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { aniso: 1 });
}
export function blobTex() {
  return canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { aniso: 1 });
}

// ---------- 牆面共用貼圖 1024x1024：招牌 / 行情螢幕 / Ø logo ----------
export const WALL_CELLS = {
  sign: [0, 0, 1024, 256],
  tv: [0, 256, 1024, 512],
  logo: [0, 768, 256, 256],     // 左牆黑色面板 Ø
  deskLogo: [256, 768, 256, 256], // 桌面板 Ø
};

function candles(g, x, y, w, h, n, seed) {
  const r = rng(seed);
  const cw = w / n;
  const pts = [];
  let p = 0.5;
  for (let i = 0; i < n; i++) {
    const o = p; p += (r() - 0.44) * 0.09; p = Math.min(0.92, Math.max(0.12, p));
    pts.push([o, p, Math.max(o, p) + r() * 0.04, Math.min(o, p) - r() * 0.04]);
  }
  pts.forEach(([o, c, hi, lo], i) => {
    const up = c >= o;
    g.fillStyle = g.strokeStyle = up ? '#22c55e' : '#ef4444';
    const X = x + i * cw + cw / 2, Y = (v) => y + h - v * h;
    g.lineWidth = Math.max(1, cw * 0.12);
    g.beginPath(); g.moveTo(X, Y(hi)); g.lineTo(X, Y(lo)); g.stroke();
    g.fillRect(X - cw * 0.32, Y(Math.max(o, c)), cw * 0.64, Math.max(2, Math.abs(Y(o) - Y(c))));
  });
  return pts;
}

export function wallTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#050403'; g.fillRect(0, 0, w, h);
    // ----- 招牌 -----
    {
      const [x, y, W, H] = WALL_CELLS.sign;
      g.fillStyle = '#080706'; g.fillRect(x, y, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 150px ${FONT}`;
      const gr = g.createLinearGradient(0, y + 60, 0, y + 200);
      gr.addColorStop(0, '#ffe9a6'); gr.addColorStop(0.55, '#e0b64e'); gr.addColorStop(1, '#a87c1c');
      g.shadowColor = 'rgba(255,190,60,.95)'; g.shadowBlur = 34; g.fillStyle = gr;
      g.fillText('零界 Ø TRADE', x + W / 2, y + H / 2 + 4);
      g.shadowBlur = 14; g.fillText('零界 Ø TRADE', x + W / 2, y + H / 2 + 4);
      g.shadowBlur = 0;
    }
    // ----- 螢幕（K 線 + 報價）-----
    {
      const [x, y, W, H] = WALL_CELLS.tv;
      g.fillStyle = '#05090d'; g.fillRect(x, y, W, H);
      const cx = x + 22, cy = y + 56, cw = W * 0.6, ch = H - 150;
      g.strokeStyle = 'rgba(160,190,210,.14)'; g.lineWidth = 1;
      for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(cx, cy + i * ch / 6); g.lineTo(cx + cw, cy + i * ch / 6); g.stroke(); }
      for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(cx + i * cw / 12, cy); g.lineTo(cx + i * cw / 12, cy + ch); g.stroke(); }
      const pts = candles(g, cx + 4, cy + 6, cw - 8, ch - 12, 46, 31);
      // 均線
      g.strokeStyle = '#e8b84a'; g.lineWidth = 2.5; g.beginPath();
      pts.forEach((p, i) => { const X = cx + 4 + (i + 0.5) * (cw - 8) / pts.length, Y = cy + 6 + (ch - 12) * (1 - (p[0] + p[1]) / 2); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
      g.stroke();
      // 成交量
      const r = rng(5);
      for (let i = 0; i < 46; i++) { g.fillStyle = r() > 0.45 ? 'rgba(34,197,94,.55)' : 'rgba(239,68,68,.55)'; const bh = 10 + r() * 46; g.fillRect(cx + 4 + i * (cw - 8) / 46 + 2, cy + ch + 70 - bh - 16, (cw - 8) / 46 - 4, bh); }
      g.fillStyle = '#9fb3c2'; g.font = `600 22px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText('BTCUSDT · 1H', cx, y + 36);
      // 報價板
      const qx = x + W * 0.66, qw = W * 0.32;
      g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(qx - 10, y + 16, qw + 10, H - 70);
      const rows = [['BTCUSDT', '64,250.0', '+1.83%', 1], ['ETHUSDT', '3,180.5', '+2.47%', 1], ['AAPL', '228.40', '+0.92%', 1], ['TSLA', '251.10', '-0.64%', 0]];
      rows.forEach(([n, p, c, up], i) => {
        const ry = y + 70 + i * 92;
        g.fillStyle = '#e8edf2'; g.font = `700 30px ${FONT}`; g.textAlign = 'left'; g.fillText(n, qx, ry);
        g.fillStyle = '#7d8c99'; g.font = `500 24px ${FONT}`; g.fillText(p, qx, ry + 34);
        g.fillStyle = up ? '#22c55e' : '#ef4444'; g.font = `700 30px ${FONT}`; g.textAlign = 'right'; g.fillText(c, qx + qw - 6, ry);
        g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(qx, ry + 50); g.lineTo(qx + qw, ry + 50); g.stroke();
      });
      g.fillStyle = '#c9a24a'; g.font = `600 22px ${FONT}`; g.textAlign = 'right';
      g.fillText('示意數字・非即時行情', x + W - 22, y + H - 18);
    }
    // ----- Ø logo 面板 -----
    {
      const [x, y, W, H] = WALL_CELLS.logo;
      g.fillStyle = '#0a0908'; g.fillRect(x, y, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `300 190px ${FONT}`;
      g.shadowColor = 'rgba(255,190,60,.9)'; g.shadowBlur = 24; g.fillStyle = '#e8c565';
      g.fillText('Ø', x + W / 2, y + H / 2 + 6); g.shadowBlur = 0;
    }
    {
      const [x, y, W, H] = WALL_CELLS.deskLogo;
      g.fillStyle = '#17120c'; g.fillRect(x, y, W, H);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `300 170px ${FONT}`;
      g.shadowColor = 'rgba(255,190,60,.9)'; g.shadowBlur = 18; g.fillStyle = '#f0cf72';
      g.fillText('Ø', x + W / 2, y + H / 2 + 6); g.shadowBlur = 0;
    }
  }, { aniso: 8 });
}
export function cellUV(cell, pad = 0.004) {
  const [x, y, W, H] = cell;
  return { u0: x / 1024 + pad, u1: (x + W) / 1024 - pad, v0: 1 - (y + H) / 1024 + pad, v1: 1 - y / 1024 - pad };
}

// ---------- 窗外：台北夜景 + 101 ----------
export function skylineTex() {
  return canvasTex(1024, 704, (g, w, h) => {
    const r = rng(101);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f1736'); sky.addColorStop(0.35, '#2b2c63'); sky.addColorStop(0.62, '#7a4a7e'); sky.addColorStop(0.82, '#e0775c'); sky.addColorStop(1, '#f3a65c');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // 星點
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; g.fillRect(r() * w, r() * h * 0.4, 1.5, 1.5); }
    const lights = ['#ffd27a', '#ffb347', '#ffe9b0', '#cfe6ff', '#ff9d5c'];
    const layer = (base, hmin, hmax, wmin, wmax, col, density, lit) => {
      let x = -10;
      while (x < w) {
        const bw = wmin + r() * (wmax - wmin), bh = hmin + r() * (hmax - hmin);
        g.fillStyle = col; g.fillRect(x, h - bh - base, bw, bh + base);
        if (r() > 0.6) { g.fillRect(x + bw * 0.4, h - bh - base - 10 - r() * 14, 3, 14); }
        const step = 9;
        for (let yy = h - bh - base + 8; yy < h - base - 4; yy += step)
          for (let xx = x + 4; xx < x + bw - 5; xx += step - 1) {
            if (r() < density) { g.fillStyle = lights[Math.floor(r() * lights.length)]; g.globalAlpha = lit * (0.5 + r() * 0.5); g.fillRect(xx, yy, 3, 4); g.globalAlpha = 1; }
          }
        x += bw + r() * 6;
      }
    };
    layer(0, 140, 330, 40, 80, '#2a2450', 0.10, 0.55);
    layer(0, 90, 250, 36, 70, '#1a1736', 0.22, 0.8);
    // 台北 101（疊層錐形 + 尖塔）
    {
      const cx = w * 0.6, baseY = h - 10;
      g.save();
      g.shadowColor = 'rgba(255,170,90,.55)'; g.shadowBlur = 16;
      g.fillStyle = '#16213a';
      // 基座
      g.fillRect(cx - 50, baseY - 120, 100, 120);
      // 底部梯形
      g.beginPath(); g.moveTo(cx - 42, baseY - 120); g.lineTo(cx - 32, baseY - 205); g.lineTo(cx + 32, baseY - 205); g.lineTo(cx + 42, baseY - 120); g.fill();
      // 8 節，每節向上外擴
      let y = baseY - 205;
      for (let i = 0; i < 8; i++) {
        const bw = 33 - i * 0.6, tw = bw + 8, sh = 34;
        g.fillStyle = i % 2 ? '#1c2a47' : '#223350';
        g.beginPath(); g.moveTo(cx - bw, y); g.lineTo(cx - tw, y - sh); g.lineTo(cx + tw, y - sh); g.lineTo(cx + bw, y); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,214,140,.85)'; g.fillRect(cx - tw, y - sh, tw * 2, 2);
        y -= sh;
      }
      // 頂部收束
      g.fillStyle = '#223350';
      g.beginPath(); g.moveTo(cx - 28, y); g.lineTo(cx - 16, y - 40); g.lineTo(cx + 16, y - 40); g.lineTo(cx + 28, y); g.fill();
      g.fillStyle = '#1c2a47'; g.fillRect(cx - 9, y - 70, 18, 30);
      g.fillStyle = '#2a3b5a'; g.beginPath(); g.moveTo(cx - 5, y - 70); g.lineTo(cx, y - 140); g.lineTo(cx + 5, y - 70); g.fill();
      g.restore();
      g.fillStyle = '#ff6b5c'; g.shadowColor = '#ff6b5c'; g.shadowBlur = 10; g.fillRect(cx - 1.5, y - 142, 3, 7); g.shadowBlur = 0;
      // 窗格燈光
      for (let yy = baseY - 330; yy < baseY - 14; yy += 7) for (let xx = cx - 34; xx < cx + 34; xx += 6) if (r() < 0.45) { g.fillStyle = lights[Math.floor(r() * 3)]; g.globalAlpha = 0.65; g.fillRect(xx, yy, 2, 3); g.globalAlpha = 1; }
    }
    layer(0, 60, 190, 34, 64, '#0d0c1c', 0.3, 0.95);
    // 窗框直棂（畫在貼圖上）
    g.fillStyle = '#0b0a08';
    for (const fx of [w / 3, (2 * w) / 3]) g.fillRect(fx - 5, 0, 10, h);
  }, { aniso: 8 });
}

// ---------- 螢幕圖集 1024x1024：每格 512x320，共用 UV ----------
export const ATLAS_CELLS = 6;
export function atlasCellUV(i, crop = { x: 0, y: 0 }) {
  const col = i % 2, row = Math.floor(i / 2);
  const cw = 512 / 1024, ch = 320 / 1024;
  const sw = cw * 0.9, sh = ch * 0.9; // 裁切，用偏移產生變化
  const u0 = col * cw + crop.x * (cw - sw), v1 = 1 - row * ch - crop.y * (ch - sh);
  return { u0, u1: u0 + sw, v1, v0: v1 - sh };
}
export function atlasTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#04070a'; g.fillRect(0, 0, w, h);
    const grid = (x, y, W, H) => {
      g.strokeStyle = 'rgba(160,190,210,.13)'; g.lineWidth = 1;
      for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x, y + i * H / 6); g.lineTo(x + W, y + i * H / 6); g.stroke(); }
      for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(x + i * W / 10, y); g.lineTo(x + i * W / 10, y + H); g.stroke(); }
    };
    const cell = (i, fn) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 320; g.save(); g.beginPath(); g.rect(x, y, 512, 320); g.clip(); g.translate(x, y); g.fillStyle = '#060b10'; g.fillRect(0, 0, 512, 320); fn(); g.restore(); };
    // 0：上漲 K 線
    cell(0, () => { grid(8, 30, 496, 260); candles(g, 14, 36, 484, 240, 40, 3); g.fillStyle = '#e8b84a'; g.font = `700 22px ${FONT}`; g.fillText('BTC  ▲', 14, 24); });
    // 1：K 線 + 均線 + 量
    cell(1, () => {
      grid(8, 30, 496, 200); const p = candles(g, 14, 36, 484, 190, 52, 9);
      g.strokeStyle = '#e8b84a'; g.lineWidth = 2; g.beginPath(); p.forEach((q, i) => { const X = 14 + (i + 0.5) * 484 / p.length, Y = 36 + 190 * (1 - (q[0] + q[1]) / 2); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
      const r = rng(2); for (let i = 0; i < 52; i++) { g.fillStyle = r() > 0.5 ? 'rgba(34,197,94,.6)' : 'rgba(239,68,68,.6)'; const bh = 8 + r() * 50; g.fillRect(14 + i * 484 / 52 + 1, 310 - bh, 484 / 52 - 2, bh); }
    });
    // 2：面積折線 + 側欄
    cell(2, () => {
      grid(8, 30, 340, 270); const r = rng(4); let y = 200; const pts = [];
      for (let i = 0; i <= 40; i++) { y += (r() - 0.55) * 22; y = Math.min(270, Math.max(60, y)); pts.push([14 + i * 8.2, y]); }
      g.beginPath(); pts.forEach(([x, yy], i) => (i ? g.lineTo(x, yy) : g.moveTo(x, yy))); g.lineTo(342, 296); g.lineTo(14, 296); g.closePath();
      const gr = g.createLinearGradient(0, 60, 0, 300); gr.addColorStop(0, 'rgba(60,200,150,.45)'); gr.addColorStop(1, 'rgba(60,200,150,0)'); g.fillStyle = gr; g.fill();
      g.strokeStyle = '#3ddc97'; g.lineWidth = 3; g.beginPath(); pts.forEach(([x, yy], i) => (i ? g.lineTo(x, yy) : g.moveTo(x, yy))); g.stroke();
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 3 ? 'rgba(34,197,94,.35)' : 'rgba(239,68,68,.35)'; const bw = 40 + r() * 90; g.fillRect(500 - bw, 40 + i * 30, bw, 22); g.fillStyle = '#9fb3c2'; g.fillRect(366, 48 + i * 30, 36, 5); }
    });
    // 3：偏空 K 線 + 表格
    cell(3, () => {
      grid(8, 30, 330, 270); candles(g, 12, 36, 322, 255, 28, 17);
      const r = rng(8); for (let i = 0; i < 9; i++) { g.fillStyle = '#9fb3c2'; g.fillRect(356, 40 + i * 28, 50, 6); g.fillStyle = r() > 0.5 ? '#22c55e' : '#ef4444'; g.fillRect(430, 40 + i * 28, 60, 6); }
    });
    // 4：儀表板
    cell(4, () => {
      const r = rng(21); const cs = ['#e8b84a', '#22c55e', '#f59e0b', '#94a3b8'];
      for (let i = 0; i < 4; i++) { const x = 12 + (i % 2) * 128, y = 14 + Math.floor(i / 2) * 100; g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, y, 120, 90); g.fillStyle = cs[i]; g.beginPath(); g.arc(x + 16, y + 18, 7, 0, 7); g.fill(); g.fillRect(x + 12, y + 44, 90, 6); g.fillRect(x + 12, y + 60, 60 + r() * 30, 6); }
      grid(278, 14, 224, 190); candles(g, 282, 20, 216, 178, 20, 5);
      g.strokeStyle = '#e8b84a'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 20; i++) { const x = 20 + i * 24, y = 300 - i * 3 - r() * 40; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    });
    // 5：熱度圖 + 波形
    cell(5, () => {
      const r = rng(33); for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const v = r(); g.fillStyle = v > 0.5 ? `rgba(34,197,94,${0.2 + v * 0.5})` : `rgba(239,68,68,${0.2 + (1 - v) * 0.5})`; g.fillRect(12 + i * 58, 12 + j * 34, 54, 30); }
      g.strokeStyle = '#5ac8fa'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x < 500; x += 4) { const y = 255 + Math.sin(x * 0.05) * 20 + Math.sin(x * 0.17) * 8; x ? g.lineTo(x + 6, y) : g.moveTo(x + 6, y); } g.stroke();
    });
  }, { aniso: 8 });
}
