-- Budget mensile per categoria: un importo massimo che si ripete ogni mese.
-- Migrazione solo additiva: nessuna modifica ai dati esistenti.
CREATE TABLE IF NOT EXISTS category_budgets (
    id             UUID           PRIMARY KEY,
    category_code  VARCHAR(50)    NOT NULL UNIQUE
                   REFERENCES categories (code) ON UPDATE CASCADE ON DELETE CASCADE,
    monthly_amount NUMERIC(12, 2) NOT NULL CHECK (monthly_amount > 0),
    created_at     TIMESTAMPTZ    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMPTZ    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
