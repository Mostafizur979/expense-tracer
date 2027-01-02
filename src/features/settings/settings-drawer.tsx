import { type Href, router } from 'expo-router';
import Constants from 'expo-constants';
import { openBrowserAsync } from 'expo-web-browser';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/common/avatar';
import { Drawer } from '@/components/common/drawer';
import { Icon } from '@/components/common/icon';
import { IconButton } from '@/components/common/icon-button';
import { ListRow } from '@/components/common/list-row';
import { Text } from '@/components/common/text';
import { profileImage } from '@/database/repositories/attachments';
import { profile } from '@/database/repositories/profile';
import { useDigits, useT } from '@/i18n';
import { useSession } from '@/store/session';
import { useLive } from '@/store/use-live';
import { motion, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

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

type Props = { visible: boolean; onClose: () => void; onLogout: Leave; /** Row with the state of sync. */ sync?: (go: (href: Href) => void) => ReactNode };

/** Everything that is not a daily task: lists, settings and logging out. */
export function SettingsDrawer({ visible, onClose, onLogout, sync }: Props) {
  const t = useT();
  const digits = useDigits();
  const { colors } = useTheme();
  const leave = useLeave(onLogout);
  const email = useSession((s) => s.user?.email);
  const person = useLive(profile).rows?.[0];
  const photo = useLive(profileImage).rows?.[0];
  const privacyUrl = Constants.expoConfig?.extra?.privacyUrl as string | undefined;
  const go = (href: Href) => {
    onClose();
    router.push(href);
  };
  const logout = () => {
    onClose();
    // iOS cannot show the question while the drawer is still on screen.
    setTimeout(() => void leave(false), motion.standard);
  };
  const group = { borderTopWidth: 1, borderTopColor: colors.divider, paddingVertical: space.xs } as const;
  return (
    <Drawer
      visible={visible}
      label={t('menu.title')}
      onClose={onClose}
      header={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingLeft: space.l, paddingVertical: space.m, paddingRight: space.xs }}>
          <Avatar id={photo?.id} fileName={photo?.local_path} size={46} />
          <View style={{ flex: 1 }}>
            <Text color="onHero" weight={600} numberOfLines={1}>
              {person?.full_name || t('home.greeting')}
            </Text>
            {!!email && (
              <Text variant="caption" color="onHero" numberOfLines={1}>
                {email}
              </Text>
            )}
          </View>
          <IconButton icon="close" label={t('common.close')} color="onHero" onPress={onClose} />
        </View>
      }>
      {(tap) => (
        <>
          {sync && <View style={{ paddingVertical: space.xs }}>{sync((href) => tap(() => go(href)))}</View>}
          {GROUPS.map((links) => (
            <View key={links[0].href} style={group}>
              {links.map(({ icon, label, href }) => (
                <ListRow key={href} title={t(label)} leading={<Icon name={icon} color="primary" />} onPress={() => tap(() => go(href))} />
              ))}
            </View>
          ))}
          <View style={group}>
            {!!privacyUrl && <ListRow title={t('settings.privacy')} leading={<Icon name="lock" color="primary" />} onPress={() => tap(() => void openBrowserAsync(privacyUrl))} />}
            <ListRow title={t('author.title')} leading={<Icon name="info" color="primary" />} onPress={() => tap(() => go('/author'))} />
            <ListRow
              title={t('logout.title')}
              leading={<Icon name="logout" color="danger" />}
              onPress={() => tap(logout)}
            />
          </View>
          <Text variant="caption" color="textSecondary" align="center">
            {digits(t('settings.version', { version: Constants.expoConfig?.version ?? '' }))}
          </Text>
        </>
      )}
    </Drawer>
  );
}
