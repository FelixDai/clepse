# Clepse 同步协议 v1 — WebSocket 双工

> **中文** | [English](ws-v1.md)


- 状态：v1 规范
- 关联：[设计文档](../design.zh-CN.md) §5（逻辑层）、§6（传输层）
- 适用：`ws-duplex v1`；一致性测试套件 `packages/sync-conformance` 按本规范编写

本规范定义两件事：**语义在线上如何表达**，以及**实现必须满足哪些行为**。语义本身（HLC、字段级 LWW、`seq` 游标、墓碑）由设计文档 §5 固定，这里只做映射与约束。

## 1. 范围与版本

| 项 | 值 |
| --- | --- |
| 协议名 | `todo-sync` |
| 子协议 | `todo-sync.v1` |
| 帧版本 | `protocolVersion: 1` |
| 数据编码 | `msgpack`（必需）/ `json`（必须支持，降级用） |
| 默认端口 | `443`（`wss`） |

版本规则：

- 不兼容变更（字段删除、语义改变、帧头变化）→ 提升主版本 `todo-sync.v2`。
- 向后兼容新增（可选字段、新消息类型）→ 仍为 `v1`，旧端必须忽略未知 `type`（可选帧）或明确报错（必需帧）。
- 服务端至少同时支持当前与上一个主版本。

## 2. 连接建立

### 2.1 升级请求

```
GET /v1/sync/ws HTTP/1.1
Host: todo.example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Protocol: todo-sync.v1
Origin: https://app.example.com
```

| 要求 | 说明 |
| --- | --- |
| `Sec-WebSocket-Protocol` | **必需**，值必须为 `todo-sync.v1`；不匹配 → 返回 `400` 并关闭 |
| `Origin` | 浏览器端必需；服务端校验白名单，不合法 → `403` |
| `Authorization` | **不放在 URL**，一律在 `HELLO` 帧内（避免代理日志泄露） |

### 2.2 握手帧

`HELLO`（C→S，type `0x01`）：

```jsonc
{
  "protocolVersion": 1,
  "deviceId": "d_7f3a",
  "accessToken": "eyJ...",
  "resumeFrom": 10231,       // 本地 cursor；服务端补发 seq > resumeFrom 的变更
  "nonce": "n_5c1e",         // 一次性；服务端 60s 内去重，防握手重放
  "codecs": ["msgpack", "json"],
  "clientVersion": "0.1.0"   // 可选，仅用于诊断
}
```

`WELCOME`（S→C，type `0x02`）：

```jsonc
{
  "sessionId": "s_9f2c",
  "userId": "u_1",
  "serverSeq": 10240,
  "heartbeatMs": 20000,
  "ackWindow": 128,
  "resumeWindow": 5000,
  "codec": "msgpack",
  "maxFrameBytes": 1048576
}
```

协商规则：

- 编码取 `client.codecs ∩ server.codecs` 中服务端偏好的一个；无交集 → `ERROR{code:"CODEC_UNSUPPORTED"}` 并关闭。
- `resumeFrom > serverSeq` → `ERROR{code:"CURSOR_AHEAD"}`（客户端本地游标超前，说明连错了服务端或服务端丢数据）。
- 补发量超过 `resumeWindow` → `WELCOME` 后发 `ERROR{code:"CURSOR_EXPIRED", retryAfterMs:0}`，客户端转 bootstrap。
- `HELLO` 之后、收到 `WELCOME` 之前的任何帧都丢弃。

## 3. 帧格式

```
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+---------------+-------+---------------------------+-------------+
|      type     | flags |     frameSeq   |  length    |  payload   |
+---------------+-------+---------------------------+-------------+
```

| 字段 | 长度 | 说明 |
| --- | --- | --- |
| `type` | 1B | 消息类型（§4） |
| `flags` | 1B | 位 0（`0x01`）= deflate 压缩；其余保留，必须为 0 |
| `frameSeq` | 4B u32BE | 连接内单调递增，从 1 开始；`HELLO`/`WELCOME` 为 0 |
| `length` | 4B u32BE | payload 字节数（压缩后的）；`0` 表示空 payload |
| `payload` | `length` B | 按协商编码序列化的对象 |

共 10 字节头。

规则：

- **压缩阈值**：仅当 payload > 4096 字节且 `compression` 已协商时使用 deflate；小帧不压（避免膨胀）。解压后大小上限与 `maxFrameBytes` 相同并单独校验（防压缩炸弹）。
- **未知 `type`**：`0x00~0x5F` 内未知 → `ERROR{code:"UNKNOWN_TYPE"}` 后关闭；`0x60~0xFF` 保留给扩展，忽略。
- 超过 `maxFrameBytes` → `ERROR{code:"FRAME_TOO_LARGE"}` 后关闭。

## 4. 消息类型

| type | 名称 | 方向 | 必需 | payload |
| --- | --- | --- | --- | --- |
| `0x01` | `HELLO` | C→S | ✅ | §2.2 |
| `0x02` | `WELCOME` | S→C | ✅ | §2.2 |
| `0x10` | `PUSH` | C→S | ✅ | `{ batchId, mutations[] }`（同 §5.3） |
| `0x11` | `PUSH_ACK` | S→C | ✅ | `{ batchId, results[], cursor }` |
| `0x20` | `CHANGE` | S→C | ✅ | `{ seq, entityType, entityId, rev, op, payload, originDeviceId }` |
| `0x21` | `ACK` | C→S | ✅ | `{ frameSeq }` 累积确认（表示 ≤ frameSeq 的帧均已落库） |
| `0x30` | `PULL_REQ` | C→S | 可选 | `{ cursor, limit }` |
| `0x31` | `PULL_RES` | S→C | 可选 | `{ changes[], nextCursor, hasMore }` |
| `0x40` | `PING` | 双向 | 可选 | `{}` |
| `0x41` | `PONG` | 双向 | 可选 | `{ echo?: frameSeq }` |
| `0x50` | `ERROR` | S→C | ✅ | `{ code, message, retryAfterMs? }` |
| `0x51` | `BYE` | S→C | 可选 | `{ reason }` |
| `0x52` | `AUTH_REFRESH` | C→S | 可选 | `{ accessToken }` |

### 4.1 `PUSH` / `PUSH_ACK`

```jsonc
// PUSH
{
  "batchId": "b_01J...",
  "baseCursor": 10231,
  "mutations": [{
    "opId": "op_01J...",
    "entityType": "task",
    "entityId": "0193...",
    "op": "upsert",
    "baseRev": 6,
    "fields": { "title": "买牛奶", "isCompleted": true },
    "fieldClocks": { "title": "1763539200123-0001-d_7f3a", "isCompleted": "1763539201456-0000-d_7f3a" }
  }]
}
```

```jsonc
// PUSH_ACK
{
  "batchId": "b_01J...",
  "results": [{
    "opId": "op_01J...",
    "status": "applied",        // applied | merged | stale
    "rev": 7,
    "entity": { /* 服务端合并后的全量快照 */ }
  }],
  "cursor": 10234
}
```

- `status` 语义：`applied` 全部字段被接受；`merged` 部分字段被拒、服务端快照与请求不同；`stale` 无字段被接受（全部被远端覆盖）。
- `batchId` 幂等：相同 `batchId` 重发 → 返回相同 `results` 且不重复写。
- 同一 `PUSH` 内的 mutation 顺序 = 数组顺序；同一实体的多条 mutation 必须按序处理。
- 单批上限见 `WELCOME` 的 `limits.maxBatch`（默认 500）；超过 → `ERROR{code:"BATCH_TOO_LARGE"}`，整批不处理。

### 4.2 `CHANGE` / `ACK`

```jsonc
// CHANGE
{
  "seq": 10235,
  "entityType": "task",
  "entityId": "0193...",
  "rev": 8,
  "op": "upsert",            // upsert | delete
  "payload": { /* 全量快照；delete 为 null */ },
  "originDeviceId": "d_8a21"
}
```

- 服务端**必须**按 `seq` 严格递增发送给同一连接；不得跳号。
- `originDeviceId` 与接收连接的 `deviceId` 相同也可发送（客户端按 `rev`/`opId` 幂等处理）。
- 客户端**必须**在 `CHANGE` 应用并**落库后**才更新 `ACK` 的 `frameSeq`。
- `ACK{frameSeq:n}` 是累积确认：表示该连接上 `frameSeq ≤ n` 的所有帧都已处理。

### 4.3 `PULL_REQ` / `PULL_RES`

用于补齐空洞（例如检测到 `seq` 不连续，或初次连接后想主动追平）：

```jsonc
// PULL_REQ
{ "cursor": 10231, "limit": 500 }
// PULL_RES
{ "changes": [ /* 同 CHANGE 的 payload 结构，可省略 originDeviceId */ ], "nextCursor": 10235, "hasMore": false }
```

- 语义与 HTTP `GET /v1/sync/pull` 完全一致（§5.2）。
- `limit` 默认 500，上限 1000。

### 4.4 `ERROR` / `BYE`

```jsonc
{ "code": "AUTH_EXPIRED", "message": "access token expired", "retryAfterMs": 0 }
```

错误码：

| code | 含义 | 客户端动作 |
| --- | --- | --- |
| `AUTH_EXPIRED` | access token 过期 | 刷新 token 后发 `AUTH_REFRESH` 或重连；服务端给 30s 宽限 |
| `AUTH_INVALID` | token 无效/缺失 | 回到登录，不自动重试 |
| `PROTOCOL_UNSUPPORTED` | 协议版本无交集 | 停止重连，提示"服务器版本过旧" |
| `CODEC_UNSUPPORTED` | 编码无交集 | 改用 `json` 重连 |
| `CURSOR_EXPIRED` | `resumeFrom` 早于保留窗口 | 走 bootstrap（§5.5） |
| `CURSOR_AHEAD` | `resumeFrom > serverSeq` | 停止重连，提示配置错误 |
| `BATCH_TOO_LARGE` | 批次超限 | 拆小重发 |
| `FRAME_TOO_LARGE` | 单帧超限 | 拆小重发 |
| `UNKNOWN_TYPE` | 未知必需帧类型 | 关闭连接 |
| `RATE_LIMITED` | 帧率/批次超限 | 按 `retryAfterMs` 退避 |
| `INTERNAL` | 服务端内部错误 | 指数退避重连 |

`BYE` 的 `reason`：`auth` | `overflow` | `shutdown` | `protocol` | `rate`。

### 4.5 `AUTH_REFRESH`

```
{ "accessToken": "eyJ..." }
```

- 客户端在收到 `AUTH_EXPIRED` 后发送；服务端校验新 token 后不回复（成功即静默生效），失败则发 `ERROR{code:"AUTH_INVALID"}` 并关闭。
- 连接上的 `userId` 不可变更；新 token 属于不同用户 → `AUTH_INVALID`。

## 5. 连接内序号与确认

| 方向 | 规则 |
| --- | --- |
| C→S | 客户端给每个发出的帧编号 `frameSeq`（从 1 递增）；`HELLO` 为 0 |
| S→C | 服务端同样编号；`WELCOME` 为 0 |
| 确认 | 接收方用 `ACK{frameSeq}` 累积确认；`ACK` 本身也需要对方确认（但不得造成死锁：`ACK` 不计入 `ackWindow`） |

`ackWindow`（默认 128）：

- 发送方未确认帧数 > `ackWindow` → 暂停发送业务帧（`PING`/`PONG`/`ACK` 不受限）。
- 服务端侧若某连接的未确认 `CHANGE` 缓冲 > 1MB 或阻塞 > 30s → 发 `BYE{reason:"overflow"}` 并关闭；客户端改用 `http-pull`。
- 客户端侧若积压超出内存上限（可配置，默认 5000 条）→ 断开重连并从本地 `cursor` 补齐，不做内存无限增长。

**重要**：WebSocket 运行在 TCP 上，**同连接内不做应用层重传**。丢帧只可能发生在连接断开时；重连后统一用 `HELLO{resumeFrom}` 补齐。`frameSeq`/`ACK` 的作用是：检测死连接、背压、以及确认"已落库"而非"已收到"。

## 6. 心跳与断线检测

| 触发 | 动作 |
| --- | --- |
| 无任何帧 20s（`WELCOME.heartbeatMs`） | 发 `PING` |
| 发 `PING` 后 8s 无 `PONG` | 重发一次 `PING` |
| 连续 2 次无 `PONG` | 关闭连接并进入重连 |
| 客户端侧 ACK 停滞 8s | 视为服务端异常，发起 `PING` 检测 |
| 任意方向收到 `PING` | 立即回 `PONG`（不延迟） |

重连退避：`baseMs=500`，翻倍到 `maxMs=60000`，加 30% 抖动；成功后清零。服务端可下发 `ERROR{retryAfterMs}` 覆盖退避。

## 7. 语义 → 传输映射

| 语义动作 | `ws-duplex` | `http-pull` / `sse-pull` |
| --- | --- | --- |
| 重连补齐 | `HELLO{resumeFrom}` → `CHANGE` 流 | `GET /v1/sync/pull?cursor=` |
| 提交改动 | `PUSH` 帧 | `POST /v1/sync/push` |
| 服务端确认 | `PUSH_ACK` | 200 响应体 |
| 他人改动 | `CHANGE` 帧 | `poke` → pull / 轮询 |
| 心跳 | `PING`/`PONG` | 不需要 |
| 背压 | `ackWindow` + `BYE{overflow}` | `limit` 分页 + `429` |
| 能力 | `WELCOME` | `GET /v1/capabilities` |

`PUSH` 的 payload 与 `POST /v1/sync/push` body 的 `mutations` 字段结构完全相同；`PUSH_ACK` 与 HTTP 响应体同构（仅多 `batchId`）。实现上两条路径必须共用同一份 `server-core` 合并逻辑。

## 8. JSON Schema（必需帧 payload）

以下为 `json` 编码下的 schema；`msgpack` 编码字段名相同。

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://clepse.dev/schemas/sync-v1.json",
  "$defs": {
    "Hlc": { "type": "string", "pattern": "^[0-9]+-[0-9]{4}-[A-Za-z0-9_-]+$" },
    "EntityType": { "enum": ["list", "task", "checklist_item", "attachment"] },
    "Mutation": {
      "type": "object",
      "required": ["opId", "entityType", "entityId", "op", "fields", "fieldClocks"],
      "properties": {
        "opId": { "type": "string", "minLength": 1 },
        "entityType": { "$ref": "#/$defs/EntityType" },
        "entityId": { "type": "string", "minLength": 1 },
        "op": { "enum": ["upsert", "delete"] },
        "baseRev": { "type": "integer", "minimum": 0 },
        "fields": { "type": "object" },
        "fieldClocks": {
          "type": "object",
          "additionalProperties": { "$ref": "#/$defs/Hlc" }
        }
      }
    },
    "HELLO": {
      "type": "object",
      "required": ["protocolVersion", "deviceId", "accessToken", "resumeFrom", "nonce", "codecs"],
      "properties": {
        "protocolVersion": { "const": 1 },
        "deviceId": { "type": "string", "minLength": 1 },
        "accessToken": { "type": "string", "minLength": 1 },
        "resumeFrom": { "type": "integer", "minimum": 0 },
        "nonce": { "type": "string", "minLength": 8 },
        "codecs": { "type": "array", "items": { "enum": ["msgpack", "json"] }, "minItems": 1 }
      }
    },
    "WELCOME": {
      "type": "object",
      "required": ["sessionId", "userId", "serverSeq", "heartbeatMs", "ackWindow", "codec"],
      "properties": {
        "sessionId": { "type": "string" },
        "userId": { "type": "string" },
        "serverSeq": { "type": "integer", "minimum": 0 },
        "heartbeatMs": { "type": "integer", "minimum": 1000 },
        "ackWindow": { "type": "integer", "minimum": 1 },
        "resumeWindow": { "type": "integer", "minimum": 0 },
        "codec": { "enum": ["msgpack", "json"] },
        "maxFrameBytes": { "type": "integer", "minimum": 1024 }
      }
    },
    "PUSH": {
      "type": "object",
      "required": ["batchId", "mutations"],
      "properties": {
        "batchId": { "type": "string", "minLength": 1 },
        "baseCursor": { "type": "integer", "minimum": 0 },
        "mutations": { "type": "array", "items": { "$ref": "#/$defs/Mutation" }, "minItems": 1 }
      }
    },
    "PUSH_ACK": {
      "type": "object",
      "required": ["batchId", "results", "cursor"],
      "properties": {
        "batchId": { "type": "string" },
        "cursor": { "type": "integer", "minimum": 0 },
        "results": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["opId", "status", "rev"],
            "properties": {
              "opId": { "type": "string" },
              "status": { "enum": ["applied", "merged", "stale"] },
              "rev": { "type": "integer", "minimum": 0 },
              "entity": { "type": "object" }
            }
          }
        }
      }
    },
    "CHANGE": {
      "type": "object",
      "required": ["seq", "entityType", "entityId", "rev", "op"],
      "properties": {
        "seq": { "type": "integer", "minimum": 1 },
        "entityType": { "$ref": "#/$defs/EntityType" },
        "entityId": { "type": "string" },
        "rev": { "type": "integer", "minimum": 1 },
        "op": { "enum": ["upsert", "delete"] },
        "payload": { "type": ["object", "null"] },
        "originDeviceId": { "type": "string" }
      }
    },
    "ACK": {
      "type": "object",
      "required": ["frameSeq"],
      "properties": { "frameSeq": { "type": "integer", "minimum": 0 } }
    },
    "ERROR": {
      "type": "object",
      "required": ["code"],
      "properties": {
        "code": { "type": "string" },
        "message": { "type": "string" },
        "retryAfterMs": { "type": "integer", "minimum": 0 }
      }
    }
  }
}
```

> 实体 payload（`list` / `task` / `checklist_item` / `attachment`）的字段定义见设计文档 §4.1，此处不重复；一致性套件使用 `fixtures/` 中的快照做校验。

## 9. 实现必须满足（规范性要求）

用 **MUST / MUST NOT / SHOULD** 表述，`sync-conformance` 按此编写用例：

| # | 要求 | 级别 |
| --- | --- | --- |
| 1 | `HELLO` 必须在任何业务帧之前，且只发一次；重复 → 关闭 | MUST |
| 2 | `PUSH` 的 `opId` 幂等：相同 `opId` 重放不产生新变更 | MUST |
| 3 | 同一 `batchId` 重发返回相同 `results` | MUST |
| 4 | 服务端对同一实体的变更按 `seq` 严格递增发送，不得乱序/跳号 | MUST |
| 5 | 客户端在落库后才更新 `ACK.frameSeq` | MUST |
| 6 | 重连后以 `HELLO.resumeFrom` 补齐，不接受服务端"重新开始" | MUST |
| 7 | 未确认帧超过 `ackWindow` 时暂停发送业务帧 | SHOULD |
| 8 | 超时未收到 `PONG` 两次后必须重连 | SHOULD |
| 9 | 未知 `type` 在保留扩展区间外必须报错并关闭 | MUST |
| 10 | 单帧与解压后大小均不得超过 `maxFrameBytes` | MUST |
| 11 | 协议版本无交集时拒绝连接，不得降级猜测 | MUST |
| 12 | `nonce` 在 60s 内重复出现必须拒绝 `HELLO` | MUST |
| 13 | `resumeFrom > serverSeq` 必须返回 `CURSOR_AHEAD` | MUST |
| 14 | 客户端收到 `merged`/`stale` 后必须按字段时钟重新合并本地未确认字段 | MUST |
| 15 | 任何模式下 `cursor` 与已应用数据必须在同一本地事务内落盘 | MUST |
| 16 | 发现 `seq` 空洞必须发 `PULL_REQ` 补齐，不得跳过 | MUST |

## 10. 与 HTTP 降级的关系

`auto` 传输的降级判定与回退行为见设计文档 §6.5 / §6.10。本规范只约束：

- `ws` 连接成功（收到 `WELCOME`）后才算可用；仅在 TCP 建立后失败于升级阶段不算成功。
- 降级到 `sse-pull` 或 `http-pull` 时，客户端**必须**先用 `GET /v1/sync/pull?cursor=<本地cursor>` 补齐断线期间的变更，再开始 `push`。
- 回切 `ws` 时同样以本地 `cursor` 发 `HELLO{resumeFrom}`，不重置本地状态。

## 11. 待确认（实现前需拍板）

1. `AUTH_REFRESH` 是否要在 v1 规范里强制（当前为可选，最小实现可只做"过期即断开重连"）。
2. `msgpack` 是否作为必需编码（当前写"必需"）；若自建服务器实现成本高，可降级为"`json` 必需、`msgpack` 应支持"。
3. `CHANGE` 是否携带 `originDeviceId` 用于回显抑制（当前有字段，但客户端可忽略）。
