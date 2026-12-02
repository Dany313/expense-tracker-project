-- Budget condiviso: l'importo è il totale di casa, la propria quota è la metà.
-- Migrazione solo additiva: i budget esistenti restano personali.
ALTER TABLE category_budgets
    ADD COLUMN IF NOT EXISTS is_shared BOOLEAN NOT NULL DEFAULT FALSE;
