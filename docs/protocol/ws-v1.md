# Clepse Sync Protocol v1 — WebSocket Duplex

> **English** | [中文](ws-v1.zh-CN.md)

- Status: v1 spec
- Related: [Design doc](../design.md) §5 (logical layer), §6 (transport layer)
- Applies to: `ws-duplex v1`; the conformance suite `packages/sync-conformance` is written against this spec

This spec defines two things: **how the semantics are expressed on the wire**, and **what behaviour an implementation must satisfy**. The semantics themselves (HLC, field-level LWW, `seq` cursor, tombstones) are fixed by design doc §5; here we only map and constrain.

## 1. Scope and Versioning

| Item | Value |
| --- | --- |
| Protocol name | `todo-sync` |
| Subprotocol | `todo-sync.v1` |
| Frame version | `protocolVersion: 1` |
| Encodings | `msgpack` (required) / `json` (must be supported, for fallback) |
| Default port | `443` (`wss`) |

Versioning rules:

- Incompatible change (field removal, semantic change, header change) → bump major to `todo-sync.v2`.
- Backward-compatible addition (optional field, new message type) → still `v1`; old peers must ignore unknown `type` (optional frames) or report clearly (required frames).
- Servers must support at least the current and the previous major version.

## 2. Connection Setup

### 2.1 Upgrade Request

```
GET /v1/sync/ws HTTP/1.1
Host: todo.example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Protocol: todo-sync.v1
Origin: https://app.example.com
```

| Requirement | Note |
| --- | --- |
| `Sec-WebSocket-Protocol` | **Required**, must be `todo-sync.v1`; mismatch → `400` and close |
| `Origin` | Required from browsers; server checks an allowlist, invalid → `403` |
| `Authorization` | **Not in the URL**; always inside the `HELLO` frame (avoids proxy log leaks) |

### 2.2 Handshake Frames

`HELLO` (C→S, type `0x01`):

```jsonc
{
  "protocolVersion": 1,
  "deviceId": "d_7f3a",
  "accessToken": "eyJ...",
  "resumeFrom": 10231,       // local cursor; server replays changes with seq > resumeFrom
  "nonce": "n_5c1e",         // single-use; server dedupes for 60s, prevents handshake replay
  "codecs": ["msgpack", "json"],
  "clientVersion": "0.1.0"   // optional, diagnostics only
}
```

`WELCOME` (S→C, type `0x02`):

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

Negotiation:

- Codec = the server's preferred entry in `client.codecs ∩ server.codecs`; empty → `ERROR{code:"CODEC_UNSUPPORTED"}` and close.
- `resumeFrom > serverSeq` → `ERROR{code:"CURSOR_AHEAD"}` (local cursor ahead of server — wrong server or server lost data).
- Replay volume exceeds `resumeWindow` → after `WELCOME`, send `ERROR{code:"CURSOR_EXPIRED", retryAfterMs:0}`; client falls back to bootstrap.
- Any frame between `HELLO` and `WELCOME` is discarded.

## 3. Frame Format

```
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+---------------+-------+---------------------------+-------------+
|      type     | flags |     frameSeq   |  length    |  payload   |
+---------------+-------+---------------------------+-------------+
```

| Field | Size | Note |
| --- | --- | --- |
| `type` | 1 B | Message type (§4) |
| `flags` | 1 B | Bit 0 (`0x01`) = deflate payload; others reserved, must be 0 |
| `frameSeq` | 4 B u32BE | Monotonic per connection from 1; `HELLO`/`WELCOME` are 0 |
| `length` | 4 B u32BE | Payload byte count (compressed); `0` = empty payload |
| `payload` | `length` B | Object serialised per negotiated codec |

10-byte header in total.

Rules:

- **Compression threshold**: deflate only when payload > 4096 bytes and compression was negotiated; don't compress small frames (avoids bloat). Decompressed size limit equals `maxFrameBytes` and is checked separately (zip-bomb defence).
- **Unknown `type`**: unknown within `0x00~0x5F` → `ERROR{code:"UNKNOWN_TYPE"}` then close; `0x60~0xFF` reserved for extensions, ignore.
- Over `maxFrameBytes` → `ERROR{code:"FRAME_TOO_LARGE"}` then close.

## 4. Message Types

| type | Name | Direction | Required | Payload |
| --- | --- | --- | --- | --- |
| `0x01` | `HELLO` | C→S | ✅ | §2.2 |
| `0x02` | `WELCOME` | S→C | ✅ | §2.2 |
| `0x10` | `PUSH` | C→S | ✅ | `{ batchId, mutations[] }` (same as §5.3) |
| `0x11` | `PUSH_ACK` | S→C | ✅ | `{ batchId, results[], cursor }` |
| `0x20` | `CHANGE` | S→C | ✅ | `{ seq, entityType, entityId, rev, op, payload, originDeviceId }` |
| `0x21` | `ACK` | C→S | ✅ | `{ frameSeq }` cumulative ack (all frames ≤ frameSeq persisted) |
| `0x30` | `PULL_REQ` | C→S | Optional | `{ cursor, limit }` |
| `0x31` | `PULL_RES` | S→C | Optional | `{ changes[], nextCursor, hasMore }` |
| `0x40` | `PING` | Both | Optional | `{}` |
| `0x41` | `PONG` | Both | Optional | `{ echo?: frameSeq }` |
| `0x50` | `ERROR` | S→C | ✅ | `{ code, message, retryAfterMs? }` |
| `0x51` | `BYE` | S→C | Optional | `{ reason }` |
| `0x52` | `AUTH_REFRESH` | C→S | Optional | `{ accessToken }` |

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
    "fields": { "title": "Buy milk", "isCompleted": true },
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
    "entity": { /* full merged snapshot from the server */ }
  }],
  "cursor": 10234
}
```

- `status`: `applied` all fields accepted; `merged` some fields rejected, server snapshot differs from the request; `stale` no field accepted (all overwritten remotely).
- `batchId` idempotency: resending the same `batchId` → same `results`, no duplicate writes.
- Mutation order inside one `PUSH` = array order; multiple mutations to the same entity are processed in order.
- Batch limit is `limits.maxBatch` in `WELCOME` (default 500); exceeding → `ERROR{code:"BATCH_TOO_LARGE"}`, whole batch not processed.

### 4.2 `CHANGE` / `ACK`

```jsonc
// CHANGE
{
  "seq": 10235,
  "entityType": "task",
  "entityId": "0193...",
  "rev": 8,
  "op": "upsert",            // upsert | delete
  "payload": { /* full snapshot; null for delete */ },
  "originDeviceId": "d_8a21"
}
```

- The server **must** send strictly increasing `seq` to a connection; never skip.
- A `CHANGE` whose `originDeviceId` equals the receiving connection's `deviceId` may still be sent (client dedupes by `rev`/`opId`).
- The client **must** update the `frameSeq` in `ACK` only after the `CHANGE` is applied and **persisted**.
- `ACK{frameSeq:n}` is cumulative: every frame with `frameSeq ≤ n` on this connection is processed.

### 4.3 `PULL_REQ` / `PULL_RES`

For gap filling (e.g. a detected discontinuity in `seq`, or actively catching up after connecting):

```jsonc
// PULL_REQ
{ "cursor": 10231, "limit": 500 }
// PULL_RES
{ "changes": [ /* same payload shape as CHANGE, originDeviceId optional */ ], "nextCursor": 10235, "hasMore": false }
```

- Semantics identical to HTTP `GET /v1/sync/pull` (§5.2).
- `limit` defaults to 500, max 1000.

### 4.4 `ERROR` / `BYE`

```jsonc
{ "code": "AUTH_EXPIRED", "message": "access token expired", "retryAfterMs": 0 }
```

Error codes:

| code | Meaning | Client action |
| --- | --- | --- |
| `AUTH_EXPIRED` | access token expired | Refresh token then send `AUTH_REFRESH` or reconnect; server gives 30 s grace |
| `AUTH_INVALID` | token invalid/missing | Return to login, no auto-retry |
| `PROTOCOL_UNSUPPORTED` | no common protocol version | Stop reconnecting; show "server too old" |
| `CODEC_UNSUPPORTED` | no common codec | Reconnect with `json` |
| `CURSOR_EXPIRED` | `resumeFrom` earlier than retention window | Bootstrap (§5.5) |
| `CURSOR_AHEAD` | `resumeFrom > serverSeq` | Stop reconnecting; tell user the config is wrong |
| `BATCH_TOO_LARGE` | batch over limit | Split smaller and resend |
| `FRAME_TOO_LARGE` | frame over limit | Split smaller and resend |
| `UNKNOWN_TYPE` | unknown required frame type | Close connection |
| `RATE_LIMITED` | frame rate / batch over limit | Back off by `retryAfterMs` |
| `INTERNAL` | server internal error | Exponential backoff reconnect |

`BYE` `reason`: `auth` | `overflow` | `shutdown` | `protocol` | `rate`.

### 4.5 `AUTH_REFRESH`

```
{ "accessToken": "eyJ..." }
```

- Sent after receiving `AUTH_EXPIRED`; on success the server validates and stays silent (takes effect immediately); on failure sends `ERROR{code:"AUTH_INVALID"}` and closes.
- The `userId` of a connection never changes; a token for another user → `AUTH_INVALID`.

## 5. In-Connection Sequence and Acknowledgement

| Direction | Rule |
| --- | --- |
| C→S | Client numbers every outgoing frame `frameSeq` (from 1); `HELLO` is 0 |
| S→C | Server does the same; `WELCOME` is 0 |
| Ack | Receiver sends cumulative `ACK{frameSeq}`; `ACK` itself needs no ack (avoid deadlock: `ACK` doesn't count toward `ackWindow`) |

`ackWindow` (default 128):

- If unacked frames > `ackWindow` → sender pauses business frames (`PING`/`PONG`/`ACK` exempt).
- Server side: if a connection's unacked `CHANGE` buffer > 1 MB or blocked > 30 s → send `BYE{reason:"overflow"}` and close; client moves to `http-pull`.
- Client side: if backlog exceeds memory cap (configurable, default 5000) → disconnect, reconnect, catch up from local `cursor`; never grow memory unbounded.

**Important**: WebSocket runs on TCP, so **no application-level retransmit within a connection**. Loss only happens when the connection drops; after reconnect, catch up uniformly via `HELLO{resumeFrom}`. `frameSeq`/`ACK` exist to detect dead connections, apply backpressure, and confirm "persisted" rather than "received".

## 6. Heartbeat and Dead-Connection Detection

| Trigger | Action |
| --- | --- |
| No frame for 20 s (`WELCOME.heartbeatMs`) | Send `PING` |
| No `PONG` 8 s after `PING` | Resend `PING` once |
| Two missed `PONG`s in a row | Close and reconnect |
| Client-side ACK stalled 8 s | Treat as server anomaly, send `PING` to probe |
| `PING` received on either direction | Reply `PONG` immediately (no delay) |

Reconnect backoff: `baseMs=500`, doubling to `maxMs=60000`, +30% jitter; reset on success. Server may override via `ERROR{retryAfterMs}`.

## 7. Semantics → Transport Mapping

| Semantic action | `ws-duplex` | `http-pull` / `sse-pull` |
| --- | --- | --- |
| Reconnect catch-up | `HELLO{resumeFrom}` → `CHANGE` stream | `GET /v1/sync/pull?cursor=` |
| Submit changes | `PUSH` frame | `POST /v1/sync/push` |
| Server confirmation | `PUSH_ACK` | 200 response body |
| Others' changes | `CHANGE` frame | `poke` → pull / polling |
| Heartbeat | `PING`/`PONG` | Not needed |
| Backpressure | `ackWindow` + `BYE{overflow}` | `limit` paging + `429` |
| Capabilities | `WELCOME` | `GET /v1/capabilities` |

`PUSH` payload is structurally identical to the `mutations` field of `POST /v1/sync/push` body; `PUSH_ACK` is isomorphic to the HTTP response body (only `batchId` added). Both paths must share the same `server-core` merge logic.

## 8. JSON Schema (Required Frame Payloads)

Below is the schema under the `json` codec; field names are the same under `msgpack`.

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

> Entity payload fields (`list` / `task` / `checklist_item` / `attachment`) are defined in design doc §4.1 and not repeated here; the conformance suite validates against snapshots in `fixtures/`.

## 9. Implementation Requirements (Normative)

Expressed as **MUST / MUST NOT / SHOULD**; `sync-conformance` writes cases against these:

| # | Requirement | Level |
| --- | --- | --- |
| 1 | `HELLO` must precede any business frame and be sent once; repeat → close | MUST |
| 2 | `PUSH` `opId` idempotent: replaying the same `opId` produces no new change | MUST |
| 3 | Resending the same `batchId` returns the same `results` | MUST |
| 4 | Server sends changes for the same entity in strictly increasing `seq`, never out of order or skipping | MUST |
| 5 | Client updates `ACK.frameSeq` only after persisting | MUST |
| 6 | After reconnect, catch up via `HELLO.resumeFrom`; don't accept the server "starting over" | MUST |
| 7 | Pause business frames when unacked frames exceed `ackWindow` | SHOULD |
| 8 | Reconnect after two missed `PONG`s | SHOULD |
| 9 | Unknown `type` outside the reserved extension range must error and close | MUST |
| 10 | Raw and decompressed frame sizes must not exceed `maxFrameBytes` | MUST |
| 11 | Reject connections with no common protocol version; no downgrade guessing | MUST |
| 12 | Reject `HELLO` with a `nonce` seen within 60 s | MUST |
| 13 | `resumeFrom > serverSeq` must return `CURSOR_AHEAD` | MUST |
| 14 | On `merged`/`stale`, client must re-merge local unconfirmed fields by field clock | MUST |
| 15 | In every mode, `cursor` and applied data must be persisted in the same local transaction | MUST |
| 16 | On a `seq` gap, must send `PULL_REQ` to fill; never skip | MUST |

## 10. Relation to HTTP Fallback

Fallback decisions and rollback behaviour are in design doc §6.5 / §6.10. This spec only constrains:

- `ws` counts as available only after `WELCOME` is received; failing during the upgrade after TCP connects doesn't count as success.
- When falling back to `sse-pull` or `http-pull`, the client **must** first fill the downtime gap with `GET /v1/sync/pull?cursor=<local cursor>`, then start `push`.
- When switching back to `ws`, likewise send `HELLO{resumeFrom}` with the local `cursor`; never reset local state.

## 11. Open Items (decide before implementation)

1. Whether `AUTH_REFRESH` should be mandatory in the v1 spec (currently optional; a minimal implementation can just "reconnect on expiry").
2. Whether `msgpack` should be a required codec (currently "required"); if too costly for self-hosted servers, downgrade to "`json` required, `msgpack` should be supported".
3. Whether `CHANGE` carries `originDeviceId` for echo suppression (field exists, client may ignore).
