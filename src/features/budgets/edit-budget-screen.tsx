import { useState } from 'react';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Text } from '@/components/common/text';
import { AmountField } from '@/components/forms/amount-field';
import { SelectField } from '@/components/forms/select-field';
import { goBack, Screen } from '@/components/layout/screen';
import { type BudgetRow, budgetsOf, setBudget } from '@/database/repositories/budgets';
import { allCategories, type CategoryRow } from '@/database/repositories/ledger-accounts';
import { toLocalDate } from '@/domain/dates';
import { type Minor, minor } from '@/domain/money';
import { useOpId, useTask } from '@/hooks/use-task';
import { useName, useT } from '@/i18n';
import { confirm, notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

const ALL = 'all';
const thisMonth = () => toLocalDate(new Date()).slice(0, 7);

/** `category` is a category's ID, "all" for the overall budget, or missing for a new one. */
export function EditBudgetScreen({ category }: { category?: string }) {
  const t = useT();
  const budgets = useLive(budgetsOf(thisMonth())).rows;
  const categories = useLive(allCategories).rows;
  return (
    <Screen title={t(category ? 'budget.edit' : 'budget.add')} leave="close">
      {budgets && categories && <Form category={category} budgets={budgets} categories={categories} />}
    </Screen>
  );
}

function Form({ category, budgets, categories }: { category?: string; budgets: BudgetRow[]; categories: CategoryRow[] }) {
  const t = useT();
  const db = useDb();
  const name = useName();
  const opId = useOpId();
  const endId = useOpId();
  const { busy, run } = useTask();
  const of = (id: string) => budgets.find((b) => (b.category_id ?? ALL) === id);
  const free = (id: string) => id === category || !of(id);
  const [chosen, setChosen] = useState<string | null>(category ?? (of(ALL) ? null : ALL));
  const existing = category ? of(category) : undefined;
  const [limit, setLimit] = useState<Minor | null>(existing?.limit_minor ?? null);
  const [tried, setTried] = useState(false);

  const store = async (id: string, value: Minor, operation: string) => {
    await setBudget(db, operation, id === ALL ? null : id, value, thisMonth());
    notify(t(value === 0 ? 'budget.ended' : 'common.saved'));
    goBack();
  };
  const save = () =>
    run(async () => {
      setTried(true);
      if (chosen && limit) await store(chosen, limit, opId);
    });
  const end = () =>
    run(async () => {
      if (await confirm({ title: t('budget.endAsk'), body: t('budget.endBody'), confirmLabel: t('budget.end'), danger: true })) await store(category!, minor(0), endId);
    });

  const options = [
    { value: ALL, label: t('budget.overall'), icon: 'budget', color: 'indigo' },
    ...categories.filter((c) => c.class === 'expense' && (!c.archived_at || c.id === category)).map((c) => ({ value: c.id, label: name(c.name), icon: c.icon, color: c.color })),
  ].filter((o) => free(o.value));
  return (
    <>
      <Card style={{ gap: space.l }}>
        <SelectField
          label={t('budget.for')}
          value={chosen}
          options={category ? options.filter((o) => o.value === category) : options}
          placeholder={t('budget.choose')}
          onChange={setChosen}
          error={tried && !chosen ? t('valid.choose') : undefined}
        />
        <AmountField label={t('budget.limit')} initial={existing?.limit_minor} onChange={setLimit} showErrors={tried} />
        <Text variant="caption" color="textSecondary">
          {t('budget.fromNow')}
        </Text>
      </Card>
      <Button label={t('common.save')} loading={busy} onPress={save} />
      {existing && <Button kind="dangerSoft" label={t('budget.end')} disabled={busy} onPress={end} />}
    </>
  );
}
