# Sprint 11: Testing and Quality Assurance

| | |
|---|---|
| **Status** | In progress: everything possible without a phone and a JDK is done, see [TEST_REPORT.md](../TEST_REPORT.md) |
| **Objective** | Evidence that the app is correct, fast, secure and accessible. |
| **Estimated duration** | 60–100 min |
| **Depends on** | Sprint 10 |
| **Needed from the owner** | Use the app daily as a beta tester and report problems |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S11-01 | P0 | Run long random tests | Ledger and sync, keep failing seeds | – |
| S11-02 | P0 | Automate the main journeys | Maestro | – |
| S11-03 | P0 | Review security | Checklist in SECURITY section 10 | – |
| S11-04 | P0 | Test on several phones | Cheap Android, current Android, iPhone if in scope | – |
| S11-05 | P1 | Measure performance | Start, write, scroll against NFR targets | – |
| S11-06 | P1 | Check accessibility | TalkBack, contrast, 200% size | – |
| S11-07 | P1 | Fix what was found | Each with a test | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [ ] No open critical or high defects
- [ ] NFR targets are met, or a difference is accepted by the owner
- [ ] All journeys pass on a release build

## Testing

- This sprint is the test

## Deliverables

- Test report, fixed defects

## Risks

- Late sync defects: reduced by the simulator in Sprint 7
