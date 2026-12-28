import type { Migration } from '../migrate';

import { initial } from './001-initial';
import { settings } from './002-settings';

export const USER_MIGRATIONS: readonly Migration[] = [
  { version: 1, sql: initial },
  { version: 2, sql: settings },
];
