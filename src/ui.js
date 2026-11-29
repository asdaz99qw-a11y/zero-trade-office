import * as THREE from 'three';
import { EMPLOYEES, STATUS, formatUpdated, formatNext } from './data.js';

const $ = (id) => document.getElementById(id);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function initUI({ chars, onSelect, onClose }) {
  let data = null, openIdx = -1;

  // labels
  const labelBox = $('labels');
  const labels = EMPLOYEES.map((emp, i) => {
    const b = el('button', 'label');
    b.type = 'button';
    const dot = el('i', 'dot idle');
    b.append(dot, el('span', null, emp.short));
    b.setAttribute('aria-label', emp.name);
    b.addEventListener('click', () => onSelect(i));
    labelBox.append(b);
    return { b, dot };
  });

  // drawer
  const drawer = $('drawer'), dl = $('drawerList');
  const drawerItems = EMPLOYEES.map((emp, i) => {
    const li = el('li'), b = el('button'), dot = el('i', 'dot idle'), st = el('small', null, '待命');
    b.type = 'button';
    b.append(dot, el('span', null, emp.name), st);
    b.addEventListener('click', () => { drawer.classList.remove('open'); onSelect(i); });
    li.append(b); dl.append(li);
    return { dot, st, name: b.children[1] };
  });
  $('btnList').addEventListener('click', () => drawer.classList.toggle('open'));
  $('drawerClose').addEventListener('click', () => drawer.classList.remove('open'));

  // credits
  const cm = $('credits');
  buildCredits($('creditsBody'));
  $('btnCredits').addEventListener('click', () => cm.classList.add('open'));
  $('creditsClose').addEventListener('click', () => cm.classList.remove('open'));
  cm.addEventListener('click', (e) => { if (e.target === cm) cm.classList.remove('open'); });

  // card
  const card = $('card'), body = $('cardBody');
  $('cardClose').addEventListener('click', () => onClose());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (cm.classList.contains('open')) cm.classList.remove('open'); else if (openIdx >= 0) onClose(); } });

  function renderCard() {
    if (openIdx < 0 || !data) return;
    const emp = data.map[EMPLOYEES[openIdx].id];
    const st = STATUS[emp.status];
    body.replaceChildren();
    body.append(el('div', 'c-name', emp.name));
    const badge = el('span', 'badge ' + emp.status);
    badge.append(el('i', 'dot'), document.createTextNode(st.label));
    body.append(badge);
    body.append(el('p', 'c-role', emp.role));
    const sec = (title, node) => { const s = el('div', 'c-sec'); s.append(el('h3', null, title), node); body.append(s); };
    sec('目前在做什麼', el('p', null, emp.doingNow || '目前沒有進行中的任務。'));
    const ul = el('ul');
    if (emp.recent.length) emp.recent.forEach((r) => ul.append(el('li', null, r)));
    else ul.append(el('li', null, '尚無紀錄'));
    sec('最近完成的事', ul);
    sec('下一個排程（台北時間）', el('span', 'c-next', formatNext(emp.next)));
    body.append(el('div', 'c-foot', '狀態為定時快照，非即時；內容僅供社群教育與學習交流。'));
    body.scrollTop = 0;
  }

  function setData(d) {
    data = d;
    $('sampleBadge').hidden = !d.sample;
    $('updatedAt').textContent = `最後更新時間（台北時間）：${formatUpdated(d.updatedAt)}`;
    $('banner').hidden = !(d.failed || d.fetchFailed);
    EMPLOYEES.forEach((e, i) => {
      const m = d.map[e.id];
      labels[i].dot.className = 'dot ' + m.status;
      drawerItems[i].dot.className = 'dot ' + m.status;
      drawerItems[i].st.textContent = STATUS[m.status].label;
      drawerItems[i].name.textContent = m.name;
    });
    renderCard();
  }

  const v = new THREE.Vector3();
  // 名牌防重疊：螢幕空間的貪婪擺放（先放離鏡頭較近者），衝突時往上／往左右錯開，並以細引線連回角色
  const NS = 'http://www.w3.org/2000/svg';
  const leaders = document.createElementNS(NS, 'svg');
  leaders.setAttribute('id', 'leaders');
  labelBox.prepend(leaders);
  const lines = EMPLOYEES.map(() => { const ln = document.createElementNS(NS, 'line'); leaders.append(ln); return ln; });
  const cur = EMPLOYEES.map(() => ({ x: 0, y: 0, init: false }));
  const GAP = 3;
  window.addEventListener('resize', () => labels.forEach((l) => { l.w = 0; }));
  function updateLabels(camera, canvas, sel) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const items = [];
    for (let i = 0; i < chars.length; i++) {
      v.copy(chars[i].anchor).project(camera);
      const l = labels[i];
      if (v.z > 1 || v.z < -1) { l.b.style.display = 'none'; lines[i].style.display = 'none'; continue; }
      l.b.style.display = '';
      if (!l.w) { l.w = l.b.offsetWidth; l.h = l.b.offsetHeight; }
      items.push({ i, ax: (v.x * 0.5 + 0.5) * w, ay: (-v.y * 0.5 + 0.5) * h, z: v.z });
    }
    items.sort((p, q) => p.z - q.z); // 近者（z 小）先放
    const placed = [];
    const hit = (x, y, lw, lh) => placed.some((p) => Math.abs(p.x - x) < (p.w + lw) / 2 + GAP && Math.abs(p.y - y) < (p.h + lh) / 2 + GAP);
    for (const it of items) {
      const l = labels[it.i], lw = l.w || 70, lh = l.h || 24;
      const half = lw / 2 + 4;
      // 候選位置：名牌中心 = 錨點上方 lh/2 + 偏移
      let best = null;
      const stepY = lh + GAP, stepX = lw * 0.55;
      search: for (let k = 0; k < 6; k++) {
        for (const dx of k === 0 ? [0] : [0, -stepX, stepX, -2 * stepX, 2 * stepX]) {
          const cx = Math.min(Math.max(it.ax + dx, half), w - half), cy = it.ay - lh / 2 - 2 - k * stepY;
          if (!hit(cx, cy, lw, lh)) { best = { x: cx, y: cy }; break search; }
        }
      }
      if (!best) best = { x: it.ax, y: it.ay - lh / 2 - 2 - 6 * stepY };
      const c = cur[it.i];
      if (!c.init) { c.x = best.x; c.y = best.y; c.init = true; } else { c.x += (best.x - c.x) * 0.35; c.y += (best.y - c.y) * 0.35; }
      placed.push({ x: best.x, y: best.y, w: lw, h: lh }); // 以目標位置做碰撞，避免動畫中途重疊
      l.b.style.transform = `translate(${c.x.toFixed(1)}px,${(c.y + lh / 2).toFixed(1)}px) translate(-50%,-100%)`;
      l.b.style.zIndex = String(Math.round((1 - it.z) * 1000));
      l.b.classList.toggle('sel', it.i === sel);
      const ln = lines[it.i];
      const off = Math.hypot(c.x - it.ax, (c.y + lh / 2) - it.ay);
      if (off > 8) {
        ln.style.display = '';
        ln.setAttribute('x1', it.ax.toFixed(1)); ln.setAttribute('y1', it.ay.toFixed(1));
        ln.setAttribute('x2', c.x.toFixed(1)); ln.setAttribute('y2', (c.y + lh / 2 - 2).toFixed(1));
      } else ln.style.display = 'none';
    }
    for (let i = 0; i < chars.length; i++) if (!items.find((t) => t.i === i)) cur[i].init = false;
  }

  return {
    setData, updateLabels,
    openCard(i, d) { openIdx = i; data = d || data; renderCard(); card.classList.add('open'); card.setAttribute('aria-hidden', 'false'); },
    closeCard() { openIdx = -1; card.classList.remove('open'); card.setAttribute('aria-hidden', 'true'); },
  };
}

function buildCredits(root) {
  const item = (title, tag, lines, link) => {
    root.append(el('h3', null, title));
    if (tag) root.lastChild.append(el('span', 'tag', tag));
    lines.forEach((l) => root.append(el('p', null, l)));
    if (link) { const p = el('p'); const a = el('a', null, link); a.href = link; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a); root.append(p); }
  };
  item('three.js', 'MIT', ['3D 渲染引擎。']);
  item('@pixiv/three-vrm', 'MIT', ['VRM 角色載入與 MToon 材質。']);
  item('Seed-san', 'VRM Public License 1.0', ['Seed-san model by VirtualCast, Inc.（依授權需標示作者）。', '授權允許再散布與修改。'], 'https://github.com/vrm-c/vrm-specification/tree/master/samples/Seed-san');
  item('VRM1_Constraint_Twist_Sample', 'VRM Public License 1.0', ['(c) 2022 pixiv Inc.', '授權允許再散布與修改。'], 'https://github.com/vrm-c/vrm-specification/tree/master/samples/VRM1_Constraint_Twist_Sample');
  item('修改說明', null, [
    '兩個 VRM 角色皆經修改：貼圖縮小為 512px；服裝改為深色西裝（炭灰／黑／海軍藍，每位略有不同）；髮色改為黑、深棕與一款赤褐的自然色；並以程式加上襯衫領口、領帶與翻領幾何（沿身體表面生成），以及低調的眼鏡與耳機。',
    'Seed-san 的背包、機械手臂與腕部機械配件已隱藏；關閉 MToon 描邊。',
    '所有動作皆為程式即時運算（未使用 Mixamo 等動作資產）。',
  ]);
  item('自製場景', null, [
    '辦公室、長桌、座椅、螢幕、盆栽、招牌「零界 Ø TRADE」、牆面螢幕、台北夜景窗景（含台北 101 剪影）與金色公牛雕像，全部是本站以 three.js 基本幾何體與 CanvasTexture 程序化自製，未使用其他 3D 模型或貼圖。',
    '螢幕上的走勢圖與報價數字僅為示意，非即時行情，亦不構成任何投資建議。',
  ]);
}
