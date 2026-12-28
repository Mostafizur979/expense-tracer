# Sprint 0: Requirements and Architecture

| | |
|---|---|
| **Status** | Done, approved 2026-12-28 |
| **Objective** | Agree on what is built and how, before any feature code. |
| **Estimated duration** | Done in Phase 1 |
| **Depends on** | None |
| **Needed from the owner** | Review and approval |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S00-01 | P0 | Inspect the existing project | Stack, structure, machine tooling | – |
| S00-02 | P0 | Analyze requirements | Gaps, edge cases, contradictions, risks | – |
| S00-03 | P0 | Design architecture, schemas, ledger and sync | Run the schema against SQLite | – |
| S00-04 | P0 | Write documentation, CLAUDE.md, roadmap and tracker | – | – |
| S00-05 | P0 | Owner reviews and answers the open questions | Q-01 to Q-13 in DECISIONS | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] All documents exist and agree with each other
- [x] The owner has approved the decisions, or changed them

## Testing

- Local schema executed with 38 integrity checks

## Deliverables

- docs/, CLAUDE.md

## Risks

- Approval changes a core decision: ledger, corrections or sync. Cheap now, expensive after Sprint 3.
