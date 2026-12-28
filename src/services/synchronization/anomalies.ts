import { query } from '@/database/query';

export type Anomaly = { kind: 'overpaid_loan' | 'negative_account'; entity_id: string; name: string; amount: number };

/**
 * States that are possible only when several devices recorded facts independently. They are shown, never
 * corrected automatically, because each record on its own is true.
 */
export const anomalies = query<Anomaly>(
  ['loans', 'contacts', 'entries', 'transactions', 'ledger_accounts'],
  `SELECT 'overpaid_loan' AS kind, l.id AS entity_id, c.full_name AS name, -l.outstanding_minor AS amount
     FROM v_loans l JOIN contacts c ON c.id = l.contact_id WHERE l.outstanding_minor < 0
   UNION ALL
   SELECT 'negative_account', a.id, a.name, b.balance_minor
     FROM ledger_accounts a JOIN v_balances b ON b.id = a.id
    WHERE a.kind = 'account' AND a.class = 'asset' AND a.overdraft_policy = 'block' AND b.balance_minor < 0`
);
