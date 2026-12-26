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

## 实机截图（v5 写实 3D 深度浮雕明甲 + Physics3）

| 锦衣卫 · 绣春刀破阵斜斩 | 第二幕 · 镇关总兵巨盾与铁壁弹反 |
| :---: | :---: |
| ![绣春刀斜斩](./docs/screenshots/01-xiuchun-slash.jpg) | ![铁壁弹反](./docs/screenshots/02-longquan-parry.jpg) |

| 第三幕 · 绕圈危斩与 3/4 侧身滑步 | 手机竖屏触控实机 |
| :---: | :---: |
| ![侧身滑步](./docs/screenshots/03-miaodao-duel.jpg) | ![手机竖屏](./docs/screenshots/04-mobile-portrait.jpg) |

---

## 核心特性

- **电影级明甲 × 3D 深度浮雕 PBR 网格（告别扁平纸片与塑料代码偶）**
  - 放弃传统几十 MB 外部重模型与简陋程序化积木体，全套 4 姿态 16 张 PBR 资产合计仅 **952 KB**；
  - 基于本地 Apple M4 运行 **`Depth-Anything-V2`** 生成解剖级 3D 深度高度图（配 16px 轮廓外扩防刀刃拉丝），在 `64×84` 细分 3D 立体浮雕网格上实现真实凹凸视差与湿石地面投射阴影；
  - 融合「宏观形体 + 微观甲片」双尺度切线空间法线贴图与材质分区分层粗糙度/金属度贴图（暗锻山文甲、鎏金团龙护心镜、玉带与凤翅兜鍪实时响应月光、摇曳宫灯与金铁弹反火花，人脸与猩红飞鱼服保持自然哑光）。
- **移植 `LangCore Physics3` 耦合阻尼摆链 + 4×4 三次贝塞尔 FFD 实时形变**
  - 60fps 驱动头顶朱红盔缨与飞鱼曳撒衣摆随风与移动惯性自然滞后摆动；
  - 严格执行底行脚底坐标锁死（`v = 0` 贴地锚定），杜绝滑冰浮空。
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
├── public/art/
│   ├── courtyard-backdrop.webp  # 雨夜古院 360° 全景背景与四幕 Boss 前景兵器 WebP
│   └── ming/                    # 952 KB 四姿态 PBR 3D 深度浮雕资产（albedo/depth/normal/orm）
├── src/
│   ├── main.js                  # 第二人称镜头、镜像输入映射、Boss 状态机与战斗主循环
│   ├── bosses.js                # 四幕明煞 Boss 配置、神兵附魔卡与毒舌嘲讽词库
│   ├── world.js                 # Three.js 场景、雨雪氛围、宫灯与 GLSL 弹反/刀光特效
│   ├── audio.js                 # Web Audio 合成金铁交鸣、雨声、受击与破防音效
│   ├── textures.js              # 湿石板地面程序化 PBR 贴图
│   ├── ming/
│   │   ├── MingReliefHero3D.js  # 64×84 深度浮雕 3D 网格、动态 PBR 重打光与四姿态过渡
│   │   └── physics3.js          # LangCore Physics3 耦合摆链、OneEuro 滤波与 4×4 贝塞尔 FFD
│   └── vendor/                  # 第三方 MIT 依赖源码与原始许可文件
└── .github/workflows/deploy-pages.yml
```

---

## 开源致谢与许可声明

本项目主体代码基于 [MIT License](./LICENSE) 开源。

- **[nightglass-afterstrike](https://github.com/kevintngo/nightglass-afterstrike)**（MIT License, Copyright © 2026 Kevin Ngo）— 复用了其 WebGL/GLSL 刀光与受击特效模块（[NIGHTGLASS-LICENSE.txt](./src/vendor/NIGHTGLASS-LICENSE.txt)）。
- **[langcore-live2d-studio](https://github.com/Misakago/langcore-live2d-studio)** — `src/ming/physics3.js` 借鉴并移植了其 `MultiPendulumChain` 耦合阻尼摆链、`OneEuroFilter` 与 4×4 三次贝塞尔 FFD 物理形变思路。
- **[Depth-Anything-V2](https://github.com/DepthAnything/Depth-Anything-V2)**（Apache 2.0）— 用于离线预处理生成 3D 深度浮雕高度图。
- 创意灵感源自 X 社区热议的「第二人称敌人视角动作游戏」构想。
