import type { IconName } from '@/constants/icons';
import { query } from '@/database/query';
import { useDigits, useT } from '@/i18n';
import { waitingImages } from '@/services/storage/transfer';
import { anomalies } from '@/services/synchronization/anomalies';
import { conflicts } from '@/services/synchronization/conflicts';
import { useSync } from '@/store/sync';
import { useLive } from '@/store/use-live';

export type BlockedRow = { seq: number; kind: string; last_error: string | null };

const waitingChanges = query<{ n: number }>(['outbox'], "SELECT count(*) AS n FROM outbox WHERE state <> 'done'");
export const blocked = query<BlockedRow>(['outbox'], "SELECT seq, kind, last_error FROM outbox WHERE state = 'blocked' ORDER BY seq");
export const lastSynced = query<{ value: string }>(['sync_kv'], "SELECT value FROM sync_kv WHERE key = 'last_synced_at'");

/** One line and one icon that say how sync is doing, for the header and the status screen. */
export function useSyncStatus() {
  const t = useT();
  const digits = useDigits();
  const phase = useSync((s) => s.phase);
  const problems = useSync((s) => s.problems);
  const waiting = useLive(waitingChanges).rows?.[0]?.n ?? 0;
  const images = useLive(waitingImages).rows?.[0]?.n ?? 0;
  const questions = useLive(conflicts).rows ?? [];
  const oddities = useLive(anomalies).rows ?? [];
  const refused = useLive(blocked).rows ?? [];
  const review = questions.length + oddities.length + refused.length + problems.length;

  const icon: IconName = phase === 'syncing' ? 'sync' : phase === 'idle' ? 'synced' : 'offline';
  const text = digits(phase === 'waiting' ? t('sync.waiting', { count: waiting }) : t(`sync.phase.${phase}`));
  return { phase, icon, text, waiting, images, review, questions, oddities, refused, problems };
}
