import { router } from 'expo-router';
import { useState } from 'react';

import { Avatar } from '@/components/common/avatar';
import { Card } from '@/components/common/card';
import { IconButton } from '@/components/common/icon-button';
import { ListRow } from '@/components/common/list-row';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { TextField } from '@/components/forms/text-field';
import { Screen } from '@/components/layout/screen';
import { allContacts, type ContactRow } from '@/database/repositories/contacts';
import { minor } from '@/domain/money';
import { useT } from '@/i18n';
import { useLive } from '@/store/use-live';

export function ContactsScreen() {
  const t = useT();
  const { rows } = useLive(allContacts);
  const [text, setText] = useState('');
  const wanted = text.trim().toLowerCase();
  const shown = (rows ?? []).filter((c) => !wanted || c.full_name.toLowerCase().includes(wanted) || !!c.phone?.includes(wanted));
  const add = () => router.push('/contact/edit');

  const row = (c: ContactRow) => {
    const net = minor(c.receivable - c.payable);
    return (
      <ListRow
        key={c.id}
        title={c.full_name}
        subtitle={c.phone ?? undefined}
        leading={<Avatar id={c.photo_id} fileName={c.photo} size={44} tinted />}
        trailing={net !== 0 && <MoneyText value={net} showPlus weight={600} color={net > 0 ? 'income' : 'expense'} />}
        onPress={() => router.push({ pathname: '/contact/[id]', params: { id: c.id } })}
      />
    );
  };
  const active = shown.filter((c) => !c.archived_at);
  const archived = shown.filter((c) => c.archived_at);
  return (
    <Screen title={t('contacts.title')} leave="back" action={<IconButton icon="add" label={t('contact.add')} color="onHero" onPress={add} />}>
      {!!rows?.length && <TextField label={t('contacts.search')} value={text} onChangeText={setText} autoCorrect={false} />}
      <Card>
        {!rows && <SkeletonRows />}
        {rows?.length === 0 && (
          <MessageState icon="contacts" title={t('contacts.empty')} body={t('contacts.emptyHint')} action={{ label: t('contact.add'), onPress: add }} />
        )}
        {!!rows?.length && shown.length === 0 && <MessageState icon="search" title={t('history.none')} />}
        {active.map(row)}
      </Card>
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
