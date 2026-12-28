import type { Reader, SqlParams } from './database';

/** SQL together with the tables it reads, so a live query knows when to run again. */
export type Query<Row> = { sql: string; params: SqlParams; tables: readonly string[]; readonly row?: Row };

export const query = <Row>(tables: readonly string[], sql: string, params: SqlParams = []): Query<Row> => ({ sql, params, tables });

export const runQuery = <Row>(db: Reader, q: Query<Row>): Promise<Row[]> => db.all<Row>(q.sql, q.params);
