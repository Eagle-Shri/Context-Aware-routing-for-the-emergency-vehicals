# Context-Aware-routing-for-the-emergency-vehicals

## Deploy with Docker Compose

The Compose stack builds the backend and frontend containers and runs PostgreSQL
with a persistent data volume. Compose reads deployment settings from the root
`.env` file; keep that file private and do not commit it.

If you do not already have a root `.env`, copy `.env.example` to `.env` and set
the required database password and JWT secret. Generate a strong JWT secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The Compose backend connects to the database service using the internal hostname
`db`; `DB_HOST` in `.env` is for running the backend outside Docker. Configure
`EMAIL_USER` and `EMAIL_PASS` if account verification emails should be sent.

Start the stack from the repository root:

```powershell
docker compose up --build -d
docker compose ps
```

Open `http://localhost:8080` (or the port configured by `APP_PORT`). For a public
deployment, point a domain and HTTPS reverse proxy at this port, and allow the
port through the host firewall. View service logs with `docker compose logs -f`.