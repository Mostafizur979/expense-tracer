# Sprint 2: Authentication and Profile

| | |
|---|---|
| **Status** | Code complete; open checks are listed in the tracker |
| **Objective** | Users can create an account, return to it offline, and manage their profile. |
| **Estimated duration** | 30–50 min |
| **Depends on** | Sprint 1; Q-08, Q-09 |
| **Needed from the owner** | Enable the Email/Password provider and check the email templates |

## Tasks

| ID | Priority | Task | Subtasks | Depends on |
|---|---|---|---|---|
| S02-01 | P0 | Build register, login and logout | Validation, mapped errors, opens the per-user database | – |
| S02-02 | P0 | Protect routes | Stack.Protected guards, splash until the session is known | – |
| S02-03 | P0 | Add password reset and email verification | Neutral messages, resend with cooldown, banner | – |
| S02-04 | P0 | Seed a new user | Local seed with deterministic IDs, profile | S02-01 |
| S02-05 | P1 | Build profile screens | Name, phone, photo (local), change password with re-authentication | – |
| S02-06 | P1 | Support offline start | Restore the session with no network | – |

Task status is kept in [TASK_TRACKER.md](../TASK_TRACKER.md).

## Acceptance criteria

- [ ] All flows work against dev
- [ ] Restarting in airplane mode opens the app signed in
- [x] Signed-out users cannot reach any app route, including by deep link
- [x] User A never sees data of user B on the same phone

## Testing

- Error mapping
- Guard states
- Two users on one device
- Seeding twice changes nothing

## Deliverables

- Auth and profile features

## Risks

- Verification emails land in spam
- Error codes differ with enumeration protection on
