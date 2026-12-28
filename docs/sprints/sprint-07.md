# Sprint 7: Offline Synchronization

| | |
|---|---|
| **Status** | Code complete; not yet tried against a real Firebase project |
| **Objective** | Several devices agree on the same ledger, whatever happens to the network. |
| **Estimated duration** | 75–120 min |
| **Depends on** | Sprints 3 to 6; Q-01 |
| **Needed from the owner** | Enable Blaze if approved; test with two devices |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S07-01 | P0 | Complete push for all operation kinds | Errors, backoff, blocked state, refs | – |
| S07-02 | P0 | Complete pull | Cursors, order, validation, pages, restore progress | – |
| S07-03 | P0 | Resolve conflicts | Superseded edits with dependent operations, field merge, anomalies | S07-02 |
| S07-04 | P0 | Build the multi-device simulator | In-memory server, failures at every step, random runs | – |
| S07-05 | P0 | Extend and test the rules | Field checks for each collection, then deploy to dev | – |
| S07-06 | P1 | Schedule sync | Triggers, single lock, head listener, background task | – |
| S07-07 | P1 | Build sync status and review screens | Use mine, keep theirs | – |
| S07-08 | P1 | Upload and download images | Queue, retry, cache, orphan cleanup | – |
| S07-09 | P1 | Handle logout, new device and rebuild | Warnings, remove local data | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] Simulated devices always end with identical ledgers
- [x] Killing the app at any sync step causes no loss or duplicate
- [x] A superseded edit is offered to the user and never counted twice
- [ ] A new device restores everything and passes the integrity check
- [x] The app stays usable during sync

## Testing

- Full list in TESTING_STRATEGY, critical cases 5 and 6
- Two real devices with airplane mode

## Deliverables

- services/synchronization, image queue, status screens

## Risks

- Most complex sprint; do not shorten its tests
- Without Blaze, image sync is delivered but not verified against real storage
