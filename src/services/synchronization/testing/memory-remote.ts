import type { Fields } from '@/database/operation';

import { HEAD, type Remote, RemoteError } from '../remote';

/** What can go wrong with one request: nothing arrives, or it arrives and the reply is lost. */
export type Trouble = 'none' | 'before' | 'after';

/** A server in memory with the same all-or-nothing behavior as Firestore. */
export function createMemoryRemote() {
  const docs = new Map<string, Fields>();
  const watchers = new Set<() => void>();
  let queue: Promise<unknown> = Promise.resolve();
  const server = {
    docs,
    /** Asked once per request. */
    trouble: (): Trouble => 'none',
    /** Operations for which this returns true are refused, as security rules would. */
    refuse: (_path: string): boolean => false,
  };
  const request = async <T>(work: () => Promise<T>): Promise<T> => {
    const trouble = server.trouble();
    if (trouble === 'before') throw new RemoteError('retry', 'unavailable');
    const result = await work();
    if (trouble === 'after') throw new RemoteError('retry', 'reply lost');
    return result;
  };

  const remote: Remote = {
    transact: <T>(work: (tx: Parameters<Parameters<Remote['transact']>[0]>[0]) => Promise<T>) =>
      request(() => {
        const run = queue.then(async () => {
          const writes = new Map<string, Fields>();
          const result = await work({
            get: async (path) => {
              if (writes.size > 0) throw new Error('Firestore needs all reads before all writes');
              return structuredClone(docs.get(path) ?? null);
            },
            set: (path, data) => {
              if (Object.values(data).includes(undefined)) throw new Error(`undefined in ${path}`);
              writes.set(path, structuredClone(data));
            },
          });
          if ([...writes.keys()].some((path) => server.refuse(path))) throw new RemoteError('denied', 'permission-denied');
          for (const [path, data] of writes) docs.set(path, data);
          if (writes.has(HEAD)) watchers.forEach((notify) => notify());
          return result;
        });
        queue = run.catch(() => {});
        return run;
      }),
    read: (path) => request(async () => structuredClone(docs.get(path) ?? null)),
    changesAfter: (collection, seq, limit) =>
      request(async () =>
        [...docs]
          .filter(([path, d]) => path.startsWith(`${collection}/`) && (d.seq as number) > seq)
          .sort(([a, x], [b, y]) => (x.seq as number) - (y.seq as number) || (a < b ? -1 : 1))
          .slice(0, limit)
          .map(([, d]) => structuredClone(d))
      ),
    watchHead: (onChange) => {
      watchers.add(onChange);
      return () => watchers.delete(onChange);
    },
  };
  return Object.assign(server, remote);
}
