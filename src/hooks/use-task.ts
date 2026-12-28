import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';

/** Runs one task at a time. A second tap while the first is running does nothing. */
export function useTask() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await task();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, run };
}

/** One operation ID per opened form. */
export const useOpId = () => useState(() => randomUUID())[0];
