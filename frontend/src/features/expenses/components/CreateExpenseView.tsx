import React, { useEffect, useState } from 'react';
import { useFormValidity } from '../../../shared/hooks/useFormValidity';
import { KNOWN_STORES } from '../../../shared/utils/constants';
import { todayIsoDate } from '../../../shared/utils/formatters';
import type {
  CategoryMetadata,
  ExpenseCategoryCode,
  ExpenseCreateRequest,
} from '../types/expense.types';

interface CreateExpenseViewProps {
  categories: CategoryMetadata[];
  submitting: boolean;
  onCreateExpense: (payload: ExpenseCreateRequest) => Promise<boolean>;
  onSuccessNavigateArchive: () => void;
}

export function CreateExpenseView({
  categories,
  submitting,
  onCreateExpense,
  onSuccessNavigateArchive,
}: CreateExpenseViewProps) {
  const formRef = useFormValidity<HTMLFormElement>();

  const [expenseDate, setExpenseDate] = useState<string>(todayIsoDate());
  const [storeName, setStoreName] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [subcategory, setSubcategory] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [recurring, setRecurring] = useState<boolean>(false);
  const [shared, setShared] = useState<boolean>(false);

  useEffect(() => {
    if (!category && categories.length > 0) {
      setCategory(categories[0].code);
    }
  }, [categories, category]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

    const ok = await onCreateExpense({
      expenseDate,
      storeName: storeName.trim(),
      amount: numericAmount,
      category,
      subcategory: subcategory.trim() ? subcategory.trim() : null,
      description: description.trim() ? description.trim() : null,
      recurring,
      shared,
    });

    if (ok) {
      setStoreName('');
      setAmount('');
      setSubcategory('');
      setDescription('');
      setRecurring(false);
      setShared(false);
      formRef.current?.reset();
      onSuccessNavigateArchive();
    }
  };

  return (
    <div className="narrow-page">
      <div className="page-header-block">
        <h1 className="page-title">Nuova spesa</h1>
      </div>

      <section className="surface-card" aria-label="Dati della spesa">
        <form ref={formRef} className="form-stack" onSubmit={handleSubmit}>
          <div className="form-grid-2">
            <div className="field-group">
              <label htmlFor="create-amount" className="field-label">
                Importo (€)
              </label>
              <input
                id="create-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                placeholder="0,00"
                className="input-control font-mono"
                required
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="create-date" className="field-label">
                Data
              </label>
              <input
                id="create-date"
                name="expenseDate"
                type="date"
                className="input-control"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="create-store" className="field-label">
              Negozio
            </label>
            <input
              id="create-store"
              name="storeName"
              type="text"
              list="known-stores-list"
              maxLength={150}
              placeholder="es. CONAD, ENI…"
              className="input-control"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
            />
            <datalist id="known-stores-list">
              {KNOWN_STORES.map((store) => (
                <option key={store} value={store} />
              ))}
            </datalist>
          </div>

          <div className="field-group">
            <label htmlFor="create-category" className="field-label">
              Categoria
            </label>
            <select
              id="create-category"
              name="category"
              className="input-control"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategoryCode)}
            >
              {categories.map((cat) => (
                <option key={cat.code} value={cat.code}>
                  {cat.displayName}
                </option>
              ))}
            </select>
          </div>

          <label className="checkbox-card" htmlFor="create-shared">
            <input
              id="create-shared"
              type="checkbox"
              checked={shared}
              onChange={(e) => setShared(e.target.checked)}
            />
            <span>Condivisa (conta al 50%)</span>
          </label>

          <details className="disclosure">
            <summary>Altri dettagli (facoltativi)</summary>
            <div className="form-stack">
              <div className="field-group">
                <label htmlFor="create-subcategory" className="field-label">
                  Sottocategoria
                </label>
                <input
                  id="create-subcategory"
                  name="subcategory"
                  type="text"
                  placeholder="es. Spesa settimanale"
                  className="input-control"
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label htmlFor="create-description" className="field-label">
                  Note
                </label>
                <input
                  id="create-description"
                  name="description"
                  type="text"
                  className="input-control"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <label className="checkbox-card" htmlFor="create-recurring">
                <input
                  id="create-recurring"
                  type="checkbox"
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                />
                <span>Ricorrente (es. abbonamenti, bollette)</span>
              </label>
            </div>
          </details>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onSuccessNavigateArchive}>
              Annulla
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Salvataggio…' : 'Salva spesa'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
