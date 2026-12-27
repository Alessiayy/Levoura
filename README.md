# Levoura — MongoDB edition

Levoura is a creator video membership application using Node.js, Express, MongoDB Atlas, Mongoose, and the existing browser frontend. PostgreSQL, Prisma, generated clients, and Docker are not required.

## Run locally

Requirements: Node.js 20+ and a MongoDB Atlas database.

1. Create a free or paid Atlas cluster, create a database user, and allow your current IP in Atlas Network Access.
2. Copy `.env.example` to `.env`.
3. Replace `MONGODB_URI` with the Atlas driver connection string and replace `SESSION_SECRET` with at least 32 random characters.
4. Run:

```bash
npm install
npm run db:seed
npm run dev
```

Open `http://localhost:4173`. Production-style startup uses `npm start`.

The idempotent seed ensures the four documented demo slugs exist and never overwrites existing records. The samples have thumbnails but no invented Streamtape IDs or fake media URLs.

Create an administrator interactively:

```bash
npm run admin:bootstrap
```

No default administrator credentials are shipped.

## MongoDB data model

Mongoose models cover users, creator profiles, categories, videos, video assets, sessions, password resets, favorites, follows, watch history, plans, subscriptions, payments, notifications, processing jobs, audit logs, webhook events, and platform settings. ObjectId references, compound unique indexes, TTL indexes, validation enums, and timestamps preserve the former relational constraints where MongoDB supports them.

Single-document changes use atomic update operators. Multi-collection cleanup is idempotent. Payment activation occurs only after a signed Razorpay webhook. MongoDB Atlas supports replica-set transactions if future workflows require strict multi-document transaction boundaries.

## Video sources

- `CLOUD_UPLOAD`: direct upload through the existing short-lived signed URL storage adapter.
- `STREAMTAPE`: canonical `streamtape.com` `/v/{id}` and `/e/{id}` links only. Levoura stores normalized metadata and renders the documented embed in a restrictive iframe.
- `EXTERNAL_URL`: HTTPS MP4/HLS links whose hostname is explicitly listed in `EXTERNAL_VIDEO_HOSTS`.

Premium entitlement is checked before Streamtape embed information is returned, but a public Streamtape URL cannot be made private by Levoura. Use private cloud storage and signed playback for genuinely protected premium media.

## Cloud storage and payments

Set `CLOUD_STORAGE_PROVIDER=s3` plus the bucket, region, credentials, and optional S3-compatible endpoint. Secrets remain server-side. Missing storage configuration returns an honest disabled state.

For Razorpay set `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Send webhooks to `/api/webhooks/razorpay`. Only verified `payment.captured` events activate subscriptions.

## Commands

```bash
npm run dev             # watched development server
npm start               # normal server
npm run db:seed         # idempotent four-demo seed
npm run admin:bootstrap # interactive administrator creation
npm test                # automated tests
npm run check           # frontend module/import check
```

Startup intentionally exits with a clear error if `MONGODB_URI` is missing or Atlas cannot be reached.
