import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { FieldError } from '@/components/forms/field-frame';
import { TextField } from '@/components/forms/text-field';
import { Screen } from '@/components/layout/screen';
import { useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { toAuthFailure } from '@/services/firebase/auth';
import { notify } from '@/store/feedback';
import { useSession } from '@/store/session';
import { space } from '@/theme/tokens';

import { deleteAccount, isFirebaseConfigured, logout } from './session';

/** Asks for the email and the password, because nobody can undo this. */
export function DeleteAccountScreen() {
  const t = useT();
  const user = useSession((s) => s.user);
  const { busy, run } = useTask();
  const online = isFirebaseConfigured();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<string>();
  const same = email.trim().toLowerCase() === user?.email.toLowerCase();

  const remove = () =>
    run(async () => {
      setFailure(undefined);
      try {
        await (online ? deleteAccount(password) : logout({ removeData: true }));
        notify(t('delete.done'));
      } catch (error) {
        const { code } = toAuthFailure(error);
        // Anything but a sign-in problem means that the server was not reached to the end.
        setFailure(t(code === 'unknown' ? 'delete.failed' : `auth.error.${code}`));
      }
    });

  return (
    <Screen title={t('delete.title')} leave="back">
      <Card style={{ gap: space.m }}>
        <View style={{ flexDirection: 'row', gap: space.m }}>
          <Icon name="error" color="danger" />
          <Text weight={600} style={{ flex: 1 }}>
            {t('delete.warning')}
          </Text>
        </View>
        <Text color="textSecondary">{t(online ? 'delete.body' : 'delete.bodyLocal')}</Text>
        <Text color="textSecondary">{t('delete.exportFirst')}</Text>
      </Card>
      <Card style={{ gap: space.l }}>
        <TextField label={t('delete.typeEmail', { email: user?.email ?? '' })} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
        {online && <TextField label={t('field.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />}
        <FieldError text={failure} />
        <Button kind="danger" icon="delete" label={t('delete.confirm')} disabled={!same || (online && !password)} loading={busy} onPress={remove} />
      </Card>
    </Screen>
  );
}
