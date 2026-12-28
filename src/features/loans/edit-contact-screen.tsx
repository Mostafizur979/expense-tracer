import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';

import { Avatar } from '@/components/common/avatar';
import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { goBack, Screen } from '@/components/layout/screen';
import type { StagedImage } from '@/database/repositories/attachments';
import { contactById, type ContactRow, createContact, deleteContact, setContactArchived, updateContact } from '@/database/repositories/contacts';
import { useOpId, useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { discardImage, pickImage } from '@/services/storage/images';
import { confirm, notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

import { ContactFields, useContactForm } from './contact-form';

export function EditContactScreen({ id }: { id?: string }) {
  const t = useT();
  const { rows } = useLive(contactById(id ?? ''));
  return (
    <Screen title={t(id ? 'contact.edit' : 'contact.add')} leave="close">
      {(!id || rows?.[0]) && <Form row={rows?.[0]} />}
    </Screen>
  );
}

function Form({ row }: { row?: ContactRow }) {
  const t = useT();
  const db = useDb();
  const opId = useOpId();
  const { busy, run } = useTask();
  const form = useContactForm(row);
  const [tried, setTried] = useState(false);
  const [photo, setPhoto] = useState<StagedImage | null>(null);

  const choosePhoto = () =>
    run(async () => {
      const picked = await pickImage('library');
      if (!picked.ok) {
        if (picked.reason !== 'cancelled') notify(t(`image.${picked.reason}`), 'error');
        return;
      }
      if (photo) discardImage(photo);
      setPhoto(picked.image);
    });
  const save = () =>
    run(async () => {
      setTried(true);
      if (!form.valid) return;
      if (row) await updateContact(db, opId, row.id, form.values, photo);
      else await createContact(db, opId, form.values, photo);
      notify(t('common.saved'));
      goBack();
    });
  const archive = (archived: boolean) =>
    run(async () => {
      await setContactArchived(db, randomUUID(), row!.id, archived);
      notify(t(archived ? 'common.archivedDone' : 'common.restored'));
      goBack();
    });
  const remove = () =>
    run(async () => {
      if (!(await confirm({ title: t('contact.deleteAsk'), confirmLabel: t('common.delete'), danger: true }))) return;
      if (await deleteContact(db, randomUUID(), row!.id)) {
        notify(t('common.deleted'));
        return router.dismissTo('/contact');
      }
      if (!(await confirm({ title: t('contact.inUse'), body: t('contact.inUseBody'), confirmLabel: t('common.archive') }))) return;
      await setContactArchived(db, randomUUID(), row!.id, true);
      notify(t('common.archivedDone'));
      goBack();
    });

  return (
    <>
      <Card style={{ alignItems: 'center', gap: space.m }}>
        <Avatar id={photo ? null : row?.photo_id} fileName={photo?.fileName ?? row?.photo} size={88} tinted />
        <Button size="small" kind="secondary" icon="image" label={t('profile.photo')} onPress={choosePhoto} />
      </Card>
      <Card style={{ gap: space.l }}>
        <ContactFields form={form} tried={tried} />
        <Button label={t('common.save')} loading={busy} onPress={save} />
      </Card>
      {row && (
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
            <Button key="delete" size="small" kind="dangerSoft" icon="delete" label={t('common.delete')} onPress={remove} />,
          ]}
        </ButtonRow>
      )}
    </>
  );
}
