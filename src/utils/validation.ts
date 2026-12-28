import { z } from 'zod';

import type { TextKey } from '@/i18n';

const key = (k: TextKey) => k;

export const MIN_PASSWORD = 8;
export const email = z.string().trim().pipe(z.email(key('valid.email')));
export const password = z.string().min(MIN_PASSWORD, key('valid.password'));
export const fullName = z.string().trim().min(1, key('valid.name')).max(100, key('valid.nameLong'));
export const phone = z.string().trim().regex(/^(\+?[0-9][0-9 ()-]{5,19})?$/, key('valid.phone'));

/** The first message of each field, as a text key. */
export function fieldErrors<T extends z.ZodObject>(schema: T, values: unknown): Partial<Record<keyof z.infer<T>, TextKey>> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  const errors: Record<string, TextKey> = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message as TextKey;
  return errors as Partial<Record<keyof z.infer<T>, TextKey>>;
}
