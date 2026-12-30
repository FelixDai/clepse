# Clepse (刻漏)

> **English** | [中文](README.zh-CN.md)

A local-first task list app. By default your data lives only on your own device; sync is an optional enhancement.

Chinese name **刻漏**, English name **Clepse**, pinyin alias `kelou`. For the reasoning behind the name, see [docs/naming.md](docs/naming.md).

## Status

**Local Web preview.** Create lists and tasks, track steps, dates, stars and notes, or organize your day with My Day. Includes search, filters, sorting, English and Simplified Chinese, and light and dark themes.

Use one tab in a recent browser with OPFS and Web Locks over HTTPS or localhost. Data belongs to the current browser profile and origin (including the port). Clearing site data erases it. An open page works offline; offline startup, sync, reminders, Private and full JSON/YAML backups are still planned.

## Markdown checklists

Open **Import & export**, paste a checklist or choose a UTF-8 file (up to 1 MiB), review the preview, then confirm. Example:

```md
# Groceries
- [ ] Buy fruit
  - [x] Apples
  - [ ] Pears
- [x] Buy milk
  Due: 2026-12-31 · ⭐
```

Each heading with tasks creates a new list. Earlier tasks go to Tasks. Nested checkboxes become steps, flattened to one level. Ordinary prose and fenced code are skipped. Importing twice creates duplicates. Markdown export includes all lists and omits notes, My Day dates, IDs and history. Keep the originals if these fields matter.

## Design documents

- Design: [docs/design.md](docs/design.md)
- Sync protocol spec: [docs/protocol/ws-v1.md](docs/protocol/ws-v1.md)
- Architecture decisions: [docs/adr/README.md](docs/adr/README.md)
- Naming: [docs/naming.md](docs/naming.md)
- Research notes (template): [docs/research/todo-sync-findings.md](docs/research/todo-sync-findings.md)

## Deployment options in the design

| Mode | Needs a server | Multi-device | Best for |
| --- | --- | --- | --- |
| **Local only** (default) | No | No | One person on one device |
| **Self-hosted** | Yes (`apps/server`) | Yes | Syncing across your devices |
| **Workers** | Yes (`apps/server-cf`) | Yes | Zero-ops deployment |

Local mode requires no account and sends no task data over the network.

## Target repository layout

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

Use the latest Node.js LTS and pnpm 10. CI reads `lts/*` from `.nvmrc`. Run `nvm install` in the repository root with nvm on macOS/Linux, or `nvm install lts` and `nvm use lts` with nvm-windows. Local end-to-end tests use installed Chrome.

```bash
pnpm install
pnpm dev               # start the web dev server
pnpm test              # core, SQLite and Markdown tests
pnpm lint
pnpm build             # production build
pnpm test:e2e          # tests the production build
pnpm preview           # serve the production build
```

## Design goals

- **Local-first by default**: SQLite + OPFS, zero network requests, no account.
- **Optional sync**: field-level LWW + HLC; conflicts converge automatically without data loss.
- **Replaceable UI**: every screen is a slot, including login and settings.
- **Replaceable server**: the protocol is published as a spec; pass the conformance suite and you can plug in.

## License

TBD (see design doc §14.3 item 16).
