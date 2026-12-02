export type BudgetHealth = 'OK' | 'WARNING' | 'OVER';

export interface BudgetStatus {
  categoryCode: string;
  categoryDisplayName: string;
  /** Importo impostato: per un budget condiviso è il totale di casa. */
  monthlyAmount: number;
  shared: boolean;
  /** Limite effettivo nella vista corrente (metà del totale se condiviso e quota 50% attiva). */
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  percentUsed: number;
  status: BudgetHealth;
}

export interface BudgetOverview {
  month: string; // YYYY-MM
  totalBudget: number;
  totalSpent: number;
  totalRemaining: number;
  budgets: BudgetStatus[];
}
