import { useState } from 'react';
import type {
  CategoryMetadata,
  ExpenseCategoryCode,
  ExpenseFilterParams,
} from '../types/expense.types';

interface ExpenseFiltersBarProps {
  filters: ExpenseFilterParams;
  categories: CategoryMetadata[];
  onChange: (next: ExpenseFilterParams) => void;
  onReset: () => void;
}

/** Ricerca sempre visibile; gli altri filtri si aprono solo quando servono. */
export function ExpenseFiltersBar({ filters, categories, onChange, onReset }: ExpenseFiltersBarProps) {
  const activeCount = [
    filters.category,
    filters.startDate,
    filters.endDate,
    filters.shared,
  ].filter((v) => v !== undefined && v !== '').length;
  const [open, setOpen] = useState(activeCount > 0);

  const update = (patch: Partial<ExpenseFilterParams>) => onChange({ ...filters, ...patch, page: 0 });

  return (
    <section className="filters-block" aria-label="Ricerca e filtri">
      <div className="search-row">
        <input
          type="search"
          className="input-control"
          aria-label="Cerca per negozio"
          placeholder="Cerca negozio…"
          enterKeyHint="search"
          value={filters.storeName ?? ''}
          onChange={(e) => update({ storeName: e.target.value })}
        />
        <button
          type="button"
          className={`btn ${activeCount > 0 ? 'btn-primary' : 'btn-secondary'}`}
          aria-expanded={open}
          aria-controls="archive-filters"
          onClick={() => setOpen((v) => !v)}
        >
          Filtri{activeCount > 0 ? ` (${activeCount})` : ''}
        </button>
      </div>

      {open && (
        <div id="archive-filters" className="surface-card">
          <div className="filters-grid">
            <div className="field-group">
              <label htmlFor="filter-category" className="field-label">
                Categoria
              </label>
              <select
                id="filter-category"
                className="input-control"
                value={filters.category ?? ''}
                onChange={(e) => update({ category: e.target.value as ExpenseCategoryCode | '' })}
              >
                <option value="">Tutte</option>
                {categories.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="filter-start-date" className="field-label">
                Dal
              </label>
              <input
                id="filter-start-date"
                type="date"
                className="input-control"
                value={filters.startDate ?? ''}
                onChange={(e) => update({ startDate: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="filter-end-date" className="field-label">
                Al
              </label>
              <input
                id="filter-end-date"
                type="date"
                className="input-control"
                value={filters.endDate ?? ''}
                onChange={(e) => update({ endDate: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="filter-shared" className="field-label">
                Tipo
              </label>
              <select
                id="filter-shared"
                className="input-control"
                value={filters.shared ?? ''}
                onChange={(e) => update({ shared: e.target.value || undefined })}
              >
                <option value="">Tutte</option>
                <option value="true">Solo condivise</option>
                <option value="false">Solo personali</option>
              </select>
            </div>
          </div>

          {(activeCount > 0 || filters.storeName) && (
            <div className="form-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
                Azzera filtri
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
