# Offline and Synchronization

SQLite is the source of truth for the app on the device. The UI never waits for the network and never reads Firestore. The sync engine moves operations out and changes in.

## 1. Overview

```mermaid
flowchart LR
  UI -->|command| D[Domain rules]
  D -->|one SQL transaction| DB[(SQLite: rows + outbox)]
  DB -->|live query| UI
  DB --> P[Push] -->|Firestore transaction| F[(Firestore)]
  F --> L[Pull] -->|one SQL transaction| DB
  DB --> U[Upload queue] --> S[(Cloud Storage)]
```

Firestore runs with its memory cache only. Its offline persistence stays off, so there is one queue, not two.

## 2. Operations

One user action is one **operation**, whatever number of records it touches. An edit (reversal and replacement) is a single operation and cannot half-apply.

```ts
type Operation = {
  opId: string;        // UUID, created when the form opens
  kind: string;        // 'transaction.post' | 'transaction.replace' | 'loan.create' | ...
  creates: DocWrite[]; // immutable or new documents
  patches: { path: string; base: Fields; set: Fields }[]; // base: the values before the change
  refs: string[];      // every document ID created, patched or referred to
};
```

## 3. Push

One operation at a time, in order, each in one Firestore `runTransaction`:

1. Read `ops/{opId}`. If it exists, the operation was applied before; go to step 6.
2. Read `meta/sync` and every target document.
3. Detect conflicts (section 5).
4. Write the documents with `seq = head + 1`, the receipt, and the new head.
   A patch conflicts when the server's `rev` differs from the `rev` this device last saw. That value is read from the row when the operation is sent, not stored in the operation: several offline edits of one record would otherwise conflict with each other. The Sprint 3 proof found this.
5. Commit.
6. In one SQL transaction: mark the outbox row `done` and the transactions `synced`, and store the new `rev` values.

`runTransaction` is chosen over a batch because it fails when offline, while a batch would sit in a hidden queue.

**Why retries are safe:** the outbox row is marked `in_flight` before sending. If the app stops or the reply is lost, the next cycle first looks for the receipt of each `in_flight` operation: found means finish it here, not found means send it again. This check comes before pulling, because otherwise the device would mistake its own change for one from another device.

**Errors**

| Error | Response |
|---|---|
| Offline, `unavailable`, `deadline-exceeded`, `aborted` | Retry with exponential backoff: random between 0 and min(15 min, 2 s × 2^attempt) |
| `resource-exhausted` | Stop pushing for at least one hour, show the status |
| `unauthenticated` | Pause the queue and ask the user to sign in again |
| `permission-denied`, `invalid-argument` | Mark `blocked`; no automatic retry. Show it in Sync Status with Retry and Export details. |

A blocked operation holds back only later operations that share one of its `refs`. Others continue.

## 4. Pull

1. Read `meta/sync`. If `seq` equals the local cursor, stop: one read in total. This `seq` is the target of the whole round; anything newer waits for the next one.
2. If `schemaVersion` is newer than the app supports, stop and ask for an update.
3. For each collection fetch documents with `seq > cursor` in order, 200 per page. Reference collections come first, transactions last. A page never ends in the middle of an operation: the incomplete tail is left for the next page, and an operation larger than a page is fetched with a larger page.
4. Put originals before their corrections. A new note moves the original to the end of the stream, so its correction can arrive first; a missing original is then fetched directly.
5. Resolve corrections that collide with unsent ones (section 5) before storing anything of the page.
6. Validate and store each document in its own savepoint. A damaged one is set aside in `sync_conflicts` as `invalid_remote` with a visible notice, and the rest continues.
7. Lay unsent local changes over the server's version, field by field.
8. Store the page and its cursor in one SQL transaction.
9. At the end of the round, bring back records that were deleted here and used there, as archived.

Applying a document twice has no effect: a record is stored only if its `rev` is higher. While the app is open, a listener on the single document `meta/sync` starts a pull, which gives near-live updates between devices.

Pull runs before push. If another device writes between the two, the push stops with a conflict, and the cycle pulls and sends again, up to ten times.

**Why a sequence and not timestamps:** a timestamp cursor can skip a document that commits late with an earlier time, and device clocks are often wrong. `seq` is assigned inside the transaction, so its order equals commit order. The cost is that one user's devices write one operation at a time, which does not matter for a personal app.

## 5. Conflicts

| Data | Policy |
|---|---|
| New transactions, repayments, loans | Append. No conflict is possible; both devices' facts are kept. |
| Edit or delete of the same transaction on two devices | First to reach the server wins, because both need the same `rev_<id>`. The other is **superseded**. |
| Both devices delete the same transaction | Same intent; treated as success |
| Accounts, categories, contacts, loan terms, budgets, settings, notes | Three-way merge per field using `base`. Different fields: both kept. Same field: the later arrival wins, and the overwritten value is stored in `sync_conflicts`. |
| The same month's budget or the same setting created on two devices | They share a fixed ID. The later creation becomes a change of the existing record and follows the row above. |
| Archive vs edit | Both apply |
| Delete vs use elsewhere | Restored as archived |

**Superseded edit.** Example: the phone changes ৳500 to ৳600 while the tablet changes it to ৳700, both offline. The tablet syncs first.

1. The phone's push finds `rev_<id>` with another `opId`.
2. In one SQL transaction the phone marks its reversal and replacement `rejected`, deletes them, and inserts the tablet's version. Later pending operations that depend on the removed replacement are rejected with it.
3. A review item appears: "This was changed to ৳700 on another device. Your version was ৳600." Actions: Keep ৳700, or Use mine, which posts a normal edit on top of the tablet's version.

Nothing is lost silently, and the balance never counts both versions. Receipts added to the losing version have to be added again.

**Anomalies.** Valid facts can combine into an unlikely state: an overpaid loan, a negative cash account, a repayment on a cancelled loan. They are kept and listed under "Needs review". The app never invents a correcting entry.

## 6. Triggers and status

Sync starts on app launch, return to foreground, reconnection (`expo-network`), two seconds after a local write, a change of `meta/sync`, pull-to-refresh, and "Sync now". A background task (`expo-background-task`) tries as well, but the operating system decides if and when: at least 15 minutes apart on Android, and at the system's discretion on iOS. Nothing depends on it.

Being connected does not prove that Firebase is reachable, so connectivity only decides when to try. The result of the attempt decides the status.

| Status | Shown as |
|---|---|
| Idle, queue empty | Synced, with last sync time |
| Queue not empty, offline | "Offline, n changes waiting" |
| Running | "Syncing…", non-blocking |
| Retry scheduled | "Will retry", with Sync now |
| Blocked or needs review | Badge that opens Sync Status |
| Session expired | "Sign in to continue syncing" |

A lock ensures only one sync cycle runs at a time.

## 7. Receipt images

1. Pick or take a photo, resize to at most 1600 px on the long side, encode as JPEG, copy into the app's document directory, and hash it.
2. Insert the `attachments` row in the same SQL transaction as its owner. Its metadata syncs as part of the operation.
3. The upload queue is separate, so a slow image never delays financial data. It uses the same backoff, on any network by default with a Wi-Fi-only option.
4. The storage path contains the attachment ID, so a repeated upload targets the same object. If the object exists, treat it as uploaded.
5. Other devices download on first view and cache the file.
6. Files with no attachment row are removed on app start once they are over 24 hours old.

## 8. Cost

| Action | Reads | Writes |
|---|---|---|
| Add one transaction | 2 | 3 (transaction, receipt, head) |
| Edit one transaction | 3 | 4 |
| Check for changes, none found | 3 | 0 |
| Pull with changes | 1 + at least 1 per collection (8) + documents | 0 |
| Restore 10,000 transactions on a new device | about 10,000 | 0 |

Security-rule lookups can add reads. The free daily quota is 50,000 reads and 20,000 writes for the whole project, shared by all users. That suits personal use and a small test group. Large restores are the first thing to exceed it.

## 9. New device, logout, recovery

- **New device:** sign in, pull everything, run the integrity check, then open the dashboard. A progress screen is shown, and an interrupted restore continues from its cursors.
- **Logout:** warns if the outbox is not empty. By default the encrypted database stays for quick return; "Remove data from this device" deletes the database, key and images.
- **Backup:** the Firestore replica is the backup. A full JSON export is available from Settings. Restoring from a file is not in v1.
- **Local database unreadable:** offer to rebuild from Firestore, and state clearly that unsynced changes are lost.

- **Account deletion:** `meta/deletion` marks it. Every cycle looks for the mark first and stops with "Deleting the account is not finished". A device that has synced before and finds no head stops as well, because the records were deleted elsewhere and sending would bring back remains.

## 10. Tests

`simulator.test.ts` runs three devices, each with a real `node:sqlite` database, against an in-memory server with the same transaction semantics. `fast-check` generates operations and lets requests fail or lose their reply at any point. Afterwards all devices must hold identical records and pass the integrity check, and each recorded transaction must exist unless its device gave way to a faster correction.

- `npm test` runs 60 histories. For a longer run set `SIM_RUNS`, for example `SIM_RUNS=1000`. Do this after every change to sync.
- On 2026-12-28, 840 further histories passed on the final code. Breaking conflict handling, receipts or field merging on purpose made the simulator fail each time.
- It found two real defects during Sprint 7: records lost when an operation was larger than a page, and corrections lost when a newer note moved their original behind them.

`firebase/tests/firestore.emulator.test.ts` runs one full exchange through the real rules. It needs a JDK and **has not been run yet**.
