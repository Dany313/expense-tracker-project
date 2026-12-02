import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../../core/api/httpClient';
import { useSplitShared } from '../../../core/context/SplitSharedContext';
import { budgetsApi } from '../api/budgetsApi';
import type { BudgetOverview } from '../types/budget.types';

export function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError || err instanceof Error ? err.message : fallback;
}

/** Stato dei budget di un mese, ricaricato quando cambia il mese o la quota 50%. */
export function useBudgets(month: string) {
  const { splitShared } = useSplitShared();
  const [overview, setOverview] = useState<BudgetOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Solo l'ultima richiesta può aggiornare lo stato: cambiando mese velocemente una
  // risposta vecchia non deve sovrascrivere quella del mese selezionato.
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const data = await budgetsApi.getOverview(month, splitShared);
      if (requestId === latestRequest.current) setOverview(data);
    } catch (err) {
      if (requestId === latestRequest.current) setError(errorText(err, 'Impossibile caricare i budget.'));
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [month, splitShared]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const mutate = async (action: () => Promise<unknown>, fallback: string): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      await action();
      await reload();
      return true;
    } catch (err) {
      setError(errorText(err, fallback));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    overview,
    loading,
    saving,
    error,
    clearError: () => setError(null),
    reload,
    saveBudget: (code: string, amount: number, shared: boolean) =>
      mutate(() => budgetsApi.saveBudget(code, amount, shared), 'Errore nel salvataggio del budget.'),
    deleteBudget: (code: string) =>
      mutate(() => budgetsApi.deleteBudget(code), 'Errore nella rimozione del budget.'),
  };
}
