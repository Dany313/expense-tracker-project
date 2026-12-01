import React, { useState } from 'react';
import { useSplitShared } from '../../../core/context/SplitSharedContext';
import { EmptyState } from '../../../shared/components/EmptyState';
import { Skeleton } from '../../../shared/components/Skeleton';
import { StatusBanner } from '../../../shared/components/StatusBanner';
import { formatCurrency, formatYearMonthIt } from '../../../shared/utils/formatters';
import type { CategoryMetadata } from '../../expenses/types/expense.types';
import { currentYearMonth, shiftYearMonth, useBudgets } from '../hooks/useBudgets';
import type { BudgetStatus } from '../types/budget.types';
import { BudgetMeter } from './BudgetMeter';

interface BudgetsViewProps {
  categories: CategoryMetadata[];
}

export function BudgetsView({ categories }: BudgetsViewProps) {
  const { splitShared } = useSplitShared();
  const [month, setMonth] = useState<string>(currentYearMonth());
  const { overview, loading, saving, error, clearError, saveBudget, deleteBudget } = useBudgets(month);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const budgets = overview?.budgets ?? [];
  const usedCodes = new Set(budgets.map((b) => b.categoryCode));
  const freeCategories = categories.filter((c) => !usedCodes.has(c.code));
  const isCurrentMonth = month === currentYearMonth();
  const totalPercent =
    overview && overview.totalBudget > 0
      ? Math.round((overview.totalSpent / overview.totalBudget) * 100)
      : 0;

  return (
    <>
      <div className="page-header-block">
        <div>
          <h1 className="page-title">Budget</h1>
          <p className="page-description">
            Un tetto di spesa mensile per categoria{splitShared ? ' · spese condivise al 50%' : ''}
          </p>
        </div>
        <div className="month-switcher" role="group" aria-label="Mese">
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Mese precedente"
            onClick={() => setMonth((m) => shiftYearMonth(m, -1))}
          >
            ‹
          </button>
          <span className="month-switcher-label">{formatYearMonthIt(month)}</span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Mese successivo"
            disabled={isCurrentMonth}
            onClick={() => setMonth((m) => shiftYearMonth(m, 1))}
          >
            ›
          </button>
        </div>
      </div>

      <StatusBanner variant="error" message={error} onDismiss={clearError} />

      {loading && !overview ? (
        <section className="surface-card">
          <Skeleton height="4rem" />
          <Skeleton height="3rem" />
          <Skeleton height="3rem" />
        </section>
      ) : budgets.length === 0 ? (
        <section className="surface-card">
          <EmptyState
            icon="🎯"
            title="Nessun budget impostato"
            description="Scegli una categoria e un importo massimo al mese: vedrai quanto ti resta man mano che registri le spese."
          />
          <AddBudgetForm categories={freeCategories} saving={saving} onSave={saveBudget} />
        </section>
      ) : (
        <>
          {overview && (
            <section className="surface-card" aria-label="Totale budget del mese">
              <BudgetMeter
                label="Totale"
                spent={overview.totalSpent}
                limit={overview.totalBudget}
                percent={totalPercent}
                status={totalPercent >= 100 ? 'OVER' : totalPercent >= 80 ? 'WARNING' : 'OK'}
              />
            </section>
          )}

          <section className="surface-card" aria-labelledby="budget-list-title">
            <div className="surface-card-header">
              <h2 id="budget-list-title" className="surface-card-title">
                Per categoria
              </h2>
              {!showAddForm && freeCategories.length > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddForm(true)}>
                  + Aggiungi
                </button>
              )}
            </div>

            {showAddForm && (
              <AddBudgetForm
                categories={freeCategories}
                saving={saving}
                onSave={async (code, amount) => {
                  const ok = await saveBudget(code, amount);
                  if (ok) setShowAddForm(false);
                  return ok;
                }}
                onCancel={() => setShowAddForm(false)}
              />
            )}

            <ul className="plain-list">
              {budgets.map((budget) => (
                <li key={budget.categoryCode} className="plain-list-item">
                  {editingCode === budget.categoryCode ? (
                    <EditBudgetRow
                      budget={budget}
                      saving={saving}
                      onCancel={() => setEditingCode(null)}
                      onSave={async (amount) => {
                        if (await saveBudget(budget.categoryCode, amount)) setEditingCode(null);
                      }}
                      onDelete={async () => {
                        if (await deleteBudget(budget.categoryCode)) setEditingCode(null);
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="row-button"
                      onClick={() => setEditingCode(budget.categoryCode)}
                      title="Modifica budget"
                    >
                      <BudgetMeter
                        label={budget.categoryDisplayName}
                        spent={budget.spentAmount}
                        limit={budget.monthlyAmount}
                        percent={budget.percentUsed}
                        status={budget.status}
                      />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="field-hint">Tocca un budget per modificarlo o rimuoverlo.</p>
          </section>
        </>
      )}
    </>
  );
}

interface AddBudgetFormProps {
  categories: CategoryMetadata[];
  saving: boolean;
  onSave: (code: string, amount: number) => Promise<boolean>;
  onCancel?: () => void;
}

function AddBudgetForm({ categories, saving, onSave, onCancel }: AddBudgetFormProps) {
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('');
  const selected = code || categories[0]?.code || '';

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = Number(amount);
    if (!selected || !Number.isFinite(value) || value <= 0) return;
    if (await onSave(selected, value)) {
      setCode('');
      setAmount('');
    }
  };

  if (categories.length === 0) return null;

  return (
    <form className="inline-form" onSubmit={handleSubmit}>
      <div className="field-group">
        <label htmlFor="budget-category" className="field-label">
          Categoria
        </label>
        <select
          id="budget-category"
          className="input-control"
          value={selected}
          onChange={(e) => setCode(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c.code} value={c.code}>
              {c.displayName}
            </option>
          ))}
        </select>
      </div>
      <div className="field-group">
        <label htmlFor="budget-amount" className="field-label">
          Budget mensile (€)
        </label>
        <input
          id="budget-amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          required
          placeholder="es. 300"
          className="input-control font-mono"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Annulla
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Salvataggio...' : 'Salva budget'}
        </button>
      </div>
    </form>
  );
}

interface EditBudgetRowProps {
  budget: BudgetStatus;
  saving: boolean;
  onSave: (amount: number) => Promise<void>;
  onDelete: () => Promise<void>;
  onCancel: () => void;
}

function EditBudgetRow({ budget, saving, onSave, onDelete, onCancel }: EditBudgetRowProps) {
  const [amount, setAmount] = useState(String(budget.monthlyAmount));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const inputId = `budget-edit-${budget.categoryCode}`;

  return (
    <form
      className="inline-form"
      onSubmit={(e) => {
        e.preventDefault();
        const value = Number(amount);
        if (Number.isFinite(value) && value > 0) void onSave(value);
      }}
    >
      <div className="field-group">
        <label htmlFor={inputId} className="field-label">
          {budget.categoryDisplayName} · speso {formatCurrency(budget.spentAmount)}
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          required
          autoFocus
          className="input-control font-mono"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-danger btn-sm form-actions-start"
          disabled={saving}
          onClick={() => (confirmDelete ? void onDelete() : setConfirmDelete(true))}
        >
          {confirmDelete ? 'Conferma rimozione' : 'Rimuovi'}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
          Annulla
        </button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
          Salva
        </button>
      </div>
    </form>
  );
}
