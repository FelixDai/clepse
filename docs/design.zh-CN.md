# 刻漏 / Clepse — 本地优先的清单应用技术方案

> **中文** | [English](design.md)


> 版本 v1.9（导入 Markdown 清单） · 2026-12-30
> 项目名：**刻漏 / Clepse**（详见 [naming.zh-CN.md](naming.zh-CN.md)；`kelou` 作为拼音别名保留）
> 技术路线：**本地优先且默认纯本地**（local-only）+ 可选在线同步 + 自建无头后端 + 增量同步 + **可配置传输层（默认 WebSocket 双工，HTTP 降级）** + **单 React 应用（Web/桌面/移动薄壳）**
>
> v0.2 变更：同步协议拆成"逻辑层 / 传输层"两层，传输协议与服务器地址均可由用户配置；默认改为可靠有序的双工长连接（§6）。
> v0.3 变更：前端收敛为**一个 React 应用**，桌面/移动改为薄壳（`shells/*`）。
> v0.4 变更：**无头模式降级为测试/CI 的构建配置**，不再是 Web 应用开发流程的一环；前端可替换性改由**组件注册表**实现（§3.3）。
> v0.5 变更：**全部页面可替换**（含登录/设置/服务器/设备）；特权槽位采取"外壳可换、凭证与所有权操作由内核持有"（§3.3.1）；插件热加载明确不做。
> v0.6 变更：明确**这套机制不是安全边界**——同上下文自定义 UI 可读 DOM/存储、可劫持请求；v1 不承诺抵御主动恶意，详情见 §3.3.2。
> v0.7 变更：**默认纯本地，不连服务器**；在线同步为可选开启的第二种模式（§3.5）。新增 **Cloudflare Workers 示例服务端**（§9.2）。
> v0.8 变更：导出支持 **JSON / YAML / Markdown** 三种格式（§3.5.6）；开启同步时默认**把本地数据带上去**并显式确认（§3.5.3）。
> v0.9 变更：墓碑默认**不导出**（可选，`deleted` 独立分组）；**任何格式都不含附件**，导出前强制弹窗告知损失（§3.5.6.1 / §3.5.6.2）。
> v1.0（草案定稿）：附件备份**无排期**——等附件真正被使用且用户提出需求时再做，当前不预留接口（§1.2）。
> v1.1：**全部决策收敛，无悬空项**——Web 先行、先做 MVP、单用户自托管、E2EE 暂无计划、传输默认自动降级、不支持联邦。
> v1.2：MVP 能力表对齐范围裁剪；新增 ADR 0005 记录范围裁剪；决策编号与 `docs/adr/README.md` 统一为 20 条。
> v1.3：项目命名确定为**刻漏 / Clepse**（拼音别名 `kelou`）；四个内置清单定名：守拙/Tasks、拾遗/Reminders、朝夕/My Day、一隅/Private（§1.1、naming.md）。
> v1.4：英文名由 Clepsydra 改为 **Clepse**（拗口），`kelou` 作为拼音别名保留。
> v1.5：命名文档补齐词源/典故/用法（`naming.md`）；新增「补充规划」，列出 24 项尚未展开的事项并标注是否阻塞 MVP。
> v1.6：补入两个本地模式薄弱点（Web 端提醒依赖页面存活、离线启动依赖 PWA）；新增仓库根 `README.zh-CN.md`。
> v1.7：把契约级事项（虚拟滚动 / 键盘快捷键 / 错误文案映射）纳入 MVP 交付物；标记 README 已完成。
> v1.8：**里程碑与进度不进入 Git**（移至本地跟踪文件）；移除原 §12 并重编号后续章节；补全协议规范与调研记录模板。
> v1.9：Markdown 清单可预览，确认后作为新任务导入。
> 使用 REA（github.com/morluto/rea）做行为/协议层调研，**不复制其代码、资源与品牌**

---

## 1. 目标与边界

### 1.1 产品目标

刻漏（Clepse）是一款**本地优先的清单应用**，体验上向 Microsoft To Do 看齐，但定位不同：默认数据只在你自己的设备上，同步是可选增强。

重点是"离线可用、随时同步无误、数据自己掌控"。

范围原则：**先交付 MVP，再做增强**。MVP 的目标是"一个人在自己的机器上完整可用"——纯本地可写、可导出、可选连一个自建单用户服务端。

**四个内置清单**（详见 [naming.zh-CN.md](naming.zh-CN.md)）：

| 中文 | 英文 | 定位 |
| --- | --- | --- |
| 守拙 | Tasks | 默认清单，什么都能往里放 |
| 拾遗 | Reminders | 收纳带提醒的任务 |
| 朝夕 | My Day | 今天要做的事 |
| 一隅 | Private | 私密清单，需再次验证 |

| 能力 | MVP | v1（MVP 之后） |
| --- | --- | --- |
| 清单（List）增删改、颜色/图标、排序 | ✅ | |
| 四个内置清单（§1.1 上表） | ✅ | |
| 任务增删改、完成/取消完成 | ✅ | |
| 子步骤（checklist items） | ✅ | |
| 截止日期 / 提醒时间 | ✅ | |
| 重要性（星标）、备注 | ✅ | |
| 朝夕 / My Day | ✅ | |
| **本地模式（无服务器）** | ✅ **默认** | |
| **在线模式（单用户自托管）** | ✅（可选开启） | |
| **导出 JSON / YAML** | ✅（无损，可导入；默认不含墓碑/附件） | |
| **Markdown 导入与导出** | ✅（有损，导入时新增条目） | |
| 换配色 / 圆角（设计 token） | ✅ | |
| 全文搜索（本地 FTS） | | ✅ |
| 替换任意 UI 组件（槽位注册表） | | ✅ |
| 桌面 / 移动薄壳 | | ✅ |
| 重复任务（RRULE） | | ✅ |
| 附件 | | ✅ |
| 共享清单 / 指派 | | 不做 |

### 1.2 非目标（明确不做）

- 不复刻 Microsoft 的 UI 像素级细节、图标、文案素材。
- 不接入微软账号，不做与 Outlook Tasks 的互通（最多做一次性导入）。
- 不做端到端加密（E2EE 暂无计划，见 §11）。
- 不做 CRDT 富文本协同编辑；任务字段足够"字段级合并"。
- **不做多租户 SaaS**。服务端定位为单用户自托管（§9.3），不做计费、配额、租户隔离与滥用防护。
- **不做共享清单 / 指派**（涉及权限模型与成员管理，不在 MVP 也不在 v1）。
- **不做联邦 / 跨服务端账号互通**（导入导出已由 §3.5.6 覆盖）。
- **不把"无头模式"做成产品形态**。它只是 `--headless` 构建，供测试与 CI 使用（§3.4）；自定义前端走组件槽位（§3.3）。
- **不承诺抵御恶意的自定义 UI**。槽位机制防误用，不防同上下文注入；不做第三方 UI 市场或插件生态（§3.3.2）。
- **不做含附件的备份**（v1，且无排期）。附件不进入任何导出格式，导出前弹窗告知损失（§3.5.6.2）。**触发条件**：等附件功能真正被使用、且有用户明确提出"要能备份附件"时再设计；在那之前不预留接口、不做半成品——完整 zip 备份涉及体积、断点续传、存储配额，是独立工程量。

### 1.3 核心工程指标

| 指标 | 目标 |
| --- | --- |
| 离线可写 | 100% 操作可离线，本地落盘即生效 |
| 默认模式 | **纯本地，零网络请求**；首次启动不询问服务器、不注册账号；直接进入「守拙 / Tasks」 |
| 模式切换 | 本地 ↔ 在线可逆：开启同步不丢本地数据，关闭同步保留本地库 |
| 同步延迟（在线，单设备改动→另一端可见） | P95 < 300ms 同区域（WS 直推），< 800ms 跨区域 |
| 断线恢复 | 重连到补齐增量 < 2s（按游标续传，不全量重拉） |
| 传输可配置 | 服务器地址 / 传输方式 / 编码 / 批量 / 心跳均可在设置里改，且有 `auto` 自动降级 |
| 冷启动首屏 | < 300ms（本地 SQLite 直读） |
| 同步流量 | 增量，稳态每次 < 2KB；全量 bootstrap 压缩后 < 200KB / 万条任务 |
| 前端可替换开销 | 覆盖单个槽位 < 10KB 额外 JS；槽位 props 变更走版本化 |
| 冲突 | 不丢数据、自动收敛、无需人工介入 |
| **MVP 范围** | Web 端本地可用（PWA 离线）+ 导出 + 可选同步到单用户自建服务端 |

---

## 2. 用 REA 要回答的问题（调研计划）

REA 的价值在于：**在我们动手设计协议之前，先把 To Do 的真实同步语义搞清楚**，避免"拍脑袋设计一个自己觉得合理的同步模型"。以下结论都要带证据（请求/响应样本、字段语义、边界行为），不能只给结论。

### 2.1 调查对象与手法

| 层级 | 对象 | REA 手段 | 我们要的东西 |
| --- | --- | --- | --- |
| 客户端行为 | Microsoft To Do Windows / Android | `browser` / ADB / 进程抓包（HAR、SAZ） | 同步请求时序、增量游标形态、push 的字段集合 |
| Electron/JS 层（若为 JS 壳） | 解包后的 app 目录 | `npx rea-agents@latest analyze-javascript-application <path> --json` | 同步模块、IPC 边界、本地存储 schema |
| 本地库 | 客户端 SQLite / IndexedDB | `inspect_sqlite_database` 等 | 表结构、字段、是否有 `rev`/`seq`/`tombstone` |
| 冲突语义 | 双设备人为制造冲突 | 抓包 + 对比 | 并发改同一字段谁赢、删除与编辑如何裁决 |

> 注：To Do 桌面端是否为 Electron/MSIX 需先确认，这决定了上面第二行是否适用。**未确认前不要假设。**

### 2.2 必须产出的 8 个结论

1. 增量拉取的游标是什么（时间戳？全局序号？delta token/skiptoken？能否跨设备复用）？
2. push 的粒度是"整实体覆盖"还是"字段补丁"，是否带客户端版本号做乐观并发？
3. 并发改同一任务不同字段，是否两边都保留（字段级合并）还是整条覆盖？
4. 删除是硬删还是墓碑（tombstone）？墓碑保留多久？离线设备回来后能否拿到墓碑？
5. "我的一天"（朝夕 / My Day）是否每天服务端重置，还是客户端按本地日期过滤？
6. 重复任务的完成状态存在哪里（系列 / 单次实例），跨设备如何一致？
7. 提醒是服务端推送还是客户端本地调度？多设备会不会重复弹通知？
8. 首次登录的全量同步，单页大小、分页方式、是否压缩。

### 2.3 产出物

- `docs/research/todo-sync-findings.zh-CN.md`：每条结论 → 证据（抓包片段/反编译片段路径）→ 置信度。**（模板已建，调研结论待补）**
- `fixtures/*.har`：脱敏后的请求样本，作为我们协议设计的对照物。
- 一份"我们采用 / 不采用"的对照表（本文 §4、§5 的设计依据）。

### 2.4 合规红线

只分析**我们自己有权检查的客户端副本**，只提取**行为与协议语义**；不反编译复制其业务代码/资源，不使用其商标与图标，不绕过任何授权校验。

---

## 3. 总体架构

```
┌──────────── 多端客户端（1 份代码 + 3 个薄壳）────────────┐
│  apps/app (React+Vite)  ← 唯一业务/UI 代码               │
│  shells/desktop (Tauri v2)   shells/mobile (Capacitor)   │
│                                                          │
│  packages/core      View 模型 + 命令 + 订阅（唯一入口）    │
│  packages/ui        槽位契约 + 默认实现 + 设计 token       │
│  packages/domain   实体类型 + zod 校验 + RRULE 展开       │
│  packages/storage  SQLite schema (Drizzle) + 适配器       │
│  packages/sync     同步引擎 + 传输适配器(ws/http)         │
│  packages/platform PlatformAdapter 接口 + 三端实现        │
└──────────────────────────┬───────────────────────────────┘
                           │
        ┌──────────────────┴─── 运行时二选一 ──────────────────┐
        │                                                      │
   【默认】本地模式                                     【可选】在线模式
   零网络请求                                            WSS /v1/sync/ws
   core → storage                                        HTTPS 降级
        │                                                      │
        │                        ┌─────────────────────────────┴──────┐
        │                        │  服务端（二选一，协议相同）          │
        │                        │  apps/server        Node/Fastify   │
        │                        │  apps/server-cf     Workers DO     │
        │                        └────────────────────────────────────┘
```

服务端内部（两版结构一致，仅存储与扇出实现不同）：

```
apps/server (Node)              apps/server-cf (Workers)
├─ api/  鉴权/pull/push/caps    ├─ index.ts    路由 + WS 升级 + Cron
├─ ws/   帧编解码/ack/背压       ├─ user-do.ts  每用户一个 DO（core+存储+扇出）
├─ core/ changes / merge         ├─ core/       共用逻辑（同源）
├─ fanout/ PG NOTIFY / Redis     ├─ registry    D1：账号/设备/用户目录
├─ worker/ 提醒/裁剪             └─ R2           附件
└─ PostgreSQL + S3
```

### 3.1 关键选型与理由

| 决策点 | 选择 | 理由 |
| --- | --- | --- |
| **默认形态** | **纯本地：无服务器、无账号、零网络请求** | 绝大多数个人清单需求不需要服务器；先保证"打开就能用"，再让用户按需开启同步 |
| **在线形态** | **可选开启，指向任意符合 §6 的服务端** | 多端同步是增强能力，不是使用前提 |
| 同步内核 | **自研"变更日志 + 字段级 LWW"** | 语义可解释、易调试、实现成本低于 CRDT；任务类数据天然以字段为单位 |
| 导出格式 | **JSON（默认）/ YAML（可读）/ Markdown（有损）**；默认不含墓碑与附件 | 前两者无损可导入；默认导出"看得见的数据"而非数据库转储 |
| 冲突时间 | **HLC（混合逻辑时钟）** | 设备时钟不可信；纯 wall clock 会在手机时间乱时倒流 |
| 增量拉取 | **每用户单调序号 `seq`** | 比时间戳可靠（无时钟偏斜/重复），比 delta token 简单（token 无法表达"变更日志被裁剪"这类情况） |
| 传输层 | **默认 WebSocket 双工：二进制帧 + 累积 ack + 断线按游标补齐；HTTP/SSE 自动降级** | 提交后立即直推，延迟最低；序号 + ack 保证不丢不重；受限网络下可降级 |
| 协议可配置 | **服务器地址 / 传输方式 / 编码 / 心跳 / 批量全部走配置，并以服务端 `capabilities` 协商** | 满足"自行设置 + 自定义服务器"；协议以规范形式发布，不绑定我们的实现 |
| 本地库 | **SQLite（每端一份）** | Web 用 OPFS-SQLite，移动用 Capacitor SQLite，桌面用 Rust 侧原生 SQLite；schema 完全一致 |
| 客户端交付顺序 | **Web 先行**；桌面/移动薄壳在 MVP 之后 | 一个 OPFS 适配器就能跑通全链路，验证成本最低 |
| UI 数据源 | **SQLite 是唯一真源**，内存缓存只做渲染加速 | 保证"离线即真"、重启不丢状态 |
| 桌面/移动壳 | **1 个 React 应用 + Tauri 桌面 / Capacitor 移动薄壳** | 业务代码只写一份；壳是配置 + 平台能力适配，不是第二个技术栈 |
| 前端可替换 | **组件注册表：全部页面都有槽位（含登录/设置），敏感动作由内核代管** | 整份 UI 都能换；但**同上下文 ≠ 安全隔离**，v1 只防误用不防恶意（§3.3.2） |
| 插件热加载 | **v1 不做**（§13 决策 19） | 加载任意第三方代码需要信任模型；先只支持"引包 + 覆盖槽位"的编译期定制 |
| 无头构建 | **`--headless` 构建配置，仅用于测试/CI** | 把 UI 从等式里拿掉，直接测内核；不暴露端口，不成为运行时开关 |
| 后端部署 | **两种参考实现**：`apps/server`（Node/PG，单用户自托管，§9.3）· `apps/server-cf`（Workers/DO/D1/R2，零运维演示） | 证明协议与实现解耦；客户端只认 §6，换服务端零改动 |
| 示例服务端 | **Cloudflare Workers + Durable Objects（每用户一个 DO）** | DO 单线程天然满足"每用户串行 seq"，且同时是 WS 扇出点，省掉跨实例广播 |

### 3.2 目录结构

```
repo/
├─ apps/
│  ├─ app/              # 唯一前端应用（React 19 + Vite）
│  │  ├─ index.html
│  │  └─ src/
│  │     ├─ features/   # 清单、任务、我的一天…
│  │     └─ platform/   # 只调 adapter，禁止平台分支
│  ├─ server/           # Fastify：api + ws + fanout + core + worker
│  └─ server-cf/        # Cloudflare Workers：DO + D1 + R2（示例/零运维）
├─ shells/
│  ├─ desktop/          # Tauri v2：配置 + 托盘/自启/更新（目标 < 500 行）
│  └─ mobile/           # Capacitor：配置 + 原生插件清单（目标 < 500 行）
├─ packages/
│  ├─ domain/           # 实体、zod、字段白名单、RRULE
│  ├─ storage/          # Drizzle schema、迁移、各端适配
│  ├─ export/           # 导出/导入：JSON · YAML · Markdown ★
│  ├─ core/             # View 模型 + 命令 + 订阅（唯一业务入口）
│  ├─ sync/             # outbox、时钟、引擎状态机、冲突应用
│  │  └─ transports/    # ws-duplex · sse-pull · http-pull · auto
│  ├─ ui/               # 槽位契约 + 默认实现 + 设计 token  ★对外发布
│  ├─ platform/         # PlatformAdapter 接口 + web/desktop/mobile 实现
│  ├─ server-core/      # 服务端业务逻辑（changes/merge/seq），Node 与 Workers 共用 ★
│  └─ sync-conformance/ # 协议一致性套件（自定义服务端用）
└─ docs/
   ├─ adr/              # 架构决策记录（0001~0005 + 索引）
   ├─ protocol/         # ws-v1 规范 + 帧 JSON Schema（已写）
   ├─ research/         # REA 调研记录（模板已建）
   ├─ naming.zh-CN.md   # 命名：刻漏 / Clepse（别名 kelou）+ 四个内置清单
   └─ design.zh-CN.md
```

### 3.3 前端可替换：组件注册表

目标：整份 UI（不是只有配色）都能被替换，且**默认组件与自定义组件可以混用**。做法不是"再写一个无头应用"，而是把界面拆成有名字的槽位，每个槽位有默认实现、可被覆盖。

```ts
// packages/ui/src/registry.ts
export interface UiSlots {
  // 普通槽位：完全自由
  AppShell: FC<AppShellProps>;
  ListSidebar: FC<ListSidebarProps>;
  TaskRow: FC<TaskRowProps>;
  TaskDetail: FC<TaskDetailProps>;
  QuickAdd: FC<QuickAddProps>;
  DayView: FC<DayViewProps>;
  EmptyState: FC<EmptyStateProps>;
  // 特权槽位：可换外壳，敏感动作由内核代管（§3.3.1）
  Login: FC<LoginProps>;
  Settings: FC<SettingsProps>;
  ServerConfig: FC<ServerConfigProps>;
  DeviceList: FC<DeviceListProps>;
  // …全部可见区域都有槽位，没有"只能我们用"的页面
}

// 用户侧：只覆盖想改的，其余沿用默认
createApp({
  root,
  overrides: {
    TaskRow: MyTaskRow,        // 只换行样式
    Login: MyLoginShell,       // 换登录外壳（凭证仍由内核收集）
  },
  token: { '--accent': '#0a7' },  // 配色单独一层
});
```

五条设计约束：

1. **槽位契约只收 `Props`，不收内部状态**。`TaskRowProps` 里是已算好的 `view: TaskView` 和 `actions`（带 `opId` 语义），自定义组件拿不到 `db`、`rev`、`field_clocks`——想绕过内核也绕不过去。
2. **`actions` 按槽位裁剪**。`TaskRow` 只拿到 `complete/updateTitle/move/delete`，拿不到 `exportData`、`deleteAccount`、`revokeDevice`；能力随槽位下发，不是全局一把梭。
3. **props 用 zod 定义并版本化**（`uiContractVersion`）。加字段是非破坏性变更；删改字段才升版本，并保留上一版 props 至少一个主版本。
4. **槽位可缺席**：移动端不渲染 `ListSidebar`，自定义也可以只覆盖 `DayView`。缺失的槽位用默认实现兜底，不允许白屏。
5. **默认 UI 与自定义 UI 走同一套 `packages/core`**（§5.9），不存在"我们的 UI 走一条路径、你的走另一条"。

三种使用方式，成本递增：

| 需求 | 做法 | 改动量 |
| --- | --- | --- |
| 换配色/圆角/字体 | 设计 token（CSS 变量） | 几行 |
| 换组件外观/布局 | 覆盖 1~N 个槽位 | 几十行 |
| 整站自绘 | 覆盖全部槽位，或直接用 `packages/core` 写自己的渲染层 | 自行决定 |

发布形态：`@app/ui` 提供默认槽位与类型；用户自定义 UI 是一个**调用 `createApp` 并传 `overrides` 的小项目**，不是 fork 我们的仓库。这样升级主版本时只需处理 props 变更，不必反复 rebase。

#### 3.3.1 特权槽位：可替换，但凭证不可触碰

登录、设置、服务器配置、设备管理这四类页面必须可换外壳，否则"全部可替换"就是空话；但它们直接接触凭证与账号控制权，是钓鱼与提权的天然入口。因此按**外壳可换、敏感面由内核持有**处理：

| 槽位 | 自定义 UI 能做的 | 内核强制持有、拿不到的 |
| --- | --- | --- |
| `Login` | 布局、品牌、背景、说明文案、调用 `actions.beginLogin()` | 账号密码输入、验证码、token 写入、刷新逻辑 |
| `Settings` | 分组、排版、开关样式 | **安全区**（改密码、二次验证、会话列表、删除账号）、**服务器区**（地址/传输/证书） |
| `ServerConfig` | 表单外观、字段排布、调用 `actions.testConnection()` | URL 校验、token 保存位置、证书固定校验 |
| `DeviceList` | 列表样式、排序 | 设备指纹、撤销设备的实际调用 |

四条工程约束（**注意：不是安全边界**，见 §3.3.2）：

1. **凭证从不以明文进入自定义组件**。`Login` 槽位拿不到 `email/password` 的受控值，只能调 `actions.beginLogin()`；内核随后渲染**自己的**凭据表单（独立 DOM 子树，`data-kernel-owned`），提交后自行换取 token。这挡得住"把密码存进组件 state"，但挡不住同上下文脚本直接读 DOM（§3.3.2）。
2. **不可移除的宿主区块**。`Settings` 里 `SecuritySection` 与 `ServerSection` 由 `createApp` 在渲染后强制挂载；若发现被卸载/隐藏，立即回退到默认 Settings 并记录一条警告。自定义 UI 只能给它们换位置，不能删除。
3. **能力按槽位下发**（见约束 2）。所有权级操作（导出全量数据、删除账号、撤销设备）不经过任何槽位，只由内核的宿主区块触发。
4. **来源提示**。特权槽位渲染时注入 `data-ui-origin="custom"`，并在凭据表单上加一行不可移除的说明（"此界面由第三方提供，凭证由应用直接处理"）。这不是技术防护，是给用户的知情线索。

由此，自定义 UI 的信任边界可以一句话概括：**它可以决定"看到什么、怎么排"，不能决定"凭证去哪、账号被谁控制"**。

#### 3.3.2 这套机制能防什么、不能防什么

上面四条是**工程约束**，不是安全边界。必须说清楚，否则容易被误读成"内置了防护"。

**根本限制**：自定义 UI 与内核运行在同一个 JS 上下文、同一个文档、同一个源里。因此它能 hook `fetch`/`XMLHttpRequest`、读 DOM、覆写模块导出、拦截事件监听、直接读 IndexedDB/OPFS。任何"我们把凭证藏在另一个组件里"的做法，在同一上下文里都只是**提高读取门槛**，不是**阻止读取**。

按对手能力分三档：

| 对手 | 典型行为 | 四条约束的效果 |
| --- | --- | --- |
| **误用**（最常见） | 把密码存进自己的 state、卸载安全区、误删 `actions` 调用 | ✅ 有效：拿不到 props、宿主区块回退、能力白名单挡住越权调用 |
| **好奇/低能力篡改** | 改 CSS 诱导点击、伪造输入框、隐藏警告文字 | ⚠️ 部分有效：自己的伪造框拿不到值，但**能读内核子树的 DOM**；提示可被 CSS 覆盖 |
| **主动恶意** | 写任意 JS：hook 请求、读库、偷 token | ❌ 无效：同源同上下文，无法阻止 |

具体来说，以下四件事**防不住**，必须如实告知：

1. **读内核渲染的输入框**。`data-kernel-owned` 只是标记，不构成隔离；恶意组件用 `document.querySelector` 就能读到用户正在输入的密码。
2. **直接读本地库**。Web 端 OPFS/IndexedDB、桌面端 SQLite 对运行中的同源脚本可读——所以"导出全量数据不经过槽位"只在**正常调用路径**上成立，挡不住恶意代码直接查库。
3. **劫持出站请求**。hook `fetch` 即可拿到 `Authorization` 头或改写请求体。
4. **篡改我们的检测**。卸载检测、`data-ui-origin` 标记都在它可控的上下文里，可以被绕过或伪造。

**因此 v1 的承诺必须限定为**：

- ✅ 内核的业务逻辑（时钟、幂等、字段白名单、同步语义）不能被自定义 UI **绕过**——它只能调用封装好的 `actions`。
- ✅ 常见误用不会造成数据损坏或账号失控。
- ✅ 安装第三方 UI 时，用户能看到"这是第三方界面"的提示。
- ❌ **不承诺**抵御主动恶意的自定义 UI。

**真正的隔离要换机制**，不在当前范围：

| 方案 | 效果 | 代价 |
| --- | --- | --- |
| `<iframe sandbox="allow-scripts">` + 不同 origin + `postMessage` 桥 | 恶意 UI 读不到内核 DOM 与存储；token 不出 iframe | 需要重做槽位契约（异步、序列化）、样式隔离、性能开销；等于回到被否决的 RPC 形态 |
| 仅暴露"脱敏代理"（自定义 UI 只拿到视图数据，所有写操作与请求经内核代理） | 请求不可劫持 | 灵活度下降，复杂交互（拖拽排序）需专门协议 |
| 原生壳内独立 WebView / 独立进程 | 最强的隔离 | 平台相关工作量大，Web 端无对应能力 |

**结论**：v1 的定位是"**安装者自担风险的深度定制**"——适合自己改自己的实例，适合团队内分发可信 UI。**不适合**作为第三方 UI 市场或插件生态的安全基础。如果未来要做后者，必须先切到 iframe 隔离模型，届时 §3.3 的槽位契约需要重新设计（这一点已记入风险表）。

因此在分发形态上，v1 明确：

- 自定义 UI 是**用户自己编译的**，不是下载来的二进制包；
- 安装他人的 UI 配置时，UI 明确提示"该界面由第三方提供，可读取你的数据"，并要求二次确认；
- 不提供签名、沙箱、权限声明等机制——**没有就不假装有**。

### 3.4 无头构建：只服务于测试与 CI

无头**不是产品形态，也不是开发流程的一部分**，而是 `apps/app` 的一种构建配置，用途是把 UI 从等式里拿掉，让测试直接打内核：

```bash
pnpm build --headless      # 产出 dist-headless/，不含任何 React 组件
```

| 用途 | 说明 |
| --- | --- |
| 收敛/契约测试 | 在 Node 里跑 `core + sync + storage`，不需要浏览器渲染 |
| CI 性能基线 | 测量同步与查询耗时，排除 UI 抖动 |
| 冒烟测试 | 不启动 UI 也能验证"登录 → 拉取 → 写入 → 推送"全链路 |
| 故障复现 | 用户报同步问题时，可直接用其数据快照在无头模式重跑 |

约束：

- **默认构建永远是完整 UI**。`headless` 需要显式 flag，不提供运行时开关，避免线上误开。
- 无头产物**不导出任何 RPC 端口、不监听 socket**，只是同一份内核在 Node/jsdom 下运行。这样"跨站调用""iframe 白嫖"这类攻击面直接不存在。
- 自定义前端的正确路径是 §3.3 的槽位覆盖，或直接依赖 `packages/core` 写自己的渲染层，**不是**打开无头构建当 API 用。

### 3.5 两种运行模式：默认纯本地，在线同步可选

这是本方案的**产品定位**，不是部署选项：默认不需要服务器、不需要账号、不发一个网络请求。

| | **本地模式（默认）** | **在线模式（可选）** |
| --- | --- | --- |
| 数据位置 | 仅本机 SQLite | 本机 + 服务器 |
| 账号 | 无 | 有（登录后才有） |
| 网络 | 零请求（仅可选检查更新） | WS 长连接 + HTTP 降级 |
| 多端 | ❌ | ✅ |
| 首次启动 | 直接进清单页 | 需先配置服务器并登录 |
| 数据迁移 | **导出/导入（JSON · YAML · Markdown）** | 自动增量同步 |

#### 3.5.1 关键决定：本地模式也写 HLC 与 `opId`

看起来最优解是"本地模式不生成时钟，开启同步时再补"。**但这样会丢因果信息**：两台设备各自离线半年后首次开启同步，所有字段都没有时钟，只能退化成"按上传时间覆盖"，用户会丢掉一半编辑。

因此：**无论哪种模式，写入时都生成 `fieldClocks` 与 `opId`**。代价是每个字段约 40 字节、每次写入多一次 `crypto` 调用，可以忽略；收益是"开启同步"变成一次纯粹的增量上传，不需要任何数据重构。

这条决定的价值在演示和迁移时最明显：用户从"只在本机用"变成"想在手机上也看"时，不需要理解任何同步概念，点一下开关即可。

#### 3.5.2 `packages/core` 不依赖 `packages/sync`

```
本地模式:   UI → core → storage
在线模式:   UI → core → storage
                          ↕ (仅在线模式挂载)
                        sync → transport → 服务器
```

- `core` 的命令只写本地库（含时钟与 outbox 条目），**从不直接调用 transport**。
- `sync` 是一个可挂载/卸载的旁路组件：在线模式下它消费 outbox 并应用远端变更，本地模式下它根本不被实例化。
- 因此"是否在线"是一个**运行时开关**，不是构建变体，也不产生两份代码路径。

#### 3.5.3 模式切换的语义

| 动作 | 行为 | 必须保证 |
| --- | --- | --- |
| 本地 → 在线 | 配置服务器 → 登录 → **把本地数据带上去**：先全量推送本地实体与 outbox，再拉服务端变更 | 本地数据一条不丢；同 id 冲突按 §5.4 裁决 |
| 在线 → 本地 | 关闭同步 → 卸载 transport → 保留本地库 | 本地库保持可用；提示"其他设备的改动将不再到达" |
| 在线 → 换服务器 | 视为"导出 + 导入"：不做跨服务端合并 | 明确警告，避免用户以为能自动融合两套数据 |
| 卸载/清空站点数据 | **数据全丢** | 本地模式必须提供导出备份，并在首次使用时提示风险 |

**"带上去"的具体流程**（默认行为，不是选项）：

1. 用户开启同步并登录成功后，先展示一次确认：**"将把本地的 N 个清单、M 个任务上传到 <服务器>。继续？"**
2. 确认后进入**上传阶段**：按 `created_at` 顺序分批推送本地实体（每批 ≤ 200，复用 §5.3 的 push），UI 显示进度条。
3. 上传完成后再进入**拉取阶段**：`bootstrap` 补齐服务端已有数据，按 §5.4 合并。
4. 若上传中途失败，保留本地 outbox 条目，恢复后从断点继续；**不允许回滚成"只拉不推"**，否则用户会以为数据丢了。

这一步之所以必须默认"带上去"而不能"空数据起步"：用户的本地数据是他真正在用的东西，而服务端通常是空的。默认为空等于强制用户先导出再手工作业，是最常见的"同步开启即数据消失"事故来源。

#### 3.5.4 本地模式的代价（必须告知用户）

- **无多端**：这是模式定义的必然结果，不是缺陷。
- **浏览器存储可能被清理**：Web 端数据在 OPFS/IndexedDB，用户清站点数据、浏览器回收空间、隐私模式退出都会丢。因此本地模式下：
  - 首次使用提示"数据仅存在此浏览器，建议定期导出"；
  - 提供一键导出/导入（格式见 §3.5.6）；
  - 桌面/移动壳的数据在应用目录下，风险显著低，但仍提供导出。
- **无账号 = 无云端找回**：设备丢失即数据丢失，这一点必须在产品文案里直说。

#### 3.5.5 在线模式的最小化

在线模式不是"必须有我们的服务端"，而是"必须有一个符合 §6 规范的服务端"：

- 官方参考实现：`apps/server`（Node/Fastify，可 `docker run`）。
- **演示实现：`apps/server-cf`（Cloudflare Workers + Durable Objects + D1/R2）**，见 §9.2。
- 第三方实现：跑通 `packages/sync-conformance` 即可接入。

本地模式下这些一律不参与构建产物（transport 代码按需动态导入）。

#### 3.5.6 导出格式：JSON / YAML / Markdown

三种格式面向三种不同用途，**只有前两种能无损往返**：

| 格式 | 用途 | 完整度 | 可导入 | 体积（1 万任务） |
| --- | --- | --- | --- | --- |
| **JSON** | 备份与恢复（默认） | 完整：含 `id`/`rev`/`fieldClocks`/`opId` | ✅ 无损 | ~6 MB |
| **YAML** | 人工阅读、Git 版本化、脚本处理 | 完整（字段集同 JSON） | ✅ 无损 | ~5 MB |
| **Markdown** | 分享和导入清单 | **有损**：清单、任务、子步骤、完成状态、截止日期与星标 | ✅ 新增条目 | ~300 KB |

三条硬规则，适用于全部格式：

1. **默认不含墓碑**。导出的是"看得见的数据"，不是数据库转储（§3.5.6.1）。
2. **不含附件**。导出前必须弹窗告知（§3.5.6.2）。
3. **不含凭据**。`token`、`refreshToken`、`serverUrl` 一律不写入；UI 配置的导出是独立功能。

**JSON（`todo-backup.json`）**：单一文件，顶层带版本与校验信息，便于将来迁移与校验完整性：

```jsonc
{
  "format": "todo-export",
  "formatVersion": 1,
  "schemaVersion": 3,
  "exportedAt": "2026-11-23T10:00:00Z",
  "deviceId": "d_7f3a",
  "options": { "includeDeleted": false, "includeAttachments": false },
  "counts": { "lists": 12, "tasks": 1043, "checklistItems": 2210, "deleted": 0, "attachments": 7 },
  "data": {
    "lists": [ /* 完整实体行，含 fieldClocks */ ],
    "tasks": [ /* … */ ],
    "checklistItems": [ /* … */ ]
  }
}
```

`options` 字段如实记录本次导出做了什么取舍，导入时据此决定如何合并——这一点比 `counts` 更重要，见 §3.5.6.1。

**YAML（`todo-backup.yaml`）**：与 JSON 完全等价的字段集，只是可读性更好。两个实现细节必须处理，否则会出现"导出再导入后数据变了"：

- **日期不加引号会被解析成 `Date` 对象**（YAML 1.1/1.2 都有隐式类型）。导出时对 `due_date`、`created_at` 等一律加引号，或统一用字符串序列化。
- **`yes`/`no`/`on`/`off` 在 YAML 1.1 里是布尔值**。布尔字段必须显式输出 `true`/`false`，不要用简写。

因此导出器**不复用通用 YAML 序列化默认行为**，而是显式 schemas 输出；导入器用严格模式解析，遇到类型不符直接报错而非静默转换。

**Markdown（`clepse.md`）**：按清单分节，任务用复选框表示状态，缩进表示子步骤：

```markdown
# 工作

- [ ] 写周报
  - [x] 收集数据
  - [ ] 补充图表
- [x] 提交报销
  截止：2026-11-20 · ⭐

# 生活
- [ ] 买牛奶
```

按 GFM 任务列表解析 UTF-8 Markdown。跳过普通段落和围栏代码块，将嵌套复选框合并为一层子步骤，写入前展示预览。支持示例中的可选截止日期和星标。每个包含任务的标题都会创建新清单，即使存在同名清单。首个标题前的任务归入「守拙」。确认后在一个事务内生成新 ID、字段时钟和操作记录。重复导入会产生重复条目。

Markdown 省略备注、「朝夕」日期、提醒、重复规则、ID、时钟、墓碑和附件，无法完整还原原始数据。下文的墓碑选项只适用于 JSON/YAML。

#### 3.5.6.1 墓碑（已删除条目）：可选，默认不带

"最近删除"里的条目是墓碑（§4.1 的 `deleted_at`）。默认**不导出**它们，因为大多数人导出是为了阅读、迁移到别处、或给同事看——塞进一堆 `deletedAt` 会让人误以为没删干净。

| 选项 | 内容 | 体积影响 | 适用 |
| --- | --- | --- | --- |
| **默认（不含墓碑）** | 只导出存活实体 | — | 日常备份、迁移、分享 |
| **含墓碑**（`includeDeleted: true`） | 额外输出 `deleted: { lists: [], tasks: [], ... }` 分组 | +5%~15% | 完整数据库备份、换设备时的精确还原 |

含墓碑时用**独立分组**而非混在主表里，避免 `data.tasks` 里混着已删条目：

```jsonc
{
  "data": { "lists": [...], "tasks": [...], "checklistItems": [...] },
  "deleted": { "lists": [...], "tasks": [...], "checklistItems": [...] }   // 仅 includeDeleted 时出现
}
```

**必须写清的语义代价**：不含墓碑的导出，导入时**无法传播删除**。

- 导入到**空库**：没有问题，删掉的东西本来就"不存在"。
- 导入到**非空库**：本地已删除、但目标库里还活着的条目，不会因为导入而被删除。这在"两台设备互相同步"场景下会造成困惑。

因此导入器按 `options.includeDeleted` 分流：

| `includeDeleted` | 导入行为 |
| --- | --- |
| `false`（默认导出） | 只做"新增 + 更新"，**不执行删除**；UI 提示"此备份不含删除记录，已删除的条目不会同步" |
| `true` | 完整合并，含墓碑，删除状态正确传播 |

这个区别不写清楚，用户会以为"导出再导入 = 完整还原"，然后在多设备场景里发现已删任务又出现了。

#### 3.5.6.2 附件：不导出，导出前弹窗告知

附件不进入任何导出格式。原因很直接：文本备份加二进制会毁掉所有三种格式的可用性——JSON/YAML 里塞 base64 会让文件从 MB 级炸到 GB 级，Markdown 更是完全无法阅读；而放链接则在换设备、换服务器后必然失效。

**导出前必须弹窗**，内容固定（不可由自定义 UI 覆写，属于 §3.3.1 的所有权操作）：

```
本次导出不包含附件

将导出：12 个清单、1043 个任务
不包含：7 个附件（合计 24.3 MB）

附件只存在于当前设备和服务器上。换设备或清空本地数据后，
附件将无法通过此备份恢复。

[ 了解，继续导出 ]   [ 取消 ]
```

弹窗必须满足：

- **列出附件数量与总体积**，否则用户无法判断损失有多大；
- 数量为 0 时**不弹窗**（避免无意义的打扰）；
- 文案里明确"附件无法通过此备份恢复"，不能说成"可能无法"；
- 导出完成后，结果提示里再重复一次"附件未包含"。

附件功能本身在 v1（§1.1），但**附件备份**明确不在任何已排期的范围内（§1.2）。需要单独设计"导出含附件的 zip"，那是一个不同的产品：体积、断点续传、存储配额都要重做。当前阶段的选择是**明确告知缺失**，而不是给一个换设备就失效的链接。

触发条件写在这里，避免以后被问"为什么不做"：**等附件真正被使用、且有用户明确提出要备份附件时再设计**。在那之前不预留扩展点——半成品接口比没有接口更难改。

**共同约定**：

- 导出走**内核的宿主区块**，不经过任何自定义 UI 槽位（§3.3.1 的所有权操作）。
- 导出内容按 `(list.sort_key, list.id, task.sort_key, task.id)` 稳定排序，便于 diff——这让"定期导出进 Git"成为可行的备份方式。
- JSON/YAML 导入前校验 `formatVersion` 与 `schemaVersion`，拒绝不兼容的文件。
- JSON/YAML 按 `id` 匹配，冲突按 §5.4 的字段级时钟裁决。Markdown 导入只新增条目。

---

## 4. 数据模型

### 4.1 实体与字段

所有实体共享的**同步列**：

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | uuidv7 | 客户端生成，天然按时间有序，无自增冲突 |
| `user_id` | uuid | 归属 |
| `rev` | bigint | 服务端实体版本，每次写入 +1 |
| `field_clocks` | jsonb | `{ "title": "<HLC>", ... }` 字段级版本 |
| `deleted_at` | timestamptz? | 墓碑标记，非硬删 |
| `created_at` / `updated_at` | timestamptz | 服务端写入时间（不参与冲突裁决） |

**lists**

```sql
create table lists (
  id uuid primary key,
  user_id uuid not null,
  name text not null default '',
  color text,                    -- 'red' | 'blue' | ... 或 #RRGGBB
  icon text,                     -- 语义化图标名，前端映射
  sort_key text not null,        -- lexorank
  kind text not null default 'user',  -- 'tasks'(守拙) | 'reminders'(拾遗) | 'private'(一隅) | 'user'
  is_default boolean not null default false,
  rev bigint not null default 1,
  field_clocks jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

四个内置清单在首次启动时由迁移脚本创建，`kind` 唯一，**不可删除、不可改 `kind`**；用户自建清单 `kind = 'user'`。

| kind | 中文 | 英文 | 行为约束 |
| --- | --- | --- | --- |
| `tasks` | 守拙 | Tasks | 默认清单，任务无其他归属时的落点；`is_default = true` |
| `reminders` | 拾遗 | Reminders | 进入此清单的任务必须有 `reminder_at`；从别处移入时若无提醒，弹出时间选择 |
| `my_day` | 朝夕 | My Day | 虚拟视图，不是实体行；由 `tasks.my_day_date = today` 过滤。**所以它不占 `lists` 表** |
| `private` | 一隅 | Private | 需二次验证才能查看；验证方式见 v1 设计（本地 PIN / 系统生物识别） |

> `my_day` 是智能清单，与 To Do 的 My Day 一致：任务"加入我的一天"是 `my_day_date` 字段，而不是"属于某个清单"。因此 `kind` 不包含 `my_day`，也不存在对应 `lists` 行——这一点容易实现错，把 My Day 当成真清单会同时引入"任务能否属于多个清单"的问题。

**tasks**

```sql
create table tasks (
  id uuid primary key,
  user_id uuid not null,
  list_id uuid not null,
  title text not null default '',
  notes text not null default '',
  is_completed boolean not null default false,
  completed_at timestamptz,
  due_date date,                 -- 仅日期，避免时区漂移
  due_time time,                 -- 可选，配合 timezone
  reminder_at timestamptz,       -- 绝对时刻，由客户端按本地时区算出
  timezone text,                 -- 创建时设备的 IANA 时区，供重复/提醒展开
  importance smallint not null default 0,   -- 0 普通 / 1 星标
  my_day_date date,              -- 加入"我的一天"的日期；null = 未加入
  recurrence jsonb,              -- { rrule: 'FREQ=WEEKLY;BYDAY=MO', dtstart: '2026-11-19' }
  series_id uuid,                -- 重复任务：系列根 id
  occurrence_date date,          -- 重复任务：本实例对应日期
  sort_key text not null,
  rev bigint not null default 1,
  field_clocks jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on tasks (user_id, list_id, deleted_at, sort_key);
create index on tasks (user_id, my_day_date) where my_day_date is not null;
```

**checklist_items**（子步骤）：`id, user_id, task_id, title, is_completed, sort_key, rev, field_clocks, deleted_at`

**attachments**（v1）：`id, user_id, task_id, name, size, mime, sha256, object_key, rev, deleted_at`
同一任务下用 `sha256` 去重，避免多设备重复上传。

**devices**：`id, user_id, name, platform, last_seen_at, created_at`（用于 op 幂等与 HLC 的 `deviceId` 后缀）

### 4.2 关于"删清单时里面的任务怎么办"

不要级联立刻删。删除 list 只给 list 打墓碑；其下 tasks 由服务端在同一事务内批量打墓碑并各写一条变更。这样：
- 离线设备拉到的删除顺序稳定（同一次 push 拉取即完整）；
- 撤销删除（v1 的"最近删除"）只需清墓碑。

### 4.3 排序：LexoRank

`sort_key` 用字符串中值插入（如 `'a0'`、`'a0V'`），并发插入同位置时两端会得到相同 key。冲突处理：拉取时若同 key，按 `id` 字典序稳定排序，客户端本地按 `sort_key + id` 排序即可，无需额外协调。**建议直接采用 `sort_key + id` 复合排序，彻底省掉 rank 修复逻辑。**

---

## 5. 同步协议（逻辑层）

本章定义**同步语义**：什么算一个变更、如何增量、冲突怎么裁决。这些语义与传输方式无关——HTTP 批量接口（§5.2/§5.3）与 WebSocket 双工帧（§6.3）映射到同一套语义，服务端只有一份 `core/merge` 实现。

| 层 | 内容 | 可替换性 |
| --- | --- | --- |
| L1 语义（本章） | 实体、`rev`、字段时钟、`seq` 游标、墓碑、合并规则 | **固定**，换协议也必须满足 |
| L2 传输（§6） | 帧格式、ack/背压、游标补齐、心跳、压缩 | **可配置**，`ws-duplex` / `http-pull` / `sse-pull` |
| L3 发现（§6.4） | `capabilities`：协议版本、传输、编码、批量上限 | 服务端声明，客户端据此裁剪配置 |

### 5.1 变更日志（服务端唯一的"增量源"）

```sql
create table changes (
  user_id uuid not null,
  seq bigint not null,              -- 每用户单调递增
  entity_type text not null,        -- 'list' | 'task' | 'checklist_item' | 'attachment'
  entity_id uuid not null,
  rev bigint not null,
  op text not null check (op in ('upsert','delete')),
  payload jsonb,                    -- upsert = 全量实体快照；delete = null
  origin_device_id text not null,   -- 谁写的：用于同设备回声抑制与排查
  created_at timestamptz not null default now(),
  primary key (user_id, seq)
);
create index on changes (user_id, created_at);   -- 供裁剪
```

序号分配：`update user_seq set last_seq = last_seq + 1 where user_id = $1 returning last_seq`，在**同一事务**内写入业务行 + changes 行。这样"行版本"和"日志序号"永远一致。

**为什么 payload 存全量快照而不是字段补丁**：拉取方可以乱序丢弃、可以重复应用（幂等），不需要维护"我缺了哪一版"。带宽用两层手段解决：① 同一拉取窗口内的同一实体只返回最新一条；② 响应 br/gzip 压缩。实测快照体积可控（一个任务 ~300B JSON）。

### 5.2 拉取：`GET /v1/sync/pull?cursor=<seq>&limit=500`

```sql
select * from (
  select distinct on (entity_type, entity_id) *
  from changes
  where user_id = $1 and seq > $2
  order by entity_type, entity_id, seq desc
) c
order by c.seq
limit $3;
```

响应：

```json
{
  "changes": [
    { "seq": 10231, "entityType": "task", "entityId": "0193...", "rev": 7, "op": "upsert", "payload": { ... } }
  ],
  "nextCursor": 10231,
  "hasMore": true,
  "serverTime": "2026-11-19T08:00:00Z"
}
```

- `nextCursor = 本次返回的最大 seq`（无返回则回传入参 cursor）。
- 客户端**必须**按 `seq` 应用，并在同一个本地事务里把 `cursor` 一起落盘 —— 保证"应用到的"和"记录到的"原子一致（断点续传不会跳、不会重放导致覆盖本地未推送改动）。
- 若某变更的 `rev <= 本地已知 rev`，直接跳过（幂等）。

**游标过期**：变更日志只保留 30 天（`worker` 每天裁剪）。客户端带 `cursor` 但 `cursor < minRetainedSeq` 时，服务端返回 `409 CURSOR_EXPIRED`，客户端走 bootstrap（§5.5）。

### 5.3 推送：`POST /v1/sync/push`

请求：

```json
{
  "deviceId": "d_7f3a",
  "baseCursor": 10231,
  "mutations": [
    {
      "opId": "op_01J8...",             // 客户端幂等键
      "entityType": "task",
      "entityId": "0193...",
      "op": "upsert",
      "baseRev": 6,                     // 本地看到的版本，仅用于统计/诊断
      "fields": { "title": "买牛奶", "isCompleted": true },
      "fieldClocks": {
        "title": "1763539200123-0001-d_7f3a",
        "isCompleted": "1763539201456-0000-d_7f3a"
      }
    }
  ]
}
```

服务端处理（每条 mutation 独立事务）：

1. `opId` 已存在 → 直接返回上次结果（幂等，重试安全）。
2. 校验:实体属于该 user、字段名在**白名单**内（`packages/domain` 与服务端共用同一份字段表）。
3. 对每个字段比较 `fieldClocks[field]` 与库中 `field_clocks[field]`：
   - 更大 → 接受该字段（并更新 clock）；
   - 更小 → 丢弃该字段（远端更新）；
   - 相等 → 按 `deviceId` 字典序仲裁（保证两端得出同一结论）。
4. 有字段被接受 → `rev + 1`，写业务行 + 写 `changes`（payload = 合并后的**全量**快照）。
5. 返回每条 mutation 的 `status: "applied" | "merged" | "stale"`、服务端最终实体快照、以及新的 `cursor`。

```json
{
  "results": [ { "opId": "op_01J8...", "status": "merged", "rev": 7, "entity": { ... } } ],
  "cursor": 10234
}
```

**客户端拿到 `merged` 的处理**：把服务端快照与本地"未推送字段"重新合并（本地时钟更大者胜），再更新 UI。这是"不丢本地输入"的关键一步。

### 5.4 冲突裁决矩阵

| 场景 | 结果 | 说明 |
| --- | --- | --- |
| A 改标题 / B 改备注 | 两边都保留 | 字段级 LWW，天然合并 |
| A、B 同时改标题 | 时钟最大者胜 | 平局按 deviceId；**败方文本留在本地"冲突副本"**（v1，见下） |
| A 完成 / B 改标题 | 都保留 | 不同字段 |
| A 删除 / B 编辑 | 删除胜（墓碑 LWW） | 编辑时钟若晚于删除时钟，则视为"复活"（可配置，默认关闭） |
| A 删清单 / B 往里加任务 | 任务也被打墓碑 | §4.2 同事务批量墓碑，避免"幽灵任务" |
| 并发插入同排序位 | 都保留，按 `sort_key + id` | 无需修复 |
| 重复提交同一 mutation | 幂等 | `opId` 去重 |
| 设备时钟被调到 2030 年 | 不污染 | HLC 取 `max(localWall, lastSeenRemote)+1`，且服务端对 `wallMs` 超前 > 5min 的时钟做截断 |

**"冲突副本"（v1 可选项）**：标题被覆盖时，把败方标题写进 `task.notes` 末尾的 `[冲突副本 2026-11-19] ...`，或单独 `conflicts` 表在 UI 提示。MVP 先只记日志，不做 UI。

### 5.5 首次同步 / 游标过期：`GET /v1/sync/bootstrap?limit=1000`

- 按 `(entity_type, id)` 稳定分页返回所有非墓碑实体 + 当前 `cursor`。
- 客户端在**空库**上可直接流式写入。
- 非空库（如更换设备、或游标过期）→ 客户端必须进入**合并模式**：先拉服务端快照，再按 §5.3 把本地 outbox 全部重推（时钟较新者胜），本地独有实体保留并推送。切勿"清库重建"，否则丢离线改动。

### 5.6 变更通知（与传输无关的约定）

语义只有一条：**任何写入提交后，服务端必须让该用户的其他在线会话尽快知道"有新 `seq`"**。

| 传输模式 | 通知方式 |
| --- | --- |
| `ws-duplex`（默认） | 直接在连接上推 `CHANGE` 帧（带数据），见 §6.3 |
| `sse-pull`（降级） | `event: poke` + `data: {"cursor":10234}`，客户端再 `GET /pull` |
| `http-pull`（最简） | 无服务端推送；前台 5s、后台 30s 轮询 |

三种模式下客户端**应用数据的路径完全相同**（`applyRemote`），差别只在"何时知道"。这正是传输可配置的前提：换传输不改同步语义。任何模式下重连后都必须补一次 pull，且以本地 `cursor` 为准（不信任连接层"我可能漏了"的假设）。

### 5.7 时钟：HLC

```ts
type Hlc = { wallMs: number; counter: number; deviceId: string };
// 序列化为可字符串比较的形式："<wallMs>-<counter 4 位>-<deviceId>"
```

更新规则：
- 本地事件：`wallMs = max(now, last.wallMs)`；同 `wallMs` 则 `counter+1`。
- 收到远端 clock：`wallMs = max(now, remote.wallMs, last.wallMs)`；若等于 `last.wallMs` 则 `counter = max+1`。
- `deviceId` 只做最终仲裁，不参与时间比较。

> 为什么不用 Lamport/纯计数器：设备加入/重置后计数器无法互相定位；HLC 兼顾"接近真实时间"（可读、可做留存策略）与"因果单调"。

### 5.8 客户端引擎状态机

```
        ┌──────────┐  app start / 网络恢复
        │  idle    │◄───────────────┐
        └────┬─────┘                │
   本地写入  │                      │ 完成
        ┌────▼─────┐   push 成功   ┌┴─────────┐
        │  dirty   ├──────────────►│ pulling  │
        └────┬─────┘               └────┬─────┘
             │ 指数退避(1s→60s, 抖动)     │ 有 hasMore
             └──────────────────────────►┘
```

伪代码：

```ts
// 1) 本地写入：先落库，再入 outbox，UI 立即更新
async function mutate(entityType, entityId, fields) {
  await db.transaction(async (tx) => {
    const clocks = pickClocks(fields);
    await applyLocal(tx, entityType, entityId, fields, clocks);   // 更新行 + field_clocks
    await tx.insert(outbox).values({ opId: ulid(), entityType, entityId, fields, fieldClocks: clocks });
  });
  scheduleSync();
}

// 2) 同步循环：push → pull，互斥单飞
async function syncOnce() {
  if (syncing) return; syncing = true;
  try {
    for (;;) {
      const batch = await takeOutbox(100);
      if (batch.length) {
        const res = await transport.push(batch, localCursor);
        await db.transaction(async (tx) => {
          await ackOutbox(tx, batch.map(m => m.opId));
          await applyServerSnapshots(tx, res.results);   // merged/stale 都按字段时钟合并
          await setCursor(tx, res.cursor);
        });
        continue;   // 还有积压就继续
      }
      const pulled = await transport.pull(localCursor, 500);
      await db.transaction(async (tx) => {
        for (const c of pulled.changes) await applyRemote(tx, c);  // 本地时钟更大则跳过该字段
        await setCursor(tx, pulled.nextCursor);                    // 与数据同事务
      });
      if (!pulled.hasMore) break;
    }
  } finally { syncing = false; }
}
```

要点：
- **push 先于 pull**：先把自己的改动送上去，减少"我拉到的其实是我自己刚改的"的无谓覆盖。
- **cursor 与数据同事务**：崩溃恢复不会重放/跳过。
- **单飞 + 退避**：网络差时不会堆请求。
- **合并时以字段为单位**：`applyRemote` 对每个字段比较 `localClock` 与 `remote.fieldClocks[field]`，本地更大的字段保留（并留在 outbox 待推）。

**传输适配器接口**（引擎唯一依赖，换协议不改引擎）：

```ts
interface SyncTransport {
  connect(opts: { resumeFrom: number }): Promise<void>;
  push(batch: Mutation[], cursor: number): Promise<PushResult>;
  pull(cursor: number, limit: number): Promise<PullResult>;
  onChange(cb: (c: Change) => void): Unsubscribe;   // ws: CHANGE 帧；http: 轮询或 poke 后拉
  onStatus(cb: (s: "online" | "reconnecting" | "offline") => void): Unsubscribe;
}
```

`ws-duplex` 的 `pull` 走 `PULL_REQ` 帧、`onChange` 由 `CHANGE` 帧驱动；`http-pull` 退化为请求 + 定时器。**引擎代码零改动**——这就是"协议可配置"在代码层面的落点。

### 5.9 业务入口的唯一性

`packages/core` 是唯一的业务入口，所有 UI 形态都只是它的消费者：

```
                 ┌──────────── apps/app ────────────┐
默认槽位 ────────┤  packages/ui（AppShell/TaskRow…） │
                 │        ↓ 读/写                    │
自定义槽位 ──────┤  packages/core（View 模型 + 命令） │  ← 唯一业务实现
                 │        ↓                          │
无头构建(CI) ────┤  packages/sync + packages/storage │
                 └────────────┬─────────────────────┘
                              ↓ transport
                         同步服务端（§6）
```

三条关键约束：

1. **UI 层永不直接碰 `sync`/`storage`**，默认组件和用户覆盖的组件都只调 `core`。否则会出现"默认 UI 走一条路径、自定义 UI 走另一条"，语义必然分叉。
2. **命令必须经 `core`**：时钟生成、字段白名单、幂等都在 `core`；跳过它等于绕过 §5.3 的全部保护。自定义组件拿到的 `actions` 已经封装了 `opId`，它想绕也绕不过去。
3. **订阅以 View 为单位**：`subscribe(selector)` 只返回该选择器相关的增量 `Patch`，而不是全库变更——否则一个自定义 `TaskRow` 会触发整个应用的重新渲染。

由此得到一条测试原则：**`core` 的契约测试与收敛测试是唯一的"业务真相"**，默认 UI、自定义 UI、无头构建共用同一批断言（见 §10）。

---

## 6. 传输层：可配置、可靠、实时

### 6.1 设计原则

1. **默认最快**：提交成功即向同用户其它会话直推，同区域 P95 < 300ms。
2. **默认不丢**：至少一次投递 + 幂等应用（`opId` / `rev` / `cursor`）= 效果上恰好一次。
3. **必须可换**：协议以**规范**形式发布，客户端能指向任何实现该规范的服务端（自建、第三方、我们自己的）。
4. **必须能降级**：企业代理/移动网络拦长连接时自动退回 HTTP，功能不减，只是延迟变高。

### 6.2 候选协议与选型

| 方案 | 双向 | 浏览器 | 代理穿透 | 服务端复杂度 | 首字节延迟 | 结论 |
| --- | --- | --- | --- | --- | --- | --- |
| **WebSocket + 自定义帧 + ack** | ✅ | ✅ | 中（少数代理拦 Upgrade） | 低 | 低 | **默认** |
| WebTransport (HTTP/3) | ✅ 多流 | 部分 | 差（UDP 常被封） | 高 | 最低 | v2 可选绑定，语义不变 |
| gRPC bidi streaming | ✅ | 需 gRPC-Web 代理 | 中 | 中 | 低 | 不选（多一层代理） |
| MQTT 5 | ✅ | 需桥接 | 好 | 中（多一个 broker） | 低 | 不选（运维多一个组件） |
| SSE + HTTP pull | 半 | ✅ | **最好** | 低 | 中（多一次往返） | **降级档** |
| 长轮询 | 半 | ✅ | 最好 | 低 | 高 | 兜底档 |

选型理由：WebSocket 是**唯一同时满足"浏览器原生、单连接双向、服务端无额外中间件、可自定义可靠性语义"**的方案；可靠性不依赖 WebSocket 本身（它只保证有序的 TCP 字节流），而是由我们自己的帧序号 + ack + 游标补齐提供。

### 6.3 默认协议 `ws-duplex v1`

#### 6.3.1 握手

```jsonc
// C→S  HELLO
{
  "protocolVersion": 1,
  "deviceId": "d_7f3a",
  "accessToken": "eyJ...",        // 放帧里，不放 URL（避免代理日志泄露）
  "resumeFrom": 10231,            // = 本地 cursor，服务端据此补齐
  "nonce": "n_5c1e",              // 一次性，服务端 60s 去重（防握手重放）
  "codecs": ["msgpack", "json"]
}
// S→C  WELCOME
{
  "sessionId": "s_9f2c",
  "userId": "u_1",
  "serverSeq": 10240,
  "heartbeatMs": 20000,
  "ackWindow": 128,
  "resumeWindow": 5000,           // 单次补齐最多 5000 条，超出则要求 bootstrap
  "maxFrameBytes": 1048576
}
```

浏览器端用子协议声明版本：`new WebSocket(url, "todo-sync.v1")`，服务端据此拒绝不兼容客户端。

#### 6.3.2 帧格式（二进制）

```
+------+-------+----------------+---------------------------+
| type | flags | length (u32BE) | payload (msgpack/cbor)    |
| 1B   | 1B    | 4B             | length B                  |
+------+-------+----------------+---------------------------+
```

6 字节头。`flags` 保留（`0x01` = payload 用 deflate）。> 4KB 的帧才压缩，避免小帧膨胀。

#### 6.3.3 消息表

| type | 码 | 方向 | payload 要点 |
| --- | --- | --- | --- |
| `HELLO` | 0x01 | C→S | 见上 |
| `WELCOME` | 0x02 | S→C | 见上 |
| `PUSH` | 0x10 | C→S | `{batchId, mutations[]}`（同 §5.3） |
| `PUSH_ACK` | 0x11 | S→C | `{batchId, results[], cursor}` |
| `CHANGE` | 0x20 | S→C | `{seq, entityType, entityId, rev, op, payload, originDeviceId}` |
| `ACK` | 0x21 | C→S | `{frameSeq}` 累积确认（含已落库的 CHANGE） |
| `PULL_REQ` | 0x30 | C→S | `{cursor, limit}` 补齐空洞 |
| `PULL_RES` | 0x31 | S→C | `{changes[], nextCursor, hasMore}` |
| `PING` / `PONG` | 0x40/0x41 | 双向 | `{}` |
| `ERROR` | 0x50 | S→C | `{code, message, retryAfterMs}` |
| `BYE` | 0x51 | S→C | `{reason: "overflow"\|"auth"\|"shutdown"\|"protocol"}` |

#### 6.3.4 可靠性机制

| 机制 | 做法 | 解决什么 |
| --- | --- | --- |
| 连接内有序 | 每方向 `frameSeq` 从 1 递增，接收方累积 ack（`ACK{n}` 表示 n 及之前全部处理） | 丢失/乱序检测、进度可视 |
| 确认语义 | 客户端**落库成功后**才 ack（不是收到就 ack） | 服务端知道数据真的持久化了，可安全释放缓冲 |
| 重传 | **同连接内不重传**（WebSocket 跑在 TCP 上，已保证有序可靠）；重传只发生在重连后，用 `cursor` 补齐 | 避免 TCP + 应用层双重重传的浪费 |
| 死连接检测 | ack 停滞 8s → 发 `PING`；连续 2 次无 `PONG` → 直接重连 | 半开 TCP、NAT 超时、移动网络切换 |
| 跨连接补齐 | **不复用旧连接的 frameSeq**：重连即 `HELLO{resumeFrom: 本地cursor}`，服务端从 `changes` 表重放 `seq > cursor` | 断线期间的数据，天然幂等 |
| 去重 | `opId` 幂等表；`(entityId, rev)` 单调丢弃 | 重放导致的重复应用 |
| 背压 | `ackWindow=128` 未确认帧上限；超过则停发，缓冲 > 1MB 或阻塞 > 30s 时发 `BYE{overflow}`，客户端转 `http-pull` | 慢设备拖垮 fan-out |
| 顺序应用 | 客户端按 `seq` 严格递增应用；发现空洞 → `PULL_REQ` 补齐，**不允许跳号** | 用旧快照覆盖新数据 |

> 关键取舍：**帧序号只在单连接内有意义，跨连接只认业务游标 `cursor`**。这样服务端不需要为断线客户端保留会话状态，多实例部署也不需要 sticky session。

#### 6.3.5 一次典型交互

```
A 设备                     服务端                       B 设备
  |  PUSH {opId, title}  -->  |                            |
  |                          | 事务: 写 task + changes(seq=10235)
  |                          | NOTIFY changes:u_1 → 10235  |
  |  <-- PUSH_ACK{rev=8,     |                            |
  |       cursor=10235}      |  -- CHANGE{seq=10235} -->   |  (约 30~150ms)
  |                          |                            |  应用 → ACK
```

#### 6.3.6 移动端与休眠

- 移动端**不指望后台保活**：进后台关闭 socket；回前台 `HELLO{resumeFrom}` 补齐（一次往返，通常 < 300ms）。
- 后台提醒走系统推送（APNs/FCM，v1 可选），payload 只带"有新变更/提醒"，不带业务数据。
- 心跳在前台 20s；**不做**高频心跳（耗电且被系统惩罚）。

### 6.4 能力发现与"自行设置"

服务端声明能力，客户端据此裁剪配置——这是"自定义服务器"能安全工作的前提：

```jsonc
// GET /v1/capabilities
{
  "protocolVersions": [1],
  "transports": ["ws", "sse", "http-pull"],
  "codecs": ["msgpack", "json"],
  "features": ["server-push", "attachments", "tombstones"],
  "limits": { "maxBatch": 500, "maxFrameBytes": 1048576, "maxConnectionsPerUser": 8 }
}
```

客户端配置（存在本地，可在设置页编辑 / 扫码导入 / 导出）：

```jsonc
{
  "profileId": "home",
  "label": "家里的服务器",
  "serverUrl": "https://todo.example.com",
  "transport": "auto",                    // auto | ws | sse | http-pull
  "codec": "msgpack",
  "compression": "deflate",               // deflate | none
  "batchSize": 200,
  "ackWindow": 128,
  "heartbeatMs": 20000,
  "requestTimeoutMs": 15000,
  "reconnect": { "baseMs": 500, "maxMs": 60000, "jitter": 0.3 },
  "offlineQueueLimit": 5000,
  "tlsPin": null,
  "proxy": null
}
```

| 配置项 | 作用 | 越界的处理 |
| --- | --- | --- |
| `serverUrl` | 指向任意自建实例 | 校验 https + `capabilities` 可达 |
| `transport` | 强制/自动选择传输 | 与服务端 `transports` 求交集，无交集则报错 |
| `codec` | 线上编码 | 不支持的编码回落到 `json` |
| `batchSize` / `ackWindow` | 吞吐与内存权衡 | 超过服务端 `limits` 自动下调 |
| `heartbeatMs` | 弱网/省电权衡 | 服务端可要求最小值 |
| `offlineQueueLimit` | 离线积压上限 | 超限提示用户并暂停新写入（不静默丢） |

支持**多 profile**（家里 / 公司 / 测试），切换即换数据源（本地库按 `serverUrl + userId` 分库，避免串数据）。

### 6.5 降级与版本协商

| 触发条件 | 动作 |
| --- | --- |
| `transport: auto` 首次连接 | 先试 `ws`，10s 内失败 2 次 → `sse`；再失败 → `http-pull` |
| 处于降级档 | 每 5 分钟重试一次 `ws`（静默，不打断同步） |
| 收到 `BYE{overflow}` | 本次会话转 `http-pull`，下个会话再试 `ws` |
| 服务端不支持 `ws` | `capabilities` 直接排除，不浪费握手 |
| 协议版本不匹配 | 取双方交集最高版本；无交集 → 明确报错"服务器版本过旧"，不做静默兼容 |

版本策略：**服务端至少兼容当前与上一个主版本**；客户端只用"双方都支持"的特性。

### 6.6 服务端实现要点（多实例）

```
apps/server/src
├─ ws/       session.ts（握手/鉴权）  frame.ts（编解码）  ack.ts（确认窗口）
├─ fanout/   subscribe.ts（PG LISTEN / Redis）  gapfill.ts（补洞与兜底）
├─ api/      push/pull/bootstrap/capabilities（与 ws 共用 core）
└─ core/     changes.ts  merge.ts
```

- **连接注册表**：`Map<userId, Set<Conn>>` 仅存本实例；跨实例用 `pg_notify('changes:'||user_id, seq)` 或 Redis pub/sub。
- **不要求 sticky**：任何实例可服务任何连接，变更从共享库读。
- **NOTIFY 只带 seq**（PG 载荷上限 8KB），实例收到后按主键查 `changes` 行再推送。
- **补洞**：每连接记录 `lastSentSeq`；若新 seq ≠ `lastSentSeq + 1`，先查 `(lastSentSeq, seq]` 补齐再发，避免并发提交导致的乱序。
- **兜底**：每 30s 检查空闲连接 `cursor < user.last_seq` → 触发一次 gap-fill（防 NOTIFY 丢失）。
- **限制**：每用户 8 连接、每 IP 20 连接、每连接 50 帧/秒、单帧 1MB；超限 `ERROR` + 关闭。
- **指标**：`ws_conns`、`ws_rtt_ms`、`ws_ack_lag_frames`、`fanout_gap_fill_total`、`ws_overflow_total`。

### 6.7 安全

- 只允许 `wss://`（`localhost` 例外，便于开发）；拒绝 `ws://` 明文。
- Token 在 `HELLO` 帧内校验；过期时服务端先发 `ERROR{code:"AUTH_EXPIRED"}`，给 30s 宽限再断开（避免丢正在传输的批次）。
- 浏览器端校验 `Origin` 白名单；`Sec-WebSocket-Protocol` 必须为 `todo-sync.vN`。
- 单帧大小、解压后大小都要限（防压缩炸弹）；未知 `type` 直接断开。
- 重放防护：`HELLO` 带一次性 `nonce`（服务端 60s 去重），防止握手帧被重放。

### 6.8 语义 ↔ 传输映射（换传输不改语义）

| 语义动作 | `ws-duplex` | `http-pull` / `sse-pull` |
| --- | --- | --- |
| 重连补齐 | `HELLO{resumeFrom}` → `CHANGE` 流 | `GET /v1/sync/pull?cursor=` |
| 提交改动 | `PUSH` 帧 | `POST /v1/sync/push` |
| 服务端确认 | `PUSH_ACK` 帧 | 200 响应体 |
| 他人改动 | `CHANGE` 帧 | `poke` → pull / 轮询 |
| 心跳 | `PING`/`PONG` | 不需要 |
| 背压 | `ackWindow` + `BYE{overflow}` | `limit` 分页 + `429` |
| 能力 | `WELCOME.limits` | `GET /v1/capabilities` |

服务端 `core/merge` 与 `core/changes` 是**唯一实现**，两条传输路径都调用它——测试只需针对 core 做收敛验证，传输层单独做丢包/断连测试。

### 6.9 把协议当规范发布（这才是"自定义服务器端"）

- `docs/protocol/ws-v1.zh-CN.md`：规范性描述（MUST/SHOULD），每个帧的 JSON Schema。**（v1 规范已编写）**
- `packages/sync-conformance`：一致性测试套件，拉起"假服务端 + 假客户端"，覆盖 30+ 用例（乱序、丢帧、重复、半开、超窗、版本不匹配）。
- 自建门槛：实现 4 个 HTTP 端点 + 6 类必需帧（`HELLO`/`WELCOME`/`PUSH`/`PUSH_ACK`/`CHANGE`/`ACK`，其余可选），跑通套件即可被客户端接受。
- 参考实现 `apps/server` 同时提供 `docker run` 单容器与 SQLite 单文件模式。

### 6.10 传输默认值（已定）

默认 `auto`：**先试 `ws-duplex`，失败两次后降级 `sse-pull`，再失败退到 `http-pull`**；降级期间每 5 分钟静默重试 WS。不额外提供"极简模式"开关——`transport` 配置项本身已经允许用户手动固定任一档（§6.4），再加一个语义重叠的开关只会增加困惑。

---

## 7. 关键业务语义

| 功能 | 设计 |
| --- | --- |
| 朝夕 / My Day | `my_day_date` 存日期。UI 过滤 `my_day_date = today(设备时区)`。跨零点由客户端定时器把视图刷新（**服务端不做重置任务**，避免多时区用户被"服务器时间"重置） |
| 完成/取消 | `is_completed` + `completed_at` 两个字段各自带时钟；撤销完成即 `false`，`completed_at=null` |
| 重复任务 | 存 `rrule`，**客户端展开**未来 N 天（默认 30 天）为虚拟实例；用户完成某次 → 创建/更新 `series_id + occurrence_date` 的实体。不做服务端批量生成，避免"服务器按谁的时区展开"这个无解问题 |
| 提醒 | `reminder_at` 是绝对时刻。客户端负责本机通知（可靠、无需服务器）；服务端 worker 只负责**离线/后台**的兜底推送（同 `(task_id, reminder_at, device)` 去重，避免多设备重复响铃：策略为"每用户只推最活跃的那台设备"） |
| 搜索 | 客户端 SQLite FTS5（`title + notes`），带 `user_id` 隔离；服务端不提供搜索（无头后端只做同步） |
| 附件 | 客户端算 sha256 → `POST /v1/attachments/presign`（已存在则秒传）→ 直传对象存储 → 再提交 `object_key` |
| 删除恢复 | 墓碑 30 天，`deleted_at` 非空；"最近删除"页可按 `user_id + deleted_at desc` 查 |

### 7.1 时区与 DST 的明确规则

- `due_date` 是**日期**，不做时区转换（用户看到的就是他写的日期）。
- `reminder_at` 是**绝对时刻**，在那一刻响。时区改变后是否"跟随"：MVP 不跟随（简单、可预测）；v1 提供设置项"提醒跟随本地时间"，改为存 `reminder_local: '09:00' + timezone` 并在客户端换算。
- 重复任务展开一律使用 `task.timezone`（创建时捕获），保证多设备看到同一组实例。

---

## 8. API 一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/v1/auth/login` | 邮箱+密码；单用户自托管下**无注册端点**（§9.3） |
| POST | `/v1/auth/refresh` | 返回新 access(15m)；refresh(30d) 轮换 |
| POST | `/v1/auth/logout` | 撤销当前 refresh token |
| GET | `/v1/sync/bootstrap` | 全量快照分页 |
| GET | `/v1/sync/pull` | 增量拉取 |
| POST | `/v1/sync/push` | 批量提交变更 |
| GET | `/v1/sync/ws` | **WebSocket 升级**（子协议 `todo-sync.v1`），默认传输 |
| GET | `/v1/sync/poke` | SSE，仅广播序号（降级档） |
| GET | `/v1/capabilities` | 协议版本 / 传输 / 编码 / 上限 |
| GET | `/.well-known/todo-sync` | 服务发现：用户只填域名即可接入 |
| POST | `/v1/attachments/presign` | 预签名上传/下载 |
| POST | `/v1/devices` | 注册设备（首启） |
| GET | `/v1/health` | 探活 |

错误码约定：`401` 需刷新、`403` 越权访问他人实体、`409 CURSOR_EXPIRED`、`413` 批次过大（上限 500 mutations / 1MB）、`422` 字段白名单或校验失败、`429` 限流（返回 `Retry-After`）。

> 自定义 UI 走的是 §3.3 的槽位覆盖（客户端内），**不是**服务端 API。服务端只认 §6 的同步协议——这样自定义前端无法绕过内核的时钟与幂等逻辑。

---

## 9. 服务端实现

### 9.1 参考实现：Node + PostgreSQL（`apps/server`）

```
apps/server/src
├─ ws/         session.ts（握手/鉴权/nonce）、frame.ts（编解码）、ack.ts（确认窗口）
├─ fanout/     subscribe.ts（PG LISTEN / Redis）、gapfill.ts（补洞 + 30s 兜底）
├─ api/        routes: auth, sync(http), capabilities, attachments, devices
├─ core/       changes.ts（写日志+分配 seq）、merge.ts（字段级 LWW）、entities.ts
├─ worker/     reminders.ts（每分钟扫描到期）、retention.ts（30 天裁剪）、attachments.ts（孤儿清理）
└─ db/         drizzle schema + migrations
```

- 单进程 `node dist/main.js` 同时服务 WS 与 HTTP；`worker` 与 `api` 在同一进程内用 `pg_advisory_lock` 或配置开关区分主节点（简化部署，后续可拆）。
- **`ws/` 与 `api/` 共用 `core/`**：禁止在传输层写业务规则（否则两条路径必然分叉）。
- 所有写路径必须走 `core/changes.ts`，禁止绕过去直接 `update tasks`——否则拉取端会漏数据。**建议用 DB 触发器或 repository 层强制。**
- 限流：按 `user_id` 的 push 频次（如 20 次/分钟）、每用户连接数（8）、单连接帧率（50/s）。
- 可观测性：`user_id, device_id, transport, mutations, cursor_in, cursor_out, duration`；指标 `sync_pull_rows_total`、`sync_push_conflicts_total`、`sync_cursor_expired_total`、`ws_conns`、`ws_ack_lag_frames`、`fanout_gap_fill_total`。

### 9.2 示例服务端：Cloudflare Workers（`apps/server-cf`）

定位：**演示与自托管轻量版**，证明"协议与实现解耦"，不是生产参考架构。跑通 `sync-conformance` 即算达标。

#### 9.2.1 为什么 Workers 适合这个协议

两者的形状意外地吻合：

| 我们的需求 | Workers 提供的 |
| --- | --- |
| 每用户单调 `seq`，需强串行 | **Durable Object 单线程**执行，天然串行，不需要 `SELECT ... FOR UPDATE` |
| 提交后向该用户其它连接扇出 | DO 同时是 WebSocket 枢纽，`NOTIFY` 这一层直接消失 |
| 增量拉取按 `changes` 表扫 | DO SQLite 存储按用户隔离，扫描范围就是一个人 |
| 附件 | R2 |
| 定时任务（提醒/墓碑裁剪） | Cron Triggers |

最省事的形态是**"一个用户 = 一个 DO"**：DO 实例内用 SQLite 存储装下该用户的 `lists/tasks/checklist_items/changes/user_seq`，WebSocket 连接也挂在这个 DO 上。整个服务端几乎没有分布式协调代码。

#### 9.2.2 结构

```
apps/server-cf/
├─ src/
│  ├─ index.ts          # fetch 路由 + WS 升级 + Cron 入口
│  ├─ user-do.ts        # 每用户一个 Durable Object：core + storage + 扇出
│  ├─ core/             # 与 apps/server 共用逻辑（从 packages/server-core 引）
│  └─ registry.ts       # D1：用户 → DO id 映射、账号、设备
├─ wrangler.toml
└─ schema.sql
```

| 组件 | 用途 |
| --- | --- |
| **Durable Object（每用户）** | `user_seq`、`changes`、实体表、WS 连接集合、`opId` 幂等表 |
| **DO SQLite 存储** | 取代 PostgreSQL，schema 与 §4 一致（去掉 `user_id` 列，因为 DO 本身按用户隔离） |
| **D1** | 账号、设备注册、用户目录（Cron 遍历用） |
| **R2** | 附件 |
| **Cron** | 每分钟扫提醒、每天裁剪 30 天前 `changes` |

**WebSocket 用 Hibernation API**（`acceptWebSocket()` + `webSocketHibernation()`）：空闲连接不消耗计费时长，否则一个挂着不动的客户端会持续烧钱。这是我们选 DO 存连接的另一个原因——它把"断线重连"交给平台处理，我们只处理 `HELLO{resumeFrom}` 的补齐逻辑。

#### 9.2.3 与 Node 版的差异（必须写清）

| 项 | `apps/server`（Node） | `apps/server-cf`（Workers） |
| --- | --- | --- |
| 扇出 | `pg_notify` + 多实例订阅 | DO 内直接遍历连接（无跨实例问题） |
| 事务 | PG 事务 | DO 单线程 + `blockConcurrencyWhile` |
| 迁移 | Drizzle migrations | `wrangler d1 execute` / DO `storage.sql.exec` |
| Worker/Cron | 同进程 + `pg_advisory_lock` | Cron Triggers（最小间隔 1 分钟；无长驻进程） |
| 附件 | S3 预签名 | R2 绑定，**改为 Worker 鉴权转发**（见下） |
| 规模 | 单容器多用户 | 用户数 × DO 实例，冷启动有几百 ms |

**附件走鉴权转发而非预签名**：R2 的 S3 兼容预签名要从 Worker 里签发，多一层签名逻辑和密钥管理。演示版直接由 Worker 校验 `Authorization` 后 `R2.get()` 流式返回，少一个攻击面。代价是流量过 Worker，但演示场景可以接受。

**提醒的精度**：Cron 最小间隔 1 分钟，因此 Workers 版的提醒精度是"分钟级"且可能延迟到下一轮。Node 版可以做到秒级。这一点要在 `capabilities` 里声明，客户端据此调整文案（不承诺秒级提醒）。

#### 9.2.4 明确不做的事

- **不做多租户 SaaS 硬化**：无计费、无配额、无滥用防护。
- **不做跨区强一致**：DO 是单点（有区域亲和），跨大洲延迟高于 PG 多区部署。
- **不做数据迁移工具**（PG ↔ D1）：两套实现之间不提供转换。
- **不作为默认形态**：本地模式默认不联网；在线模式默认推荐 `apps/server`，Workers 版是"想零运维就它"的选项。

#### 9.2.5 部署（演示用）

```bash
cd apps/server-cf
wrangler d1 create todo-demo      # 账号/设备目录
wrangler r2 bucket create todo-attachments
wrangler deploy
```

客户端侧只需要把 `serverUrl` 填成 Worker 域名——`capabilities` 与同步协议完全一致，**客户端零改动**。这就是 §6 把逻辑层与传输层分开的回报。

### 9.3 部署形态：单用户自托管（已定）

服务端的定位是**一个人为自己的数据跑一个实例**，不是运营商多租户平台。这个定位直接决定了几件事：

| 决定 | 做法 | 理由 |
| --- | --- | --- |
| 账号 | 首次启动时创建**唯一账户**；之后不提供注册入口 | 单用户场景下注册流程是纯负担 |
| 多租户 | **不做**。`user_id` 仍保留在数据模型里，但一个实例只有一个 `user_id` | 保留字段是为了将来迁移，不是为了支持多租户；不写租户隔离代码 |
| 限流 | 简化：连接数上限 + 批次大小，不做按用户配额的计费级限流 | 没人会攻击自己的实例 |
| 备份 | `docker exec` 一条命令导出整库 | 个人运维要能自己掌控 |
| 升级 | 单容器镜像 + `migrate` 子命令，启动即迁移 | 用户不需要读迁移文档 |
| 注册入口 | **关闭**。需要第二个账户就再跑一个实例 | 避免"半吊子多租户"：共享实例但无隔离，比不做多租户更危险 |

**与 Workers 版的关系**：`apps/server-cf` 天然是"一人一套部署"，与此定位一致——D1 里只有账号表，没有租户概念。

**如果将来要转多租户**：`user_id` 已在表里，但需补三样东西——注册/邀请流程、按租户的连接数与存储配额、越权访问审计。这是**独立设计**，不在当前范围（§1.2）。

---

## 10. 测试策略

| 层级 | 内容 |
| --- | --- |
| 单元 | HLC 单调性、LWW 仲裁对称性（A 视角与 B 视角结论一致）、字段白名单 |
| 协议 | 游标幂等（同一 cursor 拉两次结果一致）、乱序应用安全、墓碑裁剪后的 `CURSOR_EXPIRED` |
| 属性测试 | 生成 N 个虚拟设备 × 随机操作序列（含离线、时钟跳变），断言**收敛**（所有设备最终状态一致）与**不丢本地输入**（有推送成功的改动必然在最终态） |
| 端到端 | Playwright 双浏览器窗口，一端改名一端看，< 500ms 可见 |
| 传输 | 帧编解码往返、累积 ack、ack 停滞检测与重连、`BYE{overflow}` 转 pull、版本不匹配拒连 |
| 传输混沌 | 随机丢帧/重复帧/乱序注入、半开连接（只发不收）、20 次断连重连、切网（Wi-Fi↔4G） |
| 压测 | 单用户 5 万任务 / 500 增量 / 10 设备并发 push，P95 < 200ms；1 万并发连接、扇出 P95 < 50ms |
| 混沌 | 断网 30 分钟、服务端 500、WS 反复断连、NOTIFY 丢失，恢复后无数据丢失 |
| 无头构建 | `--headless` 产物在 Node 下跑 core+sync：登录/拉取/写入/推送冒烟、性能基线；断言产物不含 React 与网络监听 |
| 槽位契约 | 每个槽位的 props schema 快照测试；覆盖全部槽位时的渲染与交互；缺失槽位回退到默认实现 |
| 特权槽位 | 断言 `Login` 槽位拿不到凭证明文；`SecuritySection`/`ServerSection` 被卸载或 `display:none` 时回退默认 Settings 并告警；`actions` 能力矩阵按槽位白名单校验 |
| 平台适配器 | 三个 `PlatformAdapter` 实现跑同一套接口测试（SQLite 读写、通知、前后台切换） |
| **本地模式** | 断言零网络请求（拦截 `fetch`/`WebSocket` 构造）；离线全功能可用 |
| **导出往返** | JSON/YAML：导出→清库→导入后与导出前**逐字段深度相等**（含 `fieldClocks`、`opId`） |
| **墓碑开关** | `includeDeleted:false` 导入到非空库时**不执行删除**并给出提示；`true` 时删除状态正确传播 |
| **附件提示** | 有附件时必弹窗且列出数量与体积；附件为 0 时不弹窗；弹窗不可被自定义 UI 覆写 |
| **YAML 类型坑** | 断言日期未被解析成 `Date`、`yes/no` 未被解析成布尔；严格模式遇到类型不符必须报错 |
| **上传本地数据** | 本地 1000 条 + 服务端 500 条 → 开启同步后两端收敛，本地无一条丢失；中途断网后从断点继续 |
| **模式切换** | 本地库已有 1000 条 + 在线库已有 500 条 → 开启同步后两端收敛，本地无一条丢失 |
| **双服务端一致** | 同一套 `sync-conformance` 分别对 `apps/server` 与 `apps/server-cf` 跑通；同一批操作在两边产生可互认的结果 |

**收敛测试是整个方案的护城河**：它能在设计阶段就抓出"某字段忘了带时钟""删除覆盖编辑顺序错了"这类 bug。

---

## 11. 安全与隐私

- 传输 TLS；密码 Argon2id；refresh token 轮换 + 设备指纹。
- 越权隔离：所有 SQL 强制带 `user_id` 条件（repository 层封装，不给裸 `db`）。
- 附件对象存储用短时预签名 URL，禁止公开读。
- **凭证隔离**：账号密码、验证码、refresh token 不经任何自定义 UI 代码；登录表单与安全设置由内核独立渲染（§3.3.1）。**这是降低误用风险，不是防恶意**——同上下文的脚本仍可读 DOM 与存储（§3.3.2）。
- **所有权操作不开放**：导出全量数据、删除账号、撤销会话只能由内核触发，槽位 `actions` 不含这些能力。
- E2EE：**暂无计划**。以当前定位（单用户自托管）看，服务端就是用户自己的机器，加密边界的收益有限；若将来提供托管服务或需要多租户，再重新评估。

## 12. 风险与取舍

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 字段级 LWW 语义在某些场景"反直觉"（如先改后删仍被删） | 用户困惑 | 墓碑 30 天可恢复；v1 加"最近删除"与冲突日志 |
| 变更日志无限增长 | 存储膨胀 | 30 天裁剪 + 拉取时按实体去重；监督 `changes` 行数/用户 |
| 大任务列表（>5 万）bootstrap 慢 | 首启体验 | 分页流式 + 先展示最近修改 1000 条，其余后台补 |
| 移动端后台受限（socket 被回收、推送延迟） | "另一台改了没同步过来" | 回前台 `HELLO{resumeFrom}` 一次往返补齐；提醒走系统推送；**不做后台保活** |
| Web 端 SQLite（OPFS）兼容性 | 部分浏览器不支持 | 降级为 IndexedDB 适配器（接口一致，`packages/storage` 抽象） |
| 重复任务跨时区歧义 | 两台设备实例不一致 | 统一用 `task.timezone` 展开 + 存 `occurrence_date` |
| 自建后端运维成本 | 个人用户部署门槛 | **默认本地模式不需要任何后端**；需要同步时可选 `apps/server-cf`（零运维）或 `docker run`（单用户自托管，§9.3） |
| **本地模式数据丢失（浏览器清库/隐私模式）** | 用户数据全丢且无法找回 | 首次使用提示；JSON/YAML 可无损导出、Markdown 供人工归档；桌面/移动壳数据在应用目录，风险较低；产品文案明确"无云端找回" |
| **导出格式维护成本** | 多种数据表达方式 | JSON/YAML 共用实体序列化。Markdown 测试覆盖支持的字段、预览和新 ID 生成。 |
| **YAML 隐式类型导致往返不一致** | 导入后日期/布尔变了 | 显式 schema 输出 + 严格模式解析，禁用通用序列化默认行为（§3.5.6） |
| **默认不带墓碑导致"删了又出现"** | 多设备场景困惑 | 导入时按 `includeDeleted` 分流：`false` 只做新增+更新、不删除，并明确提示；需要完整还原时显式勾选（§3.5.6.1） |
| **导出不含附件造成隐性数据损失** | 用户以为备份完整 | 导出前强制弹窗列出附件数量与体积并说明无法恢复；导出完成后再提示一次（§3.5.6.2） |
| **附件一旦加入就"只有临时副本"** | 用户存了重要文件，却没有任何备份途径 | 附件功能上线时同步给出明确提示："附件不包含在任何导出中"；并在附件区常驻一条说明。若真实使用中出现"附件丢了"的反馈，这本身就是触发 zip 备份需求的信号（§1.2） |
| **开启同步时用户以为是空数据起步** | 本地数据被"清空"感 | 默认"带上去"并显式确认"将上传 N 个清单、M 个任务"；失败保留 outbox 断点续传（§3.5.3） |
| **DO 冷启动与单点** | 在线模式首次连接慢几百 ms；跨大洲延迟高 | `capabilities` 声明；客户端连接超时后自动降级；演示定位，不承诺多区一致 |
| **Workers Cron 1 分钟粒度** | 提醒可能延迟 | `capabilities` 声明精度，客户端文案不承诺秒级；关键提醒以本机调度为主 |
| PG ↔ D1 两套实现漂移 | 行为不一致 | `packages/server-core` 共用业务逻辑；一致性套件对两版都跑 |
| 本地模式也要写时钟 | 每字段约 40B + 一次 crypto | 可忽略；换来"开启同步零重构"，见 §3.5.1 |
| 长连接被企业代理/移动网络拦 | 实时性下降 | `auto` 自动降级 SSE/轮询；`capabilities` 预判；不降功能 |
| 扇出成本随设备数上升 | 大 V 用户/多设备内存与 CPU | 每用户连接上限 8、`ackWindow` 背压、慢连接踢到 pull；水平扩展靠无 sticky 设计 |
| 协议可配置导致"配置错就同步坏" | 用户困惑 | 设置页"测试连接"按钮（跑握手 + 一次 pull + 一次 push 回环）；配置校验与回滚 |
| 槽位 props 演进破坏自定义 UI | 用户升级后白屏 | 加字段非破坏；删改升 `uiContractVersion` 并保留上一版至少一个主版本 |
| 自定义组件绕过内核写数据 | 脏数据/时钟错乱 | props 只给 `TaskView` + 封装好的 `actions`（带 `opId`），不给 `db`/`rev` |
| 自定义登录页伪装套取凭证 | 账号失窃 | 凭证只在**内核独立渲染**的表单中收集；自定义槽位只能调 `actions.beginLogin()`，拿不到输入值。**但同上下文仍可读 DOM → 只防误用，不防恶意**（§3.3.2） |
| 自定义设置页隐藏安全区 | 用户无法改密码/撤销设备 | `SecuritySection`/`ServerSection` 强制挂载；被卸载或隐藏则回退默认 Settings 并告警。**检测本身可被恶意代码绕过** |
| 恶意自定义 UI 读库/劫持请求 | 数据泄露 | v1 **不承诺防御**；定位为"安装自担风险"，安装第三方 UI 需二次确认并明示风险（§3.3.2）。需要真隔离时改用 iframe 模型，届时槽位契约需重设计 |
| 自定义前端重写时区/逾期/重复展开导致语义漂移 | 同一条任务两端显示不同 | **只暴露 View 模型**（`dueLabel`、`isOverdue` 由内核算），不暴露裸数据行 |
| 平台适配器成为新的"三份实现" | 维护量反弹 | 接口稳定 + 一份接口测试三端共用；新增平台只加一个实现文件 |

> **刻意不做的事**：不做 CRDT（复杂度/调试成本远超收益）；不做服务端搜索（无头后端职责单一）；**不做共享清单与多租户**（§1.2、§9.3）；不做"自定义二进制协议插件"（只允许在既有语义上换传输绑定，防止语义分叉）。

---

## 13. 决策记录（20 条，全部已定）

编号与 `docs/adr/README.md` 一致，可直接对照。

| # | 决策 | 出处 |
| --- | --- | --- |
| 1 | **Web 先行**；桌面/移动薄壳排在 MVP 之后 | §3.1、ADR 0005 |
| 2 | **先做 MVP**：先交付 Web 端本地可用（含 PWA）+ 可选自建同步，再迭代增强 | §1.1、ADR 0005 |
| 3 | **单用户自托管**，不做多租户 SaaS | §9.3、ADR 0005 |
| 4 | **不做共享清单 / 指派** | §1.2、ADR 0005 |
| 5 | **E2EE 暂无计划** | §11、ADR 0005 |
| 6 | **传输默认 `auto`**：WS → SSE → 轮询；不另设"极简模式"开关 | §6.10 |
| 7 | **不支持联邦 / 跨服务端账号互通** | §1.2、ADR 0005 |
| 8 | 默认纯本地、零网络、无账号；在线同步可选开启 | §3.5、ADR 0003 |
| 9 | 本地模式也生成 HLC 与 `opId`，开启同步零重构 | §3.5.1 |
| 10 | `core` 不依赖 `sync`；同步是可挂载旁路 | §3.5.2 |
| 11 | 开启同步默认"把本地数据带上去"，上传前显式确认 | §3.5.3 |
| 12 | JSON（默认）和 YAML 用于备份与恢复，Markdown 支持导出和新增式导入 | §3.5.6 |
| 13 | 墓碑默认不导出；含墓碑用 `deleted` 独立分组 | §3.5.6.1 |
| 14 | 任何格式都不含附件；导出前强制弹窗告知 | §3.5.6.2 |
| 15 | 附件备份（zip）无排期，等真实需求 | §1.2、ADR 0005 |
| 16 | 两版服务端：Node/PG 与 Workers/DO，共用 `server-core` | §9、ADR 0004 |
| 17 | 全部页面可替换（含登录/设置），敏感面由内核持有 | §3.3.1 |
| 18 | 槽位机制**不是安全边界**，只防误用不防恶意 | §3.3.2 |
| 19 | 不做插件热加载；引包 + 编译期覆盖槽位 | ADR 0002 |
| 20 | 无头模式仅作 `--headless` 构建，供测试/CI | §3.4 |

**20 条决策均无悬空。** 后续如需变更，按 `docs/adr/README.md` 的流程新增 ADR 并同步本表。另有 24 项**尚未展开的规划事项**，见 §14。

---

## 14. 补充规划（评审后补记）

下面这些是通读全文后发现的**尚未展开、但会影响 MVP 质量**的点。按"是否阻塞 MVP"排序。

> 这一章不是"待办列表"，而是**已知边界的清单**。列出来的目的有两个：一是不让它们在写代码时突然冒出来当阻塞项；二是让读者知道方案的边界在哪，而不是假设"没写就是不需要"。

### 14.1 阻塞 MVP（进入 MVP 前必须定）

| # | 议题 | 现状 | 需要决定什么 |
| --- | --- | --- | --- |
| 1 | **客户端 schema 迁移** | 只写了服务端 `migrate` 子命令，客户端迁移没写 | 本地 SQLite 的 `user_version` 迁移策略；降级（用户回退旧版本）时怎么办——建议：只允许前向迁移，旧版本检测到更高 `user_version` 时拒绝启动并提示 |
| 2 | **多标签页并发** | 完全没提 | 同一浏览器开两个标签，两个 SQLite 连接会互相锁。方案：用 **Web Locks API** 选主（leader），从标签只读并通过 `BroadcastChannel` 转发写操作；无 `navigator.locks` 时退化为"第二个标签提示只读" |
| 3 | **撤销（Undo）** | 只有"最近删除"，没有通用撤销 | MVP 至少要有"误删任务 5 秒内可撤销"的 toast。实现走 `opId` 反向补偿（`deleted_at` 置空），不需要通用 undo 栈 |
| 4 | **加载态与空状态** | 只有 `EmptyState` 槽位，没有规范 | 定义三种：首屏骨架、空清单文案、错误重试。错误态必须区分"本地库不可用"与"同步失败"——前者是致命，后者可继续用 |
| 5 | **错误码到用户文案的映射** | 只有 HTTP 状态码表 | 需要一张"技术错误 → 用户可见文案"的表，且**不能把内部错误码直接显示给用户**。放在 `packages/core`，供所有 UI 复用 |
| 6 | **通知权限申请时机** | 提醒功能在 v1，但权限流程要提前想 | 不在首次启动时申请（会被拒绝），只在用户**第一次设置提醒**时申请；被拒绝后提供"在设置里重新申请"的入口 |

### 14.2 影响体验但可延后（MVP 之后）

| # | 议题 | 说明 |
| --- | --- | --- |
| 7 | **键盘操作** | 清单类应用重度依赖键盘：新建（Enter）、完成（Ctrl/Cmd+Enter）、删除（Backspace）、上下移动（Alt+↑↓）、切清单（Ctrl+1~4）。这属于 UI 层，但快捷键表需要与槽位契约一起定义，否则自定义 UI 无法复用 |
| 8 | **国际化（i18n）** | 当前只有中英两套文案。若要支持更多语言，需要 `packages/i18n` + 文案 key 规范。**MVP 可只做中英**，但 key 必须从一开始就用，不能硬编码文案 |
| 9 | **无障碍（a11y）** | 槽位化之后，自定义 UI 可能完全不可用键盘操作。建议：默认槽位满足 WCAG AA，契约里提供 `aria-*` 的约定；不强制自定义 UI 达标，但文档里写明风险 |
| 10 | **虚拟滚动** | 5 万条任务的清单必须有虚拟列表。这是 UI 层实现，但**槽位契约要支持"只渲染可见行"**——如果 `TaskList` 槽位契约要求传入全部任务数组，虚拟滚动就做不了。需要在契约里把"分页/窗口化"作为一等概念 |
| 11 | **附件与本地模式冲突** | 本地模式没有服务器，附件存哪？当前设计只在在线模式提到对象存储。需要明确：本地模式附件存 OPFS 目录，切到在线时先上传再改 `object_key` |
| 12 | **搜索索引维护** | FTS5 索引需要随写入更新。要明确是触发器（SQLite trigger）还是应用层写入，以及导入大文件时如何重建索引 |
| 13 | **数据体积上限** | 没有给用户任何容量预期。需要定：单条任务字符上限、清单数量上限、附件单文件上限，并在 UI 上提前提示（而非超限后报错） |

### 14.3 工程与发布（MVP 之后补）

| # | 议题 | 说明 |
| --- | --- | --- |
| 14 | **版本号与兼容策略** | 需要三个独立版本：`appVersion`（产品）、`protocolVersion`（§6）、`schemaVersion`（数据）。三者升级条件不同，要写清"哪种改动升哪个" |
| 15 | **发布流程** | Web 端是持续部署还是版本化？桌面端自动更新走 Tauri updater，签名密钥怎么管？Workers 版如何灰度？ |
| 16 | **许可证** | 尚未确定。本地优先 + 自托管的定位通常选 MIT / Apache-2.0 / AGPL-3.0。**AGPL 会影响自托管用户的接受度**，需要明确取舍 |
| 17 | **遥测** | 当前设计"零网络请求"，那么崩溃报告和匿名统计都不该有。如果将来要加，必须**显式 opt-in**，且与"默认零网络"的承诺不冲突的方式说明 |
| 18 | **备份恢复演练** | 导出/导入的往返测试已有，但没有"用真实数据恢复"的演练。建议每个版本发布前跑一次：导出 5 万条 → 清库 → 导入 → 逐字段比对 |

### 14.4 文档缺口

| # | 文件 | 状态 |
| --- | --- | --- |
| 19 | `docs/protocol/ws-v1.zh-CN.md` | **已完成**。含帧格式、全部消息、语义映射、JSON Schema 与一致性要求 |
| 20 | `docs/research/todo-sync-findings.zh-CN.md` | **模板已建**。含 8 个问题框架、证据字段与对照表；调研结论待补 |
| 21 | `docs/adr/` | 已有 5 份；后续重大决策继续按编号追加 |
| 22 | `README.zh-CN.md`（仓库根） | **已完成**（v1.6 补）。包含一句话简介、三种运行方式、目录结构、开发命令；截图占位尚未加 |

### 14.5 本地模式的两个薄弱点（评审补充）

这两条不是"没规划"，而是**本地优先路线的固有代价**，必须让用户知道。

| # | 问题 | 说明 | 应对方向 |
| --- | --- | --- | --- |
| 23 | **本地模式下提醒可能不响** | 浏览器通知需要页面打开（或 Service Worker 存活）。用户关掉标签页，提醒就不会触发——这与"待办应用"的核心预期冲突 | ① Web 端注册 Service Worker + Notification，尽量在后台存活；② 明确告知"关闭浏览器时提醒可能失效"；③ 需要可靠提醒的用户引导到桌面端（Tauri 可常驻托盘） |
| 24 | **Web 端离线启动依赖 PWA** | 纯本地模式只有数据在本地，**代码本身仍要联网加载**。断网时打不开应用，"纯本地"就成了空话 | ① 必须提供 PWA（Service Worker 缓存 app shell + 静态资源）；② 首次访问后离线可用；③ 版本更新时提示"有新版本，刷新后生效"（不做静默替换，避免用户正在编辑时被打断） |

这两条直接决定"默认纯本地"这个定位是否站得住。**它们不是"可延后"项，而是 MVP 必须包含的**——PWA 尤其，否则 MVP 交付的"纯本地"名不副实。

### 14.6 优先级建议

如果只挑四件先做，我建议：

1. **14.5-24 PWA 离线加载**——没有它，"纯本地"这个核心卖点不成立，必须进 MVP。
2. **14.1-2 多标签页并发**——Web 端最容易在真实使用中立刻爆炸的问题，且修复成本随代码增长而上升。
3. **14.2-10 虚拟滚动的契约约束**——一旦槽位契约定成"传入全量数组"，后面改不动。
4. **14.1-5 错误文案映射**——影响所有 UI 分支，越晚做返工面越大。

其余可在对应阶段内顺手解决。

### 14.7 总览

| 分类 | 数量 | 是否阻塞 MVP |
| --- | --- | --- |
| 14.1 阻塞 MVP | 6 | ✅ 必须 |
| 14.2 影响体验 | 7 | 部分（虚拟滚动契约） |
| 14.3 工程与发布 | 5 | ❌ MVP 之后 |
| 14.4 文档缺口 | 4 | protocol / 调研报告已补模板 |
| 14.5 本地模式薄弱点 | 2 | ✅ 必须（PWA） |
| **合计** | **24** | |
