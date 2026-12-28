import { logout } from '@/features/auth/session';
import { DataScreen } from '@/features/settings/data-screen';

export default function DataRoute() {
  return <DataScreen onLogout={logout} />;
}
