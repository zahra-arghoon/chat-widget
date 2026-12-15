# Goftino

SaaS customer support chat widget platform.

## Structure

```
goftino/
├── backend/    # NestJS API + realtime
├── dashboard/  # Operator/admin frontend
└── widget/     # Embeddable chat widget
```

## Backend

```bash
cd backend
cp .env.example .env   # set JWT_SECRET and DB_*
npm install
npm run migration:run
npm run start:dev
```

API runs on `http://localhost:3000`. Realtime namespace: `/realtime`.

## Dashboard

```bash
cd dashboard
npm install
npm run dev
```

Runs on Vite default port (usually `5173`). Set `VITE_API_URL` if the API is not on localhost:3000.

## Widget

```bash
cd widget
npm install
npm run dev            # demo host page ("Café-Ketab") on the Vite port
npm run build:embed    # single-file bundle: dist-embed/goftino-widget.js
npm run serve:embed    # serves that bundle on http://localhost:4174
```

The dashboard's «ظاهر ویجت» page shows the exact install snippet for each site.
Set `VITE_WIDGET_URL` in the dashboard if the bundle is hosted elsewhere.

Embed with a site key:

```html
<script>
  window.GoftinoConfig = { siteKey: 'YOUR_SITE_KEY', apiUrl: 'http://localhost:3000' };
</script>
```

## Local development database

Any PostgreSQL works. A throwaway one with Docker:

```bash
docker run -d --name goftino-pg -e POSTGRES_PASSWORD=goftino-dev -e POSTGRES_DB=goftinoDb -p 5433:5432 postgres:16-alpine
```

Then set `DB_PORT=5433` and `DB_PASSWORD=goftino-dev` in `backend/.env`.
Local demo account used during development: `demo@goftino.test` / `Demo12345!`
(create it from the dashboard's sign-up screen on a fresh database).

## Design

UI language is Persian (RTL). The shared design tokens and UX rules for the
dashboard and widget live in [DESIGN.md](DESIGN.md).
