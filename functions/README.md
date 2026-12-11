# DELIVERY integration and four-digit code service

DELIVERY-side service for the buyer handover code and the read-only NOMAD →
DELIVERY integration API.

> **Not deployed.** The functions exist in code only; the DELIVERY project is
> on the Spark plan and must be upgraded to Blaze before any deployment. All
> `deliveryApi` URLs currently return 404.

## Endpoints

### `/v1` REST gateway

`deliveryApi` is a newly added HTTP gateway for the Admin and Partner clients.
It maps the versioned REST paths onto the existing `deliveries` records and the
four-digit code fields. It never writes to NOMAD.

- Admin client base URL: include `/v1`, for example
  `https://<region>-delivery-231a0.cloudfunctions.net/deliveryApi/v1`.
- Partner client base URL: use the function root, for example
  `https://<region>-delivery-231a0.cloudfunctions.net/deliveryApi` (the Partner
  client already appends `/v1/...`).
- Admin: `/v1/admin/session`, `/v1/admin/delivery-jobs`,
  `/v1/admin/delivery-jobs/{id}`, `/v1/admin/delivery-jobs/{id}/delivery-code`,
  `/v1/admin/delivery-jobs/{id}/offers`, `/v1/admin/delivery-jobs/{id}/events`.
- Partner: `/v1/auth/partner/session`, `/v1/partner/offers`,
  `/v1/partner/jobs`, `/v1/partner/jobs/{id}`, `.../status`, `.../progress`,
  `.../pickup`, `.../location`, `.../verify-code`, `.../complete`.
- Partner referral: `POST /v1/partner/referral/verify-shop` with
  `{ shopName }`. Partner Firebase ID token required. Returns
  `{ exists, shopId, shopName }`; it reads only the NOMAD `sellers`/`shops`
  collections through the read-only service account and returns 503
  `nomad_integration_unconfigured` when that credential is absent.
- Internal expiry: `POST /v1/internal/offers/expire-due` (Admin auth in this
  implementation). It clears expired `assigned` deliveries and attempts the
  nearest eligible online partner.

The gateway's completion endpoint uses the same HMAC salt/version and delivery
code fields as `partnerVerifyDeliveryCode`, so both paths remain compatible.

#### Offer window and code on acceptance

- A newly assigned offer defaults to **2 minutes** (`OFFER_DEFAULT_TTL_MINUTES
  = 2`). The 1–120 minute clamp remains, and an Admin can override it through
  `expiresInSeconds` (converted to minutes).
- When an offer is accepted and the job has no code hash, the gateway mints a
  fresh 4-digit code in the same update using `newCode`/`encryptCode`/
  `hashCode`: HMAC hash, salt, version, AES-GCM ciphertext/IV/tag, issued-at,
  24-hour expiry and zeroed attempt/lock fields. An existing admin-issued code
  is never rotated by acceptance. `POST /v1/admin/delivery-jobs/{id}/delivery-code`
  remains the explicit rotation path.
- `buyerDeliveryCode` (`op: "getCode"`) reveals the minted code to the buyer
  after its existing ownership checks.

#### Expiry sweep and nearest partner

`POST /v1/internal/offers/expire-due` reads at most 100 `assigned` deliveries,
filters `expiresAt <= now` in memory (single-field query, no composite index),
clears the previous partner and either:

1. auto-assigns the nearest eligible partner — `applicationStatus=approved`,
   `status=active`, `isOnline=true`, has `lastLocation`, has not rejected this
   job, and is not the expired partner — ranked by haversine pickup distance;
2. leaves the job `unassigned` after `OFFER_MAX_ASSIGN_ATTEMPTS` (default 3,
   clamped 1–10) auto-attempts.

Each job gets an event and a `delivery_integration_audit` row. A Cloud Scheduler
job (documented only, **not created**) should call this endpoint every minute
with an OIDC token for an admin/service identity:

```text
Schedule: * * * * *
HTTP:     POST https://<region>-delivery-231a0.cloudfunctions.net/deliveryApi/v1/internal/offers/expire-due
Auth:     Bearer OIDC token accepted by requireAdmin
```

### Integration API

All integration endpoints are **newly added** and require the bearer tokens
described below. They never write to NOMAD.

- `adminNomadOrders` — Admin only. `op: "list"` (recent eligible NOMAD orders) or
  `op: "get"` (`orderDocId`). Read-only NOMAD Firestore access.
- `adminDeliveryJobs` — Admin only. `op: "create"`, `"assign"`, `"list"`,
  `"get"`. Creates delivery jobs only in DELIVERY and stores
  `sourceDocumentId`/`nomadOrderId` plus untrusted provenance.
- `buyerDeliveryTracking` — Buyer with a NOMAD Firebase ID token. Returns only
  deliveries owned by the verified UID/phone; source-linked jobs also require
  the canonical NOMAD order document id.
- `adminSellerIdentities` — Admin only. Maps a NOMAD Firebase UID to a
  DELIVERY-owned seller identity (`seller_identities/{uid}`) for Seller tracking.
- `sellerDeliveryTracking` — Seller with a NOMAD Firebase ID token mapped to a
  DELIVERY-owned seller identity. Requires the seller app to have a NOMAD
  Firebase Auth identity; current seller OTP sessions are not Firebase ID tokens.
- `partnerDeliveryJobs` — Partner with a DELIVERY Firebase ID token. List, get,
  accept, reject, progress, pickup and location. Completion remains the
  separate `partnerVerifyDeliveryCode` endpoint.

### Four-digit code

- `buyerDeliveryCode` — called by the Buyer with a NOMAD Firebase ID token.
  - `op: "list"` returns active deliveries for the verified buyer.
  - `op: "getCode"` returns the plaintext code after ownership checks.
  - `op: "regenerate"` rotates the code (max 2 per 24h).
- `partnerVerifyDeliveryCode` — called by the Partner with a DELIVERY Firebase
  ID token. Verifies the code and transactionally marks the delivery
  `delivered`. The Partner never writes `delivered` directly.

## Required environment

The project must be on the **Blaze** plan before deployment; the current Spark
plan cannot deploy Functions. Set these in the DELIVERY project (Secret Manager
preferred):

```ini
DELIVERY_CODE_PEPPER=<at least 32 random characters>
NOMAD_PROJECT_ID=nomad-815ab
NOMAD_SERVICE_ACCOUNT_JSON=<read-only NOMAD service account JSON>
# or NOMAD_SERVICE_ACCOUNT_BASE64
DELIVERY_ADMIN_EMAILS=ops@example.com
BUYER_APP_ORIGINS=https://buyer.example.com
SELLER_APP_ORIGINS=https://seller.example.com
ADMIN_APP_ORIGINS=https://admin.example.com
PARTNER_APP_ORIGINS=https://partner.example.com
OFFER_MAX_ASSIGN_ATTEMPTS=3
```

`DELIVERY_CODE_PEPPER` is used for both HMAC verification and AES-256-GCM
encryption of the code. It must never be placed in a `VITE_*` variable.
`NOMAD_SERVICE_ACCOUNT_JSON` is a server-only, read-only credential; it must
never be exposed to any client.

The NOMAD credential is **not** created by this service. Granting it is a
separate, explicit IAM approval. The integration endpoints return
`503 nomad_integration_unconfigured` until it is configured.

Seller tracking requires a NOMAD Firebase Auth token plus a DELIVERY-owned
`seller_identities/{uid}` record (or `sellerId`/`shopId` custom claims) created
by an Admin. NOMAD seller documents are never used as identity because the
marketplace is publicly writable. The current seller apps use OTP sessions, so
those endpoints will return `401` until the seller identity bridge is
implemented. Do not substitute a client-supplied `sellerId`.

## Deployment order

**Do not run these commands in this task.** The functions are not deployed.

1. Upgrade the DELIVERY project to Blaze and confirm the billing account.
2. Set `DELIVERY_CODE_PEPPER` (secret), `DELIVERY_ADMIN_EMAILS`, all four
   `*_APP_ORIGINS` lists, `NOMAD_SERVICE_ACCOUNT_JSON` (read-only) and
   `OFFER_MAX_ASSIGN_ATTEMPTS` if a non-default value is required.
3. Deploy the functions:

```bash
firebase deploy --only functions:deliveryApi --project delivery-231a0
firebase deploy --only functions:buyerDeliveryCode,functions:partnerVerifyDeliveryCode --project delivery-231a0
```

4. Create the Cloud Scheduler job that calls
   `POST /v1/internal/offers/expire-due` every minute with an admin OIDC token
   (documented above; not created here).
5. Set the Partner `VITE_DELIVERY_API_BASE_URL` to the gateway root and the
   Buyer `VITE_DELIVERY_CODE_API_URL` to the code service.
6. Deploy the updated Partner and Buyer builds.
7. Deploy `firestore.rules` only after the updated Partner build is live; the
   rule denies direct `delivered` writes. The partner-referral field additions
   must ship in the same approved rules deployment.
8. Verify a test delivery end to end, including the 2-minute offer expiry and
   nearest-partner reassignment.

Do not deploy the rule change before the updated Partner app, or live
completion will fail closed.

## Integration API deployment (not deployed yet)

1. Create the **read-only** NOMAD service account separately and set
   `NOMAD_SERVICE_ACCOUNT_JSON` or `NOMAD_SERVICE_ACCOUNT_BASE64` in the
   DELIVERY function secrets. Do not grant write access.
2. Set `DELIVERY_ADMIN_EMAILS` or provision `deliveryAdmin` custom claims.
3. Set the CORS allow-lists for Buyer, Seller, Admin and Partner origins.
4. Deploy the integration functions.
5. Create `seller_identities/{uid}` mappings before enabling Seller tracking.
6. Wire the applications to these endpoints. Current clients still use their
   existing paths; deploying the functions alone does not switch them over.

The integration API writes only to DELIVERY collections:
`deliveries`, `partners`, `seller_identities` and
`delivery_integration_audit`. It never writes to NOMAD.

## Matching and trust

The service checks the signed-in buyer against the operator-created delivery
record:

1. `customerUid` if present; otherwise
2. the last 10 digits of `customerPhone` against the verified NOMAD phone
   claim.

If the delivery record contains `sourceDocumentId` or `nomadOrderDocId`, the
Buyer must also send the matching NOMAD Firebase document ID. Current Admin
delivery creation does not store that field, so the pilot falls back to the
verified phone/UID. Operators must enter the buyer phone on the delivery job.

This is operator-attested, not a NOMAD-verified order claim. NOMAD remains
read-only and is never queried by these functions.

## Tests

```sh
node --test code.test.js gateway-domain.test.js integration-domain.test.js
```

The rules test (`tests/firestore.rules.test.ts` in the app root) requires the
Firestore emulator and is not run by this task unless the emulator is available.
