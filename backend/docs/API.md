# Fafo DELIVERY Backend — API Contract

Backend for the delivery partner and admin applications. It is deployed only
to the DELIVERY Firebase project (`delivery-231a0`). The NOMAD project
(`nomad-815ab`) is never read or written.

> **Status:** local implementation only. Nothing here has been deployed or
> tested against live Firebase. See "Deployment checklist" in `README.md`.

## Transport

HTTPS Callable Cloud Functions (Firebase Functions v2), region configured by
`DELIVERY_FUNCTIONS_REGION` (default `asia-south1`). Clients call them with the
Firebase Functions SDK; the Firebase ID token is attached automatically.

Every domain error is an `HttpsError` with:

```json
{
  "code": "failed-precondition",
  "message": "This request expired before it could be accepted.",
  "details": { "code": "delivery/expired" }
}
```

Clients must branch on `details.code`, not on the transport message.

## Roles

| Role | Source | Capabilities |
| --- | --- | --- |
| `partner` | `partners/{uid}` with `applicationStatus: approved` and `status: active` | Read own profile and deliveries, set availability, accept/reject offers, advance status, publish location, complete with code |
| `operator` | `admin_users/{uid}` with `role: operator`, `active: true` | Create manual orders, set/reset buyer code |
| `dispatcher` | `admin_users/{uid}` with `role: dispatcher`, `active: true` | Assign/reassign single or batch, cancel |
| `admin` | `admin_users/{uid}` with `role: admin`, `active: true` | Everything |

A Firebase Auth account without one of these records is rejected. There is no
shared admin password or client-side role flag.

`admin_users/{uid}`:

```json
{
  "role": "admin",
  "active": true,
  "email": "ops@example.com",
  "createdAt": "2026-12-10T10:00:00.000Z"
}
```

Seed this document once from the Firebase console or a trusted Admin SDK
script. It is not writable by any client.

## Partner APIs

### `partnerGetProfile`

Request: `{}`

Response:

```json
{
  "profile": {
    "uid": "…",
    "partnerId": "…",
    "fullName": "Aparup Ghosh",
    "phone": "9832979005",
    "email": "…",
    "city": "Kolkata",
    "addressLine": "…",
    "pincode": "700045",
    "vehicleType": "bike",
    "applicationStatus": "approved",
    "accountStatus": "active",
    "isOnline": true,
    "availability": "Available",
    "rating": null,
    "adminPartnerId": null,
    "updatedAt": "…"
  },
  "serverTime": "…"
}
```

KYC numbers, documents and storage paths are not returned.

### `partnerSetAvailability`

Request:

```json
{
  "isOnline": true,
  "location": { "latitude": 22.57, "longitude": 88.36, "accuracy": 14 }
}
```

Response: `{ "isOnline": true, "availability": "Available", "presenceUpdatedAt": "…" }`

Availability is derived from active deliveries (`On Delivery`) and the online
flag. Location is optional.

### `partnerListDeliveries`

Request: `{}`

Response: `{ "deliveries": [ … ], "serverTime": "…" }`

Returns every delivery whose `partnerUid` is the caller. Delivery codes are
stripped; each record carries `deliveryCodeMode: "backend"` so the client knows
the code is verified server-side.

### `partnerGetDelivery`

Request: `{ "deliveryId": "DLV-1049" }`

Response: `{ "delivery": { … } }`. Only the assigned partner can read it.

### `partnerAcceptOffer`

Request: `{ "deliveryId": "DLV-1049", "requestId": "uuid" }`

Response: `{ "deliveryId": "…", "status": "accepted", "acceptedAt": "…" }`

Transactional: ownership, batching, previous status, partner rejection and the
absolute `expiresAt` deadline are re-checked. A retry after success returns
`alreadyAccepted: true`. A batch child must be accepted through
`partnerAcceptBatch`.

### `partnerRejectOffer`

Request: `{ "deliveryId": "…", "reason": "Too far away", "requestId": "uuid" }`

The document stays `assigned` with `partnerResponse` so operations can
reassign it. Response: `{ "deliveryId": "…", "rejected": true }`.

### `partnerAcceptBatch` / `partnerRejectBatch`

Request:

```json
{
  "batchId": "BATCH-204",
  "deliveryIds": ["DLV-1049", "DLV-1050"],
  "requestId": "uuid"
}
```

2–3 children, same `batchId`, unique ids, complete `batchSize`, sequence 1…n.
Acceptance is all-or-nothing in one transaction.

### `partnerAdvanceDelivery`

Request:

```json
{
  "deliveryId": "DLV-1049",
  "expectedStatus": "accepted",
  "requestId": "uuid"
}
```

Response: `{ "deliveryId": "…", "previousStatus": "accepted", "status": "pickup_arrived" }`

The server derives the next step; clients cannot skip:
`accepted → pickup_arrived → picked_up → in_transit → drop_arrived`.
Completion is a separate, code-verified call.

### `partnerCompleteDelivery`

Request:

```json
{
  "deliveryId": "DLV-1049",
  "code": "4821",
  "recipientName": "Ananya",
  "note": "Gate 2",
  "location": { "latitude": 22.57, "longitude": 88.36, "accuracy": 12 },
  "requestId": "uuid"
}
```

Response: `{ "deliveryId": "…", "status": "delivered", "verified": true, "completedAt": "…" }`

The code is compared with an HMAC stored in `delivery_secrets/{deliveryId}`.
The plaintext code is never stored on the delivery document and never returned
to any client. Failed attempts increment a server-only counter; after five the
code is locked for 15 minutes. Wrong codes return:

```json
{
  "code": "invalid-argument",
  "message": "That code does not match. Ask the buyer again and retry.",
  "details": {
    "code": "delivery/invalid-code",
    "attemptsRemaining": 4,
    "lockedUntil": null
  }
}
```

The delivery update, proof, audit row and idempotency record are written in one
transaction.

### `partnerPublishLocation`

Request:

```json
{
  "deliveryId": "DLV-1049",
  "latitude": 22.57,
  "longitude": 88.36,
  "accuracy": 14
}
```

Only the assigned partner can publish while the delivery is active.

## Admin APIs

### `adminCreateDelivery` (`admin`, `operator`)

Supports **manual, Admin-mediated order creation**. NOMAD order data is never
ingested or trusted.

Request:

```json
{
  "deliveryId": "DLV-1049",
  "category": "Grocery",
  "pickup": { "name": "…", "address": "…", "latitude": 22.57, "longitude": 88.36 },
  "destination": { "name": "…", "address": "…", "latitude": 22.58, "longitude": 88.41 },
  "distanceKm": 4.2,
  "etaMinutes": 16,
  "earnings": 90,
  "itemCount": 4,
  "paymentMode": "Prepaid",
  "customerName": "…",
  "customerPhone": "…",
  "note": "…",
  "generateBuyerCode": true,
  "expiresInMinutes": 10,
  "reference": "manual call slip 42"
}
```

Response:

```json
{
  "deliveryId": "DLV-1049",
  "status": "assigned",
  "provenance": "manual_admin",
  "independentlyVerified": false,
  "buyerCode": "4821",
  "codeIssued": true
}
```

`buyerCode` is returned **once** for operator handoff and is stored only as an
HMAC. Use `buyerCode` instead of `generateBuyerCode` when a trusted buyer
integration supplies the code. Without either, the order cannot be completed
until `adminSetBuyerCode` is called.

The stored document carries:

```json
{
  "source": "manual_admin",
  "orderSource": "manual_admin",
  "provenance": {
    "source": "manual_admin",
    "enteredBy": "adminUid",
    "enteredAt": "…",
    "independentlyVerified": false,
    "reference": "manual call slip 42"
  }
}
```

The companion apps must render this distinction. Operator-entered fields are
claims, not proof of a NOMAD order.

### `adminAssignDelivery` (`admin`, `dispatcher`)

Request:

```json
{
  "deliveryId": "DLV-1049",
  "partnerUid": "…",
  "expiresInMinutes": 10,
  "reassign": false,
  "requestId": "uuid"
}
```

Checks the partner is approved and active, refuses a conflicting assignment
unless `reassign` is explicitly true, refuses to reassign an accepted
delivery, resets the offer deadline, clears a previous rejection and writes an
audit row. Reassignment increments `assignmentAttempt`.

### `adminAssignBatch` (`admin`, `dispatcher`)

Request:

```json
{
  "batchId": "BATCH-204",
  "partnerUid": "…",
  "deliveries": [
    { "deliveryId": "DLV-1049", "batchSequence": 1 },
    { "deliveryId": "DLV-1050", "batchSequence": 2 }
  ],
  "expiresInMinutes": 10,
  "requestId": "uuid"
}
```

All children are assigned in one transaction; any conflict aborts the batch.

### `adminCancelDelivery` (`admin`, `dispatcher`)

Request: `{ "deliveryId": "…", "reason": "Customer cancelled", "requestId": "uuid" }`

### `adminSetBuyerCode` (`admin`, `operator`)

Request: `{ "deliveryId": "…", "code": "4821", "requestId": "uuid" }`

Rotates the HMAC and resets the attempt counter. Use when operations receives
a buyer code out of band. The code is never written to the delivery document.

### `adminListDeliveries` (`admin`, `operator`, `dispatcher`)

Returns the latest 100 deliveries by `updatedAt`, with codes stripped.

## Scheduled

`expireAssignedOffers` runs every minute once deployed. It clears expired
offers from the partner queue by removing `partnerUid` and recording
`offerExpiredAt` + an audit row. Acceptance independently rejects an expired
deadline, so a missed run cannot accept a stale offer.

## Idempotency

Every mutating request carries `requestId` (8–128 characters,
`A-Z a-z 0-9 : _ -`). The backend stores one record in
`delivery_idempotency/{uid}_{requestId}` inside the same transaction:

- Same action + same payload → the stored result is returned.
- Same id + different action/payload → `delivery/conflict`.
- Failed completion attempts are not cached; the attempt counter is committed
  separately, so the partner can retry with the same id.

## Error codes

| Code | Meaning |
| --- | --- |
| `auth/unauthenticated` | No Firebase user |
| `auth/forbidden` | Not an allowed admin role |
| `partner/not-approved` | Application not approved |
| `partner/suspended` | Account suspended |
| `delivery/not-found` | Unknown delivery |
| `delivery/not-assigned` | Delivery belongs to another partner |
| `delivery/expired` | Offer deadline passed |
| `delivery/unavailable` | Already accepted, cancelled or gone |
| `delivery/invalid-transition` | Skip or terminal change |
| `delivery/invalid-code` | Wrong buyer code |
| `delivery/code-locked` | Attempt limit reached |
| `delivery/no-code` | No code issued for the order |
| `delivery/invalid-batch` | Incomplete/mismatched batch |
| `delivery/conflict` | Reassignment, stale status or idempotency reuse |
| `delivery/invalid-request` | Malformed input |
| `delivery/rejected` | Offer already declined |
| `admin/not-found` | Unknown admin/partner record |
| `admin/invalid-assignment` | Partner not eligible or delivery closed |
