import { type CurrencyCode, formatMoney, type Minor } from '@/domain/money';
import { useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { useSession } from '@/store/session';

import { Text, type TextProps } from './text';

type Props = Omit<TextProps, 'children'> & { value: Minor; currency?: CurrencyCode; showPlus?: boolean; hidden?: boolean };

/** The only component that shows an amount. */
export function MoneyText({ value, currency, showPlus, hidden, style, ...rest }: Props) {
  const t = useT();
  const language = usePreferences((s) => s.language);
  const own = useSession((s) => s.currency);
  return (
    <Text {...rest} accessibilityLabel={hidden ? t('home.balanceHidden') : undefined} style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {hidden ? '••••' : formatMoney(value, { currency: currency ?? own, showPlus, digits: language === 'bn' ? 'bangla' : 'latin' })}
    </Text>
  );
}
