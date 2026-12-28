import type { Query } from '@/database/query';
import { useLiveQuery } from '@/database/use-live-query';

import { useDb } from './session';

/** Live rows from the signed-in user's database. */
export const useLive = <Row>(query: Query<Row>) => useLiveQuery(useDb(), query);
