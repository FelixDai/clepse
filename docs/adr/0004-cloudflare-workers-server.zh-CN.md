# ADR 0004：以 Cloudflare Workers 作为示例服务端

> **中文** | [English](0004-cloudflare-workers-server.md)


- 状态：已采纳
- 日期：2026-11-23

## 背景

方案里同步协议是"逻辑层 / 传输层"分离的，并且明确"服务端可替换"。这个承诺需要有第二个实现来证明，否则只是一句设计口号。

同时，自托管 Node + PostgreSQL 对个人用户仍有门槛。需要一个**零运维**的选项，让别人能几分钟内跑起来看效果。

## 决策

新增 `apps/server-cf`：Cloudflare Workers + Durable Objects + D1 + R2 + Cron Triggers。

定位：**演示与零运维轻量版**，不是生产参考架构。达标标准是跑通 `packages/sync-conformance`。

### 为什么 Workers 恰好契合

| 我们的需求 | Workers 提供 |
| --- | --- |
| 每用户单调 `seq`，必须强串行 | **DO 单线程执行**，天然串行，不需要行锁 |
| 提交后向同用户其它连接扇出 | DO 同时是 WS 枢纽，`NOTIFY` 层直接消失 |
| 增量拉取按 `changes` 扫 | DO SQLite 按用户隔离，扫描范围就是一个人 |
| 附件 | R2 |
| 提醒/裁剪 | Cron Triggers |

形态是**"一个用户 = 一个 Durable Object"**：DO 内用 SQLite 装下该用户的实体表、`changes`、`user_seq`、`opId` 幂等表，WebSocket 连接也挂在同一个 DO 上。整个服务端几乎没有分布式协调代码。

`packages/server-core` 承接业务逻辑（changes / merge / seq），Node 版与 Workers 版共用，避免两份实现漂移。

## 关键取舍

### 1. WebSocket 用 Hibernation API

`acceptWebSocket()` + `webSocketHibernation()`：空闲连接不消耗计费时长。否则一个挂着不动的客户端会持续烧钱。代价是我们不能依赖"连接常驻内存"，状态要持久化——但这本来就是我们的设计（会话状态只在连接内，跨连接只认 `cursor`）。

### 2. 附件走鉴权转发，不用预签名

R2 的 S3 兼容预签名要在 Worker 里签发，多一层签名逻辑与密钥管理。演示版直接 `R2.get()` 流式返回，少一个攻击面。代价是流量过 Worker，演示场景可接受。

### 3. Cron 是分钟粒度

提醒精度变成分钟级且可能延迟到下一轮。必须写进 `capabilities`，客户端据此调整文案，不承诺秒级。**关键提醒仍以本机调度为主**——这本来就是 §7 的设计。

### 4. DO 是单点

有区域亲和，跨大洲延迟高于 PG 多区部署。演示定位，不承诺跨区强一致。

## 拒绝的方案

| 方案 | 拒绝理由 |
| --- | --- |
| 只做 Node 版 | 无法证明"服务端可替换"；也没解决零运维需求 |
| Workers + D1 存全部数据（不用 DO） | D1 没有强串行保证，`seq` 分配会冲突；跨请求事务语义不够 |
| Workers + 外部 Redis/Postgres | 那就退化成 Node 版的运维复杂度，失去 Workers 的意义 |
| 直接用 PartyKit / 现成 CRDT 服务 | 协议要能自定义（对应我们的字段级 LWW），通用方案不匹配 |

## 后果

**收益**

- 协议可替换性被两个真实实现验证。
- 用户 `wrangler deploy` 即可得到一个可用的同步服务端。
- 客户端侧**零改动**：只改 `serverUrl`。

**代价**

- 两套服务端需要同步维护（用共用的 `server-core` + 同一套一致性测试约束）。
- Workers 版有明确的精度与一致性限制，需要文档化。
- 免费额度的限制（DO 请求数、D1 读写、Cron 次数）会影响多设备高频同步场景，需在文档里给出量级估算。

**不做的事**

- 不做多租户 SaaS 硬化（计费、配额、滥用防护）。
- 不做 PG ↔ D1 数据迁移工具。
- 不作为默认形态：默认是本地模式，在线模式推荐 Node 版，Workers 版是"想零运维就它"。
