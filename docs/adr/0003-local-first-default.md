# ADR 0003: Local-Only by Default, Online Sync Optional

> **English** | [中文](0003-local-first-default.zh-CN.md)

- Status: Accepted
- Date: 2026-11-23

## Context

The earlier design treated "multi-device sync" as a given premise: the client connected to a server at startup, and the local DB was described as a "sync cache". That's fine in implementation, but product-wise it made an unconfirmed assumption — **every user is willing to register an account and run or rent a server**.

For a task list app that assumption usually doesn't hold:

- Many users work on a single device; multi-device is a "maybe someday".
- Self-hosting is a barrier for non-technical users, and extra maintenance for technical ones.
- Once online is the default, "works offline" degrades from a capability to a fallback path, and testing focuses on sync at the expense of local.

So the decision: **local-only by default; online sync is an optional enhancement.**

## Decision

| | Local mode (default) | Online mode (opt-in) |
| --- | --- | --- |
| Data | Local SQLite only | Local + server |
| Account | None | Yes |
| Network | Zero requests | WS + HTTP fallback |
| Multi-device | ❌ | ✅ |

### Point 1: Local Mode Also Generates HLC and `opId`

It seems one could "not record clocks locally, fill them in when sync is enabled", but that drops causal information: two devices offline for a long time before first sync have clocks on no field, so it degrades to "upload time wins" and the user loses half their edits.

So both modes write identically: both generate `fieldClocks` and `opId`. Cost: ~40 bytes per field + one `crypto` call; benefit: "enable sync" becomes a pure incremental upload with no data restructuring.

### Point 2: `packages/core` Does Not Depend on `packages/sync`

```
Local:  UI → core → storage
Online: UI → core → storage
                        ↕ (mounted in online mode only)
                      sync → transport → server
```

`core` writes only the local DB (with clocks and outbox), never calls transport. `sync` is a mountable/unmountable sidecar. So "online or not" is a runtime switch, not a build variant, and produces no duplicate code paths.

### Point 3: Mode Switching Must Be Reversible, and Push Before Pull

- Local → online: configure server → log in → **upload local outbox and entities first, then pull remote changes**. Nothing local lost.
- Online → local: unmount transport, keep the local DB; clearly warn "changes from other devices will no longer arrive".
- Online → switch server: treat as export + import; no cross-server merge, with a clear warning.

## Rejected Options

| Option | Why rejected |
| --- | --- |
| Online by default, local as fallback | Contradicts "open and use"; makes registration/deployment a prerequisite |
| Two build outputs (local / online) | Duplicate code paths will drift; runtime mounting solves it |
| Local mode records no clocks | Loses causal info on first sync, see Point 1 |
| Local mode silently syncs to an official cloud | Unconsented data egress; contradicts "zero network by default" |

## Consequences

**Benefits**

- Zero-friction first experience: no server, no account, no requests.
- The nature of delivery changes: once local mode is done, a usable product can ship; everything after is enhancement.
- Sync complexity appears only after opt-in; local users are unaffected.

**Costs**

- **Local data can be lost**: clearing site data, private mode, space reclamation. Must provide export/import and first-use warning, and plainly say "no cloud recovery".
- No multi-device (a definition of the mode, not a defect).
- Every write generates clocks; in local mode that cost is "paid but unused".

**Not done**

- No "connects to an official cloud by default".
- No implicit data migration between modes.
- No background sync in local mode (no server to sync with).
