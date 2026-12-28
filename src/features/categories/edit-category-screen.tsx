import { randomUUID } from 'expo-crypto';
import { useState } from 'react';

import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { IconColorPicker } from '@/components/forms/icon-color-picker';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { CATEGORY_ICONS } from '@/constants/icons';
import {
  allCategories, type CategoryRow, createCategory, deleteCategory, nameExists, setCategoryArchived, updateCategory,
} from '@/database/repositories/ledger-accounts';
import { REQUIRED_CATEGORIES } from '@/domain/ledger';
import { useOpId, useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { confirm, notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

export function EditCategoryScreen({ id, kind }: { id?: string; kind: 'income' | 'expense' }) {
  const t = useT();
  const { rows } = useLive(allCategories);
  const row = rows?.find((c) => c.id === id);
  return (
    <Screen title={t(id ? 'category.edit' : 'category.add')} leave="close">
      {(!id || row) && <CategoryForm row={row} kind={row?.class ?? kind} />}
    </Screen>
  );
}

function CategoryForm({ row, kind }: { row?: CategoryRow; kind: 'income' | 'expense' }) {
  const t = useT();
  const db = useDb();
  const opId = useOpId();
  const { busy, run } = useTask();
  const [tried, setTried] = useState(false);
  const [name, setName] = useState(row?.name ?? '');
  const [icon, setIcon] = useState(row?.icon ?? 'other');
  const [color, setColor] = useState(row?.color ?? 'teal');
  const nameError = name.trim() === '' ? t('valid.required') : name.trim().length > 60 ? t('valid.nameLong') : undefined;

  const save = () =>
    run(async () => {
      setTried(true);
      if (nameError) return;
      if (await nameExists(db, 'category', name, row?.id)) {
        const go = await confirm({ title: t('confirm.sameName'), body: t('confirm.sameNameBody'), confirmLabel: t('common.saveAnyway') });
        if (!go) return;
      }
      if (row) await updateCategory(db, opId, row.id, { name, icon, color });
      else await createCategory(db, opId, { name, icon, color, class: kind });
      notify(t('common.saved'));
      goBack();
    });

  const archive = (archived: boolean) =>
    run(async () => {
      await setCategoryArchived(db, randomUUID(), row!.id, archived);
      notify(t(archived ? 'common.archivedDone' : 'common.restored'));
      goBack();
    });

  const remove = () =>
    run(async () => {
      if (!(await confirm({ title: t('category.deleteAsk'), confirmLabel: t('common.delete'), danger: true }))) return;
      if (await deleteCategory(db, randomUUID(), row!.id)) {
        notify(t('common.deleted'));
        return goBack();
      }
      const instead = await confirm({ title: t('category.inUse'), body: t('category.inUseBody'), confirmLabel: t('common.archive') });
      if (!instead) return;
      await setCategoryArchived(db, randomUUID(), row!.id, true);
      notify(t('common.archivedDone'));
      goBack();
    });

  return (
    <>
      <Card style={{ gap: space.l }}>
        <TextField label={t('field.categoryName')} value={name} onChangeText={setName} error={tried ? nameError : undefined} />
        <IconColorPicker icons={CATEGORY_ICONS} icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
        <Button label={t('common.save')} loading={busy} onPress={save} />
      </Card>
      {row && !REQUIRED_CATEGORIES.includes(row.id) && (
        <ButtonRow>
          {[
          <Button
            key="archive"
            size="small"
            kind="secondary"
            icon="archive"
            label={t(row.archived_at ? 'common.restore' : 'common.archive')}
            onPress={() => archive(!row.archived_at)}
          />,
          // Another device may still create the built-in ones, so they are archived instead of deleted.
          !row.is_default && <Button key="delete" size="small" kind="dangerSoft" icon="delete" label={t('common.delete')} onPress={remove} />,
          ]}
        </ButtonRow>
      )}
    </>
  );
}
