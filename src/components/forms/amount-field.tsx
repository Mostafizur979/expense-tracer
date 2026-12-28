import { useState } from 'react';

import { CURRENCIES, formatMoney, type Minor, type ParseAmountResult, parseAmount } from '@/domain/money';
import { useT } from '@/i18n';
import { useSession } from '@/store/session';

import { TextField } from './text-field';

type Props = {
  label: string;
  initial?: Minor | null;
  /** Integer minor units, or null while the text is not a valid amount. */
  onChange: (value: Minor | null) => void;
  autoFocus?: boolean;
  large?: boolean;
  /** Accepts nothing and zero, reported as zero. */
  optional?: boolean;
  /** Shows errors before the field was visited, after a failed save. */
  showErrors?: boolean;
};

const ZERO = { ok: true, value: 0 as Minor } as const;

export function AmountField({ label, initial, onChange, autoFocus, large = true, optional, showErrors }: Props) {
  const t = useT();
  const currency = useSession((s) => s.currency);
  const [text, setText] = useState(() => (initial ? formatMoney(initial, { currency }).replace(/[^\d.]/g, '') : ''));
  const [touched, setTouched] = useState(false);
  const read = (value: string): ParseAmountResult => {
    const result = parseAmount(value, currency);
    return optional && !result.ok && (result.error === 'empty' || result.error === 'zero') ? ZERO : result;
  };
  const result = read(text);
  return (
    <TextField
      large={large}
      label={`${label} (${CURRENCIES[currency].symbol})`}
      value={text}
      placeholder="0.00"
      // The numeric keyboard has no Bangla digits, but pasted ones are accepted.
      keyboardType="decimal-pad"
      autoFocus={autoFocus}
      error={(touched || showErrors) && !result.ok ? t(`amount.${result.error}`) : undefined}
      onBlur={() => setTouched(true)}
      onChangeText={(next) => {
        setText(next);
        const parsed = read(next);
        onChange(parsed.ok ? parsed.value : null);
      }}
    />
  );
}
