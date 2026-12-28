import { useState } from 'react';
import type { z } from 'zod';

import { useTask } from '@/hooks/use-task';
import { useT } from '@/i18n';
import { firebase } from '@/services/firebase/app';
import { type AuthService, toAuthFailure } from '@/services/firebase/auth';

import { fieldErrors } from '@/utils/validation';

/** Text fields, validation after the first attempt, and readable sign-in errors. */
export function useAuthForm<T extends z.ZodObject>(schema: T, initial: Record<keyof z.infer<T>, string>) {
  const t = useT();
  const { busy, run } = useTask();
  const [values, setValues] = useState(initial);
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const errors: ReturnType<typeof fieldErrors<T>> = tried ? fieldErrors(schema, values) : {};

  const field = (name: keyof z.infer<T>) => {
    const error = errors[name];
    return {
      value: values[name],
      error: error && t(error),
      onChangeText: (text: string) => setValues((old) => ({ ...old, [name]: text })),
    };
  };

  const submit = (work: (auth: AuthService, values: Record<keyof z.infer<T>, string>) => Promise<unknown>) =>
    run(async () => {
      setTried(true);
      setFailure(undefined);
      if (!schema.safeParse(values).success) return;
      const services = firebase();
      if (!services) return setFailure(t('auth.notConfigured'));
      try {
        await work(services.auth, values);
      } catch (error) {
        setFailure(t(`auth.error.${toAuthFailure(error).code}`));
      }
    });

  return { field, busy, submit, failure, values };
}
