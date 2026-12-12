# VaaniBandhu Local Setup Guide

## Prerequisites

- **Node.js** `>= 24.12.0`
- **PostgreSQL / Supabase** database with migrations applied
- **Firebase** project with Email/Password authentication and a service-account credential for server-side token verification
- **Optional Provider Keys**: Groq (`GROQ_API_KEY`), Sarvam AI (`SARVAM_API_KEY`), Crustdata (`CRUSTDATA_API_KEY`), Olostep (`OLOSTEP_API_KEY`), Telegram (`TELEGRAM_BOT_TOKEN`)

## 1. Install dependencies

```powershell
npm install
```

## 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your own credentials:

```powershell
Copy-Item .env.example .env
```

## 3. Apply database migrations

```powershell
npm run db:migrate
```

## 4. Start backend and frontend

In terminal 1 (Backend API on `http://127.0.0.1:3100`):

```powershell
npm run dev:api
```

In terminal 2 (Frontend Vite dev server on `http://127.0.0.1:5173`):

```powershell
npm run dev:web
```

## 5. Run checks

```powershell
npm run typecheck
npm run build
npm run security:scan
npm run test:integration
```
