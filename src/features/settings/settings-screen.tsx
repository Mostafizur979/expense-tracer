import { router } from 'expo-router';
import Constants from 'expo-constants';
import { openBrowserAsync } from 'expo-web-browser';

import { Card } from '@/components/common/card';
import { Icon } from '@/components/common/icon';
import { ListRow } from '@/components/common/list-row';
import { Text } from '@/components/common/text';
import { Screen } from '@/components/layout/screen';
import { useDigits, useT } from '@/i18n';

import { type Leave, useLeave } from './use-leave';

const GROUPS = [
  [
    { icon: 'person', label: 'profile.title', href: '/profile' },
    { icon: 'wallet', label: 'accounts.title', href: '/account' },
    { icon: 'category', label: 'categories.title', href: '/category' },
    { icon: 'budget', label: 'budget.title', href: '/budget' },
    { icon: 'contacts', label: 'contacts.title', href: '/contact' },
    { icon: 'voucher', label: 'vouchers.title', href: '/voucher' },
  ],
  [
    { icon: 'palette', label: 'settings.appearance', href: '/settings/appearance' },
    { icon: 'tune', label: 'settings.general', href: '/settings/general' },
    { icon: 'bell', label: 'notifications.settings', href: '/settings/notifications' },
    { icon: 'shield', label: 'settings.data', href: '/settings/data' },
  ],
] as const;

export function SettingsScreen({ onLogout }: { onLogout: Leave }) {
  const t = useT();
  const digits = useDigits();
  const leave = useLeave(onLogout);
  const privacyUrl = Constants.expoConfig?.extra?.privacyUrl as string | undefined;
  return (
    <Screen title={t('tabs.settings')}>
      {GROUPS.map((links) => (
        <Card key={links[0].href}>
          {links.map(({ icon, label, href }) => (
            <ListRow key={href} title={t(label)} leading={<Icon name={icon} color="primary" />} chevron onPress={() => router.push(href)} />
          ))}
        </Card>
      ))}
      <Card>
        {!!privacyUrl && <ListRow title={t('settings.privacy')} leading={<Icon name="lock" color="primary" />} chevron onPress={() => void openBrowserAsync(privacyUrl)} />}
        <ListRow title={t('author.title')} leading={<Icon name="info" color="primary" />} chevron onPress={() => router.push('/author')} />
        <ListRow title={t('logout.title')} leading={<Icon name="logout" color="danger" />} onPress={() => leave(false)} />
      </Card>
      <Text variant="caption" color="textSecondary" align="center">
        {digits(t('settings.version', { version: Constants.expoConfig?.version ?? '' }))}
      </Text>
    </Screen>
  );
}
