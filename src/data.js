// 員工定義、狀態資料驗證與格式化
export const STATUS = {
  working: { label: '工作中', color: '#22c55e' },
  scheduled: { label: '排程中', color: '#f59e0b' },
  idle: { label: '待命', color: '#94a3b8' },
};

// 固定 id 與座位順序（前 5 位在左排、後 5 位在右排）
export const EMPLOYEES = [
  { id: 'ceo', short: 'CEO', name: 'CEO（幕僚長）', role: '統籌所有 AI 員工的工作節奏，整理每日優先事項，並把需要拍板的決策轉達給社群負責人。' },
  { id: 'crypto', short: '加密分析', name: '零界-加密貨幣分析師', role: '整理加密貨幣市場的結構、事件與數據，產出以學習為目的的市場觀察筆記。' },
  { id: 'stock', short: '股票分析', name: '零界-股票分析師', role: '追蹤台股與美股的產業動態、財報重點與總體經濟，整理成社群教學用的研究摘要。' },
  { id: 'ig-post', short: 'IG小編', name: '零界IG貼文小編', role: '負責 Instagram 圖文與輪播貼文的企劃、文案與排版，讓知識內容更好讀、更好分享。' },
  { id: 'reels', short: 'Reels剪輯', name: '零界Reels剪輯師', role: '製作短影音腳本與剪輯，把複雜的概念拆成 30 秒內看得懂的小教室。' },
  { id: 'ig-growth', short: 'IG行銷', name: '零界IG行銷', role: '規劃 Instagram 的成長策略、互動活動與數據復盤，找出最受社群喜愛的內容方向。' },
  { id: 'threads', short: '脆小編', name: '零界脆小編', role: '經營 Threads 的每日短文與話題互動，用輕鬆口吻分享學習心得與社群趣事。' },
  { id: 'trend', short: '趨勢研究', name: '零界趨勢研究員', role: '蒐集產業與社群的熱門議題，歸納成趨勢簡報，作為內容企劃的靈感來源。' },
  { id: 'indicator', short: '指標研究', name: '零界指標研究員', role: '研究各種技術與總經指標的原理與限制，整理成淺顯易懂的教學資料。' },
  { id: 'discord', short: 'DC管理', name: '零界DC社群管理', role: '維護 Discord 社群秩序、歡迎新成員、整理常見問答，讓大家安心交流學習。' },
];

const clip = (v, n = 300) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export function defaultState() {
  return {
    updatedAt: null,
    sample: false,
    failed: true,
    map: Object.fromEntries(EMPLOYEES.map((e) => [e.id, {
      ...e, status: 'idle', doingNow: '', recent: [], next: '',
    }])),
  };
}

// 驗證 JSON，未知 id 忽略、缺少的員工使用預設值
export function parseStatus(json) {
  const st = defaultState();
  if (!json || typeof json !== 'object' || !Array.isArray(json.employees)) return st;
  st.failed = false;
  st.sample = json.sample === true;
  if (typeof json.updatedAt === 'string' && !isNaN(Date.parse(json.updatedAt))) st.updatedAt = json.updatedAt;
  for (const raw of json.employees) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') continue;
    const cur = st.map[raw.id];
    if (!cur) continue;
    if (raw.name && typeof raw.name === 'string') cur.name = clip(raw.name, 40) || cur.name;
    if (raw.role && typeof raw.role === 'string') cur.role = clip(raw.role, 400) || cur.role;
    cur.status = Object.prototype.hasOwnProperty.call(STATUS, raw.status) ? raw.status : 'idle';
    cur.doingNow = clip(raw.doingNow);
    cur.recent = Array.isArray(raw.recent) ? raw.recent.filter((x) => typeof x === 'string').slice(0, 8).map((x) => clip(x, 200)) : [];
    cur.next = typeof raw.next === 'string' ? clip(raw.next, 200) : '';
  }
  return st;
}

const TZ = 'Asia/Taipei';
const WD = { Sun: '日', Mon: '一', Tue: '二', Wed: '三', Thu: '四', Fri: '五', Sat: '六' };

function parts(date, opts) {
  const o = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', ...opts }).formatToParts(date)) o[p.type] = p.value;
  return o;
}

export function formatUpdated(iso) {
  if (!iso) return '--';
  const d = new Date(iso);
  if (isNaN(d)) return '--';
  const p = parts(d, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`;
}

export function formatNext(text) {
  if (!text) return '尚無排程';
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    const d = new Date(text);
    if (!isNaN(d)) {
      const p = parts(d, { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });
      return `${p.month}/${p.day}（${WD[p.weekday] || ''}）${p.hour}:${p.minute}`;
    }
  }
  return text;
}
