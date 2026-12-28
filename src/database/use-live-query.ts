import { useEffect, useState } from 'react';

import type { Database, SqlParams } from './database';
import type { Query } from './query';

type State<Row> = { rows: Row[] | undefined; error: Error | undefined };

/** Runs a query and repeats it after every commit that changes one of its tables. */
export function useLiveQuery<Row>(db: Database, { sql, params, tables }: Query<Row>): State<Row> {
  const [state, setState] = useState<State<Row>>({ rows: undefined, error: undefined });
  const key = JSON.stringify([sql, params, tables]);

  useEffect(() => {
    const [text, values, watched] = JSON.parse(key) as [string, SqlParams, string[]];
    let latest = 0;
    const load = () => {
      const run = ++latest;
      db.all<Row>(text, values).then(
        (rows) => run === latest && setState({ rows, error: undefined }),
        (error: Error) => run === latest && setState((old) => ({ ...old, error }))
      );
    };
    const stop = db.subscribe(watched, load);
    load();
    return () => {
      latest = -1;
      stop();
    };
  }, [db, key]);

  return state;
}
