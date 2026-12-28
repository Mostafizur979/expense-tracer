import { router } from 'expo-router';

import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { IconButton } from '@/components/common/icon-button';
import { ListRow } from '@/components/common/list-row';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { Text } from '@/components/common/text';
import { Screen } from '@/components/layout/screen';
import { type AccountRow, allAccounts } from '@/database/repositories/ledger-accounts';
import { useName, useT } from '@/i18n';
import { useLive } from '@/store/use-live';

export function AccountsScreen() {
  const t = useT();
  const name = useName();
  const { rows, error } = useLive(allAccounts);
  const active = rows?.filter((a) => !a.archived_at) ?? [];
  const archived = rows?.filter((a) => a.archived_at) ?? [];
  const row = (a: AccountRow) => (
    <ListRow
      key={a.id}
      title={name(a.name)}
      subtitle={t(a.class === 'liability' ? 'account.owed' : `accountType.${a.account_type}`)}
      leading={<EntityIcon icon={a.icon} color={a.color} />}
      trailing={<MoneyText value={a.balance_minor} weight={600} color={a.balance_minor < 0 ? 'expense' : 'text'} />}
      onPress={() => router.push({ pathname: '/account/[id]', params: { id: a.id } })}
    />
  );
  return (
    <Screen
      title={t('accounts.title')}
      leave="back"
      action={<IconButton icon="add" label={t('account.add')} color="onHero" onPress={() => router.push('/account/edit')} />}>
      {error && <MessageState icon="error" title={t('error.title')} body={t('error.load')} />}
      {active.length > 0 && <Card>{active.map(row)}</Card>}
      {archived.length > 0 && (
        <Card>
          <Text variant="label" color="textSecondary">
            {t('common.archived')}
          </Text>
          {archived.map(row)}
        </Card>
      )}
    </Screen>
  );
}
