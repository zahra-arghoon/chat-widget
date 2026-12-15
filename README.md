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
npm run dev
```

Embed with a site key:

```html
<script>
  window.GoftinoConfig = { siteKey: 'YOUR_SITE_KEY', apiUrl: 'http://localhost:3000' };
</script>
```
