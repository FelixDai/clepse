# 刻漏 / Clepse — Technical Design for a Local-First Task App

> **English** | [中文](design.zh-CN.md)

> Version v1.9 (Markdown checklist import) · 2026-12-30
> Project name: **刻漏 / Clepse** (see [naming.md](naming.md); `kelou` is kept as a pinyin alias)
> Technical direction: **local-first, local-only by default** + optional online sync + self-hosted headless backend + incremental sync + **configurable transport (WebSocket duplex by default, HTTP fallback)** + **one React app (Web / desktop / mobile thin shells)**
>
> Change log:
> v0.2: sync protocol split into "logical layer / transport layer"; transport protocol and server address are user-configurable; default is an ordered, reliable duplex connection (§6).
> v0.3: frontend consolidated into **one React app**; desktop/mobile become thin shells (`shells/*`).
> v0.4: **headless mode demoted to a test/CI build option**; replaceability moved to a **component registry** (§3.3).
> v0.5: **every screen is replaceable** (incl. login/settings/server/devices); privileged slots use "shell replaceable, credentials and ownership stay in the kernel" (§3.3.1); hot-loaded plugins explicitly not done.
> v0.6: made clear this mechanism is **not a security boundary** — same-context custom UI can read DOM/storage and hijack requests; v1 does not claim to stop deliberate malice, see §3.3.2.
> v0.7: **local-only default, no server**; online sync becomes an opt-in second mode (§3.5). Added **Cloudflare Workers example server** (§9.2).
> v0.8: export supports **JSON / YAML / Markdown** (§3.5.6); enabling sync **uploads local data first** with explicit confirmation (§3.5.3).
> v0.9: tombstones **excluded by default** (optional, separate `deleted` group); **no format includes attachments**, export shows a mandatory warning (§3.5.6.1 / §3.5.6.2).
> v1.0: attachment backup **unscheduled** — revisit only when attachments are actually used and users ask for it; no extension points reserved for now (§1.2).
> v1.1: **all decisions converged, none open** — Web first, MVP first, single-user self-hosted, E2EE not planned, transport auto-fallback by default, no federation.
> v1.2: MVP capability table aligned with scope cuts; added ADR 0005 recording the scope cuts; decision numbers unified with `docs/adr/README.md` as 20 items.
> v1.3: project name set to **刻漏 / Clepse** (pinyin alias `kelou`); the four built-in lists named: 守拙/Tasks, 拾遗/Reminders, 朝夕/My Day, 一隅/Private (§1.1, naming.md).
> v1.4: English name changed from Clepsydra to **Clepse** (Clepsydra was a mouthful); `kelou` kept as a pinyin alias.
> v1.5: naming doc completed with etymology/allusions/usage (`naming.md`); added "Additional planning", listing 24 not-yet-expanded items marked for whether they block the MVP.
> v1.6: added two local-mode weak spots (Web reminders depend on a live page; offline startup depends on PWA); repository root `README.md` added.
> v1.7: contract-level items (virtual scrolling / keyboard shortcuts / error message mapping) folded into MVP deliverables; README marked done.
> v1.8: **milestones and progress are not committed to Git** (moved to a local tracking file); removed the old §12 and renumbered later sections; completed the protocol spec and the research record template.
> v1.9: Markdown checklists can be previewed and imported as new tasks.
> Uses REA (github.com/morluto/rea) for behaviour/protocol research; **does not copy its code, assets or brand**

---

## 1. Goals and Boundaries

### 1.1 Product Goals

Clepse (刻漏) is a **local-first task list app**. In experience it follows Microsoft To Do, but its positioning differs: by default data lives only on your own device; sync is an optional enhancement.

The emphasis is "works offline, syncs without errors whenever you want, and you own your data".

Scope principle: **ship the MVP first, then enhance**. The MVP goal is "one person is fully productive on their own machine" — writable purely locally, exportable, optionally connected to a self-hosted single-user server.

**Four built-in lists** (see [naming.md](naming.md)):

| Chinese | English | Role |
| --- | --- | --- |
| 守拙 | Tasks | Default list; anything can go here |
| 拾遗 | Reminders | Holds tasks with reminders |
| 朝夕 | My Day | What to do today |
| 一隅 | Private | Private list, requires re-verification |

| Capability | MVP | v1 (post-MVP) |
| --- | --- | --- |
| Lists: create/edit/delete, colour/icon, ordering | ✅ | |
| Four built-in lists (table above) | ✅ | |
| Tasks: create/edit/delete, complete/uncomplete | ✅ | |
| Sub-steps (checklist items) | ✅ | |
| Due date / reminder time | ✅ | |
| Importance (star), notes | ✅ | |
| 朝夕 / My Day | ✅ | |
| **Local mode (no server)** | ✅ **default** | |
| **Online mode (single-user self-hosted)** | ✅ (opt-in) | |
| **Export JSON / YAML** | ✅ (lossless, importable; no tombstones/attachments by default) | |
| **Markdown import and export** | ✅ (lossy, creates new items) | |
| Recolouring / corner radius (design tokens) | ✅ | |
| Full-text search (local FTS) | | ✅ |
| Replace any UI component (slot registry) | | ✅ |
| Desktop / mobile thin shells | | ✅ |
| Recurring tasks (RRULE) | | ✅ |
| Attachments | | ✅ |
| Shared lists / assignment | | not planned |

### 1.2 Non-goals (explicitly not done)

- No pixel-level copying of Microsoft's UI, icons or copy.
- No Microsoft account integration, no Outlook Tasks interop (at most a one-time import).
- No end-to-end encryption (E2EE not planned for now, see §11).
- No CRDT rich-text co-editing; task fields are enough for "field-level merge".
- **No multi-tenant SaaS.** The server is positioned as single-user self-hosted (§9.3): no billing, quotas, tenant isolation or abuse protection.
- **No shared lists / assignment** (needs a permission model and member management; neither in MVP nor v1).
- **No federation / cross-server account portability** (import/export already covers migration, §3.5.6).
- **"Headless mode" is not a product form.** It is only a `--headless` build for tests and CI (§3.4); custom frontends go through component slots (§3.3).
- **No promise to defend against malicious custom UI.** Slots guard against misuse, not same-context injection; no third-party UI marketplace or plugin ecosystem (§3.3.2).
- **No attachment backup** (v1, unscheduled). Attachments enter no export format; export shows a dialog stating the loss (§3.5.6.2). **Trigger**: design it only when attachments are actually used and users explicitly ask to back them up; until then, reserve no interfaces and build no half-finished feature — a complete zip backup involves size, resumability and storage quotas and is a separate body of work.

### 1.3 Core Engineering Targets

| Metric | Target |
| --- | --- |
| Offline writable | 100% of operations work offline; persisted locally takes effect immediately |
| Default mode | **Local-only, zero network requests**; first launch asks for no server, no account; opens straight into "守拙 / Tasks" |
| Mode switching | Local ↔ online reversible: enabling sync loses no local data; disabling keeps the local DB |
| Sync latency (online, change on one device → visible on another) | P95 < 300 ms same region (WS direct push), < 800 ms cross-region |
| Reconnect recovery | Reconnect to fully caught up < 2 s (resume by cursor, no full re-pull) |
| Configurable transport | Server URL / transport / codec / batch / heartbeat all editable in settings, with `auto` fallback |
| Cold start first paint | < 300 ms (direct local SQLite) |
| Sync traffic | Incremental, steady state < 2 KB per sync; full bootstrap compressed < 200 KB per 10k tasks |
| UI replace cost | Overriding one slot adds < 10 KB JS; slot props changes are versioned |
| Conflicts | No data loss, automatic convergence, no manual intervention |
| **MVP scope** | Local Web usable (PWA offline) + export + optional sync to a single-user self-hosted server |

---

## 2. Questions for REA (Research Plan)

The point of REA is: **before designing our protocol, understand how To Do really syncs**, rather than guessing a model that just feels reasonable. Every conclusion below must come with evidence (request/response samples, field semantics, boundary behaviour) — conclusions alone are not enough.

### 2.1 Targets and Methods

| Layer | Target | REA method | What we want |
| --- | --- | --- | --- |
| Client behaviour | Microsoft To Do Windows / Android | `browser` / ADB / process capture (HAR, SAZ) | Sync request sequence, shape of the incremental cursor, field set of push |
| Electron/JS layer (if a JS shell) | Unpacked app directory | `npx rea-agents@latest analyze-javascript-application <path> --json` | Sync module, IPC boundaries, local storage schema |
| Local store | Client SQLite / IndexedDB | `inspect_sqlite_database` etc. | Table structure, fields, whether `rev`/`seq`/tombstone exist |
| Conflict semantics | Deliberately create conflicts across two devices | Capture + compare | Who wins when both edit the same field; how delete vs edit is resolved |

> Note: whether the To Do desktop app is Electron/MSIX must be confirmed first — that decides whether the second row applies. **Do not assume before confirming.**

### 2.2 Eight Conclusions We Must Produce

1. What is the incremental cursor (timestamp? global sequence? delta token/skiptoken? reusable across devices)?
2. Is push granularity "whole-entity overwrite" or "field patch", and does it carry a client version for optimistic concurrency?
3. When two devices concurrently change different fields of one task, are both kept (field-level merge) or is the whole task overwritten?
4. Is delete hard or a tombstone? How long are tombstones kept? Can an offline device get tombstones on return?
5. Is "My Day" (朝夕 / My Day) reset server-side daily, or filtered client-side by local date?
6. Where is recurring-task completion stored (series / single occurrence), and how does it stay consistent across devices?
7. Are reminders server-pushed or scheduled locally? Will multiple devices pop duplicate notifications?
8. First-login full sync: page size, paging method, compression?

### 2.3 Deliverables

- `docs/research/todo-sync-findings.md`: each conclusion → evidence (capture fragment / decompiled snippet path) → confidence. **(Template created; findings to be filled in)**
- `fixtures/*.har`: desensitized request samples, as reference for our protocol design.
- A "adopt / don't adopt" comparison table (the basis for §4 and §5 below).

### 2.4 Compliance Red Lines

Only analyse **client copies we have the right to inspect**; extract only **behaviour and protocol semantics**; do not decompile-copy their business code or assets, do not use their trademarks or icons, do not bypass any licence checks.

---

## 3. Overall Architecture

```
┌──────────── Multi-platform client (1 codebase + 3 thin shells) ────────┐
│  apps/app (React+Vite)  ← the only business/UI code                    │
│  shells/desktop (Tauri v2)   shells/mobile (Capacitor)                 │
│                                                                         │
│  packages/core      View models + commands + subscriptions (only entry) │
│  packages/ui        Slot contracts + default impl + design tokens       │
│  packages/domain    Entity types + zod validation + RRULE expansion     │
│  packages/storage   SQLite schema (Drizzle) + adapters                  │
│  packages/sync      Sync engine + transport adapters (ws/http)          │
│  packages/platform  PlatformAdapter interface + 3 implementations       │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
         ┌──────────────────────┴────── runtime choice ───────────────────┐
         │                                                                │
   【default】Local mode                                         【opt-in】Online mode
   zero network requests                                        WSS /v1/sync/ws
   core → storage                                               HTTPS fallback
         │                                                                │
         │                        ┌───────────────────────────────────────┴──┐
         │                        │  Server (either, same protocol)           │
         │                        │  apps/server        Node/Fastify          │
         │                        │  apps/server-cf     Workers DO            │
         │                        └────────────────────────────────────────────┘
```

Server internals (same structure in both; only storage and fan-out differ):

```
apps/server (Node)              apps/server-cf (Workers)
├─ api/  auth/pull/push/caps    ├─ index.ts    routes + WS upgrade + Cron
├─ ws/   codec/ack/backpressure ├─ user-do.ts  one DO per user (core+storage+fanout)
├─ core/ changes / merge        ├─ core/       shared logic (same source)
├─ fanout/ PG NOTIFY / Redis    ├─ registry    D1: accounts/devices/user dir
├─ worker/ reminders/retention  └─ R2          attachments
└─ PostgreSQL + S3
```

### 3.1 Key Choices and Rationale

| Decision point | Choice | Why |
| --- | --- | --- |
| **Default form** | **Local-only: no server, no account, zero network** | Most personal lists don't need a server; guarantee "open and use" first, let users enable sync on demand |
| **Online form** | **Opt-in, pointing at any server that conforms to §6** | Multi-device sync is an enhancement, not a prerequisite |
| Sync core | **Custom "change log + field-level LWW"** | Explainable, easy to debug, cheaper to build than CRDT; task data is naturally field-oriented |
| Export formats | **JSON (default) / YAML (readable) / Markdown (lossy)**; no tombstones or attachments by default | First two are lossless and importable; default export is "what you can see", not a DB dump |
| Conflict time | **HLC (hybrid logical clock)** | Device clocks are untrustworthy; pure wall clock goes backwards on a skewed phone |
| Incremental pull | **Per-user monotonic `seq`** | More reliable than timestamps (no skew/duplicates), simpler than delta tokens (tokens can't express "change log was trimmed") |
| Transport layer | **WebSocket duplex by default: binary frames + cumulative ack + catch-up by cursor on reconnect; HTTP/SSE auto-fallback** | Push immediately after commit, lowest latency; sequence + ack guarantee no loss or duplication; falls back on restricted networks |
| Configurable protocol | **Server URL / transport / codec / heartbeat / batch all configurable, negotiated via server `capabilities`** | Satisfies "set it yourself + custom server"; protocol published as a spec, not tied to our implementation |
| Local store | **SQLite (one per device)** | Web uses OPFS-SQLite, mobile uses Capacitor SQLite, desktop uses native SQLite on the Rust side; identical schema |
| Client delivery order | **Web first**; desktop/mobile shells after the MVP | One OPFS adapter proves the whole chain, cheapest validation |
| UI data source | **SQLite is the single source of truth**; memory cache only speeds rendering | Guarantees "offline is real" and state survives restarts |
| Desktop/mobile shells | **1 React app + Tauri desktop / Capacitor mobile thin shells** | Business code written once; shells are config + platform adapters, not a second tech stack |
| Replaceable frontend | **Component registry: every screen is a slot (incl. login/settings); sensitive actions owned by the kernel** | Whole UI is replaceable; but **same context ≠ security isolation**, v1 guards misuse not malice (§3.3.2) |
| Hot-loaded plugins | **Not in v1** (§13 decision 19) | Loading arbitrary third-party code needs a trust model; support compile-time "import + override slots" first |
| Headless build | **`--headless` build option, tests/CI only** | Remove the UI from the equation and test the core directly; opens no port, not a runtime switch |
| Backend deployment | **Two reference implementations**: `apps/server` (Node/PG, single-user self-hosted, §9.3) · `apps/server-cf` (Workers/DO/D1/R2, zero-ops demo) | Proves protocol/implementation decoupling; client only knows §6, switching servers needs no change |
| Example server | **Cloudflare Workers + Durable Objects (one DO per user)** | A DO's single thread naturally satisfies "per-user serial seq" and is also the WS fan-out point, eliminating cross-instance broadcast |

### 3.2 Directory Structure

```
repo/
├─ apps/
│  ├─ app/              # The single frontend app (React 19 + Vite)
│  │  ├─ index.html
│  │  └─ src/
│  │     ├─ features/   # Lists, tasks, My Day…
│  │     └─ platform/   # Calls adapters only; no platform branches
│  ├─ server/           # Fastify: api + ws + fanout + core + worker
│  └─ server-cf/        # Cloudflare Workers: DO + D1 + R2 (example/zero-ops)
├─ shells/
│  ├─ desktop/          # Tauri v2: config + tray/autostart/updater (target < 500 LOC)
│  └─ mobile/           # Capacitor: config + native plugin list (target < 500 LOC)
├─ packages/
│  ├─ domain/           # Entities, zod, field allowlist, RRULE
│  ├─ storage/          # Drizzle schema, migrations, per-platform adapters
│  ├─ export/           # Export/import: JSON · YAML · Markdown ★
│  ├─ core/             # View models + commands + subscriptions (the only business entry point)
│  ├─ sync/             # outbox, clocks, engine state machine, conflict application
│  │  └─ transports/    # ws-duplex · sse-pull · http-pull · auto
│  ├─ ui/               # Slot contracts + default impl + design tokens  ★published
│  ├─ platform/         # PlatformAdapter interface + web/desktop/mobile impls
│  ├─ server-core/      # Server business logic (changes/merge/seq), shared by Node and Workers ★
│  └─ sync-conformance/ # Protocol conformance suite (for custom servers)
└─ docs/
   ├─ adr/              # Architecture decision records (0001~0005 + index)
   ├─ protocol/         # ws-v1 spec + frame JSON Schemas (written)
   ├─ research/         # REA research log (template created)
   ├─ naming.zh-CN.md   # Naming: 刻漏 / Clepse (alias kelou) + four built-in lists
   ├─ naming.md
   ├─ design.zh-CN.md
   └─ design.md
```

### 3.3 Replaceable Frontend: Component Registry

Goal: the whole UI (not just colours) is replaceable, and **default and custom components can be mixed**. The approach is not "write another headless app", but split the screen into named slots, each with a default implementation that can be overridden.

```ts
// packages/ui/src/registry.ts
export interface UiSlots {
  // Ordinary slots: fully free
  AppShell: FC<AppShellProps>;
  ListSidebar: FC<ListSidebarProps>;
  TaskRow: FC<TaskRowProps>;
  TaskDetail: FC<TaskDetailProps>;
  QuickAdd: FC<QuickAddProps>;
  DayView: FC<DayViewProps>;
  EmptyState: FC<EmptyStateProps>;
  // Privileged slots: shell replaceable, sensitive actions owned by the kernel (§3.3.1)
  Login: FC<LoginProps>;
  Settings: FC<SettingsProps>;
  ServerConfig: FC<ServerConfigProps>;
  DeviceList: FC<DeviceListProps>;
  // …every visible area has a slot; no "ours only" screens
}

// Consumer side: override only what you want, keep defaults for the rest
createApp({
  root,
  overrides: {
    TaskRow: MyTaskRow,        // just change row style
    Login: MyLoginShell,       // swap login shell (credentials still collected by the kernel)
  },
  token: { '--accent': '#0a7' },  // colour is a separate layer
});
```

Five design constraints:

1. **Slot contracts take `Props` only, no internal state.** `TaskRowProps` carries the precomputed `view: TaskView` and `actions` (with `opId` semantics); custom components get no `db`, `rev` or `field_clocks` — they can't bypass the kernel even if they try.
2. **`actions` are trimmed per slot.** `TaskRow` only gets `complete/updateTitle/move/delete`, not `exportData`, `deleteAccount` or `revokeDevice`; capabilities are granted per slot, not globally.
3. **Props are defined with zod and versioned** (`uiContractVersion`). Adding fields is non-breaking; removing/changing fields bumps the version, keeping the previous props for at least one major version.
4. **Slots may be absent**: mobile doesn't render `ListSidebar`, and a custom UI may override only `DayView`. Missing slots fall back to the default implementation; never a blank screen.
5. **Default and custom UI go through the same `packages/core`** (§5.9) — there is no "our UI takes one path, yours takes another".

Three ways to use it, increasing cost:

| Need | Approach | Effort |
| --- | --- | --- |
| Change colours/radius/fonts | Design tokens (CSS variables) | A few lines |
| Change component look/layout | Override 1~N slots | A few dozen lines |
| Redraw the whole site | Override all slots, or write your own renderer on `packages/core` | Up to you |

Publishing form: `@app/ui` provides the default slots and types; a custom UI is **a small project that calls `createApp` with `overrides`**, not a fork of our repo. Upgrading a major version only means handling props changes, not endless rebasing.

#### 3.3.1 Privileged Slots: Replaceable, but Credentials Untouchable

Login, settings, server configuration and device management must have replaceable shells, otherwise "everything replaceable" is meaningless; but they directly touch credentials and account control, a natural entry for phishing and privilege escalation. So the rule is **shell replaceable, sensitive surface held by the kernel**:

| Slot | What custom UI can do | Kernel holds, custom UI can't get |
| --- | --- | --- |
| `Login` | Layout, branding, background, copy, call `actions.beginLogin()` | Account/password input, verification codes, token writing, refresh logic |
| `Settings` | Grouping, layout, switch styling | **Security section** (change password, 2FA, sessions, delete account), **Server section** (address/transport/cert) |
| `ServerConfig` | Form look, field arrangement, call `actions.testConnection()` | URL validation, token storage location, certificate pinning checks |
| `DeviceList` | List style, ordering | Device fingerprints, actual revoke call |

Four engineering constraints (**note: not a security boundary**, see §3.3.2):

1. **Credentials never enter custom components in plaintext.** The `Login` slot gets no controlled values for `email/password`; it can only call `actions.beginLogin()`; the kernel then renders **its own** credential form (a separate DOM subtree, `data-kernel-owned`), and exchanges the token itself on submit. This stops "putting the password in component state", but not same-context scripts reading the DOM directly (§3.3.2).
2. **Host blocks are irremovable.** `SecuritySection` and `ServerSection` in `Settings` are force-mounted by `createApp` after rendering; if found unmounted or hidden, immediately fall back to default Settings and log a warning. Custom UI may reposition them, not delete them.
3. **Capabilities are granted per slot** (constraint 2). Ownership-level operations (export all data, delete account, revoke device) never go through any slot; only the kernel's host blocks trigger them.
4. **Origin hint.** Privileged slots render with `data-ui-origin="custom"`, and the credential form carries an irremovable note ("This screen is provided by a third party; credentials are handled directly by the app"). This is an informed hint, not technical protection.

So the trust boundary of custom UI is one sentence: **it decides "what you see and how it's arranged", not "where credentials go or who controls the account"**.

#### 3.3.2 What This Stops, and What It Doesn't

The four points above are **engineering constraints**, not a security boundary. This must be stated plainly, or it will be misread as "protection built in".

**Root limitation**: custom UI and the kernel run in the same JS context, the same document, the same origin. So it can hook `fetch`/`XMLHttpRequest`, read the DOM, override module exports, intercept event listeners, read IndexedDB/OPFS directly. Any "we hide credentials in another component" approach in the same context only **raises the bar**, it does not **prevent reading**.

By attacker capability, three tiers:

| Adversary | Typical behaviour | Effect of the four constraints |
| --- | --- | --- |
| **Misuse** (most common) | Storing the password in its own state, unmounting the security section, accidentally dropping `actions` calls | ✅ Works: no props, host blocks fall back, capability allowlist blocks out-of-scope calls |
| **Curious / low-skill tampering** | CSS to lure clicks, fake input boxes, hiding warning text | ⚠️ Partly works: its fake input gets no values, but it **can read the kernel subtree's DOM**; the hint can be hidden with CSS |
| **Deliberate malice** | Arbitrary JS: hook requests, read the DB, steal tokens | ❌ No effect: same origin, same context, can't be prevented |

Specifically, these four things **cannot be prevented**, and we must say so honestly:

1. **Reading inputs rendered by the kernel.** `data-kernel-owned` is only a marker, not isolation; a malicious component can `document.querySelector` the password the user is typing.
2. **Reading the local store directly.** Web OPFS/IndexedDB and desktop SQLite are readable by same-origin scripts while running — so "export all data goes through no slot" only holds on the **normal call path**, not against code that queries the DB directly.
3. **Hijacking outbound requests.** Hook `fetch` to grab the `Authorization` header or rewrite request bodies.
4. **Tampering with our checks.** Unmount detection and `data-ui-origin` live in a context it controls and can be bypassed or forged.

**So the v1 promise must be limited to**:

- ✅ Kernel business logic (clocks, idempotency, field allowlist, sync semantics) cannot be **bypassed** by custom UI — it can only call the wrapped `actions`.
- ✅ Common misuse won't corrupt data or lose control of the account.
- ✅ When a third-party UI is installed, the user sees a "this is a third-party screen" hint.
- ❌ **No promise** against deliberately malicious custom UI.

**Real isolation needs a different mechanism**, out of current scope:

| Approach | Effect | Cost |
| --- | --- | --- |
| `<iframe sandbox="allow-scripts">` + different origin + `postMessage` bridge | Malicious UI can't read kernel DOM or storage; token never leaves the iframe | Must redo slot contracts (async, serialisable), style isolation, performance overhead; effectively the rejected RPC form |
| Expose only a "sanitised proxy" (custom UI gets view data only; all writes and requests go through the kernel proxy) | Requests can't be hijacked | Less flexible; complex interactions (drag reorder) need dedicated protocols |
| Separate WebView / separate process in native shells | Strongest isolation | Heavy platform work; no Web equivalent |

**Conclusion**: v1 is positioned as "**deep customisation at the installer's own risk**" — fine for modifying your own instance, fine for distributing trusted UI within a team. **Not suitable** as the security foundation of a third-party UI marketplace or plugin ecosystem. To do the latter, switch to the iframe isolation model first, at which point §3.3 slot contracts must be redesigned (noted in the risk table).

Therefore v1 is explicit about distribution:

- Custom UI is **compiled by the user**, not downloaded binary packages;
- When installing someone else's UI config, the UI clearly warns "this screen is provided by a third party and can read your data" and asks for confirmation;
- No signing, sandboxing or permission declarations are offered — **don't pretend to have what we don't**.

### 3.4 Headless Build: For Tests and CI Only

Headless is **not a product form and not part of the dev workflow**; it is a build option of `apps/app` that takes the UI out of the equation so tests hit the core directly:

```bash
pnpm build --headless      # produces dist-headless/, no React components
```

| Use | Description |
| --- | --- |
| Convergence/contract tests | Run `core + sync + storage` in Node, no browser rendering |
| CI perf baseline | Measure sync and query time without UI jitter |
| Smoke tests | Verify "login → pull → write → push" end-to-end without UI |
| Bug repro | Replay a reported sync issue against the user's data snapshot in headless mode |

Constraints:

- **The default build is always the full UI.** `headless` needs an explicit flag; no runtime switch, so it can't be turned on in production by accident.
- The headless output **exposes no RPC port and listens on no socket**; it is just the same core running under Node/jsdom. Attack surfaces like "cross-site calls" or "free iframe rides" simply don't exist.
- The right path for a custom frontend is slot overrides (§3.3), or depending on `packages/core` directly to write your own renderer — **not** turning on the headless build as an API.

### 3.5 Two Run Modes: Local-Only by Default, Online Sync Optional

This is the **product positioning** of the scheme, not a deployment option: by default no server, no account, not a single network request.

| | **Local mode (default)** | **Online mode (opt-in)** |
| --- | --- | --- |
| Data location | Local SQLite only | Local + server |
| Account | None | Yes (only after login) |
| Network | Zero requests (only optional update check) | WS long connection + HTTP fallback |
| Multi-device | ❌ | ✅ |
| First launch | Straight to the list screen | Must configure a server and log in first |
| Data migration | **Export/import (JSON · YAML · Markdown)** | Automatic incremental sync |

#### 3.5.1 Key Decision: Local Mode Also Writes HLC and `opId`

The seemingly optimal solution is "local mode doesn't generate clocks, fill them in when sync is enabled". **But that loses causal information**: if two devices each work offline for half a year before first enabling sync, no field has a clock, so it degrades to "last upload wins" and the user loses half their edits.

Therefore: **in either mode, writes generate `fieldClocks` and `opId`**. The cost is ~40 bytes per field and one extra `crypto` call per write — negligible; the benefit is that "enable sync" becomes a pure incremental upload needing no data restructuring.

The value is clearest for demos and migration: when a user goes from "just on this machine" to "I want to see it on my phone too", they don't need to understand any sync concept — just flip the switch.

#### 3.5.2 `packages/core` Does Not Depend on `packages/sync`

```
Local mode:   UI → core → storage
Online mode:  UI → core → storage
                           ↕ (mounted only in online mode)
                         sync → transport → server
```

- `core` commands only write the local DB (with clocks and outbox entries) and **never call transport directly**.
- `sync` is a mountable/unmountable sidecar: in online mode it drains the outbox and applies remote changes; in local mode it is never instantiated.
- So "online or not" is a **runtime switch**, not a build variant, and produces no second code path.

#### 3.5.3 Mode Switching Semantics

| Action | Behaviour | Must guarantee |
| --- | --- | --- |
| Local → online | Configure server → log in → **bring local data up**: push all local entities and the outbox first, then pull server changes | Not one local item lost; same-id conflicts resolved by §5.4 |
| Online → local | Disable sync → unmount transport → keep local DB | Local DB stays usable; warn "changes from other devices will no longer arrive" |
| Online → switch server | Treat as "export + import": no cross-server merge | Explicit warning so users don't think two datasets will merge automatically |
| Uninstall / clear site data | **All data lost** | Local mode must offer export backup and warn on first use |

**How "bring it up" works** (default behaviour, not an option):

1. After the user enables sync and logs in, show a one-time confirmation: **"N lists and M tasks from this device will be uploaded to <server>. Continue?"**
2. After confirming, enter the **upload phase**: push local entities in `created_at` order in batches (≤ 200 per batch, reusing §5.3 push), with a progress bar.
3. Then enter the **pull phase**: `bootstrap` fills in server-side data, merged per §5.4.
4. If the upload fails midway, keep local outbox entries and resume from the breakpoint on recovery; **never roll back to "pull only"**, or the user will think data was lost.

Why it must default to "bring it up" rather than "start empty": the user's local data is what they actually use, while the server is usually empty. Starting empty forces them to export and re-import by hand — the most common "data disappeared when I turned on sync" accident.

#### 3.5.4 Costs of Local Mode (Must Be Told to Users)

- **No multi-device**: a necessary consequence of the mode definition, not a defect.
- **Browser storage can be cleared**: Web data lives in OPFS/IndexedDB; clearing site data, browser space reclamation, or exiting private mode all lose it. So in local mode:
  - On first use warn "data lives only in this browser; export regularly";
  - Provide one-click export/import (formats in §3.5.6);
  - Desktop/mobile shells keep data in the app directory, much lower risk, but still offer export.
- **No account = no cloud recovery**: losing the device means losing the data; say so plainly in product copy.

#### 3.5.5 Minimal Online Mode

Online mode is not "you must use our server", but "you must have a server that conforms to §6":

- Official reference: `apps/server` (Node/Fastify, `docker run`-able).
- **Demo implementation: `apps/server-cf` (Cloudflare Workers + Durable Objects + D1/R2)**, see §9.2.
- Third-party implementations: pass `packages/sync-conformance` and you're in.

In local mode none of these are in the build output (transport code is imported dynamically on demand).

#### 3.5.6 Export Formats: JSON / YAML / Markdown

Three formats for three purposes; **only the first two round-trip losslessly**:

| Format | Purpose | Completeness | Importable | Size (10k tasks) |
| --- | --- | --- | --- | --- |
| **JSON** | Backup & restore (default) | Complete: `id`/`rev`/`fieldClocks`/`opId` | ✅ lossless | ~6 MB |
| **YAML** | Human reading, Git versioning, scripting | Complete (same field set as JSON) | ✅ lossless | ~5 MB |
| **Markdown** | Sharing and importing checklists | **Lossy**: lists, tasks, steps, completion, dates and stars | ✅ new items | ~300 KB |

Three hard rules for all formats:

1. **No tombstones by default.** You export "the data you can see", not a database dump (§3.5.6.1).
2. **No attachments.** A dialog must inform before export (§3.5.6.2).
3. **No credentials.** `token`, `refreshToken`, `serverUrl` are never written; UI config export is a separate feature.

**JSON (`todo-backup.json`)**: a single file with version and checksum info at top level, easing future migration and integrity checks:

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
    "lists": [ /* full entity rows, incl. fieldClocks */ ],
    "tasks": [ /* … */ ],
    "checklistItems": [ /* … */ ]
  }
}
```

The `options` field faithfully records what trade-offs this export made; import uses it to decide how to merge — more important than `counts`, see §3.5.6.1.

**YAML (`todo-backup.yaml`)**: exactly the same field set as JSON, just more readable. Two implementation details must be handled or you get "data changed after export → import":

- **Unquoted dates get parsed into `Date` objects** (implicit typing in both YAML 1.1/1.2). Quote `due_date`, `created_at` etc., or serialise them all as strings.
- **`yes`/`no`/`on`/`off` are booleans in YAML 1.1.** Booleans must be written explicitly as `true`/`false`, never shorthand.

So the exporter **does not reuse a generic YAML serialiser's default behaviour**; it emits via explicit schemas. The importer parses strictly and errors on type mismatch rather than coercing silently.

**Markdown (`clepse.md`)**: one heading per list, checkboxes for task state, indentation for steps:

```markdown
# Work

- [ ] Write weekly report
  - [x] Collect data
  - [ ] Add charts
- [x] Submit expenses
  Due: 2026-11-20 · ⭐

# Home
- [ ] Buy milk
```

Parse UTF-8 Markdown as GFM task lists. Skip ordinary paragraphs and fenced code, flatten nested checkbox items into steps, and preview before writing. Recognize the optional due date and star shown above. Each heading with tasks creates a new list, even if the name already exists. Tasks before a heading go to Tasks. Confirmed imports generate fresh IDs, clocks and operations in one transaction. Repeating the import creates duplicates.

Markdown omits notes, My Day dates, reminders, recurrence, IDs, clocks, tombstones and attachments. It cannot restore the original dataset. The deletion options below apply to JSON/YAML only.

#### 3.5.6.1 Tombstones (Deleted Items): Optional, Excluded by Default

Items in "Recently deleted" are tombstones (§4.1 `deleted_at`). They are **excluded by default**, because most exports are for reading, migrating elsewhere, or sharing with colleagues — a pile of `deletedAt` makes people think deletion failed.

| Option | Content | Size impact | Best for |
| --- | --- | --- | --- |
| **Default (no tombstones)** | Live entities only | — | Routine backup, migration, sharing |
| **Include tombstones** (`includeDeleted: true`) | Extra `deleted: { lists: [], tasks: [], ... }` group | +5%~15% | Full DB backup, exact restore when changing devices |

With tombstones, use a **separate group** rather than mixing into the main tables:

```jsonc
{
  "data": { "lists": [...], "tasks": [...], "checklistItems": [...] },
  "deleted": { "lists": [...], "tasks": [...], "checklistItems": [...] }   // only when includeDeleted
}
```

**The semantic cost that must be stated**: an export without tombstones **cannot propagate deletions** on import.

- Import into an **empty DB**: fine; deleted things simply "don't exist".
- Import into a **non-empty DB**: items deleted locally but still alive in the target are not deleted by the import. This confuses people in "syncing two devices by hand" scenarios.

So the importer routes by `options.includeDeleted`:

| `includeDeleted` | Import behaviour |
| --- | --- |
| `false` (default export) | "Insert + update" only, **no deletes**; UI warns "this backup has no deletion records; deleted items won't be synced" |
| `true` | Full merge including tombstones; deletions propagate correctly |

Without this distinction, users think "export then import = full restore", then find deleted tasks reappearing across devices.

#### 3.5.6.2 Attachments: Not Exported, Warn Before Export

Attachments enter no export format. The reason is direct: adding binaries to text formats ruins all three — base64 in JSON/YAML blows files from MB to GB, Markdown becomes unreadable; links necessarily break after changing devices or servers.

**A dialog is mandatory before export**, with fixed content (custom UI cannot override; it is an ownership operation per §3.3.1):

```
This export does not include attachments

Exporting: 12 lists, 1043 tasks
Not included: 7 attachments (24.3 MB total)

Attachments exist only on the current device and server. After changing
devices or clearing local data, attachments cannot be restored from this backup.

[ OK, export ]   [ Cancel ]
```

The dialog must:

- **List the number of attachments and total size**, or the user can't judge the loss;
- **Not appear when the count is 0** (avoid pointless interruption);
- Say plainly "attachments cannot be restored from this backup", not "may not be restorable";
- After export finishes, repeat "attachments not included" in the result toast.

The attachment feature itself is in v1 (§1.1), but **attachment backup** is explicitly in no scheduled scope (§1.2). "Export a zip with attachments" needs separate design: size, resumability and storage quotas all differ. The current choice is to **state the gap clearly**, rather than offering a link that breaks on another device.

The trigger is written here so nobody later asks "why not": **design it only when attachments are actually used and users explicitly ask to back them up**. Until then don't reserve extension points — a half-finished interface is harder to change than none.

**Common rules**:

- Export goes through the **kernel host block**, not any custom UI slot (ownership operation, §3.3.1).
- Export content is stably sorted by `(list.sort_key, list.id, task.sort_key, task.id)` for easy diffing — making "export into Git regularly" a viable backup.
- JSON/YAML import validates `formatVersion` and `schemaVersion` first and rejects incompatible files.
- JSON/YAML imports match by `id` and resolve conflicts by field clocks per §5.4. Markdown imports only create new items.

---

## 4. Data Model

### 4.1 Entities and Fields

Every entity shares these **sync columns**:

| Column | Type | Description |
| --- | --- | --- |
| `id` | uuidv7 | Client-generated; time-ordered, no auto-increment conflicts |
| `user_id` | uuid | Owner |
| `rev` | bigint | Server entity version, +1 on each write |
| `field_clocks` | jsonb | `{ "title": "<HLC>", ... }` field-level versions |
| `deleted_at` | timestamptz? | Tombstone marker; never hard delete |
| `created_at` / `updated_at` | timestamptz | Server write timestamps (not used for conflict resolution) |

**lists**

```sql
create table lists (
  id uuid primary key,
  user_id uuid not null,
  name text not null default '',
  color text,                    -- 'red' | 'blue' | ... or #RRGGBB
  icon text,                     -- semantic icon name, mapped by frontend
  sort_key text not null,        -- lexorank
  kind text not null default 'user',  -- 'tasks' | 'reminders' | 'private' | 'user'
  is_default boolean not null default false,
  rev bigint not null default 1,
  field_clocks jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

The four built-in lists are created by the migration script on first launch; `kind` is unique and **neither deletable nor changeable**; user-created lists have `kind = 'user'`.

| kind | Chinese | English | Behavioural constraint |
| --- | --- | --- | --- |
| `tasks` | 守拙 | Tasks | Default list; landing place for tasks with no other list; `is_default = true` |
| `reminders` | 拾遗 | Reminders | Tasks entering this list must have `reminder_at`; when moved here without one, prompt for a time |
| `my_day` | 朝夕 | My Day | Virtual view, not a real row; filtered by `tasks.my_day_date = today`. **So it has no `lists` row** |
| `private` | 一隅 | Private | Requires re-verification to view; method comes in v1 design (local PIN / system biometrics) |

> `my_day` is a smart list, matching To Do's My Day: "add to My Day" is the `my_day_date` field, not "belongs to some list". So `kind` does not include `my_day`, and there is no `lists` row for it — an easy mistake: treating My Day as a real list also raises "can a task belong to several lists?".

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
  due_date date,                 -- date only, avoids timezone drift
  due_time time,                 -- optional, pairs with timezone
  reminder_at timestamptz,       -- absolute instant, computed client-side from local TZ
  timezone text,                 -- IANA zone of the creating device, for recurrence/reminder expansion
  importance smallint not null default 0,   -- 0 normal / 1 starred
  my_day_date date,              -- date added to My Day; null = not added
  recurrence jsonb,              -- { rrule: 'FREQ=WEEKLY;BYDAY=MO', dtstart: '2026-11-19' }
  series_id uuid,                -- recurring task: series root id
  occurrence_date date,          -- recurring task: date of this occurrence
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

**checklist_items** (sub-steps): `id, user_id, task_id, title, is_completed, sort_key, rev, field_clocks, deleted_at`

**attachments** (v1): `id, user_id, task_id, name, size, mime, sha256, object_key, rev, deleted_at`
Dedupe by `sha256` within a task, so devices don't upload duplicates.

**devices**: `id, user_id, name, platform, last_seen_at, created_at` (for op idempotency and as the `deviceId` suffix of HLC)

### 4.2 What Happens to Tasks When a List Is Deleted

No immediate cascade delete. Deleting a list only tombstones the list; its tasks are batch-tombstoned by the server in the same transaction, each writing a change row. Thus:

- Offline devices receive deletions in a stable order (one push/pull gets them all);
- Undo delete (v1 "Recently deleted") only needs to clear tombstones.

### 4.3 Ordering: LexoRank

`sort_key` inserts by string midpoint (e.g. `'a0'`, `'a0V'`); concurrent inserts at the same position yield identical keys on both ends. Conflict handling: same keys sort stably by `id`, so sorting by `sort_key + id` locally needs no extra coordination. **Recommend adopting compound `sort_key + id` sorting directly, eliminating rank-repair logic entirely.**

---

## 5. Sync Protocol (Logical Layer)

This chapter defines **sync semantics**: what counts as a change, how to be incremental, how conflicts are resolved. These semantics are transport-agnostic — the HTTP batch endpoints (§5.2/§5.3) and the WebSocket duplex frames (§6.3) map onto the same semantics; the server has only one `core/merge` implementation.

| Layer | Content | Replaceability |
| --- | --- | --- |
| L1 semantics (this chapter) | Entities, `rev`, field clocks, `seq` cursor, tombstones, merge rules | **Fixed**; any transport must satisfy |
| L2 transport (§6) | Frame format, ack/backpressure, cursor catch-up, heartbeat, compression | **Configurable**: `ws-duplex` / `http-pull` / `sse-pull` |
| L3 discovery (§6.4) | `capabilities`: protocol versions, transports, codecs, batch limits | Declared by server; client trims its config accordingly |

### 5.1 Change Log (the Server's Only "Incremental Source")

```sql
create table changes (
  user_id uuid not null,
  seq bigint not null,              -- monotonic per user
  entity_type text not null,        -- 'list' | 'task' | 'checklist_item' | 'attachment'
  entity_id uuid not null,
  rev bigint not null,
  op text not null check (op in ('upsert','delete')),
  payload jsonb,                    -- upsert = full entity snapshot; delete = null
  origin_device_id text not null,   -- who wrote it: echo suppression and debugging
  created_at timestamptz not null default now(),
  primary key (user_id, seq)
);
create index on changes (user_id, created_at);   -- for retention trimming
```

Sequence allocation: `update user_seq set last_seq = last_seq + 1 where user_id = $1 returning last_seq`, writing the business row + changes row **in the same transaction**. So "row version" and "log sequence" are always consistent.

**Why the payload is a full snapshot, not a field patch**: pullers can drop out-of-order entries and re-apply idempotently without tracking "which version am I missing". Bandwidth is handled in two layers: ① within one pull window only the latest change per entity is returned; ② br/gzip response compression. Measured snapshot size is manageable (~300 B JSON per task).

### 5.2 Pull: `GET /v1/sync/pull?cursor=<seq>&limit=500`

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

Response:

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

- `nextCursor` = the largest `seq` returned (or the input cursor when empty).
- The client **must** apply changes in `seq` order and persist `cursor` in the **same local transaction** — so "what was applied" and "what was recorded" are atomic (resume never skips or replays over un-pushed local edits).
- If a change has `rev <= locally known rev`, skip it (idempotent).

**Cursor expiry**: the change log is kept 30 days (`worker` trims daily). If the client's `cursor < minRetainedSeq`, the server returns `409 CURSOR_EXPIRED` and the client does bootstrap (§5.5).

### 5.3 Push: `POST /v1/sync/push`

Request:

```json
{
  "deviceId": "d_7f3a",
  "baseCursor": 10231,
  "mutations": [
    {
      "opId": "op_01J8...",             // client idempotency key
      "entityType": "task",
      "entityId": "0193...",
      "op": "upsert",
      "baseRev": 6,                     // version the client saw; statistics/diagnostics only
      "fields": { "title": "Buy milk", "isCompleted": true },
      "fieldClocks": {
        "title": "1763539200123-0001-d_7f3a",
        "isCompleted": "1763539201456-0000-d_7f3a"
      }
    }
  ]
}
```

Server processing (each mutation in its own transaction):

1. `opId` already exists → return the previous result (idempotent, retry-safe).
2. Validate: entity belongs to this user, field names in the **allowlist** (shared field table from `packages/domain`).
3. For each field, compare `fieldClocks[field]` with the stored `field_clocks[field]`:
   - Greater → accept the field (and update the clock);
   - Smaller → discard the field (remote is newer);
   - Equal → tie-break by `deviceId` lexicographically (so both ends reach the same verdict).
4. If any field accepted → `rev + 1`, write the business row + a `changes` row (payload = the merged **full** snapshot).
5. Return per-mutation `status: "applied" | "merged" | "stale"`, the final server entity snapshot, and the new `cursor`.

```json
{
  "results": [ { "opId": "op_01J8...", "status": "merged", "rev": 7, "entity": { ... } } ],
  "cursor": 10234
}
```

**Client handling of `merged`**: re-merge the server snapshot with local un-pushed fields (local clock larger wins), then update the UI. This is the key step to "never lose local input".

### 5.4 Conflict Resolution Matrix

| Scenario | Result | Notes |
| --- | --- | --- |
| A edits title / B edits notes | Both kept | Field-level LWW merges naturally |
| A and B edit title concurrently | Larger clock wins | Tie-break by deviceId; **losing text kept in a local "conflict copy"** (v1, below) |
| A completes / B edits title | Both kept | Different fields |
| A deletes / B edits | Delete wins (tombstone LWW) | If edit clock is later than delete clock it counts as "resurrect" (configurable, off by default) |
| A deletes list / B adds a task to it | Task also tombstoned | §4.2 same-transaction batch tombstone; avoids ghost tasks |
| Concurrent inserts at same rank | Both kept, sorted by `sort_key + id` | No repair needed |
| Same mutation submitted twice | Idempotent | `opId` dedupe |
| Device clock set to year 2030 | No contamination | HLC takes `max(localWall, lastSeenRemote)+1`, and the server clamps clocks ahead of wall time by > 5 min |

**"Conflict copy" (v1 optional)**: when a title is overwritten, append the losing title to the end of `task.notes` as `[conflict copy 2026-11-19] ...`, or show it in the UI from a separate `conflicts` table. MVP only logs it; no UI.

### 5.5 First Sync / Cursor Expiry: `GET /v1/sync/bootstrap?limit=1000`

- Stable paging by `(entity_type, id)` over all non-tombstoned entities + the current `cursor`.
- On an **empty** client DB it can stream straight into storage.
- On a **non-empty** DB (new device, or expired cursor) the client must enter **merge mode**: pull server snapshots first, then re-push the whole local outbox per §5.3 (newer clock wins), local-only entities kept and pushed. Never "wipe and rebuild", or offline edits are lost.

### 5.6 Change Notification (Transport-Agnostic Convention)

One semantic: **after any write commits, the server must let the user's other online sessions know "there is a new `seq`" as soon as possible**.

| Transport mode | Notification |
| --- | --- |
| `ws-duplex` (default) | Push `CHANGE` frames (with data) on the connection, see §6.3 |
| `sse-pull` (fallback) | `event: poke` + `data: {"cursor":10234}`; client then `GET /pull` |
| `http-pull` (simplest) | No server push; poll every 5 s foreground, 30 s background |

In all three modes the client **applies data through the identical path** (`applyRemote`); the only difference is "when it learns". That is the premise of configurable transport: swapping transport doesn't change sync semantics. In every mode a reconnect must be followed by a pull, trusting the local `cursor` (never assume the connection layer "probably missed nothing").

### 5.7 Clocks: HLC

```ts
type Hlc = { wallMs: number; counter: number; deviceId: string };
// Serialised as a string-comparable form: "<wallMs>-<counter 4 digits>-<deviceId>"
```

Update rules:

- Local event: `wallMs = max(now, last.wallMs)`; if equal to `last.wallMs`, `counter+1`.
- On remote clock: `wallMs = max(now, remote.wallMs, last.wallMs)`; if equal to `last.wallMs`, `counter = max+1`.
- `deviceId` only breaks final ties; it doesn't participate in time comparison.

> Why not Lamport / pure counters: after a device joins or resets, counters can't be related to each other; HLC balances "close to real time" (readable, usable for retention) with "causally monotonic".

### 5.8 Client Engine State Machine

```
        ┌──────────┐  app start / network back
        │  idle    │◄───────────────┐
        └────┬─────┘                │
  local write│                      │ done
        ┌────▼─────┐   push ok    ┌┴─────────┐
        │  dirty   ├──────────────►│ pulling  │
        └────┬─────┘               └────┬─────┘
             │ exponential backoff(1s→60s, jitter) │ hasMore
             └──────────────────────────►┘
```

Pseudocode:

```ts
// 1) Local write: persist first, then enqueue outbox; UI updates immediately
async function mutate(entityType, entityId, fields) {
  await db.transaction(async (tx) => {
    const clocks = pickClocks(fields);
    await applyLocal(tx, entityType, entityId, fields, clocks);   // update row + field_clocks
    await tx.insert(outbox).values({ opId: ulid(), entityType, entityId, fields, fieldClocks: clocks });
  });
  scheduleSync();
}

// 2) Sync loop: push → pull, single-flight
async function syncOnce() {
  if (syncing) return; syncing = true;
  try {
    for (;;) {
      const batch = await takeOutbox(100);
      if (batch.length) {
        const res = await transport.push(batch, localCursor);
        await db.transaction(async (tx) => {
          await ackOutbox(tx, batch.map(m => m.opId));
          await applyServerSnapshots(tx, res.results);   // merged/stale both merged by field clocks
          await setCursor(tx, res.cursor);
        });
        continue;   // more backlog, keep going
      }
      const pulled = await transport.pull(localCursor, 500);
      await db.transaction(async (tx) => {
        for (const c of pulled.changes) await applyRemote(tx, c);  // skip fields where local clock is larger
        await setCursor(tx, pulled.nextCursor);                    // same transaction as data
      });
      if (!pulled.hasMore) break;
    }
  } finally { syncing = false; }
}
```

Key points:

- **Push before pull**: send your changes out first, reducing pointless "I pulled back what I just changed" overwrites.
- **Cursor and data in one transaction**: crash recovery neither replays nor skips.
- **Single-flight + backoff**: bad networks don't pile up requests.
- **Merge per field**: `applyRemote` compares `localClock` with `remote.fieldClocks[field]` for each field; locally larger fields are kept (and stay in outbox to be pushed).

**Transport adapter interface** (the engine's only dependency; swapping protocol doesn't touch the engine):

```ts
interface SyncTransport {
  connect(opts: { resumeFrom: number }): Promise<void>;
  push(batch: Mutation[], cursor: number): Promise<PushResult>;
  pull(cursor: number, limit: number): Promise<PullResult>;
  onChange(cb: (c: Change) => void): Unsubscribe;   // ws: CHANGE frames; http: polling or pull after poke
  onStatus(cb: (s: "online" | "reconnecting" | "offline") => void): Unsubscribe;
}
```

`ws-duplex`'s `pull` uses `PULL_REQ` frames and `onChange` is driven by `CHANGE` frames; `http-pull` degrades to requests + timers. **Zero engine changes** — that is where "configurable protocol" lands in code.

### 5.9 Single Business Entry Point

`packages/core` is the only business entry point; all UI forms are merely its consumers:

```
                 ┌──────────── apps/app ────────────┐
default slots ───┤  packages/ui (AppShell/TaskRow…) │
                 │        ↓ read/write              │
custom slots ────┤  packages/core (View models + commands) │  ← the only business implementation
                 │        ↓                         │
headless(CI) ────┤  packages/sync + packages/storage│
                 └────────────┬─────────────────────┘
                              ↓ transport
                         sync server (§6)
```

Three key constraints:

1. **The UI layer never touches `sync`/`storage` directly**; default and overridden components both call only `core`. Otherwise "default UI one path, custom UI another", and semantics inevitably diverge.
2. **Commands must go through `core`**: clock generation, field allowlist, idempotency all live in `core`; skipping it bypasses all §5.3 protection. `actions` handed to custom components already wrap `opId`, so they can't route around it.
3. **Subscriptions are per View**: `subscribe(selector)` returns only incremental `Patch`es for that selector, not whole-database changes — otherwise one custom `TaskRow` re-renders the whole app.

Hence a testing principle: **`core`'s contract and convergence tests are the single "business truth"**, shared by default UI, custom UI and the headless build (see §10).

---

## 6. Transport Layer: Configurable, Reliable, Real-Time

### 6.1 Design Principles

1. **Fast by default**: push straight to the user's other sessions on commit; same-region P95 < 300 ms.
2. **Lossless by default**: at-least-once delivery + idempotent application (`opId` / `rev` / `cursor`) = effectively exactly-once.
3. **Must be swappable**: the protocol is published as a **spec**; the client can point at any server implementing it (self-hosted, third-party, our own).
4. **Must degrade**: when corporate proxies or mobile networks block long connections, fall back to HTTP automatically — same features, just higher latency.

### 6.2 Candidate Protocols and Selection

| Option | Bidirectional | Browser | Proxy traversal | Server complexity | First-byte latency | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **WebSocket + custom frames + ack** | ✅ | ✅ | Medium (some proxies block Upgrade) | Low | Low | **Default** |
| WebTransport (HTTP/3) | ✅ multi-stream | Partial | Poor (UDP often blocked) | High | Lowest | v2 optional binding, same semantics |
| gRPC bidi streaming | ✅ | Needs gRPC-Web proxy | Medium | Medium | Low | Rejected (extra proxy layer) |
| MQTT 5 | ✅ | Needs bridge | Good | Medium (extra broker) | Low | Rejected (one more component to operate) |
| SSE + HTTP pull | Half | ✅ | **Best** | Low | Medium (extra round trip) | **Fallback tier** |
| Long polling | Half | ✅ | Best | Low | High | Last resort |

Rationale: WebSocket is the **only option that is browser-native, single-connection bidirectional, needs no extra server middleware, and allows custom reliability semantics**; reliability doesn't depend on WebSocket itself (it only guarantees an ordered TCP byte stream) but on our own frame sequence + ack + cursor catch-up.

### 6.3 Default Protocol `ws-duplex v1`

#### 6.3.1 Handshake

```jsonc
// C→S  HELLO
{
  "protocolVersion": 1,
  "deviceId": "d_7f3a",
  "accessToken": "eyJ...",        // in the frame, not the URL (avoids proxy log leaks)
  "resumeFrom": 10231,            // = local cursor; server catches up from here
  "nonce": "n_5c1e",              // single-use, server dedupes for 60s (replay protection)
  "codecs": ["msgpack", "json"]
}
// S→C  WELCOME
{
  "sessionId": "s_9f2c",
  "userId": "u_1",
  "serverSeq": 10240,
  "heartbeatMs": 20000,
  "ackWindow": 128,
  "resumeWindow": 5000,           // max catch-up per connection; beyond that, require bootstrap
  "maxFrameBytes": 1048576
}
```

Browsers declare the version via subprotocol: `new WebSocket(url, "todo-sync.v1")`; the server rejects incompatible clients on that basis.

#### 6.3.2 Frame Format (Binary)

```
+------+-------+----------------+---------------------------+
| type | flags | length (u32BE) | payload (msgpack/cbor)    |
| 1B   | 1B    | 4B             | length B                  |
+------+-------+----------------+---------------------------+
```

6-byte header. `flags` reserved (`0x01` = deflate payload). Only frames > 4 KB are compressed, avoiding small-frame inflation.

#### 6.3.3 Message Table

| type | Code | Direction | Payload |
| --- | --- | --- | --- |
| `HELLO` | 0x01 | C→S | See above |
| `WELCOME` | 0x02 | S→C | See above |
| `PUSH` | 0x10 | C→S | `{batchId, mutations[]}` (same as §5.3) |
| `PUSH_ACK` | 0x11 | S→C | `{batchId, results[], cursor}` |
| `CHANGE` | 0x20 | S→C | `{seq, entityType, entityId, rev, op, payload, originDeviceId}` |
| `ACK` | 0x21 | C→S | `{frameSeq}` cumulative ack (covers persisted CHANGEs) |
| `PULL_REQ` | 0x30 | C→S | `{cursor, limit}` fill gaps |
| `PULL_RES` | 0x31 | S→C | `{changes[], nextCursor, hasMore}` |
| `PING` / `PONG` | 0x40/0x41 | Both | `{}` |
| `ERROR` | 0x50 | S→C | `{code, message, retryAfterMs}` |
| `BYE` | 0x51 | S→C | `{reason: "overflow"\|"auth"\|"shutdown"\|"protocol"}` |

#### 6.3.4 Reliability Mechanisms

| Mechanism | How | Solves |
| --- | --- | --- |
| In-connection ordering | `frameSeq` increments per direction from 1; receiver sends cumulative ack (`ACK{n}` = all up to n processed) | Loss/reorder detection, visible progress |
| Ack semantics | Client acks **after persisting to local DB** (not on receipt) | Server knows data truly persisted and can release buffers safely |
| Retransmission | **No app-level retransmit within a connection** (WebSocket runs on TCP, already ordered/reliable); retransmit only after reconnect, via `cursor` | Avoids duplicate TCP + app retransmission |
| Dead-connection detection | Ack stalled 8 s → send `PING`; two missed `PONG`s → reconnect | Half-open TCP, NAT timeout, network switch |
| Cross-connection catch-up | **Never reuse old frameSeq**: reconnect with `HELLO{resumeFrom: local cursor}`, server replays `changes` with `seq > cursor` | Offline-period data, naturally idempotent |
| Dedupe | `opId` idempotency table; `(entityId, rev)` monotonic drop | Duplicate application from replay |
| Backpressure | `ackWindow=128` max unacked frames; pause beyond that; buffer > 1 MB or blocked > 30 s → `BYE{overflow}`, client moves to `http-pull` | Slow devices dragging down fan-out |
| Ordered application | Client applies strictly increasing `seq`; on gaps → `PULL_REQ` to fill, **never skip** | Old snapshots overwriting newer data |

> Key trade-off: **frame sequence numbers only matter within a connection; across connections only the business `cursor` counts**. So the server keeps no session state for disconnected clients, and multi-instance deployments need no sticky sessions.

#### 6.3.5 A Typical Interaction

```
Device A                     Server                      Device B
  |  PUSH {opId, title}  -->  |                            |
  |                          | Tx: write task + changes(seq=10235)
  |                          | NOTIFY changes:u_1 → 10235  |
  |  <-- PUSH_ACK{rev=8,     |                            |
  |       cursor=10235}      |  -- CHANGE{seq=10235} -->   |  (~30–150 ms)
  |                          |                            |  apply → ACK
```

#### 6.3.6 Mobile and Sleep

- Mobile **does not rely on background keep-alive**: close the socket on background; on foreground `HELLO{resumeFrom}` catches up (one round trip, usually < 300 ms).
- Background reminders use system push (APNs/FCM, optional in v1), payload only "new change / reminder", no business data.
- Heartbeat 20 s in foreground; **no** high-frequency heartbeat (drains battery and gets penalised by the OS).

### 6.4 Capability Discovery and "Set It Yourself"

The server declares capabilities, the client trims its config accordingly — the prerequisite for "custom server" to work safely:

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

Client config (stored locally; editable in settings / importable via QR / exportable):

```jsonc
{
  "profileId": "home",
  "label": "Home server",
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

| Config item | Purpose | If out of bounds |
| --- | --- | --- |
| `serverUrl` | Point at any self-hosted instance | Require https + reachable `capabilities` |
| `transport` | Force / auto-select transport | Intersect with server `transports`; error if empty |
| `codec` | Wire encoding | Fall back to `json` if unsupported |
| `batchSize` / `ackWindow` | Throughput vs memory trade-off | Automatically lowered to server `limits` |
| `heartbeatMs` | Bad-network vs power trade-off | Server may enforce a minimum |
| `offlineQueueLimit` | Offline backlog cap | On overflow, warn user and pause new writes (never drop silently) |

**Multiple profiles** supported (home / office / test); switching swaps the data source (local DB chosen by `serverUrl + userId`, preventing cross-contamination).

### 6.5 Fallback and Version Negotiation

| Trigger | Action |
| --- | --- |
| `transport: auto` first connect | Try `ws`; two failures within 10 s → `sse`; fails again → `http-pull` |
| In fallback tier | Retry `ws` quietly every 5 min (doesn't interrupt sync) |
| `BYE{overflow}` received | Move this session to `http-pull`; try `ws` next session |
| Server lacks `ws` | `capabilities` excludes it; no wasted handshake |
| Protocol version mismatch | Take the highest common version; if none → clear error "server version too old", no silent compatibility |

Version policy: **the server supports at least the current and previous major version**; the client only uses features "both sides support".

### 6.6 Server Implementation Notes (Multi-Instance)

```
apps/server/src
├─ ws/       session.ts (handshake/auth)  frame.ts (codec)  ack.ts (ack window)
├─ fanout/   subscribe.ts (PG LISTEN / Redis)  gapfill.ts (gap fill + fallback)
├─ api/      push/pull/bootstrap/capabilities (shares core with ws)
└─ core/     changes.ts  merge.ts
```

- **Connection registry**: `Map<userId, Set<Conn>>` per instance only; cross-instance via `pg_notify('changes:'||user_id, seq)` or Redis pub/sub.
- **No sticky needed**: any instance serves any connection; changes come from the shared DB.
- **NOTIFY carries only seq** (PG payload limit 8 KB); on receipt an instance looks up the `changes` row by primary key and pushes it.
- **Gap fill**: each connection tracks `lastSentSeq`; if the new seq ≠ `lastSentSeq + 1`, query `(lastSentSeq, seq]` and fill before sending — avoids concurrent-commit reordering.
- **Fallback sweep**: every 30 s, check idle connections with `cursor < user.last_seq` → trigger a gap-fill (guards against lost NOTIFY).
- **Limits**: 8 connections per user, 20 per IP, 50 frames/s per connection, 1 MB per frame; exceeding → `ERROR` + close.
- **Metrics**: `ws_conns`, `ws_rtt_ms`, `ws_ack_lag_frames`, `fanout_gap_fill_total`, `ws_overflow_total`.

### 6.7 Security

- Only `wss://` allowed (`localhost` excepted for development); reject plaintext `ws://`.
- Token validated inside the `HELLO` frame; on expiry the server sends `ERROR{code:"AUTH_EXPIRED"}` and allows 30 s grace before closing (so an in-flight batch isn't lost).
- Browser `Origin` allowlist checks; `Sec-WebSocket-Protocol` must be `todo-sync.vN`.
- Limit both raw and decompressed frame size (zip-bomb defence); unknown `type` → disconnect.
- Replay protection: `HELLO` carries a single-use `nonce` (server dedupes for 60 s), preventing handshake replay.

### 6.8 Semantics ↔ Transport Mapping (Swapping Transport Doesn't Change Semantics)

| Semantic action | `ws-duplex` | `http-pull` / `sse-pull` |
| --- | --- | --- |
| Reconnect catch-up | `HELLO{resumeFrom}` → `CHANGE` stream | `GET /v1/sync/pull?cursor=` |
| Submit changes | `PUSH` frame | `POST /v1/sync/push` |
| Server confirmation | `PUSH_ACK` frame | 200 response body |
| Others' changes | `CHANGE` frame | `poke` → pull / polling |
| Heartbeat | `PING`/`PONG` | Not needed |
| Backpressure | `ackWindow` + `BYE{overflow}` | `limit` paging + `429` |
| Capabilities | `WELCOME.limits` | `GET /v1/capabilities` |

Server `core/merge` and `core/changes` are the **single implementation** used by both transport paths — tests only need core-level convergence checks, and transport loss/disconnect tests are separate.

### 6.9 Publishing the Protocol as a Spec (That's What "Custom Server" Means)

- `docs/protocol/ws-v1.md`: normative description (MUST/SHOULD), JSON Schema per frame. **(v1 spec written)**
- `packages/sync-conformance`: conformance suite spinning up "fake server + fake client", 30+ cases (reordering, loss, duplication, half-open, window overflow, version mismatch).
- Bar to implement: 4 HTTP endpoints + 6 required frame types (`HELLO`/`WELCOME`/`PUSH`/`PUSH_ACK`/`CHANGE`/`ACK`, rest optional); pass the suite and our client accepts you.
- Reference `apps/server` also ships a `docker run` single container and a SQLite single-file mode.

### 6.10 Transport Default (Decided)

Default `auto`: **try `ws-duplex` first; two failures → `sse-pull`; then `http-pull`**; while degraded, retry WS quietly every 5 min. No extra "minimal mode" switch — the `transport` config already lets users pin any tier (§6.4); another overlapping switch only adds confusion.

---

## 7. Key Business Semantics

| Feature | Design |
| --- | --- |
| 朝夕 / My Day | `my_day_date` stores the date. UI filters `my_day_date = today(device TZ)`. A client timer refreshes the view across midnight (**server does no reset job**, avoiding multi-timezone users being reset by "server time") |
| Complete / uncomplete | `is_completed` + `completed_at`, each field with its own clock; uncompleting sets `false` and `completed_at=null` |
| Recurring tasks | Store `rrule`; **client expands** the next N days (default 30) into virtual instances; completing one creates/updates the `series_id + occurrence_date` entity. No server-side batch generation — avoids the unsolvable "whose timezone does the server expand in" |
| Reminders | `reminder_at` is an absolute instant. Client delivers local notifications (reliable, no server); server worker only provides **offline/background** fallback push (deduped by `(task_id, reminder_at, device)`, avoiding duplicate ringing across devices: push only the most active device per user) |
| Search | Client SQLite FTS5 (`title + notes`), isolated by `user_id`; server offers no search (headless backend only syncs) |
| Attachments | Client computes sha256 → `POST /v1/attachments/presign` (instant upload if exists) → direct upload to object storage → submit `object_key` |
| Delete recovery | Tombstones kept 30 days, `deleted_at` non-null; "Recently deleted" page queried by `user_id + deleted_at desc` |

### 7.1 Timezone and DST Rules

- `due_date` is a **date**, no timezone conversion (the user sees the date they typed).
- `reminder_at` is an **absolute instant** and rings at that moment. Whether it follows timezone changes: MVP does not (simple, predictable); v1 offers "reminders follow local time", storing `reminder_local: '09:00' + timezone` and converting client-side.
- Recurrence expansion always uses `task.timezone` (captured at creation), so all devices see the same instances.

---

## 8. API Overview

| Method | Path | Description |
| --- | --- | --- |
| POST | `/v1/auth/login` | Email + password; **no registration endpoint** in single-user self-hosted (§9.3) |
| POST | `/v1/auth/refresh` | Returns a new access token (15m); refresh token (30d) rotates |
| POST | `/v1/auth/logout` | Revokes the current refresh token |
| GET | `/v1/sync/bootstrap` | Paged full snapshot |
| GET | `/v1/sync/pull` | Incremental pull |
| POST | `/v1/sync/push` | Batch submit changes |
| GET | `/v1/sync/ws` | **WebSocket upgrade** (subprotocol `todo-sync.v1`), default transport |
| GET | `/v1/sync/poke` | SSE, broadcasts sequence only (fallback tier) |
| GET | `/v1/capabilities` | Protocol versions / transports / codecs / limits |
| GET | `/.well-known/todo-sync` | Service discovery: user only enters a domain to connect |
| POST | `/v1/attachments/presign` | Pre-signed upload/download |
| POST | `/v1/devices` | Register device (first launch) |
| GET | `/v1/health` | Liveness |

Error convention: `401` refresh needed, `403` accessing another user's entity, `409 CURSOR_EXPIRED`, `413` batch too large (max 500 mutations / 1 MB), `422` field allowlist or validation failure, `429` rate limited (with `Retry-After`).

> Custom UI uses slot overrides (§3.3) inside the client, **not** the server API. The server only knows the §6 sync protocol — so custom frontends cannot bypass the kernel's clock and idempotency logic.

---

## 9. Server Implementation

### 9.1 Reference Implementation: Node + PostgreSQL (`apps/server`)

```
apps/server/src
├─ ws/         session.ts (handshake/auth/nonce), frame.ts (codec), ack.ts (ack window)
├─ fanout/     subscribe.ts (PG LISTEN / Redis), gapfill.ts (gap fill + 30s fallback)
├─ api/        routes: auth, sync(http), capabilities, attachments, devices
├─ core/       changes.ts (write log + allocate seq), merge.ts (field-level LWW), entities.ts
├─ worker/     reminders.ts (scan due every minute), retention.ts (30-day trim), attachments.ts (orphan cleanup)
└─ db/         drizzle schema + migrations
```

- Single process `node dist/main.js` serves both WS and HTTP; `worker` and `api` distinguish the primary via `pg_advisory_lock` or a config flag inside the same process (simpler deployment; can be split later).
- **`ws/` and `api/` share `core/`**: never put business rules in the transport layer (the two paths would diverge).
- All writes must go through `core/changes.ts`; never bypass straight to `update tasks` — pullers would miss data. **Enforce with a DB trigger or repository layer.**
- Rate limits: push frequency per `user_id` (e.g. 20/min), 8 connections per user, 50 frames/s per connection.
- Observability: `user_id, device_id, transport, mutations, cursor_in, cursor_out, duration`; metrics `sync_pull_rows_total`, `sync_push_conflicts_total`, `sync_cursor_expired_total`, `ws_conns`, `ws_ack_lag_frames`, `fanout_gap_fill_total`.

### 9.2 Example Server: Cloudflare Workers (`apps/server-cf`)

Positioning: **demo and lightweight self-hosted option**, proving "protocol and implementation are decoupled"; not a production reference architecture. Passing `sync-conformance` is the bar.

#### 9.2.1 Why Workers Fit This Protocol

The two shapes happen to align:

| Our need | What Workers offer |
| --- | --- |
| Per-user monotonic `seq`, requires strong serialisation | **Durable Object single-threaded execution**, serial by nature; no `SELECT ... FOR UPDATE` |
| Fan out to the user's other connections after commit | The DO is also the WS hub; the `NOTIFY` layer disappears |
| Incremental pull scans the `changes` table | DO SQLite storage is per-user isolated; the scan covers one person |
| Attachments | R2 |
| Scheduled jobs (reminders / tombstone trim) | Cron Triggers |

The simplest shape is **"one user = one DO"**: DO SQLite storage holds the user's `lists/tasks/checklist_items/changes/user_seq`; WebSocket connections also hang off that DO. The whole server has almost no distributed coordination code.

#### 9.2.2 Structure

```
apps/server-cf/
├─ src/
│  ├─ index.ts          # fetch routes + WS upgrade + Cron entry
│  ├─ user-do.ts        # one Durable Object per user: core + storage + fan-out
│  ├─ core/             # shared logic with apps/server (imported from packages/server-core)
│  └─ registry.ts       # D1: user → DO id mapping, accounts, devices
├─ wrangler.toml
└─ schema.sql
```

| Component | Purpose |
| --- | --- |
| **Durable Object (per user)** | `user_seq`, `changes`, entity tables, WS connection set, `opId` idempotency table |
| **DO SQLite storage** | Replaces PostgreSQL; schema identical to §4 (minus `user_id`, since the DO is already per-user) |
| **D1** | Accounts, device registration, user directory (for Cron iteration) |
| **R2** | Attachments |
| **Cron** | Every minute scan reminders; daily trim `changes` older than 30 days |

**WebSocket uses the Hibernation API** (`acceptWebSocket()` + `webSocketHibernation()`): idle connections cost no billed time; otherwise an idle client burns money forever. This is another reason to keep connections in the DO — the platform handles "disconnect/reconnect", and we only implement `HELLO{resumeFrom}` catch-up.

#### 9.2.3 Differences from the Node Version (Must Be Documented)

| Item | `apps/server` (Node) | `apps/server-cf` (Workers) |
| --- | --- | --- |
| Fan-out | `pg_notify` + multi-instance subscription | Iterate connections inside the DO (no cross-instance issue) |
| Transactions | PG transactions | DO single thread + `blockConcurrencyWhile` |
| Migrations | Drizzle migrations | `wrangler d1 execute` / DO `storage.sql.exec` |
| Worker/Cron | Same process + `pg_advisory_lock` | Cron Triggers (min interval 1 min; no long-lived process) |
| Attachments | S3 pre-signed | R2 binding, **changed to Worker-forwarded with auth** (below) |
| Scale | One container, many users | Users × DO instances; cold start in the hundreds of ms |

**Attachments go through auth-forwarding, not pre-signing**: S3-compatible pre-signing for R2 would be issued from the Worker, adding signing logic and key management. The demo version has the Worker verify `Authorization` then `R2.get()` streamed back — one less attack surface. Cost: traffic goes through the Worker, acceptable for a demo.

**Reminder precision**: Cron's minimum interval is 1 min, so Workers reminders are "minute-level" and may slip to the next run. Node can do seconds. Declare this in `capabilities`; the client adjusts wording accordingly (no promise of second-level reminders).

#### 9.2.4 Explicitly Not Done

- **No multi-tenant SaaS hardening**: no billing, quotas or abuse protection.
- **No cross-region strong consistency**: a DO is a single point (with regional affinity); intercontinental latency is higher than multi-region PG.
- **No data migration tool** (PG ↔ D1): no conversion between the two implementations.
- **Not the default form**: local mode stays offline by default; for online mode `apps/server` is recommended, Workers is the "want zero ops, take this" option.

#### 9.2.5 Deployment (Demo)

```bash
cd apps/server-cf
wrangler d1 create todo-demo      # accounts/devices directory
wrangler r2 bucket create todo-attachments
wrangler deploy
```

On the client side just set `serverUrl` to the Worker domain — `capabilities` and the sync protocol are identical, **zero client changes**. That is the return on splitting logical and transport layers in §6.

### 9.3 Deployment Form: Single-User Self-Hosted (Decided)

The server is positioned as **one person running one instance for their own data**, not an operator's multi-tenant platform. That directly decides a few things:

| Decision | Approach | Why |
| --- | --- | --- |
| Account | Create the **single account** on first launch; no registration endpoint afterwards | A sign-up flow is pure overhead for single-user |
| Multi-tenancy | **Not done**. `user_id` stays in the data model, but an instance has only one `user_id` | The field is kept for future migration, not as multi-tenant support; no tenant-isolation code |
| Rate limiting | Simplified: connection cap + batch size; no billing-grade per-user quota | Nobody attacks their own instance |
| Backup | One `docker exec` command dumps the whole DB | Personal ops should be in your own hands |
| Upgrades | Single container image + `migrate` subcommand, migrate on start | Users don't have to read migration docs |
| Registration | **Closed**. Need a second account? Run a second instance | Avoids "half-baked multi-tenancy": a shared instance without isolation is more dangerous than none |

**Relation to the Workers version**: `apps/server-cf` is naturally "one deployment per person", consistent with this positioning — D1 has only an account table, no tenant concept.

**If multi-tenancy is needed later**: `user_id` is already in tables, but three things are missing — sign-up/invite flow, per-tenant connection and storage quotas, unauthorised-access auditing. That's a **separate design**, out of current scope (§1.2).

---

## 10. Testing Strategy

| Level | Content |
| --- | --- |
| Unit | HLC monotonicity, LWW tie-break symmetry (A and B reach the same verdict), field allowlist |
| Protocol | Cursor idempotency (pulling twice with the same cursor yields the same result), out-of-order application safety, `CURSOR_EXPIRED` after tombstone trimming |
| Property tests | N virtual devices × random operation sequences (incl. offline, clock jumps); assert **convergence** (all devices end in the same state) and **no lost local input** (any change that was pushed survives in the final state) |
| End-to-end | Playwright with two browser windows: rename on one, see it on the other, < 500 ms |
| Transport | Frame codec round trips, cumulative ack, ack-stall detection and reconnect, `BYE{overflow}` → pull, version mismatch rejection |
| Transport chaos | Random frame loss/duplication/reordering, half-open connections (send only), 20 disconnect/reconnect cycles, network switch (Wi-Fi↔4G) |
| Load | Single user 50k tasks / 500 incremental / 10 devices concurrent push, P95 < 200 ms; 10k concurrent connections, fan-out P95 < 50 ms |
| Chaos | Offline 30 min, server 500s, repeated WS disconnects, lost NOTIFY; no data loss after recovery |
| Headless build | `--headless` output runs core+sync in Node: login/pull/write/push smoke, perf baseline; assert output has no React and no network listeners |
| Slot contracts | Props schema snapshot test per slot; render and interact with every slot overridden; missing slots fall back to defaults |
| Privileged slots | Assert the `Login` slot gets no plaintext credentials; `SecuritySection`/`ServerSection` unmounted or `display:none` → fall back to default Settings and warn; `actions` capability matrix checked per slot allowlist |
| Platform adapters | All three `PlatformAdapter` implementations pass the same interface test suite (SQLite read/write, notifications, foreground/background switch) |
| **Local mode** | Assert zero network requests (intercept `fetch`/`WebSocket` constructors); the app is fully usable offline |
| **Export round-trip** | JSON/YAML: export → wipe DB → import yields **field-by-field deep equality** (incl. `fieldClocks`, `opId`) |
| **Tombstone switch** | `includeDeleted:false` importing into a non-empty DB does **no deletes** and warns; `true` propagates deletions correctly |
| **Attachment notice** | Dialog appears with counts and size when attachments exist; not shown when 0; cannot be overridden by custom UI |
| **YAML type traps** | Assert dates aren't parsed as `Date`, `yes/no` aren't parsed as booleans; strict mode errors on type mismatch |
| **Upload local data** | Local 1000 + server 500 items → after enabling sync both converge, nothing local lost; resumes after mid-upload network loss |
| **Mode switching** | Local 1000 + online 500 → both converge after enabling sync, nothing local lost |
| **Two-server parity** | Same `sync-conformance` runs against `apps/server` and `apps/server-cf`; the same operations produce mutually compatible results |

**Convergence testing is the moat of this design**: it catches bugs like "a field forgot its clock" or "delete overwrote an edit in the wrong order" at design time.

---

## 11. Security and Privacy

- TLS in transit; Argon2id passwords; refresh token rotation + device fingerprint.
- Cross-user isolation: every SQL query is forced to carry `user_id` (wrapped in the repository layer; no raw `db` exposure).
- Attachment object storage uses short-lived pre-signed URLs, never public read.
- **Credential isolation**: account passwords, verification codes and refresh tokens bypass all custom UI code; login form and security settings are rendered by the kernel itself (§3.3.1). **This reduces misuse risk, it does not stop malware** — same-context scripts can still read DOM and storage (§3.3.2).
- **Ownership operations not exposed**: export-all, delete account and revoke sessions can only be triggered by the kernel; slot `actions` never include them.
- E2EE: **not planned**. With single-user self-hosting, the server is the user's own machine, so the encryption margin is limited; revisit if a hosted service or multi-tenancy is ever offered.

---

## 12. Risks and Trade-offs

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Field-level LWW can feel counter-intuitive (e.g. edit then delete is still deleted) | User confusion | 30-day tombstones recoverable; v1 adds "Recently deleted" and conflict log |
| Change log grows without bound | Storage bloat | 30-day trim + per-entity dedupe on pull; watch `changes` rows per user |
| Large task lists (>50k) slow to bootstrap | First-launch experience | Streamed paging + show latest-modified 1000 first, rest in background |
| Mobile background limits (socket reclaimed, push delays) | "I changed it on the other device and it didn't sync" | Foreground resume `HELLO{resumeFrom}` catches up in one round trip; reminders via system push; **no background keep-alive** |
| Web SQLite (OPFS) compatibility | Some browsers unsupported | Fall back to an IndexedDB adapter (same interface, `packages/storage` abstraction) |
| Recurring tasks across time zones ambiguous | Instances differ between devices | Expand using `task.timezone` + store `occurrence_date` |
| Self-hosted ops burden | Barrier for individuals | **Default local mode needs no backend**; for sync pick `apps/server-cf` (zero ops) or `docker run` (single-user self-hosted, §9.3) |
| **Local mode data loss (browser wipe / private mode)** | All data gone, unrecoverable | First-use warning; lossless JSON/YAML export, Markdown for human archive; desktop/mobile data in app dir, lower risk; copy states "no cloud recovery" |
| **Three export formats to maintain** | Separate representations | JSON/YAML share an entity serializer. Markdown tests cover its supported subset, preview and fresh IDs. |
| **YAML implicit typing breaks round-trip** | Dates/booleans change after import | Explicit schema output + strict parsing; no generic serialiser defaults (§3.5.6) |
| **Default no-tombstone makes "deleted things reappear"** | Confusing across devices | Import routes by `includeDeleted`: `false` does insert+update only, no delete, with warning; opt in for full restore (§3.5.6.1) |
| **Export excludes attachments → silent data loss** | User thinks backup is complete | Mandatory dialog with attachment count and total size, stating no recovery; repeat in result toast (§3.5.6.2) |
| **Once attachments exist, they're "only temporary copies"** | User stores important files with no backup | When attachments ship, warn "attachments are not included in any export" and keep a persistent note in the attachment area. Real "I lost an attachment" feedback is itself the signal to build zip backup (§1.2) |
| **User thinks enabling sync starts from empty** | Feels like local data was "cleared" | Default to "bring it up" with explicit confirmation "will upload N lists, M tasks"; keep outbox and resume on failure (§3.5.3) |
| **DO cold start and single point** | First online connect slower by hundreds of ms; intercontinental latency high | Declare in `capabilities`; client falls back on timeout; demo positioning, no multi-region claim |
| **Workers Cron 1-minute granularity** | Reminders may be late | Declare precision in `capabilities`, client copy doesn't promise seconds; critical reminders scheduled locally |
| PG ↔ D1 implementation drift | Inconsistent behaviour | Shared business logic in `packages/server-core`; conformance suite runs against both |
| Local mode writes clocks too | ~40 B per field + one crypto call | Negligible; buys "enabling sync needs zero refactor", see §3.5.1 |
| Long connections blocked by corporate proxies / mobile networks | Real-time latency drops | `auto` falls back to SSE/polling; `capabilities` pre-check; no feature loss |
| Fan-out cost grows with device count | Memory/CPU for power users with many devices | Cap 8 connections per user, `ackWindow` backpressure, kick slow connections to pull; horizontal scale needs no sticky sessions |
| Configurable protocol means "misconfiguration breaks sync" | User confusion | Settings has a "Test connection" button (handshake + one pull + one push round trip); config validation and rollback |
| Slot props evolution breaks custom UI | Blank screen after upgrade | Adding fields is non-breaking; removals/changes bump `uiContractVersion` and keep the prior version for at least one major release |
| Custom components bypass the kernel to write data | Dirty data / clock confusion | Props only expose `TaskView` + wrapped `actions` (with `opId`), never `db`/`rev` |
| Custom login page impersonates to harvest credentials | Account theft | Credentials only collected in the **kernel-rendered** form; custom slots can only call `actions.beginLogin()` and get no input values. **Same-context can still read DOM → stops misuse, not malware** (§3.3.2) |
| Custom settings page hides the security section | User can't change password / revoke devices | `SecuritySection`/`ServerSection` force-mounted; unmounted or hidden → fall back to default Settings and warn. **Detection itself can be bypassed by malicious code** |
| Malicious custom UI reads the DB / hijacks requests | Data leak | v1 **promises no defence**; positioned as "install at your own risk", installing third-party UI requires confirmation and explicit warning (§3.3.2). If real isolation is needed, switch to the iframe model and redesign slot contracts |
| Custom frontend re-implements TZ/overdue/recurrence → semantic drift | Same task looks different on two ends | **Expose View models only** (`dueLabel`, `isOverdue` computed by the kernel); never raw rows |
| Platform adapters become a new "three implementations" burden | Maintainability rebounds | Stable interface + one interface test suite shared by three platforms; adding a platform = adding one impl file |

> **Deliberately not done**: no CRDT (complexity/debug cost far exceeds benefit); no server-side search (headless backend has one job); **no shared lists or multi-tenancy** (§1.2, §9.3); no "custom binary protocol plugins" (only swap transport bindings over existing semantics, preventing divergence).

---

## 13. Decision Record (20 items, all decided)

Numbers match `docs/adr/README.md` for direct cross-reference.

| # | Decision | Source |
| --- | --- | --- |
| 1 | **Web first**; desktop/mobile shells after the MVP | §3.1, ADR 0005 |
| 2 | **MVP first**: ship local Web (PWA-capable) + optional self-hosted sync, then iterate | §1.1, ADR 0005 |
| 3 | **Single-user self-hosted**, no multi-tenant SaaS | §9.3, ADR 0005 |
| 4 | **No shared lists / assignment** | §1.2, ADR 0005 |
| 5 | **E2EE not planned** | §11, ADR 0005 |
| 6 | **Transport defaults to `auto`**: WS → SSE → polling; no separate "minimal mode" switch | §6.10 |
| 7 | **No federation / cross-server account portability** | §1.2, ADR 0005 |
| 8 | Local-only by default, zero network, no account; sync is opt-in | §3.5, ADR 0003 |
| 9 | Local mode also generates HLC and `opId`; enabling sync needs no refactor | §3.5.1 |
| 10 | `core` does not depend on `sync`; sync is a mountable sidecar | §3.5.2 |
| 11 | Enabling sync uploads local data first with explicit confirmation | §3.5.3 |
| 12 | JSON (default) / YAML for backup and restore; Markdown for export and import as new items | §3.5.6 |
| 13 | Tombstones excluded by default; separate `deleted` group when included | §3.5.6.1 |
| 14 | No format includes attachments; mandatory warning dialog before export | §3.5.6.2 |
| 15 | Attachment backup (zip) unscheduled; revisit on real demand | §1.2, ADR 0005 |
| 16 | Two server implementations: Node/PG and Workers/DO sharing `server-core` | §9, ADR 0004 |
| 17 | Every screen replaceable (incl. login/settings); sensitive surfaces owned by kernel | §3.3.1 |
| 19 | No hot-loaded UI plugins; import + compile-time slot overrides | ADR 0002 |
| 18 | Slots are **not a security boundary**; guard misuse, not malware | §3.3.2 |
| 20 | Headless mode only as a `--headless` build for tests/CI | §3.4 |

**All 20 decisions are settled.** For future changes follow `docs/adr/README.md` and update this table. Another 24 **not-yet-expanded planning items** are listed in §14.

---

## 14. Additional Planning (post-review notes)

These are **not-yet-expanded points that affect MVP quality**, found by reading the whole document. Sorted by whether they block the MVP.

> This chapter is not a "to-do list" but a **list of known boundaries**. Listing them serves two purposes: they won't suddenly surface as blockers during coding; and readers know where the design stops instead of assuming "not written = not needed".

### 14.1 Blocking the MVP (must be decided before MVP)

| # | Topic | Current state | What to decide |
| --- | --- | --- | --- |
| 1 | **Client schema migration** | Only server `migrate` written; client migration unspecified | Local SQLite `user_version` strategy; what on downgrade (user rolls back)? Suggested: forward-only migration; an older build detecting a higher `user_version` refuses to start with a message |
| 2 | **Multi-tab concurrency** | Not mentioned at all | Two tabs in one browser = two SQLite connections locking each other. Approach: **Web Locks API** elects a leader; follower tabs are read-only and forward writes via **BroadcastChannel**; without `navigator.locks`, fall back to "second tab is read-only" with a notice |
| 3 | **Undo** | Only "Recently deleted", no general undo | MVP at least needs a "undo accidental delete within 5 s" toast. Implemented as an `opId` reverse compensation (`deleted_at` cleared), no general undo stack |
| 4 | **Loading & empty states** | Only an `EmptyState` slot, no spec | Define three: first-paint skeleton, empty-list copy, error retry. Error states must distinguish "local DB unavailable" (fatal) from "sync failed" (still usable) |
| 5 | **Error code → user message mapping** | Only HTTP status table | Need a "technical error → user-visible copy" table, and **never show internal codes to users**. Lives in `packages/core`, reused by all UI |
| 6 | **Notification permission timing** | Reminders are v1, but permission flow should be thought through now | Never ask on first launch (gets denied); ask only when the user **sets the first reminder**; if denied, offer a "re-ask in settings" entry |

### 14.2 Experience-affecting, deferrable (after MVP)

| # | Topic | Notes |
| --- | --- | --- |
| 7 | **Keyboard operation** | Lists rely heavily on keyboard: new (Enter), complete (Ctrl/Cmd+Enter), delete (Backspace), move up/down (Alt+↑↓), switch list (Ctrl+1~4). This is UI-level, but the shortcut table must be defined with the slot contracts, otherwise custom UI can't reuse it |
| 8 | **Internationalisation (i18n)** | Currently only Chinese and English copy. More languages need `packages/i18n` + copy key conventions. **MVP can be zh/en only**, but keys must be used from day one — no hard-coded copy |
| 9 | **Accessibility (a11y)** | After slotification, custom UI may be entirely unusable by keyboard. Suggested: default slots meet WCAG AA, contracts include `aria-*` conventions; don't force custom UI to comply, but document the risk |
| 10 | **Virtual scrolling** | A 50k-task list needs a virtual list. This is UI-level, but **slot contracts must support "render visible rows only"** — if `TaskList` requires the full task array as a prop, virtual scrolling is impossible. Paging/windowing must be a first-class concept in contracts |
| 11 | **Attachments vs local mode** | Local mode has no server; where do attachments live? Current design only mentions object storage for online mode. Need to specify: local mode keeps attachments in an OPFS directory; on switching online, upload first then update `object_key` |
| 12 | **Search index maintenance** | FTS5 indexes must update with writes. Specify triggers (SQLite trigger) vs application-layer writes, and how to rebuild indexes on large imports |
| 13 | **Data size limits** | No capacity expectations for users. Define: max chars per task, max lists, max attachment size; warn in UI before exceeding (not error after) |

### 14.3 Engineering and Release (after MVP)

| # | Topic | Notes |
| --- | --- | --- |
| 14 | **Versioning & compatibility** | Three separate versions: `appVersion` (product), `protocolVersion` (§6), `schemaVersion` (data). Each bumps under different conditions — write down "which change bumps which" |
| 15 | **Release process** | Web: continuous deploy or versioned? Desktop auto-update via Tauri updater — how are signing keys managed? How to canary the Workers version? |
| 16 | **Licence** | Undecided. Local-first + self-hosted projects usually pick MIT / Apache-2.0 / AGPL-3.0. **AGPL affects self-hosters' acceptance** — make the trade-off explicit |
| 17 | **Telemetry** | Current design says "zero network requests", so crash reports and anonymous stats shouldn't exist. If ever added, must be **explicitly opt-in** and consistent with the "zero network by default" promise |
| 18 | **Backup/restore drill** | Export/import round-trip tests exist, but no drill "restore real data". Suggested before each release: export 50k tasks → wipe DB → import → field-by-field compare |

### 14.4 Documentation Gaps

| # | File | Status |
| --- | --- | --- |
| 19 | `docs/protocol/ws-v1.zh-CN.md` / `ws-v1.md` | **Done**. Frame format, all messages, semantics mapping, JSON Schema and conformance requirements |
| 20 | `docs/research/todo-sync-findings.zh-CN.md` / `todo-sync-findings.md` | **Template created**. 8-question framework, evidence fields and comparison table; findings to be filled |
| 21 | `docs/adr/` | 5 ADRs so far; new major decisions continue by number |
| 22 | `README.zh-CN.md` / `README.md` (repo root) | **Done** (v1.6). One-line intro, three usage modes, directory layout, dev commands; screenshot placeholders not yet added |

### 14.5 Two Weak Spots of Local Mode (review addition)

These are not "unplanned", they are the **inherent cost of the local-first route** and users must know them.

| # | Problem | Notes | Direction |
| --- | --- | --- | --- |
| 23 | **Reminders may not fire in local mode** | Browser notifications need an open page (or a live Service Worker). If the user closes the tab, reminders never fire — conflicting with the core expectation of a todo app | ① Register Service Worker + Notification on Web to stay alive as long as possible; ② State clearly "reminders may fail when the browser is closed"; ③ Point users who need reliable reminders at desktop (Tauri tray can stay resident) |
| 24 | **Offline startup relies on PWA** | Local-only mode only keeps **data** local; **the code itself still needs the network**. Offline means the app won't open, and "local-only" becomes empty words | ① Must ship a PWA (Service Worker caching app shell + static assets); ② usable offline after first visit; ③ On updates prompt "new version available, refresh to apply" (no silent replacement, so users aren't interrupted while editing) |

These two directly decide whether the "local-only by default" positioning holds. **They are not deferrable; they are mandatory in the MVP** — especially the PWA, otherwise the MVP's "local-only" is misnamed.

### 14.6 Suggested Priority

If only four things are done first:

1. **14.5-24 PWA offline loading** — without it the core selling point "local-only" doesn't hold; must be in the MVP.
2. **14.1-2 Multi-tab concurrency** — the Web problem most likely to explode in real use; fix cost rises with code size.
3. **14.2-10 Virtual scrolling contract constraint** — once a slot contract says "pass the full array", it can't be changed later.
4. **14.1-5 Error message mapping** — touches every UI branch; the later it's done, the more rework.

The rest can be handled opportunistically within the corresponding phase.

### 14.7 Summary

| Category | Count | Blocks MVP? |
| --- | --- | --- |
| 14.1 Blocking MVP | 6 | ✅ Yes |
| 14.2 Experience | 7 | Partly (virtual scrolling contract) |
| 14.3 Engineering & release | 5 | ❌ After MVP |
| 14.4 Documentation gaps | 4 | protocol / research templates done |
| 14.5 Local-mode weak spots | 2 | ✅ Yes (PWA) |
| **Total** | **24** | |

