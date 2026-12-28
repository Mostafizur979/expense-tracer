import { logout } from '@/features/auth/session';
import { SettingsScreen } from '@/features/settings/settings-screen';

export default function SettingsRoute() {
  return <SettingsScreen onLogout={logout} />;
}
