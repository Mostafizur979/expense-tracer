import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { z } from 'zod';

import { Avatar } from '@/components/common/avatar';
import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { ListRow } from '@/components/common/list-row';
import { Text } from '@/components/common/text';
import { Icon } from '@/components/common/icon';
import { TextField } from '@/components/forms/text-field';
import { Screen } from '@/components/layout/screen';
import { profileImage } from '@/database/repositories/attachments';
import { profile, type ProfileRow, setProfilePhoto, updateProfile } from '@/database/repositories/profile';
import { randomUUID } from 'expo-crypto';
import { useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { fieldErrors, fullName, phone } from '@/utils/validation';
import { pickImage } from '@/services/storage/images';
import { notify } from '@/store/feedback';
import { useDb, useSession } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

const schema = z.object({ fullName, phone });

export function ProfileScreen({ onNameChanged }: { onNameChanged: (name: string) => Promise<void> }) {
  const t = useT();
  const { rows } = useLive(profile);
  return (
    <Screen title={t('profile.title')} leave="back">
      {rows?.[0] && <ProfileForm key={rows[0].full_name} row={rows[0]} onNameChanged={onNameChanged} />}
    </Screen>
  );
}

function ProfileForm({ row, onNameChanged }: { row: ProfileRow; onNameChanged: (name: string) => Promise<void> }) {
  const t = useT();
  const db = useDb();
  const user = useSession((s) => s.user);
  const photo = useLive(profileImage).rows?.[0];
  const { busy, run } = useTask();
  const [values, setValues] = useState({ fullName: row.full_name, phone: row.phone ?? '' });
  const errors = fieldErrors(schema, values);

  const save = () =>
    run(async () => {
      if (Object.keys(errors).length > 0) return;
      await updateProfile(db, randomUUID(), values);
      await onNameChanged(values.fullName.trim());
      notify(t('common.saved'));
    });
  const changePhoto = () =>
    run(async () => {
      const picked = await pickImage('library');
      if (picked.ok) await setProfilePhoto(db, randomUUID(), picked.image);
      else if (picked.reason !== 'cancelled') notify(t(`image.${picked.reason}`));
    });

  return (
    <>
      <Card style={{ alignItems: 'center', gap: space.m }}>
        <Avatar fileName={photo?.local_path} size={96} tinted />
        <Button size="small" kind="secondary" icon="image" label={t('profile.photo')} onPress={changePhoto} />
      </Card>
      <Card style={{ gap: space.l }}>
        <TextField
          label={t('field.name')}
          value={values.fullName}
          error={errors.fullName && t(errors.fullName)}
          onChangeText={(text) => setValues({ ...values, fullName: text })}
        />
        <TextField
          label={t('field.phone')}
          value={values.phone}
          keyboardType="phone-pad"
          error={errors.phone && t(errors.phone)}
          onChangeText={(text) => setValues({ ...values, phone: text })}
        />
        <View>
          <Text variant="label" color="textSecondary">
            {t('field.email')}
          </Text>
          <Text>{user?.email}</Text>
          <Text variant="caption" color={user?.emailVerified ? 'income' : 'warning'}>
            {t(user?.emailVerified ? 'profile.verified' : 'profile.unverified')}
          </Text>
        </View>
        <Button label={t('common.save')} loading={busy} onPress={save} />
      </Card>
      <Card>
        <ListRow title={t('password.title')} leading={<Icon name="lock" color="primary" />} chevron onPress={() => router.push('/change-password')} />
      </Card>
    </>
  );
}
