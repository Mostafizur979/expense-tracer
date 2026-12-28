import { router } from 'expo-router';
import { useState } from 'react';

import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { IconButton } from '@/components/common/icon-button';
import { ListRow } from '@/components/common/list-row';
import { Segmented } from '@/components/common/segmented';
import { Text } from '@/components/common/text';
import { Screen } from '@/components/layout/screen';
import { allCategories, type CategoryRow } from '@/database/repositories/ledger-accounts';
import { useName, useT } from '@/i18n';
import { useLive } from '@/store/use-live';

export function CategoriesScreen() {
  const t = useT();
  const name = useName();
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const rows = useLive(allCategories).rows?.filter((c) => c.class === kind) ?? [];
  const active = rows.filter((c) => !c.archived_at);
  const archived = rows.filter((c) => c.archived_at);
  const row = (c: CategoryRow) => (
    <ListRow
      key={c.id}
      title={name(c.name)}
      leading={<EntityIcon icon={c.icon} color={c.color} />}
      chevron
      onPress={() => router.push({ pathname: '/category/edit', params: { id: c.id } })}
    />
  );
  return (
    <Screen
      title={t('categories.title')}
      leave="back"
      action={
        <IconButton
          icon="add"
          label={t('category.add')}
          color="onHero"
          onPress={() => router.push({ pathname: '/category/edit', params: { kind } })}
        />
      }>
      <Segmented
        label={t('categories.title')}
        value={kind}
        onChange={setKind}
        options={(['expense', 'income'] as const).map((value) => ({ value, label: t(`type.${value}`) }))}
      />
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
