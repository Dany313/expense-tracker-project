export type BudgetHealth = 'OK' | 'WARNING' | 'OVER';

export interface BudgetStatus {
  categoryCode: string;
  categoryDisplayName: string;
  monthlyAmount: number;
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
