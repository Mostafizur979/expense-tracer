import { z } from 'zod';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { FieldError } from '@/components/forms/field-frame';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { space } from '@/theme/tokens';
import { password } from '@/utils/validation';

import { useAuthForm } from './use-auth-form';

const schema = z.object({ old: z.string().min(1, 'valid.required'), next: password });

export function ChangePasswordScreen() {
  const t = useT();
  const { field, busy, submit, failure } = useAuthForm(schema, { old: '', next: '' });
  const save = () =>
    submit(async (auth, v) => {
      await auth.changePassword(v.old, v.next);
      notify(t('password.changed'));
      goBack();
    });
  return (
    <Screen title={t('password.title')} leave="back">
      <Card style={{ gap: space.l }}>
        <TextField {...field('old')} label={t('field.oldPassword')} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
        <TextField {...field('next')} label={t('field.newPassword')} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
        <FieldError text={failure} />
        <Button label={t('password.submit')} loading={busy} onPress={save} />
      </Card>
    </Screen>
  );
}
