import { useState } from 'react';
import { View } from 'react-native';

import { CountedIcon } from '@/components/common/counted-icon';
import { logout } from '@/features/auth/session';
import { VerifyEmailCard } from '@/features/auth/verify-email-card';
import { NotificationBell } from '@/features/notifications/bell';
import { HomeScreen } from '@/features/dashboard/home-screen';
import { SettingsDrawer } from '@/features/settings/settings-drawer';
import { RestoreCard } from '@/features/sync/restore-card';
import { SyncRow } from '@/features/sync/sync-indicator';
import { useSyncStatus } from '@/features/sync/use-sync-status';
import { useDigits, useT } from '@/i18n';
import { useSession } from '@/store/session';
import { useSync } from '@/store/sync';
import { space } from '@/theme/tokens';

export default function HomeRoute() {
  const t = useT();
  const digits = useDigits();
  const [menu, setMenu] = useState(false);
  const { review } = useSyncStatus();
  const verified = useSession((s) => s.user?.emailVerified ?? true);
  const restoring = useSync((s) => s.restoring !== null);
  const notices = [restoring && <RestoreCard key="restore" />, !verified && <VerifyEmailCard key="verify" />].filter(Boolean);
  const menuLabel = review > 0 ? `${t('menu.title')}, ${digits(t('sync.reviewCount', { count: review }))}` : t('menu.title');
  return (
    <>
      <HomeScreen
        notice={notices.length > 0 ? notices : null}
        action={
          <View style={{ flexDirection: 'row', gap: space.s, paddingRight: space.xs }}>
            <NotificationBell />
            <CountedIcon icon="menu" count={review} label={menuLabel} onPress={() => setMenu(true)} />
          </View>
        }
      />
      <SettingsDrawer visible={menu} onClose={() => setMenu(false)} onLogout={logout} sync={(go) => <SyncRow onPress={() => go('/sync')} />} />
    </>
  );
}
