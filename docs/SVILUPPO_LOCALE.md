# Sviluppo in locale (Docker)

L'ambiente di sviluppo dedicato su Proxmox (CT 100 `expense-dev`) è stato dismesso il 1° dicembre 2026.
Oggi esistono solo due ambienti:

| Ambiente | Dove | Database | Deploy |
| :--- | :--- | :--- | :--- |
| **Locale** | Docker sul Mac (`docker-compose.yml`) | PostgreSQL 17 in container, dati usa e getta | Manuale (`docker compose up`) |
| **Produzione** | K3s su Oracle Cloud + Vercel | Neon (PostgreSQL) | Automatico a ogni push su `main` |

---

## 1. Flusso Git

- Si lavora su `main` (oppure su branch brevi creati da `main` e poi uniti).
- Ogni push su `main` che tocca il codice dei servizi:
  1. GitHub Actions compila le 4 immagini e le pubblica su GHCR;
  2. il job `update-manifests` fissa il tag `sha-<commit>` in `k8s/base/kustomization.yaml`;
  3. ArgoCD rileva il cambio ed esegue il rollout su K3s.
- Vercel pubblica il frontend a ogni push su `main`.
- Prima del push: test del backend (`./mvnw -pl services/expense-service -am test`, richiede Docker per Testcontainers) e build del frontend (`npm --prefix frontend run build`).

## 2. Avvio dello stack in locale

```bash
docker compose up -d --build
```

Servizi esposti:

| Servizio | URL |
| :--- | :--- |
| Frontend (Nginx) | http://localhost:3000 |
| API Gateway | http://localhost:8085 |
| Expense Service | http://localhost:8080 |
| RabbitMQ Management | http://localhost:15672 |
| PostgreSQL | `localhost:5432` (DB `expense_tracker`) |

Le variabili sono lette da `.env` (non versionato).

### Frontend con hot reload

Con il backend avviato in Docker:

```bash
npm --prefix frontend run dev
```

Vite (http://localhost:5173) inoltra le chiamate `/api/*` al gateway su `localhost:8085`.

### Login in locale

Per non dover inserire la passphrase in locale basta disattivare l'autenticazione del gateway nel file `.env` locale:

```
GATEWAY_AUTH_ENABLED=false
```

## 3. Problemi comuni

- **Porta già occupata** (es. `5432` usata da un altro progetto): cambiare la porta pubblicata con un file di override, ad esempio `ports: !override ["55432:5432"]`.
- **`Migration checksum mismatch`** all'avvio di `expense-service`: il volume `postgres_data` contiene uno schema creato da una versione vecchia delle migrazioni. In locale i dati sono usa e getta: ricreare il volume con `docker compose down -v` (elimina anche i dati RabbitMQ locali).
- **Dati di prova**: vedere `docs/database_seed_guide.md`.
