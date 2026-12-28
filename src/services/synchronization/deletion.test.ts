import { incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';
import { openTestDatabase, post } from '@/database/testing/test-database';

import { syncCycle } from './cycle';
import { type Eraser, eraseRecords } from './deletion';
import { DELETION, DeletionInProgress, RemoteError } from './remote';
import { createMemoryRemote } from './testing/memory-remote';

/** Removes from the memory server, and stops working after `steps` requests. */
function eraserOf(docs: Map<string, unknown>, images: Set<string>, steps = Infinity): Eraser {
  const request = <T>(work: () => T): Promise<T> => (steps-- > 0 ? Promise.resolve(work()) : Promise.reject(new RemoteError('retry', 'offline')));
  return {
    create: (path) => request(() => void docs.set(path, {})),
    some: (name) => request(() => [...docs.keys()].filter((p) => p.startsWith(`${name}/`)).slice(0, 7).map((p) => p.split('/')[1])),
    removeAll: (paths) => request(() => paths.forEach((p) => docs.delete(p))),
    removeImage: (id) => request(() => void images.delete(id)),
  };
}

test('interrupted at any point, it is noticed and can be finished, and nothing is left', async () => {
  const db = await openTestDatabase();
  const server = createMemoryRemote();
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(100)));
  await syncCycle(db, server);
  const full = new Map(server.docs);
  full.set('attachments/one', {}).set('attachments/two', {});

  for (let steps = 0; ; steps++) {
    server.docs.clear();
    full.forEach((v, k) => server.docs.set(k, v));
    const images = new Set(['one', 'two']);
    const failed = await eraseRecords(eraserOf(server.docs, images, steps)).then(() => false, () => true);
    if (failed && steps > 0) {
      expect(server.docs.has(DELETION)).toBe(true);
      await expect(syncCycle(db, server)).rejects.toThrow(DeletionInProgress);
      await eraseRecords(eraserOf(server.docs, images));
    }
    if (steps === 0) continue;
    expect([server.docs.size, images.size]).toEqual([0, 0]);
    if (!failed) break;
  }

  // Another device that still has the records must not send its remains.
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(200)));
  await expect(syncCycle(db, server)).rejects.toMatchObject({ kind: 'sign_in' });
  expect(server.docs.size).toBe(0);
  await db.close();
});
