export const BUDGET_STEPS = [100, 80] as const;
export type BudgetStep = (typeof BUDGET_STEPS)[number];

type Use = { limit: number; spent: number };
/** Whole-number comparison, so 80% means exactly 80%. */
const reached = ({ limit, spent }: Use, step: BudgetStep) => limit > 0 && spent * 100 >= limit * step;

export const budgetStep = (use: Use): BudgetStep | null => BUDGET_STEPS.find((step) => reached(use, step)) ?? null;

/** The highest step that this change crossed. Later expenses above the same step stay quiet. */
export function crossedStep(limit: number, before: number, after: number): BudgetStep | null {
  const step = budgetStep({ limit, spent: after });
  return step && !reached({ limit, spent: before }, step) ? step : null;
}

export const percentUsed = ({ limit, spent }: Use) => (limit > 0 ? Math.floor((Math.max(0, spent) * 100) / limit) : 0);
