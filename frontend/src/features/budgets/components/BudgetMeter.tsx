import { formatCurrency } from '../../../shared/utils/formatters';
import type { BudgetHealth } from '../types/budget.types';

interface BudgetMeterProps {
  label: string;
  spent: number;
  limit: number;
  percent: number;
  status: BudgetHealth;
  /** Budget condiviso: mostra il badge e, se il limite è la propria metà, il totale di casa. */
  shared?: boolean;
  sharedTotal?: number;
}

const STATUS_TEXT: Record<BudgetHealth, string> = {
  OK: 'Nei limiti',
  WARNING: 'Quasi al limite',
  OVER: 'Superato',
};

/** Riga compatta "categoria · speso di limite" con barra colorata per stato. */
export function BudgetMeter({ label, spent, limit, percent, status, shared, sharedTotal }: BudgetMeterProps) {
  const remaining = limit - spent;
  return (
    <div className="budget-meter">
      <div className="budget-meter-head">
        <span className="budget-meter-label">
          {label}
          {shared && <span className="badge badge-shared">condiviso</span>}
        </span>
        <span className="budget-meter-amounts">
          <strong>{formatCurrency(spent)}</strong>
          <span className="text-muted"> / {formatCurrency(limit)}</span>
        </span>
      </div>
      <div
        className="meter-track"
        role="progressbar"
        aria-label={`${label}: ${percent}% del budget, ${STATUS_TEXT[status]}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(percent, 100)}
      >
        <div className={`meter-fill meter-${status.toLowerCase()}`} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <div className={`budget-meter-foot status-${status.toLowerCase()}`}>
        {remaining >= 0
          ? `Restano ${formatCurrency(remaining)}`
          : `Superato di ${formatCurrency(-remaining)}`}
        <span className="text-muted">
          {' '}
          · {percent}%
          {shared && sharedTotal !== undefined && sharedTotal !== limit
            ? ` · ${formatCurrency(sharedTotal)} in totale`
            : ''}
        </span>
      </div>
    </div>
  );
}
