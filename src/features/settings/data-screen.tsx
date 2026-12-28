import { router } from 'expo-router';

import { Card } from '@/components/common/card';
import { Icon } from '@/components/common/icon';
import { ListRow } from '@/components/common/list-row';
import { Screen } from '@/components/layout/screen';
import { findIntegrityProblems } from '@/database/integrity';
import { NO_FILTER } from '@/database/repositories/history';
import { useExport } from '@/hooks/use-export';
import { useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { useDb } from '@/store/session';

import { type Leave, useLeave } from './use-leave';

export function DataScreen({ onLogout }: { onLogout: Leave }) {
  const t = useT();
  const db = useDb();
  const { run } = useTask();
  const exporting = useExport();
  const leave = useLeave(onLogout);
  const check = () =>
    run(async () => {
      const problems = await findIntegrityProblems(db);
      notify(t(problems.length === 0 ? 'integrity.ok' : 'integrity.problem', { list: problems.join(', ') }), problems.length === 0 ? 'success' : 'error');
    });
  return (
    <Screen title={t('settings.data')} leave="back">
      <Card>
        <ListRow title={t('sync.title')} subtitle={t('settings.syncHint')} leading={<Icon name="sync" color="primary" />} chevron onPress={() => router.push('/sync')} />
        <ListRow title={t('export.csv')} subtitle={t('export.csvHint')} leading={<Icon name="table" color="primary" />} onPress={() => exporting.csv(NO_FILTER)} />
        <ListRow title={t('export.json')} subtitle={t('export.jsonHint')} leading={<Icon name="database" color="primary" />} onPress={exporting.json} />
        <ListRow title={t('integrity.title')} subtitle={t('integrity.hint')} leading={<Icon name="shield" color="primary" />} onPress={check} />
      </Card>
      <Card>
        <ListRow title={t('logout.remove')} subtitle={t('logout.removeHint')} leading={<Icon name="logout" color="danger" />} onPress={() => leave(true)} />
        <ListRow title={t('delete.title')} subtitle={t('delete.hint')} leading={<Icon name="delete" color="danger" />} chevron onPress={() => router.push('/delete-account')} />
      </Card>
    </Screen>
  );
}
