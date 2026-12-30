# Architecture Decision Records

> **English** | [中文](README.zh-CN.md)

| No. | Title | Status | Affects |
| --- | --- | --- | --- |
| [0001](0001-app-architecture.md) | Single React app + thin shells | Accepted | §3.2, §3.3 |
| [0002](0002-replaceable-ui.md) | Replaceable UI — component registry (replaces headless runtime) | Accepted | §3.3, §3.4 |
| [0003](0003-local-first-default.md) | Local-first by default, online sync optional | Accepted | §3.5 |
| [0004](0004-cloudflare-workers-server.md) | Cloudflare Workers as the example server | Accepted | §9.2 |
| [0005](0005-mvp-scope.md) | MVP scope and delivery order | Accepted | §1.1, §9.3 |

Naming: see [../naming.md](../naming.md) — **刻漏 / Clepse** (alias `kelou`); built-in lists: 守拙/Tasks, 拾遗/Reminders, 朝夕/My Day, 一隅/Private.

## All decisions (no open items)

### Scope and order

| # | Decision | Source |
| --- | --- | --- |
| 1 | **Web first**; desktop/mobile shells come after the MVP | §3.1, ADR 0005 |
| 2 | **MVP first**: ship local Web (PWA-capable) + optional self-hosted sync, then iterate | §1.1, ADR 0005 |
| 12 | **Single-user self-hosted**; no multi-tenant SaaS | §9.3, ADR 0005 |
| 13 | **No shared lists / assignment** | §1.2, ADR 0005 |
| 14 | **No federation / cross-server account portability** | §1.2, ADR 0005 |
| 15 | **E2EE not planned** | §11, ADR 0005 |
| 16 | **Attachment backup (zip) unscheduled**; revisit on real demand | §1.2, ADR 0005 |

### Modes and data

| # | Decision | Source |
| --- | --- | --- |
| 3 | Local-only by default, zero network, no account; sync is opt-in | §3.5, ADR 0003 |
| 4 | Local mode still writes HLC + `opId`, so enabling sync needs no rewrite | §3.5.1 |
| 5 | `core` does not depend on `sync`; sync is a mountable sidecar | §3.5.2 |
| 6 | Enabling sync uploads local data first, with explicit confirmation | §3.5.3 |
| 7 | JSON/YAML backup and restore; Markdown export and import as new items | §3.5.6 |
| 8 | Tombstones excluded by default; `includeDeleted` emits a separate `deleted` group | §3.5.6.1 |
| 9 | No format includes attachments; export shows a mandatory warning dialog | §3.5.6.2 |

### Protocol and servers

| # | Decision | Source |
| --- | --- | --- |
| 10 | Transport defaults to `auto`: WS → SSE → polling, no separate switch | §6.10 |
| 11 | Two server implementations: Node/PG and Workers/DO, sharing `server-core` | §9, ADR 0004 |

### UI and engineering

| # | Decision | Source |
| --- | --- | --- |
| 17 | Every screen is replaceable (incl. login/settings); kernel owns sensitive surfaces | §3.3.1 |
| 18 | Slots are **not a security boundary**; they guard against misuse, not malware | §3.3.2 |
| 19 | No hot-loaded UI plugins; import + compile-time slot overrides | ADR 0002 |
| 20 | Headless mode is a `--headless` build only, for tests/CI | §3.4 |

## Change process

To overturn a decision: add a new ADR describing context / options considered / decision / consequences, state "supersedes ADR-XXXX", and update this table plus the corresponding section of the design doc. Don't silently edit conclusions — six months from now nobody will remember why.
