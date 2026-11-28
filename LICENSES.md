# 素材授權

本站所使用的第三方素材與授權如下。

## 程式庫

| 名稱 | 授權 |
| --- | --- |
| three.js | MIT |
| @pixiv/three-vrm | MIT |

## 3D 角色模型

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
- 髮色與服裝顏色已重新染色（每位員工不同）。
- 加上程式產生的小配件（耳機、眼鏡、帽子、貓耳、兔耳、蝴蝶結、花飾、皇冠、馬克杯等）。
- 關閉 MToon 描邊；隱藏 Seed-san 不隨動畫的機械手臂部件。

## 動作與場景

- 所有角色動作皆為程式即時運算（procedural），**未使用 Mixamo** 等動作資產。
- 辦公室場景為本站自製的程序化幾何（three.js 基本幾何體與 CanvasTexture），未使用其他 3D 素材。
- 字型使用系統字型，未載入任何外部字型或 CDN。
