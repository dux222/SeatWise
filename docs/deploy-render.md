# Deploy SeatWise to Render

Render works for a portfolio demo. The free web tier sleeps after 15 minutes without traffic, and a free PostgreSQL database expires after 30 days. Use paid backend compute and a paid database if the demo needs to stay responsive and keep its data. A static frontend can remain on Render's static-site tier.

## 1. Create PostgreSQL

Create a Render PostgreSQL database in the same region as the API. Use the paid plan for data that must remain available beyond the free database's 30-day lifetime. Copy the internal hostname, database name, username and password from the database page.

## 2. Create the API service

Create a Docker web service from this repository with `backend` as the root directory and `Dockerfile` as the Dockerfile path. Set the health check path to `/api/v1/health`.

Set these environment variables:

| Name | Value |
| --- | --- |
| `DB_HOST` | Render Postgres internal hostname |
| `DB_PORT` | `5432` |
| `DB_NAME` | Render Postgres database name |
| `DB_USERNAME` | Render Postgres username |
| `DB_PASSWORD` | Render Postgres password |
| `JWT_SECRET` | A newly generated random secret, at least 32 bytes |
| `FRONTEND_ORIGIN` | The exact Render static-site origin, added in step 4 |
| `DEMO_DATA_ENABLED` | `false` |
| `HOLD_DURATION_MINUTES` | `8` |

Render supplies `PORT`; the API reads it automatically.

Flyway runs the schema migrations at API startup. Redis is optional for correctness; PostgreSQL owns seat state. If you attach Redis, set `REDIS_HOST`, `REDIS_PORT`, and `REDIS_PASSWORD` from that service.

## 3. Create the static frontend

Create a Render Static Site from the same repository with `frontend` as its root directory. Use:

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- `VITE_API_BASE_URL`: `https://<your-api-host>/api/v1`

Vite reads `VITE_API_BASE_URL` during the build. Redeploy the static site after changing it.

## 4. Restrict API access to the frontend

Copy the static site's exact `https://...onrender.com` origin into the API's `FRONTEND_ORIGIN` variable and redeploy the API. CORS permits that one origin.

## 5. Bootstrap the first admin

For the first API deploy only, set `BOOTSTRAP_ADMIN_EMAIL` to your admin email and `BOOTSTRAP_ADMIN_PASSWORD` to a unique password with at least 12 characters. The API creates that admin if the email does not already exist. Remove both bootstrap variables after the first successful deploy; the account remains in PostgreSQL.

Do not set `DEMO_DATA_ENABLED=true` on a public service. That option seeds the documented local demo accounts with public example passwords.

## 6. Verify the live demo

1. Open the static site and confirm events load from the API.
2. Register a customer, apply for organizer access, and approve it with the bootstrapped admin.
3. Sign back in as the organizer, publish an event, then use a separate customer account to hold and book a seat.
4. Check API logs and `/api/v1/health` if the UI reports an API error.

Use a paid API instance to avoid free-tier idle sleep and cold starts. Do not run k6 load tests against the public demo; use the disposable local/test database described in [testing-and-interview-notes.md](testing-and-interview-notes.md).
