# Sprint 10: Settings and Personalization

| | |
|---|---|
| **Status** | Code complete; Bangla text needs the owner's review |
| **Objective** | Complete settings, Bangla, and control over personal data. |
| **Estimated duration** | 25–40 min |
| **Depends on** | Sprints 7 to 9; Q-12, Q-13 |
| **Needed from the owner** | Review the Bangla text |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S10-01 | P0 | Build appearance settings | Color, font, size, mode, live preview | – |
| S10-02 | P0 | Build general settings | Currency lock, date format, language, week start, default account | – |
| S10-03 | P0 | Build data management | Sync now, last sync, JSON export, logout | – |
| S10-04 | P0 | Add account deletion | Resumable, all data and images | – |
| S10-05 | P1 | Add Bangla | All keys, digits, layout check | – |
| S10-06 | P1 | Collect notification settings | – | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [x] Every preference applies at once, everywhere, and survives a restart
- [x] No untranslated text in Bangla
- [ ] Deleting an account leaves nothing in Firestore, Storage, Auth or on the phone

## Testing

- Missing-key check
- Interrupted deletion
- Currency lock

## Deliverables

- settings feature, Bangla

## Risks

- Bangla text is longer and taller: check layouts at 200%
