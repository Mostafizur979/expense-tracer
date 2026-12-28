import { randomUUID } from 'expo-crypto';
import { View } from 'react-native';

import { Card } from '@/components/common/card';
import { Chip } from '@/components/common/chip';
import { Segmented } from '@/components/common/segmented';
import { Text } from '@/components/common/text';
import { SelectField } from '@/components/forms/select-field';
import { Screen } from '@/components/layout/screen';
import { allAccounts } from '@/database/repositories/ledger-accounts';
import { changeCurrency, recordsExist, setDefaultAccount, settingById } from '@/database/repositories/settings';
import { DATE_FORMATS, formatDate, toLocalDate, WEEK_STARTS } from '@/domain/dates';
import { CURRENCIES, type CurrencyCode } from '@/domain/money';
import { useAccountOptions } from '@/hooks/use-entry';
import { useTask } from '@/hooks/use-task';
import { type TextKey, useDigits, useT } from '@/i18n';
import { LANGUAGES } from '@/i18n/languages';
import { notify } from '@/store/feedback';
import { usePreferences } from '@/store/preferences';
import { useDb, useSession } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

import { Choice, useChoose } from './choice';

const CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function GeneralScreen() {
  const t = useT();
  const db = useDb();
  const digits = useDigits();
  const preferences = usePreferences();
  const choose = useChoose();
  const { run } = useTask();
  const currency = useSession((s) => s.currency);
  const locked = useLive(recordsExist).rows?.[0]?.n !== 0;
  const accounts = useAccountOptions((useLive(allAccounts).rows ?? []).filter((a) => !a.archived_at));
  const favorite = useLive(settingById('default_account')).rows?.[0]?.value ?? null;
  const pickCurrency = (code: CurrencyCode) =>
    run(async () => {
      if (!(await changeCurrency(db, randomUUID(), code))) notify(t('settings.currencyLocked'), 'error');
    });

  return (
    <Screen title={t('settings.general')} leave="back">
      <Card style={{ gap: space.l }}>
        <View style={{ gap: space.s }}>
          <Text variant="label" color="textSecondary">
            {t('settings.language')}
          </Text>
          <Segmented label={t('settings.language')} value={preferences.language} options={LANGUAGES.map((value) => ({ value, label: t(`language.${value}`) }))} onChange={(language) => choose({ language })} />
        </View>
        <Choice title={t('settings.dateFormat')}>
          {DATE_FORMATS.map((format) => (
            <Chip key={format} label={digits(formatDate(toLocalDate(new Date()), format))} selected={preferences.dateFormat === format} onPress={() => choose({ dateFormat: format })} />
          ))}
        </Choice>
        <Choice title={t('settings.weekStart')}>
          {WEEK_STARTS.map((day) => (
            <Chip key={day} label={t(`weekdayLong.${day}` as TextKey)} selected={preferences.weekStart === day} onPress={() => choose({ weekStart: day })} />
          ))}
        </Choice>
      </Card>
      <Card style={{ gap: space.l }}>
        <SelectField
          label={t('settings.defaultAccount')}
          value={favorite}
          options={accounts}
          placeholder={t('settings.lastUsed')}
          clearLabel={t('settings.lastUsed')}
          onChange={(id) => run(async () => void (await setDefaultAccount(db, randomUUID(), id)))}
        />
        <Choice title={t('settings.currency')} hint={t(locked ? 'settings.currencyLocked' : 'settings.currencyHint')}>
          {CODES.filter((code) => !locked || code === currency).map((code) => (
            <Chip key={code} label={`${CURRENCIES[code].symbol} ${code}`} selected={currency === code} onPress={() => code !== currency && pickCurrency(code)} />
          ))}
        </Choice>
      </Card>
    </Screen>
  );
}
