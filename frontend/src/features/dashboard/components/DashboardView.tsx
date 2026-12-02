import { useEffect, useRef, useState } from 'react';
import { useSplitShared } from '../../../core/context/SplitSharedContext';
import { EmptyState } from '../../../shared/components/EmptyState';
import { Skeleton } from '../../../shared/components/Skeleton';
import { formatCurrency, formatDateIt, formatYearMonthIt } from '../../../shared/utils/formatters';
import { BudgetMeter } from '../../budgets/components/BudgetMeter';
import { currentYearMonth, useBudgets } from '../../budgets/hooks/useBudgets';
import { expensesApi } from '../../expenses/api/expensesApi';
import type { ExpenseResponse, ExpenseSummaryResponse } from '../../expenses/types/expense.types';

interface DashboardViewProps {
  summary: ExpenseSummaryResponse | null;
  loading: boolean;
  onNavigateCreate: () => void;
  onNavigateArchive: () => void;
  onNavigateBudgets: () => void;
}

const RECENT_COUNT = 5;

export function DashboardView({
  summary,
  loading,
  onNavigateCreate,
  onNavigateArchive,
  onNavigateBudgets,
}: DashboardViewProps) {
  const { getEffectiveAmount } = useSplitShared();
  const month = currentYearMonth();
  const { overview, reload: reloadBudgets } = useBudgets(month);
  const [recent, setRecent] = useState<ExpenseResponse[] | null>(null);
  const firstSummary = useRef(true);

  // Le ultime spese non dipendono dai filtri dell'archivio; si ricaricano a ogni nuovo riepilogo
  // (cioè dopo ogni inserimento, modifica o eliminazione).
  useEffect(() => {
    let cancelled = false;
    expensesApi
      .searchExpenses({ page: 0, size: RECENT_COUNT })
      .then((page) => !cancelled && setRecent(page.content ?? []))
      .catch(() => !cancelled && setRecent([]));
    // useBudgets carica già al mount: ricarica solo quando i dati cambiano dopo.
    if (summary && !firstSummary.current) void reloadBudgets();
    if (summary) firstSummary.current = false;
    return () => {
      cancelled = true;
    };
  }, [summary, reloadBudgets]);

  const budgets = overview?.budgets ?? [];
  const totalPercent =
    overview && overview.totalBudget > 0
      ? Math.round((overview.totalSpent / overview.totalBudget) * 100)
      : 0;

  return (
    <>
      <section className="hero-stat" aria-label="Spesa del mese">
        <span className="hero-stat-label">{formatYearMonthIt(month)}</span>
        {loading && !summary ? (
          <Skeleton height="2.75rem" width="12rem" />
        ) : (
          <p className="hero-stat-value">{formatCurrency(summary?.currentMonthTotalAmount)}</p>
        )}
        <span className="hero-stat-caption">
          spesi questo mese · media mensile {formatCurrency(summary?.averageMonthlyAmount)}
        </span>
      </section>

      <section className="surface-card" aria-labelledby="home-budget-title">
        <div className="surface-card-header">
          <h2 id="home-budget-title" className="surface-card-title">
            Budget del mese
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onNavigateBudgets}>
            {budgets.length > 0 ? 'Gestisci →' : 'Imposta →'}
          </button>
        </div>

        {!overview ? (
          <Skeleton height="3rem" />
        ) : budgets.length === 0 ? (
          <p className="page-description">
            Nessun budget impostato. Fissa un tetto mensile per le categorie che vuoi tenere sotto controllo.
          </p>
        ) : (
          <div className="stack-md">
            {budgets.length > 1 && (
              <BudgetMeter
                label="Totale"
                spent={overview.totalSpent}
                limit={overview.totalBudget}
                percent={totalPercent}
                status={totalPercent >= 100 ? 'OVER' : totalPercent >= 80 ? 'WARNING' : 'OK'}
              />
            )}
            {budgets.slice(0, 3).map((b) => (
              <BudgetMeter
                key={b.categoryCode}
                label={b.categoryDisplayName}
                spent={b.spentAmount}
                limit={b.limitAmount}
                percent={b.percentUsed}
                status={b.status}
                shared={b.shared}
                sharedTotal={b.monthlyAmount}
              />
            ))}
          </div>
        )}
      </section>

      <section className="surface-card" aria-labelledby="home-recent-title">
        <div className="surface-card-header">
          <h2 id="home-recent-title" className="surface-card-title">
            Ultime spese
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onNavigateArchive}>
            Vedi tutte →
          </button>
        </div>

        {recent === null ? (
          <>
            <Skeleton height="2.75rem" />
            <Skeleton height="2.75rem" />
          </>
        ) : recent.length === 0 ? (
          <EmptyState
            icon="💳"
            title="Ancora nessuna spesa"
            description="Registra la prima spesa a mano o fotografa uno scontrino dall'Assistente."
            action={{ label: '+ Aggiungi spesa', onClick: onNavigateCreate }}
          />
        ) : (
          <ul className="plain-list">
            {recent.map((item) => (
              <li key={item.id} className="plain-list-item expense-line">
                <div className="expense-line-main">
                  <span className="expense-line-title">{item.storeName}</span>
                  <span className="expense-line-meta">
                    {item.categoryDisplayName || item.category} · {formatDateIt(item.expenseDate)}
                    {item.shared ? ' · condivisa' : ''}
                  </span>
                </div>
                <span className="expense-line-amount">
                  {formatCurrency(getEffectiveAmount(item.amount, item.shared))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
