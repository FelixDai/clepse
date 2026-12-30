# REA Research Log: Microsoft To Do Sync Semantics

> **English** | [中文](todo-sync-findings.zh-CN.md)

- Status: **Template** (findings to be filled in)
- Related: [Design doc](../design.md) §2, §4, §5
- Tooling: REA (github.com/morluto/rea) — `browser` / process capture / `analyze-javascript-application` / SQLite inspection
- Compliance: only inspect client copies we have the right to examine; extract only behaviour and protocol semantics; do not copy their code or assets, use their trademarks, or bypass licence checks

## 1. Purpose

Before implementing the sync core, confirm how Microsoft To Do really syncs, rather than "designing a model that just feels reasonable". Every conclusion must carry evidence and confidence; **an entry without evidence can only be marked "speculation", not used as a conclusion**.

## 2. Recording Format

Each conclusion follows this format:

```
### QN. <question>
- Conclusion: one sentence
- Evidence: <HAR file + timestamp/index> or <decompiled snippet path:line> or <screenshot>
- Confidence: high / medium / low
- Impact on Clepse: adopt / don't adopt / adjust design §x.y
```

Evidence files go in `fixtures/` (desensitized), named `<date>-<scenario>.har`. Raw captures never enter the repo.

## 3. Eight Must-Answer Questions

### Q1. What is the incremental cursor

- To confirm: timestamp? global sequence? delta token / skiptoken? reusable across devices?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Related design: §5.2 — we use per-user monotonic `seq`; if To Do uses timestamps, we must explain why we don't (clock skew).

### Q2. Push granularity and concurrency control

- To confirm: whole-entity overwrite or field patch? client version for optimistic concurrency?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Related design: §5.3 field patches + field clocks.

### Q3. Concurrent edits to different fields of one task

- To confirm: both kept (field-level merge) or whole-task overwrite?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Related design: §5.4 conflict resolution matrix.

### Q4. Hard delete or tombstone

- To confirm: how long are tombstones kept? can an offline device get them on return?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Related design: §4.2 same-transaction batch tombstones, §5.1 `changes` kept 30 days.

### Q5. Does Microsoft To Do reset My Day on the server each day?

- To confirm: server-side scheduled cleanup, or client-side local-date filtering?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Clepse design (§7): My Day uses the device's local date. The server does not reset it.

### Q6. Where recurring-task completion state is stored

- To confirm: on the series or on the single occurrence? how is it consistent across devices?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Related design: §7 — client expands by `task.timezone`; completing an occurrence writes `series_id + occurrence_date`.

### Q7. Server-pushed or locally scheduled reminders

- To confirm: do multiple devices pop duplicate notifications? how is it avoided?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Related design: §7 — client handles local notifications; server only provides fallback, deduped to the most active device.

### Q8. First-login full sync

- To confirm: page size, paging method, compression?
- Conclusion: (TBD)
- Evidence: (TBD)
- Confidence: (TBD)
- Related design: §5.5 bootstrap paging + compression.

## 4. "Adopt / Don't Adopt" Comparison

| # | Microsoft To Do (to verify) | Clepse design | Rationale |
| --- | --- | --- | --- |
| 1 | (TBD) | Per-user monotonic `seq` | No clock skew; trimming can explicitly return `CURSOR_EXPIRED` |
| 2 | (TBD) | Field patches + HLC | Two devices editing different fields concurrently both survive |
| 3 | (TBD) | Field-level LWW | Explainable; better than whole-entity overwrite |
| 4 | (TBD) | 30-day tombstones | Supports offline devices and "Recently deleted" |
| 5 | (TBD) | My Day filters tasks by the device's local date | Each device follows its own time zone |
| 6 | (TBD) | Client expansion + `occurrence_date` | Consistent across time zones |
| 7 | (TBD) | Client-first local notifications | Reliable, no server needed |
| 8 | (TBD) | Paging + compression | Controlled first-launch on large stores |

## 5. Actions When Research Is Done

- [ ] Fill the "TBD" items in §3 / §4 of this file
- [ ] Decide whether §5.4 conflict matrix needs adjusting
- [ ] Decide whether §4.1 data model needs new fields
- [ ] For principle-level changes: add an ADR following `docs/adr/README.md`
- [ ] Put desensitized samples into `fixtures/`
