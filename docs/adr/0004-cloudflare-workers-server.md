# ADR 0004: Cloudflare Workers as the Example Server

> **English** | [中文](0004-cloudflare-workers-server.zh-CN.md)

- Status: Accepted
- Date: 2026-11-23

## Context

The sync protocol separates "logical layer / transport layer" and explicitly says "the server is replaceable". That promise needs a second implementation to be proven; otherwise it's just a slogan.

Meanwhile self-hosted Node + PostgreSQL still has a barrier for individuals. There should be a **zero-ops** option so people can try it within minutes.

## Decision

Add `apps/server-cf`: Cloudflare Workers + Durable Objects + D1 + R2 + Cron Triggers.

Positioning: **demo and zero-ops lightweight version**; not a production reference architecture. The bar is passing `packages/sync-conformance`.

### Why Workers Fit This Protocol

| Our need | What Workers offer |
| --- | --- |
| Per-user monotonic `seq`, strongly serial | **DO single-threaded execution**, serial by nature; no row locks |
| Fan out to the user's other connections after commit | DO is also the WS hub; the `NOTIFY` layer disappears |
| Incremental pull scans `changes` | DO SQLite is isolated per user; the scan covers one person |
| Attachments | R2 |
| Reminders / trimming | Cron Triggers |

Shape: **"one user = one Durable Object"**: DO SQLite holds that user's entity tables, `changes`, `user_seq`, and `opId` idempotency table; WebSocket connections hang off the same DO. The server has almost no distributed coordination code.

`packages/server-core` carries business logic (changes / merge / seq), shared by the Node and Workers versions, avoiding drift between two implementations.

## Key Trade-offs

### 1. WebSocket Uses the Hibernation API

`acceptWebSocket()` + `webSocketHibernation()`: idle connections consume no billed duration. Otherwise an idle client burns money forever. Cost: we can't rely on "connection resident in memory"; state must persist — but that's already our design (session state lives only in the connection; across connections only `cursor` counts).

### 2. Attachments Use Auth-Forwarding, Not Pre-signing

S3-compatible pre-signing for R2 would be issued from the Worker, adding signing logic and key management. The demo version has the Worker verify auth then stream `R2.get()` back — one less attack surface. Cost: traffic goes through the Worker; acceptable for a demo.

### 3. Cron Is Minute-Granular

Reminder precision becomes minute-level and may slip to the next run. Must be declared in `capabilities`; the client adjusts copy and doesn't promise seconds. **Critical reminders remain locally scheduled** — already the design in §7.

### 4. A DO Is a Single Point

With regional affinity, intercontinental latency is higher than multi-region PG. Demo positioning; no cross-region strong consistency claimed.

## Rejected Options

| Option | Why rejected |
| --- | --- |
| Only the Node version | Can't prove "server replaceable"; doesn't solve zero-ops either |
| Workers + D1 for all data (no DO) | D1 offers no strong serialisation; `seq` allocation conflicts; cross-request transaction semantics insufficient |
| Workers + external Redis/Postgres | Degrades to Node-level ops complexity, losing the point of Workers |
| Directly using PartyKit / off-the-shelf CRDT services | Protocol must be custom (our field-level LWW); generic options don't fit |

## Consequences

**Benefits**

- Protocol replaceability is verified by two real implementations.
- Users get a usable sync server with `wrangler deploy`.
- **Zero client changes**: only `serverUrl` differs.

**Costs**

- Two server versions must be maintained (constrained by shared `server-core` + one conformance suite).
- Workers has explicit precision and consistency limits, which must be documented.
- Free-tier limits (DO requests, D1 reads/writes, Cron invocations) affect multi-device high-frequency sync; document the order-of-magnitude estimate.

**Not done**

- No multi-tenant SaaS hardening (billing, quotas, abuse protection).
- No PG ↔ D1 migration tool.
- Not the default form: local mode is the default; for online mode Node is recommended, Workers is "take it if you want zero ops".
