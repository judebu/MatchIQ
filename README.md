# About the project

MatchIQ is a full stack soccer match prediction web application. Users can select a league, home team, and away team, then receive a statistical prediction of the outcome generated from historical match data. It combines Elo ratings, attack and defense strength, expected goals, Poisson score probabilities, and Monte Carlo simulation.

## Stack used

- Frontend: Next.js, TypeScript, Tailwind CSS, Recharts
- Backend: FastAPI, SQLAlchemy, PostgreSQL
- Data analysis: Pandas, Numpy, Scipy
- Deployment: Vercel, Railway, Supabase

## Production API

Vercel deploys the Next.js app from `frontend`. Set its server-side `BACKEND_API_URL` to the active FastAPI service's public HTTPS origin in Railway. Redeploy the frontend when the origin changes. Deploy Railway from `backend` and set its Supabase connection through `DATABASE_URL` and `DATABASE_SSL_MODE`.

- `GET /health` on Railway checks that FastAPI is running.
- `GET /health/db` on Railway checks database connectivity and serves as the deployment health check. A `503` means FastAPI is reachable but cannot connect to the database.
- `GET /api/backend/leagues` on Vercel checks the full request path and should return a JSON list.

If Railway itself returns `404 Application not found` on `/health`, check that the service has an active deployment and that its public domain matches `BACKEND_API_URL`.
