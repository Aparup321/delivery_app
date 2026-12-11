/**
 * DELIVERY-side four-digit delivery code service.
 *
 * This is the only service allowed to issue or verify a buyer delivery code.
 * It writes only to the DELIVERY Firestore project (delivery-231a0). It never
 * reads or writes NOMAD data. A NOMAD Firebase ID token is accepted only as an
 * identity factor for the signed-in buyer; delivery-job ownership is checked
 * against the operator-created delivery record (customerUid / customerPhone).
 *
 * Required environment:
 *   DELIVERY_CODE_PEPPER  - at least 32 random characters; HMAC + AES key material
 *   NOMAD_PROJECT_ID      - defaults to nomad-815ab
 */

import { onRequest } from 'firebase-functions/v2/https'
import { initializeApp, getApps } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import {
  buyerOwns,
  codeConfig as deriveCodeConfig,
  decryptCode,
  encryptCode,
  hashCode,
  newCode,
  normalizePhone,
  phoneCandidates,
  safeEqualHex,
} from './code.js'

const REGION = 'asia-south1'
const NOMAD_PROJECT_ID = String(process.env.NOMAD_PROJECT_ID || 'nomad-815ab').trim()

const CODE_TTL_MS = 24 * 60 * 60 * 1000
const MAX_ATTEMPTS = 5
const LOCK_MS = 15 * 60 * 1000
const FETCH_LIMIT = 10
const FETCH_WINDOW_MS = 60 * 60 * 1000
const REGEN_LIMIT = 2
const REGEN_WINDOW_MS = 24 * 60 * 60 * 1000

const ACTIVE_STATUSES = new Set([
  'assigned',
  'accepted',
  'pickup_arrived',
  'picked_up',
  'in_transit',
  'drop_arrived',
])

if (!getApps().length) initializeApp()
const db = getFirestore()

/** A separate Admin app is used only to verify NOMAD-issued ID tokens. */
const nomadApp =
  getApps().find((app) => app.name === 'nomad-buyer-auth') ||
  initializeApp({ projectId: NOMAD_PROJECT_ID }, 'nomad-buyer-auth')

function json(res, status, body) {
  res.status(status).set('Cache-Control', 'no-store').json(body)
}

function fail(res, status, code, message) {
  json(res, status, { ok: false, error: { code, message } })
}

function bodyOf(req) {
  return typeof req.body === 'object' && req.body ? req.body : {}
}

function bearerToken(req) {
  const raw = String(req.get('authorization') || '').trim()
  const match = raw.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : ''
}

function codeConfig() {
  return deriveCodeConfig(process.env.DELIVERY_CODE_PEPPER)
}

function corsConfig(kind) {
  const raw =
    kind === 'buyer'
      ? process.env.BUYER_APP_ORIGINS
      : process.env.PARTNER_APP_ORIGINS
  const origins = String(raw || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  return origins.length ? origins : true
}

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase()
}

function summary(id, data) {
  return {
    deliveryId: id,
    displayId: String(data.displayId || data.deliveryId || id),
    status: normalizeStatus(data.status),
    adminStatus: String(data.adminStatus || ''),
    pickupName: String(data?.pickup?.name || ''),
    etaMinutes: Number(data.etaMinutes) || 0,
    updatedAt: String(data.updatedAt || ''),
  }
}

/**
 * A delivery belongs to the signed-in buyer when the delivery record matches
 * the verified identity. The policy lives in code.js so it can be unit-tested.
 */
async function verifyNomadToken(req) {
  const token = bearerToken(req)
  if (!token) return null
  try {
    const decoded = await getAuth(nomadApp).verifyIdToken(token)
    if (String(decoded.aud || '') !== NOMAD_PROJECT_ID) return null
    return decoded
  } catch {
    return null
  }
}

async function verifyDeliveryToken(req) {
  const token = bearerToken(req)
  if (!token) return null
  try {
    return await getAuth().verifyIdToken(token)
  } catch {
    return null
  }
}

function statusAllowsCode(status) {
  return status !== 'delivered' && status !== 'cancelled' && ACTIVE_STATUSES.has(status)
}

async function listBuyerDeliveries(uid, phone, orderDocId) {
  const results = new Map()

  for (const candidate of phoneCandidates(phone)) {
    const snap = await db
      .collection('deliveries')
      .where('customerPhone', '==', candidate)
      .limit(20)
      .get()
    snap.docs.forEach((docSnap) => results.set(docSnap.id, docSnap.data()))
  }

  if (uid) {
    const snap = await db
      .collection('deliveries')
      .where('customerUid', '==', uid)
      .limit(20)
      .get()
    snap.docs.forEach((docSnap) => results.set(docSnap.id, docSnap.data()))
  }

  return [...results.entries()]
    .map(([id, data]) => ({ id, data }))
    .filter(({ data }) => buyerOwns(data, uid, phone, orderDocId))
    .filter(({ data }) => Boolean(String(data.partnerUid || '').trim()))
    .filter(({ data }) => {
      const response = data.partnerResponse
      return !(
        response &&
        typeof response === 'object' &&
        String(response.decision || '') === 'rejected'
      )
    })
    .filter(({ data }) => statusAllowsCode(normalizeStatus(data.status)))
    .sort((a, b) =>
      String(b.data.updatedAt || b.data.createdAt || '').localeCompare(
        String(a.data.updatedAt || a.data.createdAt || ''),
      ),
    )
    .slice(0, 10)
    .map(({ id, data }) => summary(id, data))
}

export const buyerDeliveryCode = onRequest(
  { region: REGION, cors: corsConfig('buyer'), timeoutSeconds: 30 },
  async (req, res) => {
    if (req.method === 'OPTIONS') return res.status(204).send('')
    if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required')

    const decoded = await verifyNomadToken(req)
    if (!decoded) return fail(res, 401, 'invalid_session', 'Sign in again to view delivery details.')

    const uid = String(decoded.uid || '')
    const phone = normalizePhone(decoded.phone_number)
    const body = bodyOf(req)
    const op = String(body.op || 'list').trim()
    const deliveryId = String(body.deliveryId || '').trim()
    const orderDocId = String(body.orderDocId || '').trim()

    if (op === 'list') {
      const deliveries = await listBuyerDeliveries(uid, phone, orderDocId)
      return json(res, 200, { ok: true, deliveries })
    }

    if (op !== 'getCode' && op !== 'regenerate') {
      return fail(res, 400, 'invalid_operation', 'Unsupported operation.')
    }

    if (!phone && !deliveryId) {
      return fail(
        res,
        403,
        'phone_required',
        'Sign in with the phone number used for this order to view its delivery code.',
      )
    }

    const config = codeConfig()
    if (!config) {
      return fail(res, 503, 'code_service_unconfigured', 'Delivery code service is not configured.')
    }

    // If the buyer has exactly one active delivery, the app may omit the id.
    let targetId = deliveryId
    if (!targetId) {
      const deliveries = await listBuyerDeliveries(uid, phone, orderDocId)
      if (deliveries.length === 1) targetId = deliveries[0].deliveryId
      else if (deliveries.length > 1) {
        return fail(res, 400, 'delivery_id_required', 'Choose the delivery first.')
      }
    }
    if (!targetId) return fail(res, 404, 'delivery_not_found', 'No active delivery found.')

    try {
      const result = await db.runTransaction(async (tx) => {
        const ref = db.collection('deliveries').doc(targetId)
        const snap = await tx.get(ref)
        if (!snap.exists) {
          throw Object.assign(new Error('No active delivery found.'), {
            status: 404,
            code: 'delivery_not_found',
          })
        }
        const data = snap.data() || {}
        if (!buyerOwns(data, uid, phone, orderDocId)) {
          throw Object.assign(new Error('This delivery does not belong to this account.'), {
            status: 403,
            code: 'not_owner',
          })
        }

        const status = normalizeStatus(data.status)
        if (!statusAllowsCode(status)) {
          throw Object.assign(new Error('This delivery is not available for a code.'), {
            status: 409,
            code: 'code_not_available',
          })
        }
        if (!String(data.partnerUid || '').trim()) {
          throw Object.assign(new Error('A partner has not been assigned yet.'), {
            status: 409,
            code: 'code_not_available',
          })
        }
        if (
          data.partnerResponse &&
          typeof data.partnerResponse === 'object' &&
          String(data.partnerResponse.decision || '') === 'rejected'
        ) {
          throw Object.assign(new Error('A partner has not been assigned yet.'), {
            status: 409,
            code: 'code_not_available',
          })
        }

        const now = Date.now()
        let windowStart = Number(data.codeFetchWindowStartMs) || 0
        let fetchCount = Number(data.codeFetchCount) || 0
        if (!windowStart || now - windowStart > FETCH_WINDOW_MS) {
          windowStart = now
          fetchCount = 0
        }
        if (fetchCount >= FETCH_LIMIT) {
          throw Object.assign(new Error('Too many code requests. Try again later.'), {
            status: 429,
            code: 'code_rate_limited',
          })
        }

        let regenStart = Number(data.codeRegenWindowStartMs) || 0
        let regenCount = Number(data.codeRegenCount) || 0
        if (!regenStart || now - regenStart > REGEN_WINDOW_MS) {
          regenStart = now
          regenCount = 0
        }

        const existingHash = String(data.deliveryCodeHash || '')
        const expiresAt = Number(data.deliveryCodeExpiresAt) || 0
        const canRevealExisting =
          op === 'getCode' &&
          existingHash &&
          expiresAt > now &&
          !data.deliveryCodeConsumedAt

        if (canRevealExisting) {
          const existingCode = decryptCode(config.key, targetId, data)
          if (existingCode) {
            tx.update(ref, {
              codeFetchWindowStartMs: windowStart,
              codeFetchCount: fetchCount + 1,
            })
            return {
              code: existingCode,
              expiresAt: new Date(expiresAt).toISOString(),
              version: Number(data.deliveryCodeVersion) || 1,
              delivery: summary(targetId, data),
            }
          }
        }

        if (op === 'regenerate' && regenCount >= REGEN_LIMIT) {
          throw Object.assign(new Error('This code was regenerated too many times today.'), {
            status: 429,
            code: 'code_regenerate_limited',
          })
        }

        const code = newCode()
        const salt = crypto.randomBytes(16).toString('hex')
        const version = (Number(data.deliveryCodeVersion) || 0) + 1
        const encrypted = encryptCode(config.key, targetId, code, version)
        const hash = hashCode(config.pepper, targetId, code, salt, version)
        const codeExpiresAt = now + CODE_TTL_MS

        tx.update(ref, {
          deliveryCodeHash: hash,
          deliveryCodeSalt: salt,
          deliveryCodeVersion: version,
          deliveryCodeIssuedAt: now,
          deliveryCodeExpiresAt: codeExpiresAt,
          deliveryCodeAttemptCount: 0,
          deliveryCodeLockedUntilMs: 0,
          deliveryCodeConsumedAt: null,
          deliveryCodeCiphertext: encrypted.ciphertext,
          deliveryCodeIv: encrypted.iv,
          deliveryCodeTag: encrypted.tag,
          codeFetchWindowStartMs: windowStart,
          codeFetchCount: fetchCount + 1,
          ...(op === 'regenerate'
            ? {
                codeRegenWindowStartMs: regenStart,
                codeRegenCount: regenCount + 1,
              }
            : {}),
        })

        return {
          code,
          expiresAt: new Date(codeExpiresAt).toISOString(),
          version,
          delivery: summary(targetId, data),
        }
      })

      return json(res, 200, { ok: true, ...result })
    } catch (error) {
      const status = Number(error?.status) || 500
      const code = String(error?.code || 'code_service_error')
      return fail(res, status, code, String(error?.message || 'Could not prepare the delivery code.'))
    }
  },
)

export const partnerVerifyDeliveryCode = onRequest(
  { region: REGION, cors: corsConfig('partner'), timeoutSeconds: 30 },
  async (req, res) => {
    if (req.method === 'OPTIONS') return res.status(204).send('')
    if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required')

    const decoded = await verifyDeliveryToken(req)
    if (!decoded) return fail(res, 401, 'invalid_session', 'Sign in again to verify the delivery.')

    const uid = String(decoded.uid || '')
    const body = bodyOf(req)
    const deliveryId = String(body.deliveryId || '').trim()
    const entered = String(body.code || '').replace(/\D/g, '')
    const recipientName = String(body.recipientName || '').trim().slice(0, 80)
    const note = String(body.note || '').trim().slice(0, 280)
    const location = body.location && typeof body.location === 'object' ? body.location : null

    if (!deliveryId) return fail(res, 400, 'delivery_id_required', 'Delivery id is required.')
    if (!/^\d{4}$/.test(entered)) {
      return fail(res, 400, 'invalid_code_format', 'Enter the four-digit code shown by the buyer.')
    }

    const config = codeConfig()
    if (!config) {
      return fail(res, 503, 'code_service_unconfigured', 'Delivery code service is not configured.')
    }

    try {
      const result = await db.runTransaction(async (tx) => {
        const ref = db.collection('deliveries').doc(deliveryId)
        const snap = await tx.get(ref)
        if (!snap.exists) {
          throw Object.assign(new Error('This delivery is no longer available.'), {
            status: 404,
            code: 'delivery_not_found',
          })
        }
        const data = snap.data() || {}
        if (String(data.partnerUid || '') !== uid) {
          throw Object.assign(new Error('This delivery is assigned to another partner.'), {
            status: 403,
            code: 'assignment_inactive',
          })
        }

        const status = normalizeStatus(data.status)
        if (status === 'delivered') {
          return { alreadyCompleted: true, completedAt: String(data.completedAt || '') }
        }
        if (status !== 'drop_arrived') {
          throw Object.assign(new Error('Reach the drop location before completing the delivery.'), {
            status: 409,
            code: 'invalid_transition',
          })
        }

        const now = Date.now()
        const lockedUntil = Number(data.deliveryCodeLockedUntilMs) || 0
        if (lockedUntil > now) {
          throw Object.assign(new Error('Too many incorrect attempts. Ask the buyer for a new code.'), {
            status: 423,
            code: 'code_locked',
          })
        }

        const hash = String(data.deliveryCodeHash || '')
        const salt = String(data.deliveryCodeSalt || '')
        const version = Number(data.deliveryCodeVersion) || 0
        const expiresAt = Number(data.deliveryCodeExpiresAt) || 0
        if (!hash || !salt || !version) {
          throw Object.assign(new Error('No delivery code has been issued for this order.'), {
            status: 409,
            code: 'code_not_issued',
          })
        }
        if (!expiresAt || expiresAt <= now) {
          throw Object.assign(new Error('The delivery code has expired. Ask the buyer for a new code.'), {
            status: 410,
            code: 'code_expired',
          })
        }

        const expected = hashCode(config.pepper, deliveryId, entered, salt, version)
        if (!safeEqualHex(expected, hash)) {
          const attempts = (Number(data.deliveryCodeAttemptCount) || 0) + 1
          tx.update(ref, {
            deliveryCodeAttemptCount: attempts,
            deliveryCodeLockedUntilMs: attempts >= MAX_ATTEMPTS ? now + LOCK_MS : 0,
          })
          // Return rather than throw: a thrown error inside a Firestore
          // transaction would roll back the attempt counter.
          return {
            ok: false,
            error: {
              status: 401,
              code: 'invalid_code',
              message: 'Incorrect delivery code.',
              attemptsRemaining: Math.max(0, MAX_ATTEMPTS - attempts),
            },
          }
        }

        const completedAt = new Date(now).toISOString()
        const proof = {
          method: 'otp',
          verifiedAt: completedAt,
          ...(recipientName ? { recipientName } : {}),
          ...(note ? { note } : {}),
          ...(location &&
          Number.isFinite(Number(location.latitude)) &&
          Number.isFinite(Number(location.longitude))
            ? {
                latitude: Number(location.latitude),
                longitude: Number(location.longitude),
                accuracy: Number.isFinite(Number(location.accuracy))
                  ? Number(location.accuracy)
                  : null,
              }
            : {}),
        }
        const events = Array.isArray(data.events) ? data.events : []

        tx.update(ref, {
          status: 'delivered',
          adminStatus: 'Completed',
          completedAt,
          proof,
          events: [...events, { status: 'delivered', at: completedAt }],
          updatedAt: completedAt,
          deliveryCodeConsumedAt: now,
          deliveryCodeHash: null,
          deliveryCodeCiphertext: null,
          deliveryCodeIv: null,
          deliveryCodeTag: null,
          deliveryCodeAttemptCount: 0,
          deliveryCodeLockedUntilMs: 0,
        })

        return { alreadyCompleted: false, completedAt }
      })

      if (result && result.ok === false) {
        const failure = result.error || {}
        return fail(
          res,
          Number(failure.status) || 401,
          String(failure.code || 'invalid_code'),
          String(failure.message || 'Incorrect delivery code.'),
        )
      }

      return json(res, 200, {
        ok: true,
        verified: true,
        deliveryStatus: 'delivered',
        ...result,
      })
    } catch (error) {
      const status = Number(error?.status) || 500
      const code = String(error?.code || 'verification_error')
      return fail(res, status, code, String(error?.message || 'Could not verify the delivery code.'))
    }
  },
)

/**
 * Read-only NOMAD and delivery-operations API.
 * These exports are additive; the four-digit code service above remains the
 * only delivery-completion authority.
 */
export {
  adminNomadOrders,
  adminDeliveryJobs,
  adminSellerIdentities,
  buyerDeliveryTracking,
  sellerDeliveryTracking,
  partnerDeliveryJobs,
} from './integration.js'

/** Versioned REST gateway for the Admin and Partner clients. */
export { deliveryApi } from './gateway.js'
