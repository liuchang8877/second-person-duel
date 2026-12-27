# 孽瞳 · 第二人称剑斗 (`second-person-duel`)

> **你附身在 Boss 的双眼，却操控着镜头正对面、随时要挨砍的自己。**
>
> A browser-native **Second-Person 3D Ming-Dynasty Wuxia Duel** built with Three.js — you look strictly through the Boss's eyes while controlling the Ming Dynasty Jinyiwei warrior standing opposite the camera.

[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg)](./LICENSE)
[![Built with Three.js](https://img.shields.io/badge/Three.js-0.187-black.svg)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2-646cff.svg)](https://vitejs.dev/)

🎮 **在线试玩（GitHub Pages）**：https://liuchang8877.github.io/second-person-duel/

---

## 为什么「第二人称」会让大脑短路？

大多数 3D 游戏只有第一人称（从自己眼睛看敌人）和第三人称（从自己背后看自己）。

在 **《孽瞳》** 里，视角被焊死在 **Boss 的双眼** 上：
- 屏幕前景挥过来的巨刃、饕餮玄铁盾、双钩镰，是 **Boss 自己的双臂**；
- 画面中央穿着大明山文甲、拎着绣春刀招架的锦衣卫武士，才是 **你操控的角色**；
- 默认开启 **「真·第二人称」镜像映射**：按下 `A` 键，武士向**他自己的左侧**侧移——但在 Boss 眼里，你会看到他往屏幕**右边**窜！顶部按钮支持随时一键切换回「屏幕方向」防晕模式。

---

## 实机截图（v8 真 360° 3D 骨骼明甲将军 + 独立锻造兵器）

| 锦衣卫 · 绣春刀破阵斜斩 | 第二幕 · 镇关总兵巨盾与铁壁弹反 |
| :---: | :---: |
| ![绣春刀斜斩](./docs/screenshots/01-xiuchun-slash.jpg) | ![铁壁弹反](./docs/screenshots/02-longquan-parry.jpg) |

| 第三幕 · 绕圈危斩与 3D 奔袭翻滚 | 手机竖屏触控实机 |
| :---: | :---: |
| ![绕圈危斩](./docs/screenshots/03-miaodao-duel.jpg) | ![手机竖屏](./docs/screenshots/04-mobile-portrait.jpg) |

---

## 核心特性

- **真 360° 3D 骨骼明甲将军（`1.80 MB` 离线 `.glb`，告别纸片与滑步）**
  - 由开源 **`Tencent/Hunyuan3D-2`**（图像转 3D 几何 + 多视角 PBR 纹理烘焙）配合无头 **Blender 4.2** 自动 A-pose → T-pose 对齐与 53 关节热扩散绑骨生成，体积压至 **1.80 MB**，零外部 CDN 依赖；
  - 内置 11 段开源 **CC0 1.0** 60fps 真实人形骨骼动画（`Idle_Loop`、`Sword_Idle`、`Walk_Loop`、`Jog_Fwd_Loop`、`Sprint_Loop`、`Sword_Attack`、`Roll`、`Jump_Start`、`Hit_Chest`、`Hit_Head`、`Death01`），基于 Three.js `AnimationMixer` 按实测位移速度自然跨步转体，并根据左右脚 3D 骨骼离地高度触发湿石板雨洼涟漪与脚步音效。
- **右手骨骼焊死独立 3D 明代神兵 + 物理猩红战袍**
  - 四柄可切换独立 3D 锻造兵器（**绣春刀** / **龙泉青霜剑** / **赤霄长苗刀** / **雁翎流云刀**）直接挂载于 `DEF-hand.R` 右手掌心骨骼，挥斩时实时沿真实三维刀锋轨迹生成 28 段 `CatmullRomCurve3` 弯月剑弧；
  - 脊柱骨骼 `DEF-spine.003` 挂载独立 3D 猩红披风，结合移植自 `LangCore Physics3` 的 `MultiPendulumChain` 耦合阻尼摆链，60fps 模拟重力下垂与挥刀甩动，配刀穗物理摆动；
  - 在 `RenderPass` 与 `UnrealBloomPass` 之间加入 GLSL `NaN/Inf` 净化通道，彻底消除掠射高光下的 HDR 泛光闪烁黑屏。
- **四尊明煞 Boss × 只狼式弹反/架势/处决 × 三系附魔神兵**
  - 第一幕 **边军铁煞 · 断岳**（重斩马刀 · 破阵入门）
  - 第二幕 **镇关总兵 · 玄甲**（左饕餮玄铁盾挡视野 · 右方天画戟突刺，需分清左右绕盾）
  - 第三幕 **锦衣暗煞 · 夜叉**（高速绕圈转镜头 · 双月钩镰飞刃）
  - 终幕 **东厂督主 · 无面**（双符文玄铁重剑 · 快慢刀与瞬步翻转视角）
  - 过关可选 **明宫·龙泉青霜剑**（弹反回血）/ **戚家军·赤霄长苗刀**（破防重劈）/ **御林·雁翎流云刀**（闪后 2× 暴击）三系剑气附魔。
- **离线即开即玩 + 全平台操作**
  - 零外部 CDN 运行时依赖，Web Audio API 本地实时合成金铁交鸣、雷雨风声与受击音效；
  - 自适应桌面键鼠与手机竖屏虚拟摇杆/出招键。

---

## 操作方式

| 动作 | 桌面键鼠 | 手机触屏 |
| --- | --- | --- |
| 移动（真·第二人称镜像） | `W` `A` `S` `D` | 左下十字方向键 |
| 斩击 | `J` / 鼠标左键 | 右下「斩」 |
| 精准弹反 / 格挡 | `K` / 鼠标右键 / `Space` | 右下「弹」 |
| 滑步闪避（躲红字「危」） | `L` / `Shift` | 右下「闪」 |
| 切换真·第二人称 / 屏幕方向 | 顶部「真·第二人称」按钮 | 顶部切换按钮 |

---

## 本地运行与构建

需要 Node.js 18+：

```bash
git clone https://github.com/liuchang8877/second-person-duel.git
cd second-person-duel
npm install
npm run dev
```

访问 `http://127.0.0.1:4188/` 即可试玩；运行 `npm run build` 可构建纯静态生产包。

---

## 目录结构

```text
second-person-duel/
├── index.html                   # 战斗 HUD、第一人称 Boss 前景层与移动端控件
├── public/
│   ├── art/                     # 雨夜古院 360° 全景背景与四幕 Boss 前景兵器 WebP
│   └── models/
│       └── ming_jinyiwei_rigged.glb  # 1.80 MB 真 360° 53 骨骼 11 动画明甲将军 GLB
├── src/
│   ├── main.js                  # 第二人称镜头、镜像输入映射、3D 转向奔跑与 Boss 状态机
│   ├── bosses.js                # 四幕明煞 Boss 配置、神兵附魔卡与毒舌嘲讽词库
│   ├── world.js                 # Three.js 场景、雨洼足迹涟漪、宫灯与 GLSL NaN 净化/泛光
│   ├── audio.js                 # Web Audio 合成金铁交鸣、雨声、受击与破防音效
│   ├── textures.js              # 湿石板地面程序化 PBR 贴图
│   ├── ming/
│   │   ├── MingSkinnedHero3D.js # GLTFLoader + AnimationMixer 53 骨骼动画、披风与足迹检测
│   │   ├── MingWeapon3D.js      # 四柄独立 3D 锻造明代兵器、骨骼挂载与 CatmullRom 剑弧
│   │   └── physics3.js          # LangCore Physics3 耦合阻尼摆链（披风与刀穗物理）
│   └── vendor/                  # 第三方 MIT 依赖源码与原始许可文件
└── .github/workflows/deploy-pages.yml
```

---

## 开源致谢与许可声明

本项目主体代码基于 [MIT License](./LICENSE) 开源；其中 3D 角色模型与骨骼动画资产遵循各自上游开源/社区许可：

- **[Tencent/Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2)**（Tencent Hunyuan 3D 2.0 Community License）— 用于离线生成 360° 明甲锦衣卫将军三维网格与多视角 PBR 贴图（`public/models/ming_jinyiwei_rigged.glb`）。
- **[Quaternius Universal Animation Library / J-Ponzo gltf-universal-animation-library](https://github.com/J-Ponzo/gltf-universal-animation-library)**（CC0 1.0 Public Domain）— 提供 11 段 60fps 开源人形骨骼动作数据。
- **[nightglass-afterstrike](https://github.com/kevintngo/nightglass-afterstrike)**（MIT License, Copyright © 2026 Kevin Ngo）— 复用了其 WebGL/GLSL 刀光与受击特效模块（[NIGHTGLASS-LICENSE.txt](./src/vendor/NIGHTGLASS-LICENSE.txt)）。
- **[langcore-live2d-studio](https://github.com/Misakago/langcore-live2d-studio)** — `src/ming/physics3.js` 借鉴并移植了其 `MultiPendulumChain` 耦合阻尼摆链物理思路。
- 创意灵感源自 X 社区热议的「第二人称敌人视角动作游戏」构想。
