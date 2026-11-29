# 零界 Ø TRADE · AI 員工 3D 虛擬辦公室

靜態網站（Vite + 原生 JS + three.js + @pixiv/three-vrm）。10 位 AI 員工坐在黑金風交易室裡，依 `status.json` 的狀態播放不同動畫；點擊角色可查看詳細資訊。以手機瀏覽為主要設計目標。

## 目錄結構

```
site/
├─ index.html            頁面骨架（標題列、資訊卡、員工列表、授權面板、載入畫面）
├─ vite.config.js        base: './'（相對路徑）、輸出到 docs/
├─ LICENSES.md           素材授權說明
├─ public/
│  ├─ status.json        員工狀態資料（建置時原樣複製到輸出根目錄）
│  └─ models/            seed-san.vrm、vrm1-sample.vrm
└─ src/
   ├─ main.js            渲染器、相機、OrbitControls、點選、鏡頭飛行、輪詢 status.json
   ├─ office.js          程序化辦公室場景（依材質合併靜態幾何、InstancedMesh 椅子／螢幕／鍵盤／檯燈）
   ├─ textures.js        程序化 CanvasTexture：木地板、招牌與行情螢幕、台北夜景（含 101）、螢幕圖集、光暈
   ├─ characters.js      VRM 載入（各只載一次）、SkeletonUtils 複製 5 份、染色、配件、程序化動畫
   ├─ data.js            員工定義、JSON 驗證、台北時間格式化
   ├─ ui.js              名牌、資訊卡、員工列表、素材授權
   └─ style.css
```

## 開發與建置

```bash
npm install
npm run dev        # 開發伺服器
npm run build      # 輸出到 docs/（會先清空）
npm run preview    # 預覽 docs/，預設 http://localhost:4173
```

`base` 為 `./`，因此 `docs/` 可直接放在 GitHub Pages 子路徑（例如 `/zero-trade-office/`）或任何靜態主機。

## status.json 說明

網頁每 60 秒會以 `fetch('status.json?t=時間戳', {cache:'no-store'})` 重新讀取，並即時更新名牌、動畫與資訊卡。**更新狀態不需要重新建置**：直接修改部署位置的 `docs/status.json`（或原始的 `public/status.json` 後重新建置／複製）即可。

```json
{
  "updatedAt": "2026-11-29T09:00:00+08:00",
  "sample": true,
  "employees": [
    {
      "id": "ceo",
      "name": "CEO（幕僚長）",
      "role": "統籌所有 AI 員工的工作節奏……",
      "status": "working",
      "doingNow": "彙整各部門昨日進度……",
      "recent": ["整理本週內容主題清單", "……"],
      "next": "2026-11-29T12:00:00+08:00"
    }
  ]
}
```

| 欄位 | 說明 |
| --- | --- |
| `updatedAt` | ISO 8601 時間，標題列會以台北時間顯示 |
| `sample` | `true` 時顯示「範例資料」徽章；正式資料請設為 `false` 或移除 |
| `employees[].id` | 固定 id：`ceo, crypto, stock, ig-post, reels, ig-growth, threads, trend, indicator, discord`；未知 id 會被忽略，缺少的員工使用內建預設（待命） |
| `status` | `working`（工作中，綠）／`scheduled`（排程中，琥珀）／`idle`（待命，灰藍）；其他值視為 `idle` |
| `doingNow`、`recent[]` | 純文字（以 `textContent` 顯示，不會被當成 HTML） |
| `next` | 可解析為日期時顯示成「11/29（日）12:00」（台北時間）；否則原樣顯示文字 |

檔案遺失或格式錯誤時，場景仍會顯示，員工使用預設名稱與「待命」，並出現「狀態資料暫時無法載入」提示。

## 如何定時更新 status.json（不需要重新建置）

本站部署在 GitHub Pages（`main` 分支的 `/docs` 資料夾），**`docs/status.json` 就是正式上線的檔案**；`public/status.json` 是建置時的來源，請在同一次更新中一併修改以保持同步。

使用 GitHub CLI（需已登入對應帳號）：

```bash
# 取得目前 sha，再用 contents API 更新（內容需 base64）
SHA=$(gh api repos/<OWNER>/<REPO>/contents/docs/status.json --jq .sha)
gh api -X PUT repos/<OWNER>/<REPO>/contents/docs/status.json \
  -f message="更新員工狀態快照" -f content="$(base64 -w0 status.json)" -f sha="$SHA" -f branch=main
```

推送後 GitHub Pages 約 1–2 分鐘重新發布，頁面每 60 秒會自動重抓，所以最晚約 3–4 分鐘內可看到變化。
更新時請把 `sample` 改為 `false`（「範例資料」徽章就會消失），並更新 `updatedAt`（必須是 `+08:00`）。

## 視覺與效能設計

- 黑金交易室：深色木地板、金色 LED 邊條（自發光材質 + 加色混合的假光暈，無後處理 Bloom）、深色牆板、招牌「零界 Ø TRADE」、K 線與報價螢幕、台北夜景窗景、金色公牛雕像、盆栽與書櫃。
- 螢幕上的走勢與報價數字僅為**示意數字，非即時行情**（畫面上亦有標示）。
- 效能：靜態幾何依材質合併；椅子、螢幕外框、鍵盤、檯燈、保溫杯使用 InstancedMesh；所有桌上螢幕共用同一張 1024×1024 圖集（以 UV 偏移產生變化）；招牌／行情螢幕／Ø logo 共用一張牆面貼圖；貼圖皆 ≤ 1024；無即時陰影（使用擬真假陰影貼片）；觸控裝置像素比上限 1.5，其他 2。

## 角色與動畫

- 兩個 VRM 各載入一次，再用 `SkeletonUtils.clone` 複製為 10 位員工（共用幾何與貼圖）；每位員工的服裝重新染為深色西裝，髮色改為自然深色，並以程式沿身體表面生成襯衫領口、領帶與翻領；僅分析師與社群角色有低調的眼鏡／耳機配件。
- 動作全部是程式計算（骨骼四元數相對於 rest pose），狀態切換時會平滑混合，姿態沉穩：
  - 工作中：打字、輕微點頭、在螢幕與鍵盤間看來看去
  - 排程中：托下巴看螢幕、偶爾點頭、另一手寫筆記
  - 待命：輪流喝咖啡、放鬆活動肩頸、環顧
- 為節省 draw call，已關閉 MToon 描邊，並隱藏 Seed-san 的背包與機械手臂；Spring bone 對複製體略過。

## 授權

請見 `LICENSES.md`（頁面右下角「素材授權」按鈕也有相同內容）。Seed-san 需標示「Seed-san model by VirtualCast, Inc.」。
