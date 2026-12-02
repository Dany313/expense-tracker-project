# Architettura di Produzione

L'Expense Tracker in produzione è composto da **un solo backend** (Java 25 + Spring Boot 4.1) su un cluster K3s nella VM Oracle Cloud Always Free, un **database Neon** e un **frontend su Vercel**. Costo fisso: `0 €/mese`.

> Dal 2026-12 OCR scontrini, agente AI conversazionale, bot Telegram, API Gateway separato e RabbitMQ/CloudAMQP sono stati rimossi. Il server MCP è rimasto, integrato nel backend, per collegare assistenti AI esterni.

---

## 1. Componenti

| Componente | Dove | Ruolo |
| :--- | :--- | :--- |
| **Frontend** | Vercel (Hobby) | SPA React 19. Fa da proxy di `/api/*` verso il backend (`frontend/vercel.json`), così il browser parla sempre con un'unica origine |
| **Backend** | Pod `backend` su K3s, VM Oracle `84.8.253.31` (1 OCPU ARM, 6 GB) | API REST, login (passphrase / Google), budget e categorie, server MCP su `/mcp` |
| **Ingress HTTPS** | Traefik (integrato in K3s) + Let's Encrypt | Espone `https://84-8-253-31.sslip.io` verso `backend:8080` |
| **Database** | Neon.tech (PostgreSQL serverless, `neondb`) | Unico stato persistente. Schema gestito da Flyway (`backend/src/main/resources/db/migration`) |
| **CI e registry** | GitHub Actions + GHCR | Compila l'immagine `ghcr.io/dany313/expense-tracker` (amd64 + arm64) |
| **GitOps** | ArgoCD sulla stessa VM | Applica `k8s/base` al cluster a ogni commit |

```mermaid
flowchart LR
    U["Browser (PC / smartphone)"] -->|HTTPS| V["Vercel<br/>frontend React"]
    V -->|"/api/* (rewrite)"| T["Traefik + Let's Encrypt<br/>84-8-253-31.sslip.io"]
    AI["Assistente AI<br/>(Claude, ...)"] -->|"/mcp + chiave MCP"| T
    T --> B["Pod backend :8080<br/>API + login + MCP"]
    B -->|JDBC TLS| N[("Neon PostgreSQL")]

    subgraph VM["VM Oracle Cloud — K3s"]
        T
        B
        A["ArgoCD"]
    end

    G["GitHub (main)"] -->|"push backend/"| CI["GitHub Actions"]
    CI -->|immagine| R["GHCR"]
    CI -->|"commit newTag sha-xxxxxxx"| G
    A -->|"legge k8s/base"| G
    A -->|"rollout"| B
    R -.->|pull immagine| B
```

---

## 2. Flusso di rilascio (GitOps)

1. Push su `main` che modifica `backend/**` (o il workflow).
2. GitHub Actions (`.github/workflows/build-and-push.yml`) compila e pubblica `ghcr.io/dany313/expense-tracker` con tag `latest`, `main` e `sha-<commit>`.
3. Il job `update-manifests` scrive `newTag: sha-<commit>` in `k8s/base/kustomization.yaml` e committa con `[skip ci]`.
4. ArgoCD (Application `expense-tracker`, `prune` + `selfHeal`) vede il commit e aggiorna il Deployment: il pod viene ricreato (strategia `Recreate`, ~30 s).
5. Il frontend viene ripubblicato da Vercel a ogni push su `main`, indipendentemente dalla CI.

**Rollback**: riportare `newTag` a un tag `sha-` precedente in `k8s/base/kustomization.yaml` e fare push.

### Contenuto di `k8s/base/`
| File | Contenuto |
| :--- | :--- |
| `configmap.yaml` | Valori non sensibili (`POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`) |
| `backend.yaml` | Deployment + Service `backend` (richiede 384 Mi / limite 768 Mi di RAM) |
| `ingress.yaml` | Ingress Traefik verso `backend:8080` con certificato Let's Encrypt |
| `kustomization.yaml` | Elenco risorse e tag immagine aggiornato dalla CI |

---

## 3. Segreti

Nessun segreto è nel repository. In produzione stanno **solo** nel Secret Kubernetes `expense-tracker-secrets` (namespace `expense-tracker`), letto dal pod con `envFrom`.

| Chiave | A cosa serve |
| :--- | :--- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | Credenziali Neon |
| `DATABASE_URL` | Stringa di connessione completa, usata da `scripts/seed-database.sh` e per i backup |
| `GATEWAY_JWT_SECRET` | Firma HMAC dei JWT di login (≥ 32 caratteri, senza default: il backend non parte se manca) |
| `GATEWAY_ACCESS_PASSPHRASE` | Passphrase di login |
| `MCP_ACCESS_TOKEN` | Chiave per il server MCP (senza, `/mcp` resta chiuso) |

Su Vercel non serve nessuna variabile. Il login Google è facoltativo: si attiva impostando `GOOGLE_OIDC_CLIENT_ID` sul backend, che lo comunica al frontend tramite `/api/v1/auth/status`.

Per leggere o cambiare un valore senza stamparlo nei log, lavorare direttamente sulla VM, ad esempio:

```bash
ssh oracle-prod "sudo k3s kubectl get secret expense-tracker-secrets -n expense-tracker -o go-template='{{range \$k, \$v := .data}}{{\$k}}{{\"\\n\"}}{{end}}'"
```

---

## 4. Endpoint pubblici e protezioni

| Percorso | Accesso |
| :--- | :--- |
| `/api/v1/auth/**` | Pubblico (login e stato sessione) |
| `/actuator/health` | Pubblico (usato dalle probe) |
| `/api/**`, altri `/actuator/**` | JWT di login (o ID token Google dell'email autorizzata) |
| `/mcp` | Solo `Authorization: Bearer <MCP_ACCESS_TOKEN>` |
| `/swagger-ui`, `/api-docs` | Spenti in produzione (404) |

Il login con passphrase è limitato: dopo 10 tentativi sbagliati in 15 minuti risponde `429` fino a fine finestra (conteggio globale, perché l'IP del client dietro Vercel non è affidabile). Per disconnettere tutti i dispositivi si cambia `GATEWAY_JWT_SECRET`.

---

## 5. Neon: Scale-to-Zero

Il piano gratuito di Neon offre un numero limitato di ore di calcolo e sospende il database dopo 5 minuti senza connessioni. Il pod è acceso 24/7, quindi in `backend/src/main/resources/application.yml` il pool HikariCP è configurato per **non tenere connessioni aperte**:

- `minimum-idle: 0` e `idle-timeout: 120000`: dopo 2 minuti di inattività tutte le connessioni vengono chiuse;
- `keepalive-time: 0`: nessun ping periodico che terrebbe sveglio il database;
- `connection-timeout: 30000`: alla prima richiesta c'è tempo per il risveglio di Neon (di solito meno di un secondo).

**Non rimuovere questa configurazione**, altrimenti Neon resta sempre attivo e consuma le ore gratuite.

---

## 6. Backup e ripristino

I dati vivono solo su Neon. Prima di modifiche rischiose allo schema, fare un dump da un pod temporaneo sulla VM:

```bash
pg_dump --format=custom --no-owner "$DATABASE_URL" > backup.dump
pg_restore --no-owner --no-acl -d "<database di destinazione>" backup.dump
```

Neon offre anche il ripristino point-in-time dalla console (finestra limitata nel piano gratuito).

Operazioni sulla VM (SSH, ArgoCD, Traefik, swap, firewall): [`GUIDA_OPERAZIONI_VM_ORACLE.md`](GUIDA_OPERAZIONI_VM_ORACLE.md).
