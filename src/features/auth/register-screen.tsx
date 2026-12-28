import { z } from 'zod';

import { Button } from '@/components/common/button';
import { FieldError } from '@/components/forms/field-frame';
import { TextField } from '@/components/forms/text-field';
import { goBack } from '@/components/layout/screen';
import { useT } from '@/i18n';

import { AuthFrame } from './auth-frame';
import { useAuthForm } from './use-auth-form';
import { email, fullName, password } from '@/utils/validation';

const schema = z.object({ name: fullName, email, password });

export function RegisterScreen() {
  const t = useT();
  const { field, busy, submit, failure } = useAuthForm(schema, { name: '', email: '', password: '' });
  return (
    <AuthFrame title={t('register.title')} body={t('register.body')}>
      <TextField {...field('name')} label={t('field.name')} autoComplete="name" />
      <TextField {...field('email')} label={t('field.email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <TextField {...field('password')} label={t('field.newPassword')} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
      <FieldError text={failure} />
      <Button label={t('register.submit')} loading={busy} onPress={() => submit((auth, v) => auth.register(v.name, v.email, v.password))} />
      <Button kind="ghost" label={t('register.login')} onPress={goBack} />
    </AuthFrame>
  );
}
