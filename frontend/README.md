# FraudGuard — Fraud Detection Frontend

A Next.js frontend for a live fraud detection API (XGBoost model served via FastAPI, deployed on AWS EC2).

## Tech stack

- Next.js 16 (App Router) + TypeScript
- Tailwind CSS v4
- lucide-react icons
- next-themes (dark mode)

## Pages

- `/` — Landing page with live API status badge
- `/predict` — Transaction fraud-check form
- `/about` — Project info and model metrics

## 1. Install

```bash
npm install
```

## 2. Configure the API URL

The API base URL is read from `NEXT_PUBLIC_API_BASE_URL`. A `.env.local` is already included pointing at the live backend:

```
NEXT_PUBLIC_API_BASE_URL=http://34.236.46.109
```

Change this if your backend URL is different.

## 3. Run locally

```bash
npm run dev
```

Visit http://localhost:3000

## 4. Deploy to Vercel (free)

**Option A — via the Vercel website (easiest):**

1. Push this folder to a new GitHub repo.
2. Go to https://vercel.com → "Add New" → "Project" → import that repo.
3. In the import screen, expand "Environment Variables" and add:
   - Name: `NEXT_PUBLIC_API_BASE_URL`
   - Value: `http://34.236.46.109`
4. Click "Deploy".

**Option B — via the Vercel CLI:**

```bash
npm install -g vercel
vercel login
vercel
```

When prompted, set the `NEXT_PUBLIC_API_BASE_URL` environment variable, or run:

```bash
vercel env add NEXT_PUBLIC_API_BASE_URL
```

Then deploy to production:

```bash
vercel --prod
```

## Note on the API being HTTP (not HTTPS)

The backend is served over plain HTTP. Once this frontend is deployed to Vercel
(HTTPS), some browsers may block "mixed content" requests from an HTTPS page to
an HTTP API. If you see requests failing only in production (not locally),
the fix is to put HTTPS in front of the backend (e.g. an AWS Application Load
Balancer with an ACM certificate, or a reverse proxy like Caddy/Nginx with
Let's Encrypt) rather than changing the frontend.
