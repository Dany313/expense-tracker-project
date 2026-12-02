import { httpRequest } from '../../../core/api/httpClient';
import type { BudgetOverview, BudgetStatus } from '../types/budget.types';

const BUDGETS_BASE = '/api/v1/expenses/budgets';

export const budgetsApi = {
  getOverview(month: string, splitShared: boolean): Promise<BudgetOverview> {
    const query = new URLSearchParams({ month });
    if (splitShared) query.set('splitShared', 'true');
    return httpRequest<BudgetOverview>(`${BUDGETS_BASE}?${query.toString()}`);
  },

  saveBudget(categoryCode: string, monthlyAmount: number, shared: boolean): Promise<BudgetStatus> {
    return httpRequest<BudgetStatus>(`${BUDGETS_BASE}/${encodeURIComponent(categoryCode)}`, {
      method: 'PUT',
      body: JSON.stringify({ monthlyAmount, shared }),
    });
  },

  deleteBudget(categoryCode: string): Promise<void> {
    return httpRequest<void>(`${BUDGETS_BASE}/${encodeURIComponent(categoryCode)}`, {
      method: 'DELETE',
    });
  },
};
