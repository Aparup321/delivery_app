# Fafo DELIVERY Backend

Server-side APIs for the delivery partner and admin applications, pinned to
the DELIVERY Firebase project (`delivery-231a0`).

> **Local implementation only.** Nothing in this folder has been deployed or
> tested against live Firebase. The existing partner app still defaults to its
> direct Firestore path; the backend is enabled with
> `VITE_DELIVERY_API_MODE=backend`.

## Why this exists

The previous flow wrote delivery state from the partner browser. A four-digit
code stored on a readable document is not a secret, so a partner could complete
a delivery without the buyer. This backend moves all protected state changes
server-side and keeps the code out of every client-readable document.

## Project guard

`src/config.ts` refuses to start when:

- `DELIVERY_PROJECT_ID` is not `delivery-231a0`;
- the ambient Google Cloud project is `nomad-815ab`.

The Admin SDK is initialized with an explicit `projectId`, so an environment
mistake fails closed instead of touching NOMAD. No NOMAD credentials, APIs or
collections are referenced anywhere in this folder.

## Layout

```
backend/
├── src/
│   ├── index.ts              # Callable + scheduled function exports
│   ├── config.ts             # Project guard, env, collection names
│   ├── errors.ts             # One HttpsError shape for every API
│   ├── domain/delivery.ts    # Pure rules: status, codes, orders, batches
│   └── services/
│       ├── auth.ts           # Partner and admin role checks
│       ├── firestore.ts      # Admin SDK, pinned to DELIVERY
│       ├── audit.ts          # Immutable audit append
│       ├── idempotency.ts    # Transactional request ids
│       ├── partner.ts        # Profile + availability
│       ├── operations.ts     # Offers, progress, completion, location
│       ├── admin.ts          # Manual creation, assignment, cancellation
│       └── expiry.ts         # Scheduled offer expiry
├── tests/domain.test.ts      # Business-rule tests (no credentials)
├── docs/API.md               # Admin + partner contract
└── firestore.rules           # Draft DELIVERY rules (not deployed)
```

## Setup

```bash
cd backend
cp .env.example .env          # local only, never commit
npm install
npm run typecheck
npm test
```

Environment variables:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DELIVERY_PROJECT_ID` | yes (defaults to `delivery-231a0`) | Must match exactly |
| `DELIVERY_CODE_PEPPER` | yes | Server-only HMAC secret, 16+ chars |
| `DELIVERY_FUNCTIONS_REGION` | no | Default `asia-south1` |
| `ALLOW_DEMO_DELIVERY_CODE` | no | Development only; default `false` |
| `DEMO_DELIVERY_CODE` | no | Four digits; used only with the flag |
| `ENFORCE_APP_CHECK` | no | Default `false`; enable after registering clients |

Generate a pepper with `openssl rand -hex 32`. Store production values in the
deployment secret manager, never in Git or a `VITE_*` variable.

## Authentication and roles

- Firebase Auth ID token on every callable.
- Partner: `partners/{uid}` with `applicationStatus: approved` and
  `status: active`.
- Admin: `admin_users/{uid}` with `role` (`admin`, `operator`, `dispatcher`)
  and `active: true`.

The first admin document must be created from the Firebase console or an
Admin SDK script. No client can write `admin_users`.

## DELIVERY collections

| Collection | Purpose | Client access |
| --- | --- | --- |
| `deliveries/{deliveryId}` | Shared delivery/offer document, compatible field names with `delivery_admin` and the partner app | Partner reads own; admin reads all; **no partner writes** in the draft rules |
| `delivery_secrets/{deliveryId}` | HMAC of the four-digit code, attempt count and lock deadline | None (Admin SDK only) |
| `delivery_audit/{eventId}` | Append-only action history | Admin read only |
| `delivery_idempotency/{uid}_{requestId}` | Cached result per mutating request | None |
| `admin_users/{uid}` | Admin role allow-list | Admin reads own/admin; no client writes |
| `partners/{uid}` | Existing partner profile, presence and KYC status | Existing rules unchanged |
| `partner_documents`, `vehicles`, `training_progress` | Existing onboarding records | Existing rules unchanged |

### Delivery document compatibility

Field names match what `delivery_admin` publishes and what
`delivery-app` already reads: `deliveryId`, `displayId`, `partnerUid`,
`partnerName`, `vehicleType`, `category`, `status`, `adminStatus`, `pickup`,
`destination`, `distanceKm`, `etaMinutes`, `earnings`, `itemCount`,
`paymentMode`, `customerName`, `customerPhone`, `customerPhoneMasked`,
`customerUid`, `orderValue`, `collectAmount`, `note`, `expiresAt`,
`requestedAt`, `acceptedAt`, `completedAt`, `cancellationReason`, `proof`,
`events`, `currentLocation`, batch fields and timestamps.

New documents add:

- `source` / `orderSource`: `manual_admin` for manually entered orders;
- `provenance`: who entered the order, when, reference, and
  `independentlyVerified: false`;
- `assignmentId`, `assignmentAttempt`, `assignedAt`, `assignedBy`;
- `offerExpiredAt`, `unassigned` for the expiry workflow;
- `deliveryCodeMode: 'backend'` in API views (not stored on the document).

Legacy `dropOtp` / `buyerOtp` fields are **not** written by this backend. If a
legacy document already carries one, completion lazily migrates it to a
`delivery_secrets` HMAC and then verifies server-side. The code is stripped
from every partner API response.

## Manual order creation

Only `adminCreateDelivery` creates jobs (Admin/operator role). Operator-entered
fields are stored with `provenance.independentlyVerified: false`. The backend
does not ingest NOMAD orders and does not trust mutable NOMAD fields.

The buyer code can be:

1. supplied by a trusted integration (`buyerCode`), or
2. generated once by the backend and returned for operator handoff, or
3. set later with `adminSetBuyerCode`.

In all three cases only the HMAC is stored.

## Security controls

- Partner AND admin checks on every callable; no client-supplied role is used.
- Transactional ownership, status and deadline re-checks.
- Server-time expiry; acceptance rejects stale offers even if the scheduled
  cleanup has not run.
- HMAC code storage with a server-only pepper; 5 attempts then a 15-minute
  lock; lock state is server-only.
- Atomic completion: delivery update, proof, audit and idempotency in one
  transaction.
- Idempotency records reject id reuse with a different action/payload.
- Audit rows contain action, actor, request id and non-secret facts only.
- Input length/range validation; no HTML or arbitrary object writes.
- App Check optional and off by default until clients register.

### Remaining limitations

- No live deployment or emulator run yet; tests cover pure domain rules only.
- Rate limiting is per-delivery code attempts; there is no global per-UID
  callable quota beyond Firebase/App Check.
- Admin console still uses its REST write-through; migrating it to the
  callable API is required before the draft rules can be deployed.
- Scheduled expiry only runs after deployment.
- Idempotency records are not automatically deleted; add a TTL policy on
  `createdAt` or a cleanup job before production.
- The partner app's profile/offer reads still use Firestore subscriptions;
  write operations and presence use the API when
  `VITE_DELIVERY_API_MODE=backend`.

## Deployment checklist (not performed)

1. Deploy only against `delivery-231a0`; confirm the project in the CLI prompt.
2. Set `DELIVERY_CODE_PEPPER` as a Functions secret.
3. Deploy functions in `asia-south1`.
4. Create `admin_users/{uid}` documents for operators/dispatchers.
5. Deploy the deliveries index (`status`, `expiresAt`) and the scheduled
   function.
6. Migrate the Admin console write-through to the callable API.
7. Merge `backend/firestore.rules` into the deployed rules, then deploy rules.
8. Set `VITE_DELIVERY_API_MODE=backend` in the partner build.
9. Enable App Check and set `ENFORCE_APP_CHECK=true`.
10. Run a staging end-to-end test: create → assign → accept → progress →
    wrong code → lock → correct code → audit + idempotent retry.
