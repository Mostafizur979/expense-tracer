import type { Database } from '@/database/database';
import { randomUUID } from 'node:crypto';

import { runQuery } from '@/database/query';
import type { StagedImage } from '@/database/repositories/attachments';
import { openTestDatabase, post } from '@/database/testing/test-database';
import { incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';

import { downloadImage, type RemoteFiles, uploadImages, waitingImages } from './transfer';

const image = (): StagedImage => ({ id: randomUUID(), fileName: `u/${randomUUID()}.jpg`, mimeType: 'image/jpeg', byteSize: 10, sha256: 'x' });
let db: Database;
beforeEach(async () => {
  db = await openTestDatabase();
});
afterEach(() => db.close());

test('a failing image is tried again later and does not stop the others', async () => {
  const [bad, good] = [image(), image()];
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(5)), { images: [bad, good] });
  let broken = true;
  const files: RemoteFiles = {
    upload: async (id) => {
      if (broken && id === bad.id) throw new Error('offline');
    },
    download: async (id) => `u/${id}.jpg`,
  };
  const now = Date.now();
  expect(await uploadImages(db, files, () => 1_000, now)).toBe(1);
  expect(await runQuery(db, waitingImages)).toEqual([{ n: 1 }]);
  broken = false;
  expect(await uploadImages(db, files, () => 1_000, now + 500)).toBe(0);
  expect(await uploadImages(db, files, () => 1_000, now + 1_000)).toBe(1);
  expect(await runQuery(db, waitingImages)).toEqual([{ n: 0 }]);

  await db.write((tx) => tx.run('UPDATE attachments SET local_path = NULL WHERE id = ?', [good.id]));
  await downloadImage(db, files, good.id);
  expect(await db.first('SELECT local_path FROM attachments WHERE id = ?', [good.id])).toEqual({ local_path: `u/${good.id}.jpg` });
});
