import { useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/common/button';
import { MessageState } from '@/components/common/message-state';
import { FieldError } from '@/components/forms/field-frame';
import { TextField } from '@/components/forms/text-field';
import { goBack } from '@/components/layout/screen';
import { useT } from '@/i18n';

import { AuthFrame } from './auth-frame';
import { useAuthForm } from './use-auth-form';
import { email } from '@/utils/validation';

const schema = z.object({ email });

export function ForgotPasswordScreen() {
  const t = useT();
  const [sent, setSent] = useState(false);
  const { field, busy, submit, failure } = useAuthForm(schema, { email: '' });
  const send = () =>
    submit(async (auth, v) => {
      await auth.sendPasswordReset(v.email);
      setSent(true);
    });
  return (
    <AuthFrame title={t('forgot.title')} body={t('forgot.body')}>
      {sent ? (
        <MessageState icon="mail" title={t('forgot.sent')} body={t('forgot.sentBody')} />
      ) : (
        <>
          <TextField {...field('email')} label={t('field.email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <FieldError text={failure} />
          <Button label={t('forgot.submit')} loading={busy} onPress={send} />
        </>
      )}
      <Button kind="ghost" label={t('register.login')} onPress={goBack} />
    </AuthFrame>
  );
}
