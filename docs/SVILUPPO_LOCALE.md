# Sviluppo in locale (Docker)

Esistono solo due ambienti:

| Ambiente | Dove | Database | Deploy |
| :--- | :--- | :--- | :--- |
| **Locale** | Docker sul Mac (`docker-compose.yml`) | PostgreSQL 17 in container, dati usa e getta | Manuale (`docker compose up`) |
| **Produzione** | K3s su Oracle Cloud + Vercel | Neon (PostgreSQL) | Automatico a ogni push su `main` |

---

## 1. Flusso Git

- Si lavora su `main` (oppure su branch brevi creati da `main` e poi uniti).
- Ogni push su `main` che tocca `backend/`:
  1. GitHub Actions compila l'immagine `ghcr.io/dany313/expense-tracker` (amd64 + arm64) e la pubblica su GHCR;
  2. il job `update-manifests` fissa il tag `sha-<commit>` in `k8s/base/kustomization.yaml` (commit `[skip ci]`);
  3. ArgoCD rileva il cambio ed esegue il rollout su K3s.
- Vercel pubblica il frontend a ogni push su `main`.
- Dopo un push: `git pull` per prendere il commit del tag fatto dalla CI.
- Prima del push: `cd backend && ./mvnw test` (richiede Docker per Testcontainers) e `npm --prefix frontend run build`.

## 2. Avvio dello stack in locale

```bash
docker compose up -d --build
```

| Servizio | URL |
| :--- | :--- |
| Frontend (Nginx) | http://localhost:3000 |
| Backend (API + MCP) | http://localhost:8080 |
| Swagger UI | http://localhost:8080/swagger-ui.html |
| PostgreSQL | `localhost:5432` (DB `expense_tracker`) |

Le variabili sono lette da `.env` (non versionato). In locale `GATEWAY_JWT_SECRET` ha un valore di comodo definito in `docker-compose.yml`; in produzione sta solo nel Secret Kubernetes.

### Frontend con hot reload

```bash
npm --prefix frontend run dev
```

Vite (http://localhost:5173) inoltra tutte le chiamate `/api/*` al backend su `localhost:8080` (modificabile con `VITE_BACKEND_TARGET`).

### Login in locale

Per non inserire la passphrase in locale, nel file `.env`:

```
GATEWAY_AUTH_ENABLED=false
```

### Provare il server MCP in locale

Impostare `MCP_ACCESS_TOKEN` nel `.env` e collegare il client a `http://localhost:8080/mcp` con l'header `Authorization: Bearer <MCP_ACCESS_TOKEN>`.

## 3. Problemi comuni

- **Porta già occupata** (es. `5432` usata da un altro progetto): cambiare la porta pubblicata con un file di override, ad esempio `ports: !override ["55432:5432"]`.
- **`Migration checksum mismatch`** all'avvio del backend: il volume `postgres_data` contiene uno schema creato da una versione vecchia delle migrazioni. In locale i dati sono usa e getta: ricreare il volume con `docker compose down -v`.
- **`GATEWAY_JWT_SECRET mancante o troppo corto`**: il login è attivo e manca il segreto. Impostarlo (min. 32 caratteri) o disattivare il login in locale.
- **Dati di prova**: vedere `docs/database_seed_guide.md`. Per provare con i dati reali, ripristinare un backup di produzione in un Postgres locale con `pg_restore --no-owner --no-acl`.
