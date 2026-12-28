import { useState } from 'react';
import { z } from 'zod';

import { TextField } from '@/components/forms/text-field';
import type { ContactInput, ContactRow } from '@/database/repositories/contacts';
import { type TextKey, useT } from '@/i18n';
import { email, fieldErrors, fullName, phone } from '@/utils/validation';

const required: TextKey = 'valid.required';
const schema = z.object({
  fullName,
  phone: z.string().trim().min(1, required).pipe(phone),
  email: z.union([z.literal(''), email]),
  address: z.string().max(300),
  notes: z.string().max(1000),
});

export function useContactForm(row?: ContactRow) {
  const [values, setValues] = useState<ContactInput>({
    fullName: row?.full_name ?? '', phone: row?.phone ?? '', email: row?.email ?? '', address: row?.address ?? '', notes: row?.notes ?? '',
  });
  const errors = fieldErrors(schema, values);
  return { values, setValues, errors, valid: Object.keys(errors).length === 0 };
}

type Form = ReturnType<typeof useContactForm>;

/** `short` asks only for what a loan needs. */
export function ContactFields({ form, tried, short = false }: { form: Form; tried: boolean; short?: boolean }) {
  const t = useT();
  const field = (name: keyof ContactInput) => {
    const error = tried ? form.errors[name] : undefined;
    return { value: form.values[name], error: error && t(error), onChangeText: (text: string) => form.setValues({ ...form.values, [name]: text }) };
  };
  return (
    <>
      <TextField {...field('fullName')} label={t('field.name')} />
      <TextField {...field('phone')} label={t('field.phone')} keyboardType="phone-pad" />
      {!short && (
        <>
          <TextField {...field('email')} label={t('field.emailOptional')} keyboardType="email-address" autoCapitalize="none" />
          <TextField {...field('address')} label={t('field.address')} multiline />
          <TextField {...field('notes')} label={t('field.notes')} multiline />
        </>
      )}
    </>
  );
}
