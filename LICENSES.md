# 素材授權

本站所使用的第三方素材與授權如下。

## 程式庫

| 名稱 | 授權 |
| --- | --- |
| three.js | MIT |
| @pixiv/three-vrm | MIT |

## 3D 角色模型（共兩個 VRM）

### Seed-san（`public/models/seed-san.vrm`）

- 授權：VRM Public License 1.0（允許再散布與修改；**需標示作者**）
- 來源：<https://github.com/vrm-c/vrm-specification/tree/master/samples/Seed-san>
- 標示：**Seed-san model by VirtualCast, Inc.**

### VRM1_Constraint_Twist_Sample（`public/models/vrm1-sample.vrm`）

- 授權：VRM Public License 1.0（允許再散布與修改；無須標示）
- 著作權：(c) 2022 pixiv Inc.
- 來源：<https://github.com/vrm-c/vrm-specification/tree/master/samples/VRM1_Constraint_Twist_Sample>

### 對模型所做的修改

- 貼圖已縮小為 512px。
- 服裝改為深色西裝（炭灰／黑／海軍藍，每位員工略有不同）。
- 以程式加上襯衫領口、領帶與翻領幾何（沿身體表面生成），以及低調的眼鏡與耳機。
- 髮色改為自然深色（黑、深棕、赤褐）。
- 關閉 MToon 描邊；隱藏 Seed-san 的背包、機械手臂與腕部機械配件。

## 自製場景（全部為程序化生成）

- 辦公室、L 形長桌、座椅、螢幕、盆栽、書櫃等，皆為 three.js 基本幾何體。
- 台北夜景窗景（含台北 101 剪影）、金色公牛雕像、「零界 Ø TRADE」招牌與牆面螢幕，皆為本站自製（CanvasTexture 與低多邊形幾何），未使用任何外部圖片或 3D 模型。
- 螢幕上的走勢圖與報價數字僅為示意，**非即時行情**，不構成投資建議。

## 動作與字型

- 所有角色動作皆為程式即時運算（procedural），**未使用 Mixamo** 等動作資產。
- 字型使用系統字型，未載入任何外部字型或 CDN。
