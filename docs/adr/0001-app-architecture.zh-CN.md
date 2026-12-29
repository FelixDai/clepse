# ADR 0001：前端收敛为单一 React 应用 + 薄壳

> **中文** | [English](0001-app-architecture.md)


- 状态：已采纳
- 日期：2026-11-23
- 取代：v0.1/v0.2 中 `apps/web` + `apps/desktop`(Tauri) + `apps/mobile`(Expo) 的三应用结构

## 背景

原方案是三个前端应用：`apps/web`（React+Vite）、`apps/desktop`（Tauri）、`apps/mobile`（Expo）。

`packages/domain|storage|sync|ui` 已经是一份共用代码，所以"重复"其实集中在两处：

1. 三份路由/入口/构建配置（每份几百行）；
2. 三套平台能力实现（通知、托盘、SQLite、安全存储）。

真正的痛点不是代码量，而是**三套构建、调试、发布链路**——每加一个功能要在三个地方验证。

## 考虑过的方案

| 方案 | 代码库数 | 移动体验 | 保住 TS 内核 | 否决/采纳理由 |
| --- | --- | --- | --- | --- |
| **A. 单 React 应用 + Tauri 桌面 / Capacitor 移动** | 1 | 中（WebView） | ✅ | **采纳**：业务一份，壳是配置+适配层 |
| B. Flutter 单代码库 | 1 | 好 | ❌ 需用 Dart 重写 sync | 否决：重写最贵的资产，且两套收敛测试会漂移 |
| C. Expo 为主，Web 用 react-native-web | 1~2 | 好 | ✅ | 否决：Web 端要迁就 RN 布局模型，反而不省 |
| D. Tauri v2 全平台（含 iOS/Android） | 1 | 中偏弱 | ✅ | 暂缓：移动端 APNs/FCM、后台任务需自补，生态较新 |

## 决策

采用方案 A。

```
apps/app/          # 唯一前端应用：features / ui / platform
shells/desktop/    # Tauri v2：配置 + 托盘/自启/更新（目标 < 500 行）
shells/mobile/     # Capacitor：配置 + 原生插件清单（目标 < 500 行）
packages/platform/ # PlatformAdapter 接口 + 三个实现
```

约束：

1. **业务代码禁止平台分支**。不允许 `if (isDesktop)`；一切差异走 `PlatformAdapter`。
2. **新增平台 = 新增一个 adapter 实现文件**，业务代码零改动。
3. 桌面端 SQLite 走 Rust 侧原生实现（性能与 OPFS 兼容性都更好），Web 走 OPFS-SQLite，移动走 Capacitor SQLite，**schema 与迁移脚本共用同一份**。

## 后果

**收益**

- 构建/调试/发布链路从 3 条收敛到 1 条主流 + 2 个壳。
- 同步内核、领域模型、一致性测试完全不动。
- 安装包与内存从 Electron 量级降到 Tauri 量级。

**代价**

- 移动端是 WebView：长列表滚动、手势、系统级集成（Widget/分享菜单）需要专项优化。
- 需要维护三个 `PlatformAdapter` 实现（用同一份接口测试约束）。

**可逆性**

若移动端体验成为瓶颈，可只把 `shells/mobile` 换成 Expo——`packages/*` 与设计 token 都还在，迁移面可控。这是刻意保留的退路。

## 验证

正式开发前用 1 天做 spike，验证 5 项：

1. WebView2 内 WS 长连接，断网/切网后按 `cursor` 补齐；
2. Rust 侧 SQLite：1 万条任务首屏查询 < 50ms；
3. 托盘 + 系统通知 + 开机自启；
4. 打包体积与冷启动时间；
5. 干净 Windows（无 WebView2）安装一次，fixed-version 运行时兜底。
