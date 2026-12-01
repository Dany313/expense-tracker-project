import { formatCurrency, formatDateIt } from '../../../shared/utils/formatters';
import type { ExpenseResponse } from '../types/expense.types';

interface ExpenseItemCardProps {
  expense: ExpenseResponse;
  effectiveAmount: number;
  splitShared: boolean;
  onOpen: () => void;
}

/** Riga di una spesa: tutta toccabile, apre il dettaglio con modifica ed eliminazione. */
export function ExpenseItemCard({ expense, effectiveAmount, splitShared, onOpen }: ExpenseItemCardProps) {
  const details = [expense.subcategory, expense.description].filter(Boolean).join(' · ');
  return (
    <button
      type="button"
      className="row-button expense-line"
      onClick={onOpen}
      aria-label={`${expense.storeName}, ${formatCurrency(effectiveAmount)}: apri dettaglio`}
    >
      <div className="expense-line-main">
        <span className="expense-line-title">
          {expense.storeName}
          {expense.shared && <span className="badge badge-shared">50%</span>}
          {expense.recurring && (
            <span className="badge" title="Ricorrente">
              ricorrente
            </span>
          )}
        </span>
        <span className="expense-line-meta">
          {expense.categoryDisplayName || expense.category} · {formatDateIt(expense.expenseDate)}
          {details ? ` · ${details}` : ''}
        </span>
      </div>
      <span className="expense-line-amount">
        {formatCurrency(effectiveAmount)}
        {splitShared && expense.shared && (
          <small className="expense-line-meta">di {formatCurrency(expense.amount)}</small>
        )}
      </span>
    </button>
  );
}
