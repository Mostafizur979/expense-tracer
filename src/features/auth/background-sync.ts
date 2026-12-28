import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { syncNow } from '@/services/synchronization';
import { useSession } from '@/store/session';

import { startSession } from './session';

const TASK = 'sync';

if (Platform.OS !== 'web') {
  // Must be defined when the file loads, because the system may start the app only for this task.
  TaskManager.defineTask(TASK, async () => {
    try {
      if (useSession.getState().status === 'loading') await startSession();
      await syncNow();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/** A bonus only. The system decides whether and when it runs, and nothing depends on it. */
export async function enableBackgroundSync(): Promise<void> {
  if (Platform.OS === 'web') return;
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 60 });
}
