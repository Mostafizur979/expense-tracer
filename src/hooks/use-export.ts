import { recordsJson, transactionsCsv } from '@/database/repositories/export';
import type { HistoryFilter } from '@/database/repositories/history';
import { toLocalDate } from '@/domain/dates';
import { type TextKey, useName, useT } from '@/i18n';
import { shareText } from '@/services/export/share';
import { confirm, notify } from '@/store/feedback';
import { useDb } from '@/store/session';

import { useTask } from './use-task';

const COLUMNS = ['date', 'type', 'from', 'to', 'category', 'person', 'amount', 'fee', 'voucher', 'reference', 'note'] as const;

/** Writes records to a file and opens the share sheet, after a word of warning. */
export function useExport() {
  const t = useT();
  const db = useDb();
  const name = useName();
  const { busy, run } = useTask();
  const share = (make: () => Promise<string>, extension: 'csv' | 'json') =>
    run(async () => {
      if (!(await confirm({ title: t('export.ask'), body: t('export.body'), confirmLabel: t('export.confirm') }))) return;
      try {
        const file = `expense-tracker-${toLocalDate(new Date())}.${extension}`;
        await shareText(file, await make(), extension === 'csv' ? 'text/csv' : 'application/json');
      } catch (error) {
        console.error('Export failed', error instanceof Error ? error.message : '');
        notify(t('export.failed'), 'error');
      }
    });
  return {
    busy,
    csv: (filter: HistoryFilter) => {
      const headers = COLUMNS.map((c) => t(`csv.${c}` as TextKey));
      return share(() => transactionsCsv(db, filter, { headers, type: (type) => t(`type.${type}`), name }), 'csv');
    },
    json: () => share(() => recordsJson(db), 'json'),
  };
}
