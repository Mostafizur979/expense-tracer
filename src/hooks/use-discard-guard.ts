import { usePreventRemove } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/i18n';
import { confirm } from '@/store/feedback';

/** Asks before a form with changes is left. Call the returned function after saving, right before leaving. */
export function useDiscardGuard(changed: boolean): () => void {
  const t = useT();
  const [free, setFree] = useState(false);
  const disable = usePreventRemove(changed && !free, ({ repeat }) => {
    void confirm({ title: t('discard.ask'), body: t('discard.body'), confirmLabel: t('discard.confirm'), danger: true }).then((yes) => {
      if (!yes) return;
      setFree(true);
      repeat();
    });
  });
  return () => {
    setFree(true);
    disable();
  };
}
