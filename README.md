# Expense Tracker

Gestione delle spese personali e di casa: spese condivise al 50%, categorie, budget mensili (anche condivisi) e un server MCP per collegare assistenti AI esterni.

- **Backend**: un'unica applicazione Java 25 + Spring Boot 4.1 (`backend/`), PostgreSQL con migrazioni Flyway
- **Frontend**: React 19 + Vite 6 + TypeScript (`frontend/`)
- **Produzione**: backend su K3s (VM Oracle Cloud) aggiornato da ArgoCD, database Neon, frontend su Vercel

## Struttura

```text
expense-tracker-project/
├── backend/              # API REST, login, server MCP (porta 8080)
│   ├── pom.xml           # unico progetto Maven
│   ├── mvnw              # Maven wrapper
│   └── Dockerfile
├── frontend/             # React (Vercel in produzione, Nginx in locale)
├── k8s/                  # Manifest Kubernetes letti da ArgoCD (k8s/base)
├── scripts/              # Seed del database e setup della VM
├── docs/                 # Architettura, operazioni sulla VM, sviluppo locale
└── docker-compose.yml    # Stack locale: postgres + backend + frontend
```

## Backend (`backend/`)

Pacchetti principali in `com.daniele.expensetracker`:

| Pacchetto | Cosa fa |
| :--- | :--- |
| `auth` | Login con passphrase o Google, emissione e verifica JWT, protezione di API e MCP |
| `controller` / `service` / `repository` | Spese, categorie, budget |
| `mcp` | Strumenti MCP per assistenti AI esterni |

### Autenticazione
- `POST /api/v1/auth/login` (`{"passphrase": "..."}`) restituisce un JWT valido 30 giorni. Dopo 10 passphrase sbagliate in 15 minuti il login risponde `429` fino a fine finestra.
- `POST /api/v1/auth/google` (`{"idToken": "..."}`) è pronto lato backend ma oggi non è usato dal frontend.
- Tutte le altre API richiedono `Authorization: Bearer <JWT>`. Pubblici solo `/api/v1/auth/**` e `/actuator/health`. La documentazione Swagger è spenta di default (`API_DOCS_ENABLED=true` per accenderla, già attivo in `docker-compose.yml`).
- Il segreto di firma (`GATEWAY_JWT_SECRET`, min. 32 caratteri) non ha valori di default: senza, l'app non parte.
- Il login Google è attivo solo se è configurato `GOOGLE_OIDC_CLIENT_ID`.

### API REST (`/api/v1/expenses`)
- `POST /api/v1/expenses` — Crea una spesa
- `GET /api/v1/expenses` — Ricerca paginata e filtrata (`startDate`, `endDate`, `storeName`, `category`, `subcategory`, `shared`, …)
- `GET` / `PUT` / `PATCH` / `DELETE /api/v1/expenses/{id}` — Dettaglio, modifica, eliminazione
- `GET /api/v1/expenses/summary` — Riepilogo (totale, media mensile, per categoria e negozio)
- `GET /api/v1/expenses/budgets?month=YYYY-MM&splitShared=true|false` — Budget del mese con speso, residuo e stato (`OK`, `WARNING` ≥ 80%, `OVER` ≥ 100%)
- `PUT /api/v1/expenses/budgets/{categoryCode}` — Imposta un budget (`{"monthlyAmount": 440, "shared": true}`). Un budget **condiviso** è il totale di casa: con `splitShared=true` il limite effettivo (`limitAmount`) è la metà; i budget personali non cambiano. Le spese condivise contano al 50% nella vista quota, quelle personali sempre per intero
- `DELETE /api/v1/expenses/budgets/{categoryCode}` — Rimuove un budget
- `GET` / `POST /api/v1/expenses/categories`, `PUT` / `DELETE /api/v1/expenses/categories/{code}` — Gestione categorie (l'eliminazione restituisce `400` se la categoria è usata da spese)

### Server MCP (`/mcp`, Streamable HTTP)
Strumenti: `create_expense`, `get_expense_by_id`, `search_expenses`, `update_expense`, `delete_expense`, `get_expense_summary`, `list_expense_metadata`.

Accetta solo la chiave dedicata `MCP_ACCESS_TOKEN` (`Authorization: Bearer <chiave>`), non il JWT di login. Se la chiave non è configurata il server MCP resta chiuso. Esempio con Claude Code:

```bash
claude mcp add --transport http expense-tracker https://84-8-253-31.sslip.io/mcp --header "Authorization: Bearer <MCP_ACCESS_TOKEN>"
```

## Comandi utili

```bash
# Test del backend (Testcontainers: richiede Docker)
cd backend && ./mvnw test

# Build del frontend
npm --prefix frontend run build

# Stack completo in locale
docker compose up -d --build
```

Dettagli: [`docs/SVILUPPO_LOCALE.md`](docs/SVILUPPO_LOCALE.md) e [`docs/ARCHITETTURA_CLOUD_PRODUZIONE.md`](docs/ARCHITETTURA_CLOUD_PRODUZIONE.md).
