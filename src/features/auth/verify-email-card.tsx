import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { useTask } from '@/hooks/use-task';
import { useDigits, useT } from '@/i18n';
import { firebase } from '@/services/firebase/app';
import { toAuthFailure } from '@/services/firebase/auth';
import { notify } from '@/store/feedback';
import { useSession } from '@/store/session';
import { space } from '@/theme/tokens';

import { refreshUser } from './session';

const COOLDOWN_SECONDS = 60;

/** Reminds without blocking: the app works fully before the email is verified. */
export function VerifyEmailCard() {
  const t = useT();
  const digits = useDigits();
  const user = useSession((s) => s.user);
  const { busy, run } = useTask();
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  if (!user || user.emailVerified) return null;
  const attempt = (work: () => Promise<void>) =>
    run(() => work().catch((error) => notify(t(`auth.error.${toAuthFailure(error).code}`))));

  return (
    <Card style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <Icon name="mail" color="warning" />
        <Text variant="label" style={{ flex: 1 }}>
          {t('verify.body', { email: user.email })}
        </Text>
      </View>
      <ButtonRow>
        {[
      <Button
        key="check"
        size="small"
        kind="secondary"
        label={t('verify.check')}
        loading={busy}
        onPress={() => attempt(async () => notify(t((await refreshUser()).emailVerified ? 'verify.done' : 'verify.notYet')))}
      />,
      <Button
        key="again"
        size="small"
        kind="ghost"
        disabled={wait > 0 || busy}
        label={wait > 0 ? digits(t('verify.wait', { seconds: wait })) : t('verify.resend')}
        onPress={() =>
          attempt(async () => {
            await firebase()!.auth.sendVerification();
            setWait(COOLDOWN_SECONDS);
            notify(t('verify.sent'));
          })
        }
      />,
        ]}
      </ButtonRow>
    </Card>
  );
}
