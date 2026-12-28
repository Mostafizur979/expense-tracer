import { View } from 'react-native';

import { VerifyEmailCard } from '@/features/auth/verify-email-card';
import { NotificationBell } from '@/features/notifications/bell';
import { HomeScreen } from '@/features/dashboard/home-screen';
import { RestoreCard } from '@/features/sync/restore-card';
import { SyncIndicator } from '@/features/sync/sync-indicator';
import { useSession } from '@/store/session';
import { useSync } from '@/store/sync';

export default function HomeRoute() {
  const verified = useSession((s) => s.user?.emailVerified ?? true);
  const restoring = useSync((s) => s.restoring !== null);
  const notices = [restoring && <RestoreCard key="restore" />, !verified && <VerifyEmailCard key="verify" />].filter(Boolean);
  return <HomeScreen notice={notices.length > 0 ? notices : null} action={
        <View style={{ flexDirection: 'row' }}>
          <SyncIndicator />
          <NotificationBell />
        </View>
      } />;
}
