# Clepse（刻漏）

> **中文** | [English](README.md)

一款本地优先的清单应用。默认数据只在你自己的设备上，同步是可选增强。

中文名 **刻漏**，英文名 **Clepse**，拼音别名 `kelou`。命名理由见 [docs/naming.zh-CN.md](docs/naming.zh-CN.md)。

## 状态

**设计阶段**。技术方案已定稿（v1.8），代码尚未开始。

- 技术方案：[docs/design.zh-CN.md](docs/design.zh-CN.md)
- 同步协议规范：[docs/protocol/ws-v1.zh-CN.md](docs/protocol/ws-v1.zh-CN.md)
- 架构决策：[docs/adr/README.zh-CN.md](docs/adr/README.zh-CN.md)
- 命名：[docs/naming.zh-CN.md](docs/naming.zh-CN.md)
- 调研记录（模板）：[docs/research/todo-sync-findings.zh-CN.md](docs/research/todo-sync-findings.zh-CN.md)

## 三种使用方式

| 方式 | 需要服务器 | 多端 | 适用 |
| --- | --- | --- | --- |
| **纯本地**（默认） | 否 | 否 | 一个人在自己的设备上用 |
| **自托管** | 是（`apps/server`） | 是 | 想在多台设备间同步 |
| **Workers** | 是（`apps/server-cf`） | 是 | 想零运维 |

纯本地模式不发起任何网络请求，不注册账号。

## 目录结构

```
apps/
  app/           唯一前端应用（React + Vite）
  server/        参考服务端（Fastify + PostgreSQL）
  server-cf/     示例服务端（Cloudflare Workers + Durable Objects）
shells/
  desktop/       Tauri v2 薄壳
  mobile/        Capacitor 薄壳
packages/
  core/          View 模型 + 命令 + 订阅（唯一业务入口）
  ui/            槽位契约 + 默认实现 + 设计 token
  domain/        实体、zod、字段白名单、RRULE
  storage/       SQLite schema + 各端适配
  sync/          同步引擎 + 传输适配器
  export/        JSON / YAML / Markdown 导出导入
  platform/      PlatformAdapter 接口 + 三端实现
  server-core/   服务端业务逻辑（Node 与 Workers 共用）
```

## 开发

> 以下为规划中的命令，仓库目前只有文档。

```bash
pnpm install
pnpm dev            # 启动 web 开发服务器
pnpm test           # 单元 + 协议测试
pnpm build          # 生产构建
pnpm build --headless  # 无头构建（仅测试/CI）
```

## 设计要点

- **默认纯本地**：SQLite + OPFS，零网络请求，无需账号。
- **可选同步**：字段级 LWW + HLC，冲突自动收敛，不丢数据。
- **可替换 UI**：全部页面槽位化，包括登录与设置。
- **可替换服务端**：协议以规范发布，跑通一致性套件即可接入。

## 许可证

待定（见设计文档 §14.3 第 16 条）。
