# Sprint 8: Notifications and Reminders

| | |
|---|---|
| **Status** | Code complete; alerts not yet seen on a phone |
| **Objective** | Users hear about loans before and when they are due. |
| **Estimated duration** | 25–40 min |
| **Depends on** | Sprint 6; Q-02 |
| **Needed from the owner** | Check delivery on real phones over several days |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S08-01 | P0 | Write the reminder planner | Pure function and tests | – |
| S08-02 | P0 | Schedule the difference | Stable IDs, limit of 50, cancellation | S08-01 |
| S08-03 | P0 | Ask for permission and create channels | Explanation first, refused state | – |
| S08-04 | P1 | Build the notification list | Read, unread, badge, open the loan | – |
| S08-05 | P1 | Add preferences | Time, advance days, on/off, private text | – |
| S08-06 | P2 | Replan on timezone change and after sync | – | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [ ] A loan due today notifies at the chosen time with the app closed
- [x] Running the planner many times creates no duplicates
- [x] Paying a loan removes its reminders
- [x] The list is complete even if alerts were blocked

## Testing

- Planner unit tests
- Device checks from NOTIFICATION_SYSTEM section 7

## Deliverables

- notifications feature

## Risks

- Phone makers delay alarms: documented, not fully solvable
