import { router } from 'expo-router';
import { View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/common/button';
import { FieldError } from '@/components/forms/field-frame';
import { TextField } from '@/components/forms/text-field';
import { AUTHOR_NAME } from '@/constants/author';
import { useT } from '@/i18n';
import { space } from '@/theme/tokens';

import { AuthFrame } from './auth-frame';
import { enterWithoutAccount, isFirebaseConfigured } from './session';
import { useAuthForm } from './use-auth-form';
import { email } from '@/utils/validation';

const schema = z.object({ email, password: z.string().min(1, 'valid.required') });

export function LoginScreen() {
  const t = useT();
  const { field, busy, submit, failure } = useAuthForm(schema, { email: '', password: '' });
  return (
    <AuthFrame title={t('login.title')} body={t('login.body')}>
      <TextField {...field('email')} label={t('field.email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <TextField {...field('password')} label={t('field.password')} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
      <View style={{ alignItems: 'flex-end', marginTop: -space.m }}>
        <Button kind="ghost" size="small" label={t('login.forgot')} onPress={() => router.push('/forgot-password')} />
      </View>
      <FieldError text={failure} />
      <Button label={t('login.submit')} loading={busy} onPress={() => submit((auth, v) => auth.login(v.email, v.password))} />
      <Button kind="outline" label={t('login.register')} onPress={() => router.push('/register')} />
      {__DEV__ && !isFirebaseConfigured() && <Button kind="ghost" size="small" label={t('login.dev')} onPress={enterWithoutAccount} />}
      <Button kind="ghost" size="small" label={t('author.open', { name: AUTHOR_NAME })} onPress={() => router.push('/author')} />
    </AuthFrame>
  );
}
