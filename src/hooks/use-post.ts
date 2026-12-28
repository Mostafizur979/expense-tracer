import type { Confirmed, PostResult } from '@/database/repositories/transactions';
import { useMoney, useT } from '@/i18n';
import { confirm } from '@/store/feedback';

export type Posted = { id: string } | { error?: string };

/** Posts, asks the questions the ledger needs answered, and turns a refusal into text. No error means the user cancelled. */
export function usePost() {
  const t = useT();
  const money = useMoney();
  return async (post: (confirmed: Confirmed) => Promise<PostResult>): Promise<Posted> => {
    const confirmed: Confirmed = {};
    for (;;) {
      const result = await post({ ...confirmed });
      if (result.ok) return { id: result.id };
      const { error } = result;
      if (error.code === 'confirm_duplicate') {
        const yes = await confirm({ title: t('confirm.duplicate'), body: t('confirm.duplicateBody'), confirmLabel: t('common.saveAnyway') });
        if (!yes) return {};
        confirmed.duplicate = true;
      } else if (error.code === 'confirm_overdraft') {
        const body = t('confirm.negativeBody', { account: error.accountName, amount: money(error.balance) });
        if (!(await confirm({ title: t('confirm.negative'), body, confirmLabel: t('common.saveAnyway') }))) return {};
        confirmed.overdraft = true;
      } else {
        const values: Record<string, string> = 'accountName' in error ? { account: error.accountName, amount: money(error.balance) } : {};
        return { error: t(`post.${error.code}`, values) };
      }
    }
  };
}
