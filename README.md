# Dreamville

Dreamville is a small full-stack monolith for collecting big dream ideas, reviewing them, and publishing the ones you want to feature publicly.

It started life as a static React showcase with Google Forms. It now has:

- a public landing page with published dreams
- in-app dream submission
- an admin review queue for editing and publishing
- in-app feedback submission
- an admin feedback inbox
- optional Postgres persistence for live deployment on Railway

## Architecture

This project is intentionally kept as a single deployable app.

- `client/` contains the React frontend
- `server/` contains the Express backend
- `shared/` contains shared schemas, config, and seed data

One Node service serves both the frontend and backend. In development, Express mounts Vite. In production, Express serves the built frontend and the API from the same deployment.

## Current Product Flow

### Public experience

- visitors land on the homepage and see only `published` dreams
- they can submit a new dream from the header
- they can send feedback from the footer

### Admin experience

- admins log in at `/admin/login`
- submitted dreams appear in `/review`
- admins can edit, save, and publish dreams
- feedback submissions appear in the `Feedback` tab inside `/review`

## Data Model

The main tables live in `shared/schema.ts`.

- `dreams`
  - `id`
  - `title`
  - `category`
  - `content`
  - `collaborators`
  - `submitterName`
  - `submitterEmail`
  - `status`
  - `createdAt`
- `feedback_entries`
  - `id`
  - `kind`
  - `message`
  - `email`
  - `createdAt`

## Local Development

### Install

```bash
npm install
```

### Run without Postgres

If `DATABASE_URL` is not set, the app falls back to in-memory storage.

```bash
npm run dev
```

This is useful for local UI work and avoids hitting Railway from your laptop, but submitted dreams and feedback will disappear when the server restarts.

### Run with Postgres

Create a root-level `.env.local` file:

```env
DATABASE_URL=postgresql://...
SESSION_SECRET=replace-with-a-long-random-secret
ADMIN_USERNAME=your-admin-name
ADMIN_PASSWORD=your-admin-password
```

Then push the schema and start the app:

```bash
npm run db:push
npm run dev
```

If `DATABASE_URL` is present, the app uses Postgres-backed storage instead of memory.

## Environment Variables

Use `.env.local` for local development. It is already gitignored.

Relevant variables:

- `DATABASE_URL`
  - Postgres connection string
  - required for persistent storage
- `SESSION_SECRET`
  - signs the admin session cookie
- `ADMIN_USERNAME`
  - admin login username
- `ADMIN_PASSWORD`
  - admin login password

Local dev fallback:

- if `ADMIN_USERNAME` and `ADMIN_PASSWORD` are not set locally, the app falls back to:
  - username: `admin`
  - password: `dreamville-local`

That fallback is only meant for local development.

## Scripts

```bash
npm run dev      # start the full app in development
npm run build    # build client and server for production
npm run start    # run the production build
npm run check    # TypeScript typecheck
npm run db:push  # push schema changes to Postgres with Drizzle
```

## Deployment

This app is designed to deploy as a single Railway service.

### Railway app service variables

Set these on the Railway app service:

```env
DATABASE_URL=${{Postgres.DATABASE_URL}}
SESSION_SECRET=your-long-random-secret
ADMIN_USERNAME=your-admin-name
ADMIN_PASSWORD=your-admin-password
```

### Important note about branches

Railway deploys the branch connected to the service source.

- if the service points to `main`, only code on `main` goes live
- if you switch the service source to another branch, the same live URL can serve that branch's code

### Before deploying a schema change

Make sure the target database has the latest schema:

```bash
npm run db:push
```

## Review and Feedback Storage

### Dreams

- new dream submissions are created with `status: submitted`
- public homepage only shows `published`
- admins publish dreams from `/review`

### Feedback

- feedback is stored in `feedback_entries`
- admins can view it in the `Feedback` tab at `/review`
- there are currently no email notifications wired up

## Security Notes

This project uses a simple admin session system suitable for a small creator-run app.

- admin routes are protected with a server-side session
- cookies are `httpOnly`
- cookies are `secure` in production
- login attempts are basic-throttled server-side

This is intentionally lightweight. It is good enough for a small internal review workflow, but not meant to be enterprise-grade auth.

## Project Shape

If you open this repo months from now, the mental model is:

- `client/` is presentation and interaction
- `server/routes.ts` is the HTTP layer
- `server/storage.ts` and `server/db.ts` are the persistence layer
- `shared/schema.ts` is the shared contract

## Status

Phase 1 is complete:

- real API
- persistent model
- moderated submissions
- admin auth
- in-app feedback

Natural future work:

- email notifications for new feedback or submissions
- spam/rate limiting on public forms
- a separate private admin app later if needed
- richer moderation and analytics
