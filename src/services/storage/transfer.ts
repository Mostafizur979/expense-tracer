import type { Database } from '@/database/database';
import { query } from '@/database/query';

/** The user's files on the server. */
export interface RemoteFiles {
  /** Succeeds when the file is on the server afterwards, also if it was there before. */
  upload(id: string, fileName: string, mimeType: string): Promise<void>;
  /** Saves the file on this device and returns its name. */
  download(id: string): Promise<string>;
}

type Waiting = { id: string; local_path: string; mime_type: string; upload_attempts: number };

const WAITING = "local_path IS NOT NULL AND deleted_at IS NULL AND upload_state <> 'uploaded'";

export const waitingImages = query<{ n: number }>(['attachments'], `SELECT count(*) AS n FROM attachments WHERE ${WAITING}`);

/** Uploads images one after another. A failure delays only that image and never the financial records. */
export async function uploadImages(db: Database, files: RemoteFiles, delay: (attempt: number) => number, now = Date.now()): Promise<number> {
  const rows = await db.all<Waiting>(
    `SELECT id, local_path, mime_type, upload_attempts FROM attachments
      WHERE ${WAITING} AND ifnull(next_attempt_at, 0) <= ? ORDER BY created_at, id`,
    [now]
  );
  let done = 0;
  for (const row of rows) {
    try {
      await files.upload(row.id, row.local_path, row.mime_type);
      await db.write((tx) => tx.run("UPDATE attachments SET upload_state = 'uploaded', next_attempt_at = NULL WHERE id = ?", [row.id]));
      done++;
    } catch {
      const attempts = row.upload_attempts + 1;
      await db.write((tx) =>
        tx.run("UPDATE attachments SET upload_state = 'failed', upload_attempts = ?, next_attempt_at = ? WHERE id = ?", [attempts, now + delay(attempts), row.id])
      );
    }
  }
  return done;
}

/** Fetches an image that another device added. */
export async function downloadImage(db: Database, files: RemoteFiles, id: string): Promise<void> {
  const fileName = await files.download(id);
  await db.write((tx) => tx.run('UPDATE attachments SET local_path = ? WHERE id = ?', [fileName, id]));
}
