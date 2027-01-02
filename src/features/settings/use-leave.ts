import { useTask } from '@/hooks/use-task';
import { useDigits, useT } from '@/i18n';
import { confirm, notify } from '@/store/feedback';
import { useDb } from '@/store/session';

export type Leave = (options: { removeData: boolean }) => Promise<void>;

/** Asks before logging out, and says what would be lost. */
export function useLeave(onLogout: Leave) {
  const t = useT();
  const db = useDb();
  const digits = useDigits();
  const { run } = useTask();
  return (removeData: boolean) =>
    run(async () => {
      const unsent = (await db.first<{ n: number }>("SELECT count(*) AS n FROM outbox WHERE state <> 'done'"))!.n;
      const body = [t(removeData ? 'logout.removeBody' : 'logout.body'), unsent > 0 && digits(t(removeData ? 'logout.lost' : 'logout.unsent', { count: unsent }))];
      const yes = await confirm({
        title: t(removeData ? 'logout.removeAsk' : 'logout.ask'),
        body: body.filter(Boolean).join(' '),
        confirmLabel: t(removeData ? 'logout.removeConfirm' : 'logout.title'),
        hold: removeData ? [] : undefined,
      });
      if (yes) await onLogout({ removeData }).catch(() => notify(t('auth.error.unknown'), 'error'));
    });
}
