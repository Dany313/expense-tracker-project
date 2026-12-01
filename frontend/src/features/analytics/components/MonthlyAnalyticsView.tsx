import { useState } from 'react';
import { useSplitShared } from '../../../core/context/SplitSharedContext';
import { EmptyState } from '../../../shared/components/EmptyState';
import { Skeleton } from '../../../shared/components/Skeleton';
import { StatusBanner } from '../../../shared/components/StatusBanner';
import { resolveCategoryLabel } from '../../../shared/utils/constants';
import { formatCurrency } from '../../../shared/utils/formatters';
import { CategoryBreakdown } from '../../dashboard/components/CategoryBreakdown';
import type { CategoryMetadata } from '../../expenses/types/expense.types';
import { useMonthlyAnalytics } from '../hooks/useMonthlyAnalytics';

interface MonthlyAnalyticsViewProps {
  categories: CategoryMetadata[];
}

type ViewMode = 'months' | 'categories';

export function MonthlyAnalyticsView({ categories }: MonthlyAnalyticsViewProps) {
  const { splitShared } = useSplitShared();
  const {
    selectedCategories,
    toggleCategory,
    clearCategories,
    selectedYear,
    setSelectedYear,
    availableYears,
    monthlyRows,
    categoryTotals,
    totalPeriodAmount,
    averageMonthlyAmount,
    peakMonth,
    loading,
    error,
  } = useMonthlyAnalytics(true);
  const [mode, setMode] = useState<ViewMode>('months');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilters = selectedCategories.length + (selectedYear ? 1 : 0);
  const isLoading = loading && monthlyRows.length === 0;

  return (
    <>
      <div className="page-header-block">
        <div>
          <h1 className="page-title">Andamento</h1>
          <p className="page-description">
            {selectedYear || 'Tutti gli anni'} ·{' '}
            {selectedCategories.length === 0
              ? 'tutte le categorie'
              : selectedCategories.map((c) => resolveCategoryLabel(c, categories)).join(', ')}
            {splitShared ? ' · condivise al 50%' : ''}
          </p>
        </div>
        <button
          type="button"
          className={`btn ${activeFilters > 0 ? 'btn-primary' : 'btn-secondary'}`}
          aria-expanded={filtersOpen}
          aria-controls="trend-filters"
          onClick={() => setFiltersOpen((v) => !v)}
        >
          Filtri{activeFilters > 0 ? ` (${activeFilters})` : ''}
        </button>
      </div>

      <StatusBanner variant="error" message={error} />

      {filtersOpen && (
        <section id="trend-filters" className="surface-card" aria-label="Filtri andamento">
          {availableYears.length > 0 && (
            <div className="field-group">
              <label htmlFor="trend-year" className="field-label">
                Anno
              </label>
              <select
                id="trend-year"
                className="input-control"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
              >
                <option value="">Tutti gli anni</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field-group">
            <span className="field-label">Categorie</span>
            <div className="chip-group" role="group" aria-label="Filtro categorie">
              {categories.map((cat) => (
                <button
                  key={cat.code}
                  type="button"
                  className="filter-chip"
                  aria-pressed={selectedCategories.includes(cat.code)}
                  onClick={() => toggleCategory(cat.code)}
                >
                  {cat.displayName}
                </button>
              ))}
            </div>
          </div>

          {activeFilters > 0 && (
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  clearCategories();
                  setSelectedYear('');
                }}
              >
                Azzera filtri
              </button>
            </div>
          )}
        </section>
      )}

      <section className="stat-pair" aria-label="Indicatori del periodo">
        <article className="kpi-card">
          <span className="kpi-label">Totale</span>
          {isLoading ? <Skeleton height="2rem" /> : <p className="kpi-value">{formatCurrency(totalPeriodAmount)}</p>}
          <span className="kpi-caption">{monthlyRows.length} mesi con spese</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">Media mensile</span>
          {isLoading ? <Skeleton height="2rem" /> : <p className="kpi-value">{formatCurrency(averageMonthlyAmount)}</p>}
          <span className="kpi-caption">
            {peakMonth ? `picco: ${peakMonth.monthLabel}` : '—'}
          </span>
        </article>
      </section>

      <section className="surface-card" aria-label="Dettaglio">
        <div className="segmented" role="tablist" aria-label="Raggruppa per">
          <button type="button" role="tab" aria-selected={mode === 'months'} onClick={() => setMode('months')}>
            Per mese
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'categories'}
            onClick={() => setMode('categories')}
          >
            Per categoria
          </button>
        </div>

        {isLoading ? (
          <>
            <Skeleton height="2.75rem" />
            <Skeleton height="2.75rem" />
          </>
        ) : monthlyRows.length === 0 ? (
          <EmptyState
            icon="📅"
            title="Nessuna spesa nel periodo"
            description="Prova a cambiare anno o categorie nei filtri."
          />
        ) : mode === 'months' ? (
          <ul className="plain-list">
            {monthlyRows.map((row) => (
              <li key={row.yearMonth} className="plain-list-item month-row">
                <div className="expense-line">
                  <div className="expense-line-main">
                    <span className="expense-line-title">{row.monthLabel}</span>
                    <span className="expense-line-meta">
                      {row.expenseCount} spese · soprattutto {resolveCategoryLabel(row.topCategory, categories)}
                    </span>
                  </div>
                  <span className="expense-line-amount">{formatCurrency(row.totalAmount)}</span>
                </div>
                <div className="meter-track" aria-hidden="true">
                  <div className="meter-fill meter-neutral" style={{ width: `${row.shareOfPeakPercent}%` }} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <CategoryBreakdown
            amountByCategory={categoryTotals}
            totalAmount={totalPeriodAmount}
            categories={categories}
          />
        )}
      </section>
    </>
  );
}
