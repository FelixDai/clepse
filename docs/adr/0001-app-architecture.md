# ADR 0001: Single React App + Thin Shells

> **English** | [中文](0001-app-architecture.zh-CN.md)

- Status: Accepted
- Date: 2026-11-23
- Supersedes: the three-app layout in v0.1/v0.2 (`apps/web` + `apps/desktop` (Tauri) + `apps/mobile` (Expo))

## Context

The original design had three frontend apps: `apps/web` (React + Vite), `apps/desktop` (Tauri), `apps/mobile` (Expo).

`packages/domain|storage|sync|ui` were already shared code, so the "duplication" concentrated in two places:

1. Three sets of routes/entry points/build config (a few hundred lines each);
2. Three sets of platform capability implementations (notifications, tray, SQLite, secure storage).

The real pain is not line count but **three build/debug/release pipelines** — every feature must be verified in three places.

## Options Considered

| Option | Codebases | Mobile UX | Keeps the TS core | Why rejected / accepted |
| --- | --- | --- | --- | --- |
| **A. One React app + Tauri desktop / Capacitor mobile** | 1 | Medium (WebView) | ✅ | **Accepted**: one business codebase; shells are config + adapters |
| B. Flutter single codebase | 1 | Good | ❌ Would need to rewrite sync in Dart | Rejected: rewriting the most valuable asset, and two convergence suites would drift |
| C. Expo-first, Web via react-native-web | 1~2 | Good | ✅ | Rejected: Web has to bend to RN layout, saving less than it costs |
| D. Tauri v2 all platforms (incl. iOS/Android) | 1 | Medium-weak | ✅ | Deferred: mobile APNs/FCM and background tasks need DIY; ecosystem young |

## Decision

Adopt option A.

```
apps/app/          # The only frontend app: features / ui / platform
shells/desktop/    # Tauri v2: config + tray/autostart/updater (target < 500 LOC)
shells/mobile/     # Capacitor: config + native plugin list (target < 500 LOC)
packages/platform/ # PlatformAdapter interface + three implementations
```

Constraints:

1. **No platform branches in business code.** No `if (isDesktop)`; all differences go through `PlatformAdapter`.
2. **Adding a platform = adding one adapter file**; zero business-code changes.
3. Desktop SQLite uses the native implementation on the Rust side (better performance and OPFS compatibility), Web uses OPFS-SQLite, mobile uses Capacitor SQLite, **sharing one schema and migration set**.

## Consequences

**Benefits**

- Build/debug/release pipelines shrink from 3 to 1 main + 2 thin shells.
- Sync core, domain model and conformance tests stay untouched.
- Installer size and memory drop from Electron-class to Tauri-class.

**Costs**

- Mobile is WebView: long-list scrolling, gestures and OS integrations (widgets, share sheet) need dedicated tuning.
- Three `PlatformAdapter` implementations to maintain (constrained by one interface test suite).

**Reversibility**

If mobile UX becomes a bottleneck, only `shells/mobile` could be swapped for Expo — `packages/*` and design tokens remain, so migration is contained. A deliberate escape hatch.

## Validation

Before real development, spend one day on a spike verifying 5 things:

1. WS long connection inside WebView2; catch up by `cursor` after network loss or switch;
2. Rust-side SQLite: first-screen query over 10k tasks < 50 ms;
3. Tray + system notification + autostart;
4. Bundle size and cold start;
5. Install once on a clean Windows machine (no WebView2) with the fixed-version runtime fallback.
