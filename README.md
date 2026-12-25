# 孽瞳 · 第二人称剑斗 (`second-person-duel`)

> **你附身在 Boss 的双眼，却操控着镜头正对面、随时要挨砍的自己。**
>
> A browser-native **Second-Person 3D Ming-Dynasty Wuxia Duel** built with Three.js — you look strictly through the Boss's eyes while controlling the armored warrior standing opposite the camera.

[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg)](./LICENSE)
[![Built with Three.js](https://img.shields.io/badge/Three.js-0.187-black.svg)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2-646cff.svg)](https://vitejs.dev/)

🎮 **在线试玩（GitHub Pages）**：https://liuchang8877.github.io/second-person-duel/

---

## 为什么「第二人称」会让大脑短路？

大多数 3D 游戏只有第一人称（从自己眼睛看敌人）和第三人称（从自己背后看自己）。

在 **《孽瞳》** 里，视角被焊死在 **Boss 的双眼** 上：
- 屏幕前景挥过来的巨刃、玄铁盾、双钩镰，是 **Boss 自己的双臂**；
- 画面中央穿着大明山文甲、拎着绣春刀拼命招架的武士，才是 **你操控的角色**；
- 默认开启 **「真·第二人称」镜像映射**：按下 `A` 键，武士向**他自己的左侧**侧移——但在 Boss 眼里，你会看到他往屏幕**右边**窜！顶部按钮也支持随时一键切换回「屏幕方向」防晕模式。

---

## 实机截图

| 锦衣卫 · 绣春刀斩击 | 明宫 · 龙泉青霜剑弹反 |
| :---: | :---: |
| ![绣春刀斩击](./docs/screenshots/01-xiuchun-slash.jpg) | ![龙泉剑弹反](./docs/screenshots/02-longquan-parry.jpg) |

| 戚家军 · 赤霄长苗刀侧视 | 手机竖屏触控实机 |
| :---: | :---: |
| ![赤霄长苗刀](./docs/screenshots/03-miaodao-duel.jpg) | ![手机竖屏](./docs/screenshots/04-mobile-portrait.jpg) |

---

## 核心特性

- **零外部大模型的程序化真 3D 明甲武士**
  - 无需加载几十 MB 的 `.fbx`/`.glb` 角色文件，浏览器本地 ~0.85s 实时生成约 **5.86 万面真 3D 骨骼角色**；
  - 程序化 PBR 贴图与 SDF 贴体甲胄：暗银锻铁连锁「山」字**山文甲**（含切线空间法线/粗糙度/鎏金铆钉）、**鎏金团龙护心镜**与十字革带、山文**披膊肩甲**、分片山文**甲裙**、内衬四开衩动态布料**飞鱼曳撒**、钢制**臂鞲**与**虎头护膝**、**凤翅兜鍪** + 鎏金眉庇 + 铆钉顿项 + 实时布料物理朱红盔缨 + 玄铁半面甲；
  - 集成 `ClothSim` 实时布料物理、脚部 IK 接地（`FootPlanter`）与中华武术剑招动画。
- **四款明制 3D 兵器（过关战利品实时热换模）**
  1. **锦衣 · 绣春刀**（初始武器）：微弧窄刃、鎏金云盘格与吞口、菱缠红柄、环首垂穗、双环黑漆刀鞘；
  2. **明宫 · 龙泉青霜剑**（弹反流）：八面明制长剑，放宽弹反判定窗口，完美弹反回血并大幅增长敌尊架势；
  3. **戚家军 · 赤霄长苗刀**（破防流）：长柄抗倭苗刀，大幅提高斩击与架势伤害；
  4. **御林 · 雁翎流云刀**（绕背流）：轻捷雁翎腰刀，延长滑步无敌帧，闪避「危」斩后下一刀触发 2× 暴击。
- **四尊明煞 Boss × 只狼式弹反/架势/处决机制**
  - 第一幕 **边军铁煞 · 断岳**（重斩马刀 · 破阵入门）
  - 第二幕 **镇关总兵 · 玄甲**（左饕餮玄铁盾挡视野 · 右方天画戟突刺，需分清左右绕盾）
  - 第三幕 **锦衣暗煞 · 夜叉**（高速绕圈转镜头 · 双月钩镰飞刃）
  - 终幕 **东厂督主 · 无面**（双符文玄铁重剑 · 快慢刀与瞬步翻转视角）
  - **金光斩击**可精准弹反震退 Boss 镜头并疯狂涨架势，打满架势触发处决；**红字「危」**不可格挡，必须滑步闪避。
- **离线即开即玩 + 全平台操作**
  - 零外部 CDN 运行时依赖，Web Audio API 实时合成金铁交鸣、雷雨风声与挥刃音效；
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

访问 `http://127.0.0.1:4188/` 即可试玩。

构建生产静态包：

```bash
npm run build
npm run preview
```

---

## 目录结构

```text
second-person-duel/
├── index.html                   # 战斗 HUD、第一人称 Boss 前景层与移动端控件
├── public/art/                  # 写实雨夜古院背景与 Boss 第一人称兵器前景 WebP
├── src/
│   ├── main.js                  # 第二人称镜头、镜像输入映射、Boss 状态机与战斗主循环
│   ├── bosses.js                # 四幕明煞 Boss 配置、明制兵器升级卡与毒舌嘲讽词库
│   ├── world.js                 # Three.js 场景、雨雪氛围、IBL 光照与 GLSL 弹反/刀光特效
│   ├── audio.js                 # Web Audio 合成金铁交鸣、雨声、受击与破防音效
│   ├── textures.js              # 地面/环境辅助程序化贴图
│   ├── ming/                    # 100% MIT 程序化大明真 3D 角色系统
│   │   ├── MingHero3D.js        # 角色主控、热换明制兵器与传送安全 IK 重置
│   │   ├── mingArmor.js         # 大明山文甲、护心镜、披膊、甲裙、凤翅兜鍪与半面甲
│   │   ├── mingTextures.js      # 程序化山文甲/飞鱼缎/鎏金铜/刃纹 PBR 贴图
│   │   ├── sword.js             # 绣春刀、龙泉剑、长苗刀、雁翎刀 3D 几何构建
│   │   ├── cloth.js             # 实时布料模拟（飞鱼曳撒、朱红盔缨、刀穗）
│   │   ├── skeleton.js / ik.js / ikfeet.js / animator.js
│   │   └── clips/ & mocap/      # 中华剑术动作片段库
│   └── vendor/                  # 第三方 MIT 依赖源码与原始许可文件
└── .github/workflows/deploy-pages.yml
```

---

## 开源致谢与许可声明

本项目主体代码基于 [MIT License](./LICENSE) 开源。

项目中遵循 MIT 协议复用并二次开发了以下优秀开源项目的源码组件（完整原始许可证保存在 `src/vendor/`）：

- **[nightglass-afterstrike](https://github.com/kevintngo/nightglass-afterstrike)**（MIT License, Copyright © 2026 Kevin Ngo）— 复用了其 WebGL/GLSL 刀光与受击特效模块（[NIGHTGLASS-LICENSE.txt](./src/vendor/NIGHTGLASS-LICENSE.txt)）。
- **[long-wind](https://github.com/jbang2004/long-wind)**（MIT License, Copyright © 2026 jbang2004）— 仅复用了其 **MIT 协议的程序化源码层**（SDF 人体骨架、布料仿真 `ClothSim`、脚部 IK `FootPlanter` 与中华剑术动画片段），未包含其原仓库 `public/assets/models/` 中的任何非 MIT 第三方 `.glb` 模型（[LONGWIND-MIT-LICENSE.txt](./src/vendor/LONGWIND-MIT-LICENSE.txt)）。
- 创意灵感源自 X 社区热议的「第二人称敌人视角动作游戏」构想。
