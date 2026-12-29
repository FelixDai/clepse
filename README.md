# Clepse (刻漏)

> **English** | [中文](README.zh-CN.md)

A local-first task list app. By default your data lives only on your own device; sync is an optional enhancement.

Chinese name **刻漏**, English name **Clepse**, pinyin alias `kelou`. For the reasoning behind the name, see [docs/naming.md](docs/naming.md).

## Status

**Design stage.** The technical design is finalized (v1.8); no code yet.

- Design: [docs/design.md](docs/design.md)
- Sync protocol spec: [docs/protocol/ws-v1.md](docs/protocol/ws-v1.md)
- Architecture decisions: [docs/adr/README.md](docs/adr/README.md)
- Naming: [docs/naming.md](docs/naming.md)
- Research notes (template): [docs/research/todo-sync-findings.md](docs/research/todo-sync-findings.md)

## Three ways to use it

| Mode | Needs a server | Multi-device | Best for |
| --- | --- | --- | --- |
| **Local only** (default) | No | No | One person on one device |
| **Self-hosted** | Yes (`apps/server`) | Yes | Syncing across your devices |
| **Workers** | Yes (`apps/server-cf`) | Yes | Zero-ops deployment |

Local-only mode makes no network requests and requires no account.

## Repository layout

```
apps/
  app/           The single frontend (React + Vite)
  server/        Reference server (Fastify + PostgreSQL)
  server-cf/     Example server (Cloudflare Workers + Durable Objects)
shells/
  desktop/       Tauri v2 shell
  mobile/        Capacitor shell
packages/
  core/          View models + commands + subscriptions (the only business entry point)
  ui/            Slot contracts + default implementation + design tokens
  domain/        Entities, zod schemas, field allowlist, RRULE
  storage/       SQLite schema + per-platform adapters
  sync/          Sync engine + transport adapters
  export/        JSON / YAML / Markdown export & import
  platform/      PlatformAdapter interface + three implementations
  server-core/   Server business logic (shared by Node and Workers)
```

## Development

> Commands below are planned; the repository currently contains documentation only.

```bash
pnpm install
pnpm dev               # start the web dev server
pnpm test              # unit + protocol tests
pnpm build             # production build
pnpm build --headless  # headless build (tests/CI only)
```

## Design highlights

- **Local-first by default**: SQLite + OPFS, zero network requests, no account.
- **Optional sync**: field-level LWW + HLC; conflicts converge automatically without data loss.
- **Replaceable UI**: every screen is a slot, including login and settings.
- **Replaceable server**: the protocol is published as a spec; pass the conformance suite and you can plug in.

## License

TBD (see design doc §14.3 item 16).
