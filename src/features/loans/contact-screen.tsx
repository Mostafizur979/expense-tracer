import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar } from '@/components/common/avatar';
import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { IconButton } from '@/components/common/icon-button';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { SectionHeader } from '@/components/common/section-header';
import { Text } from '@/components/common/text';
import { LoanItem } from '@/components/finance/loan-row';
import { Screen } from '@/components/layout/screen';
import { contactById, type ContactRow } from '@/database/repositories/contacts';
import { allLoans } from '@/database/repositories/loans';
import { useT } from '@/i18n';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

export function ContactScreen({ id }: { id: string }) {
  const t = useT();
  const { rows } = useLive(contactById(id));
  const edit = () => router.push({ pathname: '/contact/edit', params: { id } });
  return (
    <Screen
      title={t('contact.title')}
      leave="back"
      action={rows?.[0] && <IconButton icon="edit" label={t('contact.edit')} color="onHero" onPress={edit} />}>
      {rows && (rows[0] ? <Contact contact={rows[0]} /> : <MessageState icon="search" title={t('post.not_found')} />)}
    </Screen>
  );
}

function Contact({ contact }: { contact: ContactRow }) {
  const t = useT();
  const loans = (useLive(allLoans).rows ?? []).filter((l) => l.contact_id === contact.id);
  const start = (kind: 'loan-provided' | 'loan-received') => () =>
    router.push({ pathname: '/entry/[kind]', params: { kind, contact: contact.id } });
  return (
    <>
      <Card style={{ alignItems: 'center', gap: space.xs }}>
        <Avatar id={contact.photo_id} fileName={contact.photo} size={80} tinted />
        <Text variant="heading">{contact.full_name}</Text>
        {[contact.phone, contact.email, contact.address].filter(Boolean).map((line) => (
          <Text key={line} variant="label" color="textSecondary" align="center" selectable>
            {line}
          </Text>
        ))}
        {!!contact.notes && <Text align="center">{contact.notes}</Text>}
      </Card>
      <Card style={{ flexDirection: 'row', gap: space.l }}>
        {(['receivable', 'payable'] as const).map((side) => (
          <View key={side} style={{ flex: 1 }}>
            <Text variant="label" color="textSecondary">
              {t(side === 'receivable' ? 'loan.toReceive' : 'loan.toPay')}
            </Text>
            <MoneyText value={contact[side]} variant="heading" color={side === 'receivable' ? 'income' : 'expense'} />
          </View>
        ))}
      </Card>
      {!contact.archived_at && (
        <ButtonRow>
          {[
            <Button key="give" size="small" kind="secondary" icon="loanProvided" label={t('action.loanProvided')} onPress={start('loan-provided')} />,
            <Button key="take" size="small" kind="secondary" icon="loanReceived" label={t('action.loanReceived')} onPress={start('loan-received')} />,
          ]}
        </ButtonRow>
      )}
      {(['provided', 'received'] as const).map((direction) => {
        const list = loans.filter((l) => l.direction === direction);
        if (list.length === 0) return null;
        return (
          <Card key={direction}>
            <SectionHeader title={t(direction === 'provided' ? 'loan.iLent' : 'loan.iBorrowed')} />
            {list.map((l) => (
              <LoanItem key={l.id} loan={l} showName={false} />
            ))}
          </Card>
        );
      })}
      {loans.length === 0 && (
        <Card>
          <MessageState icon="loans" title={t('loan.empty')} />
        </Card>
      )}
    </>
  );
}
