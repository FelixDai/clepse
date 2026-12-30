# ADR 0005: MVP Scope and Delivery Order

> **English** | [中文](0005-mvp-scope.zh-CN.md)

- Status: Accepted
- Date: 2026-11-23
- Related: ADR 0001 (single app + thin shells), ADR 0003 (local-first default)

## Context

By v1.1 the capability list had grown long: local/online dual mode, replaceable UI, two server versions, three export formats, desktop and mobile shells. Without drawing an MVP line, two typical problems appear:

1. **Inverted priorities**: building shells first for "multi-platform", leaving the most valuable core unvalidated.
2. **Scope creep**: replaceable UI, Workers, attachments and E2EE are all "to do", but none was explicitly deferred.

So an explicit scope cut and ordering is needed.

## Decision

### 1. MVP: Local Mode First + Optional Sync, Web Only

| Scope | Content | Done when |
| --- | --- | --- |
| Local mode (core) | Web + OPFS-SQLite CRUD, clocks/opId, outbox, three export formats, JSON/YAML restore, Markdown checklist import, PWA offline, multi-tab | **Local-only usable and shippable** |
| Sync core | `server-core` + `apps/server`, HLC, field-level merge, ws-duplex | Sync core works end-to-end |
| Mode switching | Local↔online switching, local data upload, auto-fallback | **MVP complete** |

The single criterion for MVP completion: **a user can fully use the list app in a browser and optionally connect to a self-run server for multi-device sync.** No desktop, no mobile, no replaceable UI.

### 2. Web First

Not because "Web is simpler", but because **validation cost is lowest**:

- One OPFS adapter proves the whole core → storage → sync chain.
- Desktop/mobile only swap `PlatformAdapter`; the interface is finalized and validated by real use during the local-mode stage.
- Starting on mobile instead means handling native SQLite bindings, background lifecycle and system push at once — a long cycle that hides core issues.

### 3. Explicitly After the MVP

| Item | Phase | Why not in MVP |
| --- | --- | --- |
| Replaceable UI (slot registry) | Later | Needs stable core contracts; there must be features before something to replace |
| Desktop / mobile shells | Later | Just swap adapter implementations; doesn't block core validation |
| Workers version | Later | A second implementation only makes sense once the Node version is proven |
| Recurring tasks / reminders / attachments | Later | Enhancements; don't affect "can it be used" |

### 4. Explicitly Not Done

| Item | Reason |
| --- | --- |
| Shared lists / assignment | Needs member and permission models, conflicting with single-user self-hosting |
| Multi-tenant SaaS | See §9.3; a shared instance without isolation is more dangerous than none |
| Federation / cross-server account portability | Import/export already covers migration |
| E2EE | The server is the user's own machine; encryption margin is limited; revisit if hosted |
| Hot-loaded UI plugins | Needs a trust model; compile-time slot overrides suffice |
| Backup including attachments | Wait until attachments are actually used and requested |

## Rejected Options

| Option | Why rejected |
| --- | --- |
| Shells first, core later | Would finalize `PlatformAdapter` on three platforms at once; one change touches three places |
| Replaceable UI in the MVP | Slot contracts depend on stable View models; doing it early causes repeated rework |
| Both server versions in the MVP | The value of a second implementation is "proving replaceability", which presupposes the first works |
| Attachments in the MVP | Adds object storage, quotas, cleanup and backup — four new problems, conflicting with "ship the core first" |

## Consequences

**Benefits**

- A genuinely usable product first; everything after is incremental.
- `PlatformAdapter` and `packages/core` contracts are finalized with a single Web consumer — more stable than finalizing across three platforms.
- Single-user server cuts tenant isolation, billing quotas and auditing — three big chunks of work.

**Costs**

- In local mode, moving devices requires export/import. The Web MVP also targets optional multi-device sync with a self-hosted server.
- Single-user self-hosting means users run their own container; those unwilling to operate use local-only or Workers.
- `user_id` is kept but has only one value; converting to multi-tenant later needs sign-up flow, quotas and auditing — a separate design.

**Reversibility**

- Thin shells are purely additive; `packages/*` untouched.
- Multi-tenancy is the costliest change, but not a rewrite: `user_id` is already in tables; what's missing is flow and isolation code.
