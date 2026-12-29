# ADR 0002: Replaceable Frontend — Component Registry (Replaces Headless Runtime)

> **English** | [中文](0002-replaceable-ui.zh-CN.md)

- Status: Accepted (supersedes the earlier "headless mode" design of 2026-11-23)
- Date: 2026-11-23

## Context

The first design offered "user-defined frontends" at three levels: direct protocol, embedded SDK, and headless runtime (`headless.html` + RPC).

Review settled two things:

1. **Headless must not sit on the product path.** It is a test/CI tool — remove the UI from the equation and verify the core directly. As a product form it brings port listening, `origin` checks, token distribution, default switches and a string of security and ops burdens, for a capability ("any language can call the API") that a project of this size doesn't need.
2. **UI replaceability should be first-class and fine-grained.** "Swap colours" is not enough; "rewrite the whole site" is too high a bar.

Thus two independent mechanisms: **component registry** for replaceability, **`--headless` build** for tests.

## Decision

### 1. Component Registry (`packages/ui`)

**Every screen** has slots — including login, settings, server configuration and device management. No "ours only" areas.

```ts
createApp({
  root,
  overrides: { TaskRow: MyTaskRow, Login: MyLoginShell, Settings: MySettings },
  token: { '--accent': '#0a7' },
});
```

Five constraints for ordinary slots:

- **Slot props only carry View models and wrapped `actions`** (`actions` wrap `opId`); never `db`, `rev` or `field_clocks`.
- **`actions` are trimmed per slot**: `TaskRow` never gets `deleteAccount`, `revokeDevice` or `exportData`.
- **Props are defined with zod and versioned** (`uiContractVersion`): adding fields is non-breaking; removals/changes bump the version.
- **Slots may be absent**, falling back to default implementations; never a blank screen.
- Default and custom UI share `packages/core`.

### 1.1 Privileged Slots (Login / Settings / Server / Devices)

These four screens must have replaceable shells, or "everything replaceable" is an empty promise; yet they touch credentials and account control — natural entry points for phishing and privilege escalation. Principle: **shell replaceable, sensitive surface held by the kernel**.

| Slot | What can change | Held by the kernel |
| --- | --- | --- |
| `Login` | Layout, branding, copy, calling `actions.beginLogin()` | Credential input, codes, token writing |
| `Settings` | Grouping, layout, switch styling | Security section (password/2FA/sessions/delete), server section |
| `ServerConfig` | Form look, field arrangement, calling `actions.testConnection()` | URL validation, token storage, cert pinning |
| `DeviceList` | List style, ordering | Device fingerprints, revoke call |

Four engineering constraints (**not a security boundary**, see "Explicit limits" below):

1. **Credentials never enter custom components in plaintext**. `Login` gets no `email/password`; it can only call `actions.beginLogin()`; the kernel then renders its own credential form (separate DOM subtree, `data-kernel-owned`) and exchanges the token itself. **It prevents "storing the password in your own state", not `document.querySelector` reading the kernel's inputs.**
2. **Host blocks are irremovable**. `SecuritySection` / `ServerSection` are force-mounted by `createApp`; being unmounted or hidden triggers fallback to default Settings and a warning.
3. **Capabilities are granted per slot**. Ownership operations (export all, delete account, revoke device) go through no slot.
4. **Origin hint**. Privileged slots get `data-ui-origin="custom"`; the credential form carries an irremovable note. An informed hint, not technical protection.

Trust boundary in one line: **custom UI decides "what you see and how it's arranged", not "where credentials go or who controls the account".** But these four are engineering constraints, not a security boundary — same-context scripts can still read DOM and storage; see "Explicit limits".

### 2. Headless Build (`--headless`)

- Only an explicit flag produces `dist-headless/`; the default build is always the full UI.
- The output contains **no React** and **listens on no port**; it's the same core running under Node.
- Uses limited to: convergence/contract tests, CI perf baseline, UI-less smoke tests, replaying user snapshots to reproduce sync issues.

## Rejected Options

| Option | Why rejected |
| --- | --- |
| Headless runtime + three RPC bindings | Security surface (port/origin/token) and ops cost far exceed benefit; capability overlaps slot overrides |
| Theme variables only | Too low a ceiling; changing layout or adding fields hits a wall |
| Let users fork the repo to change UI | Endless rebasing on upgrade; unmaintainable in practice |
| Hot-loaded custom UI plugins | Needs a trust model (signing/sandbox/permission declarations); explicitly not in v1; compile-time overrides suffice |

## Consequences

**Benefits**

- The whole UI is replaceable, and default and custom components can be mixed — the real meaning of "everything replaceable".
- Headless returns to being a pure test tool: no new attack surface, no runtime switch.
- A custom UI is a small several-dozen-line project, not a fork.

**Costs**

- Slot props are a compatibility promise once published; evolution needs discipline.
- Slot contract schema snapshot tests must be maintained.
- The kernel-owned privileged slots need extra DOM markers and tamper checks (host blocks + `data-kernel-owned` subtree).

**Explicit Limits (Important)**

The four engineering constraints **reduce misuse risk**; they are not a security boundary. Custom UI and the kernel share the same context, origin and document, so malicious code can:

- read inputs rendered by the kernel with `querySelector` (`data-kernel-owned` is only a marker);
- read OPFS/IndexedDB/SQLite directly;
- hook `fetch` to get the `Authorization` header or rewrite requests;
- bypass or forge unmount detection and the `data-ui-origin` marker.

**v1 promise boundary**:

| Promise | Holds? |
| --- | --- |
| Business logic (clocks/idempotency/field allowlist/sync semantics) cannot be bypassed | ✅ |
| Common misuse won't corrupt data or lose account control | ✅ |
| Users see a risk notice when installing third-party UI | ✅ |
| Defend against deliberately malicious custom UI | ❌ **Not promised** |

So v1 is positioned as "**deep customisation at the installer's own risk**" — fine for your own instance, fine for team-distributed trusted UI; **not suitable** as a security foundation for a third-party UI marketplace or plugin ecosystem.

To do the latter, switch to an isolation model (`<iframe sandbox>` + separate origin + `postMessage` bridge, or a separate WebView in native shells); then slot contracts must be redesigned as async/serialised — effectively the rejected RPC form, but the right cost for that scenario. v1 does not pre-pay that complexity.

**Not done**

- No exposing DB rows, SQL, `rev`/`field_clocks`.
- No credentials or ownership operations flowing through custom components (**reduces misuse risk, not security isolation**).
- No hot-loading custom UI as plugins (decided: not in v1; see design doc §13 decision 19).
- No signing, sandbox or permission declarations — **don't pretend to have what we don't**.
