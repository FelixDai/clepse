# Clepse（刻漏）

> **中文** | [English](README.md)

一款本地优先的清单应用。默认数据只在你自己的设备上，同步是可选增强。

中文名 **刻漏**，英文名 **Clepse**，拼音别名 `kelou`。命名理由见 [docs/naming.zh-CN.md](docs/naming.zh-CN.md)。

## 状态

**本地 Web 预览版**。支持清单、任务、子步骤、日期、星标、备注和「朝夕」视图，也可以搜索、筛选、排序、切换中英语言和明暗主题。

请在支持 OPFS 和 Web Locks 的新版浏览器中通过 HTTPS 或 localhost 访问，同时只开一个标签页。数据保存在当前浏览器配置和站点（包括端口）下，清除站点数据会删除清单。打开页面后可断网编辑。离线启动、同步、提醒、「一隅」及完整 JSON/YAML 备份尚未提供。

## Markdown 清单

打开 **导入与导出**，粘贴清单或选择 UTF-8 文件（最大 1 MiB），预览后确认导入。例如：

```md
# 采购
- [ ] 买水果
  - [x] 苹果
  - [ ] 梨
- [x] 买牛奶
  截止：2026-12-31 · ⭐
```

每个含任务的标题都会创建新清单。首个标题前的任务归入「守拙」。嵌套复选框会合并为一层子步骤，普通段落与围栏代码块会跳过。重复导入会产生重复条目。Markdown 导出包含所有清单，省略备注、「朝夕」日期、ID 和历史记录。如需保留这些字段，请保留原始数据。

## 设计文档

- 技术方案：[docs/design.zh-CN.md](docs/design.zh-CN.md)
- 同步协议规范：[docs/protocol/ws-v1.zh-CN.md](docs/protocol/ws-v1.zh-CN.md)
- 架构决策：[docs/adr/README.zh-CN.md](docs/adr/README.zh-CN.md)
- 命名：[docs/naming.zh-CN.md](docs/naming.zh-CN.md)
- 调研记录（模板）：[docs/research/todo-sync-findings.zh-CN.md](docs/research/todo-sync-findings.zh-CN.md)

## 设计中的部署方式

| 方式 | 需要服务器 | 多端 | 适用 |
| --- | --- | --- | --- |
| **纯本地**（默认） | 否 | 否 | 一个人在自己的设备上用 |
| **自托管** | 是（`apps/server`） | 是 | 想在多台设备间同步 |
| **Workers** | 是（`apps/server-cf`） | 是 | 想零运维 |

本地模式无需账号，任务数据不会通过网络发送。

## 目标目录结构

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

使用最新的 Node.js LTS 和 pnpm 10。CI 从 `.nvmrc` 读取 `lts/*`。在 macOS/Linux 上使用 nvm 时，在仓库根目录运行 `nvm install`；使用 nvm-windows 时，依次运行 `nvm install lts` 和 `nvm use lts`。本地端到端测试使用已安装的 Chrome。

```bash
pnpm install
pnpm dev            # 启动 web 开发服务器
pnpm test           # 内核、SQLite 和 Markdown 测试
pnpm lint
pnpm build          # 生产构建
pnpm test:e2e       # 测试生产构建
pnpm preview        # 启动生产构建预览
```

## 设计目标

- **默认纯本地**：SQLite + OPFS，零网络请求，无需账号。
- **可选同步**：字段级 LWW + HLC，冲突自动收敛，不丢数据。
- **可替换 UI**：全部页面槽位化，包括登录与设置。
- **可替换服务端**：协议以规范发布，跑通一致性套件即可接入。

## 许可证

待定（见设计文档 §14.3 第 16 条）。
