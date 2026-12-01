import { useState } from 'react';
import { useSplitShared } from '../../../core/context/SplitSharedContext';
import { EmptyState } from '../../../shared/components/EmptyState';
import { Skeleton } from '../../../shared/components/Skeleton';
import type {
  CategoryMetadata,
  ExpenseCreateRequest,
  ExpenseFilterParams,
  ExpenseResponse,
} from '../types/expense.types';
import { EditExpenseModal } from './EditExpenseModal';
import { ExpenseFiltersBar } from './ExpenseFiltersBar';
import { ExpenseItemCard } from './ExpenseItemCard';

interface ExpensesArchiveViewProps {
  expenses: ExpenseResponse[];
  categories: CategoryMetadata[];
  filters: ExpenseFilterParams;
  totalElements: number;
  totalPages: number;
  loading: boolean;
  submitting: boolean;
  onChangeFilters: (next: ExpenseFilterParams) => void;
  onResetFilters: () => void;
  onReplaceExpense: (id: string, payload: ExpenseCreateRequest) => Promise<boolean>;
  onDeleteExpense: (expense: ExpenseResponse) => Promise<void>;
  onNavigateCreate: () => void;
}

export function ExpensesArchiveView({
  expenses,
  categories,
  filters,
  totalElements,
  totalPages,
  loading,
  submitting,
  onChangeFilters,
  onResetFilters,
  onReplaceExpense,
  onDeleteExpense,
  onNavigateCreate,
}: ExpensesArchiveViewProps) {
  const { splitShared, getEffectiveAmount } = useSplitShared();
  const [openExpense, setOpenExpense] = useState<ExpenseResponse | null>(null);
  const currentPage = filters.page ?? 0;

  return (
    <>
      <div className="page-header-block">
        <div>
          <h1 className="page-title">Spese</h1>
          <p className="page-description">
            {totalElements} {totalElements === 1 ? 'spesa' : 'spese'}
            {splitShared ? ' · condivise al 50%' : ''}
          </p>
        </div>
      </div>

      <ExpenseFiltersBar
        filters={filters}
        categories={categories}
        onChange={onChangeFilters}
        onReset={onResetFilters}
      />

      <section className="surface-card" aria-label="Elenco spese">
        {loading && expenses.length === 0 ? (
          <>
            <Skeleton height="3rem" />
            <Skeleton height="3rem" />
            <Skeleton height="3rem" />
          </>
        ) : expenses.length === 0 ? (
          totalElements === 0 && !filters.storeName && !filters.category && !filters.startDate && !filters.endDate && !filters.shared ? (
            <EmptyState
              icon="💳"
              title="Ancora nessuna spesa"
              description="Registra la prima spesa per iniziare."
              action={{ label: '+ Aggiungi spesa', onClick: onNavigateCreate }}
            />
          ) : (
            <EmptyState
              icon="🔍"
              title="Nessuna spesa trovata"
              description="Nessuna spesa corrisponde alla ricerca o ai filtri."
              action={{ label: 'Azzera filtri', onClick: onResetFilters }}
            />
          )
        ) : (
          <ul className="plain-list">
            {expenses.map((expense) => (
              <li key={expense.id} className="plain-list-item">
                <ExpenseItemCard
                  expense={expense}
                  effectiveAmount={getEffectiveAmount(expense.amount, expense.shared)}
                  splitShared={splitShared}
                  onOpen={() => setOpenExpense(expense)}
                />
              </li>
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="pager">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={currentPage <= 0 || loading}
              onClick={() => onChangeFilters({ ...filters, page: Math.max(0, currentPage - 1) })}
            >
              ‹ Precedenti
            </button>
            <span className="text-muted">
              {currentPage + 1} / {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={currentPage + 1 >= totalPages || loading}
              onClick={() => onChangeFilters({ ...filters, page: currentPage + 1 })}
            >
              Successive ›
            </button>
          </div>
        )}
      </section>

      <EditExpenseModal
        expense={openExpense}
        categories={categories}
        submitting={submitting}
        onClose={() => setOpenExpense(null)}
        onSave={onReplaceExpense}
        onDelete={async (expense) => {
          await onDeleteExpense(expense);
          setOpenExpense(null);
        }}
      />
    </>
  );
}
