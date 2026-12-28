# Sprint 12: Release Preparation

| | |
|---|---|
| **Status** | In progress: prepared, waits for the owner's accounts and decisions, see [RELEASE_GUIDE.md](../RELEASE_GUIDE.md) |
| **Objective** | A signed production app ready for the stores. |
| **Estimated duration** | 20–40 min |
| **Depends on** | Sprint 11; Q-05, Q-07 |
| **Needed from the owner** | Store accounts and fees, signing approval, privacy policy approval, submission |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S12-01 | P0 | Set up production | prod Firebase, rules, budget alert, EAS profile | – |
| S12-02 | P0 | Create icon, splash and store images | – | – |
| S12-03 | P0 | Publish the privacy policy and deletion page | – | – |
| S12-04 | P0 | Build and check Android | App bundle, internal testing track | – |
| S12-05 | P1 | Build and check iOS | Only if Q-07 is yes | – |
| S12-06 | P1 | Write release and rollback steps | Versioning, over-the-air update policy | – |
| S12-07 | P0 | Run final acceptance | Every confirmed requirement | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [ ] The production build passes all journeys against prod
- [ ] Store forms match actual behavior
- [ ] The owner accepts the release

## Testing

- Smoke on the store build
- Upgrade over the previous version

## Deliverables

- Store builds, deployment guide, listing

## Risks

- Store review and tester requirements can add calendar time outside our control
