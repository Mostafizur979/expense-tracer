import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Chip } from '@/components/common/chip';
import { Text } from '@/components/common/text';
import { AmountField } from '@/components/forms/amount-field';
import { FieldError } from '@/components/forms/field-frame';
import { IconColorPicker } from '@/components/forms/icon-color-picker';
import { SelectField } from '@/components/forms/select-field';
import { SwitchField } from '@/components/forms/switch-field';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { ACCOUNT_ICONS, type IconName } from '@/constants/icons';
import {
  ACCOUNT_TYPES, accountById, type AccountInput, type AccountRow, type AccountType, createAccount, defaultPolicy, type LiveOpening,
  nameExists, openingBalance, updateAccount,
} from '@/database/repositories/ledger-accounts';
import { deleteTransaction, postTransaction } from '@/database/repositories/transactions';
import { toLocalDate } from '@/domain/dates';
import { openingLines, type OverdraftPolicy } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';
import { usePost } from '@/hooks/use-post';
import { useOpId, useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { confirm, notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { type EntityColor, space } from '@/theme/tokens';

const LOOK: Record<AccountType, { icon: IconName; color: EntityColor }> = {
  cash: { icon: 'cash', color: 'green' },
  bkash: { icon: 'phone', color: 'pink' },
  nagad: { icon: 'phone', color: 'orange' },
  rocket: { icon: 'phone', color: 'purple' },
  bank: { icon: 'bank', color: 'blue' },
  mobile_wallet: { icon: 'wallet', color: 'teal' },
  credit_card: { icon: 'card', color: 'indigo' },
  other: { icon: 'other', color: 'gray' },
};
const POLICIES: readonly OverdraftPolicy[] = ['block', 'warn', 'allow'];

export function EditAccountScreen({ id }: { id?: string }) {
  const t = useT();
  const { rows } = useLive(accountById(id ?? ''));
  const db = useDb();
  const [opening, setOpening] = useState<LiveOpening | null | undefined>(id ? undefined : null);
  useEffect(() => {
    if (id) openingBalance(db, id).then(setOpening, () => setOpening(null));
  }, [db, id]);
  const ready = !id || (rows?.[0] && opening !== undefined);
  return (
    <Screen title={t(id ? 'account.edit' : 'account.add')} leave="close">
      {ready && <AccountForm row={rows?.[0]} opening={opening ?? null} />}
    </Screen>
  );
}

function AccountForm({ row, opening }: { row?: AccountRow; opening: LiveOpening | null }) {
  const t = useT();
  const db = useDb();
  const opId = useOpId();
  const openingOpId = useOpId();
  const post = usePost();
  const { busy, run } = useTask();
  const [tried, setTried] = useState(false);
  const [startBalance, setStartBalance] = useState<Minor | null>(opening?.balance ?? minor(0));
  const [limit, setLimit] = useState<Minor | null>(row?.credit_limit_minor ?? minor(0));
  const [input, setInput] = useState<Omit<AccountInput, 'creditLimit'>>({
    name: row?.name ?? '',
    type: row?.account_type ?? 'bkash',
    icon: row?.icon ?? LOOK.bkash.icon,
    color: row?.color ?? LOOK.bkash.color,
    includeInTotal: row ? row.include_in_total === 1 : true,
    policy: row?.overdraft_policy ?? defaultPolicy('bkash'),
  });
  const set = (change: Partial<typeof input>) => setInput((old) => ({ ...old, ...change }));
  const isCard = input.type === 'credit_card';
  const nameError = input.name.trim() === '' ? t('valid.required') : input.name.trim().length > 60 ? t('valid.nameLong') : undefined;

  const save = () =>
    run(async () => {
      setTried(true);
      if (nameError || startBalance === null || (isCard && limit === null)) return;
      if (await nameExists(db, 'account', input.name, row?.id)) {
        const go = await confirm({ title: t('confirm.sameName'), body: t('confirm.sameNameBody'), confirmLabel: t('common.saveAnyway') });
        if (!go) return;
      }
      const data = { ...input, creditLimit: limit || null };
      if (!row) {
        await createAccount(db, opId, data, startBalance);
      } else {
        await updateAccount(db, opId, row.id, data);
        if (startBalance !== (opening?.balance ?? 0) && !(await saveOpening(row, startBalance))) return;
      }
      notify(t('common.saved'));
      goBack();
    });

  /** An opening balance is a posted transaction, so changing it is a correction like any other. */
  const saveOpening = async (account: AccountRow, amount: Minor): Promise<boolean> => {
    const lines = openingLines(account.id, account.class, amount);
    const remove = amount === 0 && opening;
    const result = await post((confirmed) =>
      remove
        ? deleteTransaction(db, openingOpId, remove.id, confirmed)
        : postTransaction(db, {
        opId: openingOpId,
        type: 'opening_balance',
        date: toLocalDate(new Date(account.created_at)),
        lines,
        replaces: opening?.id,
        confirmed,
      })
    );
    if ('error' in result && result.error) notify(result.error, 'error');
    return 'id' in result;
  };

  return (
    <Card style={{ gap: space.l }}>
      {!row && (
        <View style={{ gap: space.s }}>
          <Text variant="label" color="textSecondary">
            {t('field.accountType')}
          </Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {ACCOUNT_TYPES.map((type) => (
              <Chip
                key={type}
                label={t(`accountType.${type}`)}
                selected={input.type === type}
                onPress={() =>
                  set({ type, ...LOOK[type], policy: defaultPolicy(type), includeInTotal: type !== 'credit_card' })
                }
              />
            ))}
          </View>
        </View>
      )}
      <TextField
        label={t('field.accountName')}
        value={input.name}
        placeholder={t(`accountType.${input.type}`)}
        error={tried ? nameError : undefined}
        onChangeText={(name) => set({ name })}
      />
      <AmountField
        label={t(isCard ? 'field.openingOwed' : 'field.opening')}
        large={false}
        optional
        showErrors={tried}
        initial={opening?.balance}
        onChange={setStartBalance}
      />
      {isCard ? (
        <AmountField label={t('field.creditLimit')} large={false} optional showErrors={tried} initial={row?.credit_limit_minor} onChange={setLimit} />
      ) : (
        <SelectField
          label={t('field.policy')}
          value={input.policy}
          placeholder=""
          options={POLICIES.map((value) => ({ value, label: t(`policy.${value}`) }))}
          onChange={(policy) => policy && set({ policy })}
        />
      )}
      <SwitchField label={t('field.inTotal')} hint={t('field.inTotalHint')} value={input.includeInTotal} onChange={(includeInTotal) => set({ includeInTotal })} />
      <IconColorPicker icons={ACCOUNT_ICONS} icon={input.icon} color={input.color} onIcon={(icon) => set({ icon })} onColor={(color) => set({ color })} />
      <FieldError text={tried && nameError ? t('valid.check') : undefined} />
      <Button label={t('common.save')} loading={busy} onPress={save} />
    </Card>
  );
}
