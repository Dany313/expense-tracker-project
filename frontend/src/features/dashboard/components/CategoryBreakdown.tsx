import { resolveCategoryLabel } from '../../../shared/utils/constants';
import { computePercentage, formatCurrency } from '../../../shared/utils/formatters';
import type { CategoryMetadata } from '../../expenses/types/expense.types';

interface CategoryBreakdownProps {
  amountByCategory: Record<string, number>;
  totalAmount: number;
  categories: CategoryMetadata[];
}

export function CategoryBreakdown({ amountByCategory, totalAmount, categories }: CategoryBreakdownProps) {
  const entries = Object.entries(amountByCategory).sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) {
    return <p className="page-description">Nessuna spesa nel periodo selezionato.</p>;
  }

  return (
    <div className="stack-md">
      {entries.map(([code, amount]) => {
        const pct = computePercentage(amount, totalAmount);
        return (
          <div key={code} className="budget-meter">
            <div className="budget-meter-head">
              <span className="budget-meter-label">{resolveCategoryLabel(code, categories)}</span>
              <span className="budget-meter-amounts">
                <strong>{formatCurrency(amount)}</strong>
                <span className="text-muted"> · {pct}%</span>
              </span>
            </div>
            <div className="meter-track" aria-hidden="true">
              <div className="meter-fill meter-neutral" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
