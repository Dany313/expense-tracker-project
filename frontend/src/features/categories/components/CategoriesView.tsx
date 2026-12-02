import React, { useState } from 'react';
import { ApiError } from '../../../core/api/httpClient';
import { EmptyState } from '../../../shared/components/EmptyState';
import { StatusBanner } from '../../../shared/components/StatusBanner';
import { expensesApi } from '../../expenses/api/expensesApi';
import type { CategoryMetadata } from '../../expenses/types/expense.types';

interface CategoriesViewProps {
  categories: CategoryMetadata[];
  onCategoriesChanged: () => Promise<void>;
}

/** "Animali & Vet." → "ANIMALI_VET": il codice tecnico nasce dal nome, l'utente non deve sceglierlo. */
export function toCategoryCode(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError || err instanceof Error ? err.message : fallback;
}

export function CategoriesView({ categories, onCategoriesChanged }: CategoriesViewProps) {
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>, done: string, fallback: string): Promise<boolean> => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await action();
      await onCategoriesChanged();
      setSuccess(done);
      return true;
    } catch (err) {
      setError(errorText(err, fallback));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const sorted = [...categories].sort((a, b) => a.displayName.localeCompare(b.displayName, 'it'));

  return (
    <>
      <div className="page-header-block">
        <div>
          <h1 className="page-title">Categorie</h1>
          <p className="page-description">{categories.length} categorie</p>
        </div>
      </div>

      <StatusBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />

      <section className="surface-card" aria-labelledby="categories-list-title">
        <div className="surface-card-header">
          <h2 id="categories-list-title" className="surface-card-title">
            Elenco
          </h2>
          {!showAddForm && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setShowAddForm(true);
                setEditingCode(null);
                setError(null);
              }}
            >
              + Nuova
            </button>
          )}
        </div>

        {showAddForm && (
          <CategoryForm
            idPrefix="category-new"
            saving={saving}
            existingCodes={new Set(categories.map((c) => c.code))}
            error={error}
            onCancel={() => {
              setShowAddForm(false);
              setError(null);
            }}
            onSave={async (displayName) => {
              const code = toCategoryCode(displayName);
              const ok = await run(
                () => expensesApi.createCategory({ code, displayName }),
                `Categoria "${displayName}" creata.`,
                'Errore nella creazione della categoria.'
              );
              if (ok) setShowAddForm(false);
            }}
          />
        )}

        {sorted.length === 0 ? (
          <EmptyState
            icon="🏷️"
            title="Nessuna categoria"
            description="Crea la prima categoria per classificare le spese."
          />
        ) : (
          <ul className="plain-list">
            {sorted.map((category) => (
              <li key={category.code} className="plain-list-item">
                {editingCode === category.code ? (
                  <CategoryForm
                    idPrefix={`category-${category.code}`}
                    category={category}
                    saving={saving}
                    error={error}
                    onCancel={() => {
                      setEditingCode(null);
                      setError(null);
                    }}
                    onSave={async (displayName) => {
                      const ok = await run(
                        () => expensesApi.updateCategory(category.code, { code: category.code, displayName }),
                        `Categoria "${displayName}" aggiornata.`,
                        'Errore nel salvataggio della categoria.'
                      );
                      if (ok) setEditingCode(null);
                    }}
                    onDelete={async () => {
                      const ok = await run(
                        () => expensesApi.deleteCategory(category.code),
                        `Categoria "${category.displayName}" eliminata.`,
                        "Errore nell'eliminazione della categoria."
                      );
                      if (ok) setEditingCode(null);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="row-button expense-line"
                    onClick={() => {
                      setEditingCode(category.code);
                      setShowAddForm(false);
                      setError(null);
                    }}
                    title="Modifica categoria"
                  >
                    <div className="expense-line-main">
                      <span className="expense-line-title">{category.displayName}</span>
                    </div>
                    <span className="font-mono text-xs text-muted">{category.code}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="field-hint">Tocca una categoria per modificarla o eliminarla.</p>
      </section>
    </>
  );
}

interface CategoryFormProps {
  idPrefix: string;
  category?: CategoryMetadata;
  existingCodes?: Set<string>;
  saving: boolean;
  /** Errore dell'ultima operazione, mostrato dentro il form aperto così resta visibile. */
  error: string | null;
  onSave: (displayName: string) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel: () => void;
}

function CategoryForm({ idPrefix, category, existingCodes, saving, error, onSave, onDelete, onCancel }: CategoryFormProps) {
  const [name, setName] = useState(category?.displayName ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const newCode = category ? null : toCategoryCode(name);
  const duplicate = Boolean(newCode && existingCodes?.has(newCode));

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || (newCode !== null && (!newCode || duplicate))) return;
    void onSave(name.trim());
  };

  return (
    <form className="inline-form" onSubmit={handleSubmit}>
      <div className="field-group">
        <label htmlFor={`${idPrefix}-name`} className="field-label">
          Nome
        </label>
        <input
          id={`${idPrefix}-name`}
          className="input-control"
          required
          maxLength={100}
          autoFocus
          placeholder="es. Animali"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {newCode && (
          <p className={`field-hint${duplicate ? ' status-over' : ''}`}>
            {duplicate ? 'Esiste già una categoria con codice ' : 'Codice: '}
            <span className="font-mono">{newCode}</span>
          </p>
        )}
      </div>
      <StatusBanner variant="error" message={error} />
      <div className="form-actions">
        {onDelete && (
          <button
            type="button"
            className="btn btn-danger btn-sm form-actions-start"
            disabled={saving}
            onClick={() => (confirmDelete ? void onDelete() : setConfirmDelete(true))}
          >
            {confirmDelete ? 'Conferma eliminazione' : 'Elimina'}
          </button>
        )}
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
          Annulla
        </button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving || duplicate}>
          {saving ? 'Salvataggio...' : 'Salva'}
        </button>
      </div>
    </form>
  );
}
