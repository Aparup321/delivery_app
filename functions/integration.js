/**
 * Read-only NOMAD -> DELIVERY integration API.
 *
 * This service:
 * - reads NOMAD orders with a dedicated read-only service account;
 * - writes delivery jobs, assignments and progress only in DELIVERY;
 * - verifies Buyer tokens from NOMAD as identity only (not order ownership);
 * - never treats mutable NOMAD fields as proof of ownership;
 * - never writes to NOMAD.
 *
 * The existing partnerVerifyDeliveryCode service remains the only completion
 * authority. This service does not accept direct delivered writes.
 */

import { onRequest } from 'firebase-functions/v2/https'
import {
  cert,
  getApps,
  initializeApp,
} from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'
import { normalizePhone } from './code.js'
import {
  buildDeliveryDocument,
  buyerCanReadDelivery,
  deliveryEligibility,
  generateDeliveryId,
  normalizeNomadOrder,
  publicAdminDelivery,
  publicBuyerDelivery,
  publicPartnerDelivery,
  publicSellerDelivery,
  sellerCanReadDelivery,
} from './integration-domain.js'

const REGION = 'asia-south1'
const NOMAD_PROJECT_ID = String(process.env.NOMAD_PROJECT_ID || 'nomad-815ab').trim()
const MAX_PAGE = 100
const MAX_NOMAD_ORDERS = 100

class HttpError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

if (!getApps().some((app) => app.name === '[DEFAULT]')) {
  initializeApp()
}

const deliveryDb = getFirestore()
const deliveryAuth = getAuth()

function readNomadCredential() {
  const rawJson = String(process.env.NOMAD_SERVICE_ACCOUNT_JSON || '').trim()
  if (rawJson) {
    try {
      return JSON.parse(rawJson)
    } catch {
      console.error('NOMAD_SERVICE_ACCOUNT_JSON is not valid JSON; NOMAD reads are disabled.')
      return null
    }
  }
  const rawBase64 = String(process.env.NOMAD_SERVICE_ACCOUNT_BASE64 || '').trim()
  if (rawBase64) {
    try {
      return JSON.parse(Buffer.from(rawBase64, 'base64').toString('utf8'))
    } catch {
      console.error('NOMAD_SERVICE_ACCOUNT_BASE64 is not valid base64 JSON; NOMAD reads are disabled.')
      return null
    }
  }
  return null
}

const nomadCredential = readNomadCredential()
const nomadApp =
  getApps().find((app) => app.name === 'nomad-read-only') ||
  initializeApp(
    nomadCredential
      ? {
          credential: cert(nomadCredential),
          projectId: String(nomadCredential.project_id || NOMAD_PROJECT_ID),
        }
      : { projectId: NOMAD_PROJECT_ID },
    'nomad-read-only',
  )
const nomadAuth = getAuth(nomadApp)
const nomadDb = getFirestore(nomadApp)
const nomadReadReady = Boolean(nomadCredential)

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function bodyOf(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body)
    } catch {
      return {}
    }
  }
  return {}
}

function bearerToken(req) {
  const raw = String(req.get('authorization') || '').trim()
  const match = raw.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : ''
}

function corsOrigins(kind) {
  const key = kind === 'buyer' ? 'BUYER_APP_ORIGINS' : kind === 'seller' ? 'SELLER_APP_ORIGINS' : kind === 'admin' ? 'ADMIN_APP_ORIGINS' : 'PARTNER_APP_ORIGINS'
  const raw = String(process.env[key] || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
  return raw.length ? raw : true
}

function json(res, status, body) {
  res.status(status).set('Cache-Control', 'no-store').json(body)
}

function fail(res, status, code, message, details = undefined) {
  json(res, status, { ok: false, error: { code, message, ...(details ? { details } : {}) } })
}

function sendError(res, error) {
  if (error instanceof HttpError) {
    return fail(res, error.status, error.code, error.message, error.details)
  }
  console.error('delivery integration error:', error?.code || error?.message || error)
  return fail(res, 500, 'integration_error', 'The delivery integration request failed.')
}

async function verifyNomadToken(req) {
  const token = bearerToken(req)
  if (!token) return null
  try {
    const decoded = await nomadAuth.verifyIdToken(token)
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
    return await deliveryAuth.verifyIdToken(token)
  } catch {
    return null
  }
}

function adminEmailAllowed(email) {
  const normalized = text(email).toLowerCase()
  if (!normalized) return false
  const allowed = String(process.env.DELIVERY_ADMIN_EMAILS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
  return allowed.includes(normalized)
}

async function requireAdmin(req) {
  const decoded = await verifyDeliveryToken(req)
  if (!decoded) throw new HttpError(401, 'unauthenticated', 'Sign in again.')
  const claims = decoded || {}
  const isAdmin =
    claims.deliveryAdmin === true ||
    claims.admin === true ||
    claims.role === 'admin' ||
    (claims.email_verified === true && adminEmailAllowed(claims.email))
  if (!isAdmin) throw new HttpError(403, 'forbidden', 'Administrator access is required.')
  return decoded
}

async function requireNomadUser(req) {
  const decoded = await verifyNomadToken(req)
  if (!decoded) {
    throw new HttpError(401, 'unauthenticated', 'Sign in with the NOMAD account used for this order.')
  }
  return decoded
}

export async function requireDeliveryPartnerRecord(req) {
  const decoded = await verifyDeliveryToken(req)
  if (!decoded) throw new HttpError(401, 'unauthenticated', 'Sign in again.')
  const snap = await deliveryDb.collection('partners').doc(String(decoded.uid)).get()
  if (!snap.exists) {
    throw new HttpError(403, 'partner_not_registered', 'Partner account was not found.')
  }
  return { decoded, partner: { id: snap.id, ...(snap.data() || {}) } }
}

async function requireDeliveryPartner(req) {
  const { decoded, partner } = await requireDeliveryPartnerRecord(req)
  const data = partner
  if (String(data.applicationStatus || '').toLowerCase() !== 'approved') {
    throw new HttpError(403, 'partner_not_approved', 'Partner application is not approved.')
  }
  if (String(data.status || '').toLowerCase() !== 'active') {
    throw new HttpError(403, 'account_paused', 'Partner account is not active.')
  }
  return { decoded, partner }
}

async function readSellerDoc(sellerId) {
  if (!sellerId || !nomadReadReady) return null
  try {
    const snap = await nomadDb.collection('sellers').doc(sellerId).get()
    return snap.exists ? { id: snap.id, ...snap.data() } : null
  } catch (error) {
    console.error('NOMAD seller read failed:', error?.code || error?.message || error)
    return null
  }
}

export function isNomadReadReady() {
  return nomadReadReady
}

function shopNameOf(data) {
  return text(data?.name || data?.shopName || data?.displayName)
}

function sameShopName(candidate, requested) {
  return shopNameOf(candidate).toLowerCase() === requested.toLowerCase()
}

/**
 * Exact, case-insensitive shop lookup in NOMAD's seller/shop collections.
 * Only single-field equality queries are used; there is no composite index and
 * no write. Missing credentials surface as 503 from the endpoint.
 */
export async function readShopByName(rawName) {
  if (!nomadReadReady) {
    throw new HttpError(
      503,
      'nomad_integration_unconfigured',
      'The read-only NOMAD service account is not configured.',
    )
  }
  const requested = text(rawName)
  if (!requested || requested.length > 120) {
    throw new HttpError(400, 'invalid_shop_name', 'A shop name is required.')
  }

  const slug = requested
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  for (const collectionName of ['sellers', 'shops']) {
    const collection = nomadDb.collection(collectionName)
    for (const field of ['name', 'shopName', 'displayName']) {
      try {
        const snap = await collection.where(field, '==', requested).limit(3).get()
        const match = snap.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .find((candidate) => sameShopName(candidate, requested))
        if (match) return { id: match.id, name: shopNameOf(match) }
      } catch (error) {
        console.error(`NOMAD shop lookup failed (${collectionName}.${field}):`, error?.code || error?.message || error)
      }
    }
    for (const [field, value] of [
      ['slug', slug],
      ['code', requested],
    ]) {
      if (!value) continue
      try {
        const snap = await collection.where(field, '==', value).limit(3).get()
        const match = snap.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
          .find((candidate) => sameShopName(candidate, requested))
        if (match) return { id: match.id, name: shopNameOf(match) }
      } catch (error) {
        console.error(`NOMAD shop lookup failed (${collectionName}.${field}):`, error?.code || error?.message || error)
      }
    }
    // Bounded fallback for legacy records that do not store a normalised slug.
    try {
      const snap = await collection.limit(50).get()
      const match = snap.docs
        .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
        .find((candidate) => sameShopName(candidate, requested))
      if (match) return { id: match.id, name: shopNameOf(match) }
    } catch (error) {
      console.error(`NOMAD shop fallback read failed (${collectionName}):`, error?.code || error?.message || error)
    }
  }

  return null
}


async function readNomadOrder(docId) {
  if (!nomadReadReady) {
    throw new HttpError(
      503,
      'nomad_integration_unconfigured',
      'The read-only NOMAD service account is not configured.',
    )
  }
  const snap = await nomadDb.collection('orders').doc(docId).get()
  if (!snap.exists) throw new HttpError(404, 'order_not_found', 'NOMAD order was not found.')
  return { id: snap.id, ...snap.data() }
}

function boundedLimit(value) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(1, Math.min(MAX_PAGE, Math.round(number))) : 50
}

async function listNomadOrders(body = {}) {
  if (!nomadReadReady) {
    throw new HttpError(
      503,
      'nomad_integration_unconfigured',
      'The read-only NOMAD service account is not configured.',
    )
  }
  const limit = Math.max(1, Math.min(MAX_NOMAD_ORDERS, Number(body.limit) || 50))
  // Avoid composite indexes: read a bounded recent page and filter in memory.
  let snap
  try {
    snap = await nomadDb.collection('orders').orderBy('createdAt', 'desc').limit(limit * 2).get()
  } catch {
    snap = await nomadDb.collection('orders').limit(limit * 2).get()
  }
  const sellerCache = new Map()
  const orders = []
  for (const docSnap of snap.docs) {
    const order = { id: docSnap.id, ...docSnap.data() }
    const sellerId = text(order.sellerId || order.shopId)
    if (sellerId && !sellerCache.has(sellerId)) {
      sellerCache.set(sellerId, await readSellerDoc(sellerId))
    }
    const seller = sellerId ? sellerCache.get(sellerId) : null
    const normalized = normalizeNomadOrder(docSnap.id, order, seller)
    if (body.module && normalized.module !== String(body.module).toLowerCase()) continue
    if (body.status && normalized.status !== String(body.status)) continue
    if (body.sellerId && normalized.sellerId !== String(body.sellerId)) continue
    if (body.eligibleOnly === true && !normalized.eligibility.eligible) continue
    orders.push(normalized)
    if (orders.length >= limit) break
  }
  return orders
}

async function readDelivery(deliveryId) {
  const snap = await deliveryDb.collection('deliveries').doc(deliveryId).get()
  if (!snap.exists) throw new HttpError(404, 'delivery_not_found', 'Delivery job was not found.')
  return { id: snap.id, data: snap.data() || {} }
}

async function readDeliveryPartner(partnerUid) {
  if (!partnerUid) return null
  const snap = await deliveryDb.collection('partners').doc(partnerUid).get()
  if (!snap.exists) throw new HttpError(404, 'partner_not_found', 'Delivery partner was not found.')
  const data = snap.data() || {}
  if (String(data.applicationStatus || '').toLowerCase() !== 'approved') {
    throw new HttpError(409, 'partner_not_approved', 'Delivery partner is not approved.')
  }
  if (String(data.status || '').toLowerCase() !== 'active') {
    throw new HttpError(409, 'account_paused', 'Delivery partner account is not active.')
  }
  return { id: snap.id, ...data }
}

async function writeIntegrationAudit(action, fields) {
  await deliveryDb.collection('delivery_integration_audit').add({
    action,
    ...fields,
    at: new Date().toISOString(),
  })
}

async function listDeliveryJobs(body = {}) {
  const limit = boundedLimit(body.limit)
  let query = deliveryDb.collection('deliveries').orderBy('updatedAt', 'desc').limit(limit * 2)
  if (body.partnerUid) {
    query = deliveryDb
      .collection('deliveries')
      .where('partnerUid', '==', String(body.partnerUid))
      .limit(limit * 2)
  }
  const snap = await query.get()
  return snap.docs
    .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    .filter((data) => data.sourceDocumentId || body.includeLegacy === true)
    .filter((data) => (body.status ? String(data.status) === String(body.status) : true))
    .slice(0, limit)
}

async function adminCreateDeliveryJob(req, res, admin) {
  const body = bodyOf(req)
  const orderDocId = text(body.orderDocId)
  if (!orderDocId) throw new HttpError(400, 'order_required', 'orderDocId is required.')
  const existing = await deliveryDb
    .collection('deliveries')
    .where('sourceDocumentId', '==', orderDocId)
    .limit(1)
    .get()
  if (!existing.empty) {
    throw new HttpError(
      409,
      'duplicate_job_candidate',
      'A delivery job already exists for this NOMAD order.',
      { deliveryId: existing.docs[0].id },
    )
  }

  const order = await readNomadOrder(orderDocId)
  const eligibility = deliveryEligibility(order)
  if (!eligibility.eligible) throw new HttpError(409, 'order_not_eligible', eligibility.reason)

  const sellerId = text(order.sellerId || order.shopId)
  const seller = await readSellerDoc(sellerId)
  const partnerUid = text(body.partnerUid)
  const partner = partnerUid ? await readDeliveryPartner(partnerUid) : null
  const deliveryId = generateDeliveryId()
  const document = buildDeliveryDocument({
    orderDocId,
    order,
    seller,
    partner,
    operator: {
      ...(body.operatorVerification || {}),
      verifiedBy: admin.uid,
    },
    overrides: body.overrides && typeof body.overrides === 'object' ? body.overrides : {},
    deliveryId,
  })
  await deliveryDb.collection('deliveries').doc(deliveryId).set(document)
  await writeIntegrationAudit('job_created', {
    deliveryId,
    orderDocId,
    orderId: document.nomadOrderId,
    adminUid: admin.uid,
    operatorVerification: document.provenance.operatorVerification,
    partnerUid: document.partnerUid || null,
  })
  return { delivery: publicAdminDelivery(document) }
}

async function adminAssignDeliveryJob(req, res, admin) {
  const body = bodyOf(req)
  const deliveryId = text(body.deliveryId)
  const partnerUid = text(body.partnerUid)
  if (!deliveryId || !partnerUid) {
    throw new HttpError(400, 'validation_error', 'deliveryId and partnerUid are required.')
  }
  const partner = await readDeliveryPartner(partnerUid)
  const result = await deliveryDb.runTransaction(async (tx) => {
    const ref = deliveryDb.collection('deliveries').doc(deliveryId)
    const snap = await tx.get(ref)
    if (!snap.exists) throw new HttpError(404, 'delivery_not_found', 'Delivery job was not found.')
    const data = snap.data() || {}
    if (['delivered', 'cancelled'].includes(String(data.status || ''))) {
      throw new HttpError(409, 'invalid_transition', 'This delivery is terminal.')
    }
    if (!['unassigned', 'assigned'].includes(String(data.status || ''))) {
      throw new HttpError(
        409,
        'invalid_transition',
        'A partner can only be assigned before the current partner accepts the job.',
      )
    }
    if (data.sourceDocumentId && !data.nomadOrderId) {
      throw new HttpError(409, 'invalid_source', 'The delivery source reference is incomplete.')
    }
    const at = new Date().toISOString()
    const expiresAt = new Date(
      Date.now() + Math.max(1, Math.min(120, Number(body.expiresInMinutes) || 10)) * 60_000,
    ).toISOString()
    tx.update(ref, {
      partnerUid,
      partnerName: text(partner.name),
      vehicleType: text(partner.vehicle),
      partnerPhone: text(partner.phone),
      status: 'assigned',
      adminStatus: 'Pending',
      expiresAt,
      requestedAt: data.requestedAt || at,
      partnerResponse: null,
      cancellationReason: null,
      updatedAt: at,
    })
    return { ...data, partnerUid, partnerName: partner.name, vehicleType: partner.vehicle, status: 'assigned', adminStatus: 'Pending', expiresAt, updatedAt: at }
  })
  await writeIntegrationAudit('partner_assigned', {
    deliveryId,
    partnerUid,
    adminUid: admin.uid,
  })
  return { delivery: publicAdminDelivery(result) }
}

export const adminNomadOrders = onRequest(
  { region: REGION, cors: corsOrigins('admin'), timeoutSeconds: 30 },
  async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return res.status(204).send('')
      if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required.')
      await requireAdmin(req)
      const body = bodyOf(req)
      if (text(body.op) === 'get') {
        const orderDocId = text(body.orderDocId)
        if (!orderDocId) throw new HttpError(400, 'order_required', 'orderDocId is required.')
        const order = await readNomadOrder(orderDocId)
        const seller = await readSellerDoc(text(order.sellerId || order.shopId))
        return json(res, 200, { ok: true, order: normalizeNomadOrder(order.id, order, seller) })
      }
      return json(res, 200, { ok: true, orders: await listNomadOrders(body) })
    } catch (error) {
      return sendError(res, error)
    }
  },
)

export const adminDeliveryJobs = onRequest(
  { region: REGION, cors: corsOrigins('admin'), timeoutSeconds: 30 },
  async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return res.status(204).send('')
      if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required.')
      const admin = await requireAdmin(req)
      const body = bodyOf(req)
      const op = text(body.op) || 'list'
      if (op === 'create') return json(res, 201, { ok: true, ...(await adminCreateDeliveryJob(req, res, admin)) })
      if (op === 'assign') return json(res, 200, { ok: true, ...(await adminAssignDeliveryJob(req, res, admin)) })
      if (op === 'get') {
        const deliveryId = text(body.deliveryId)
        if (!deliveryId) throw new HttpError(400, 'delivery_required', 'deliveryId is required.')
        const { id, data } = await readDelivery(deliveryId)
        return json(res, 200, { ok: true, delivery: publicAdminDelivery({ ...data, deliveryId: id }) })
      }
      return json(res, 200, { ok: true, deliveries: (await listDeliveryJobs(body)).map((data) => publicAdminDelivery(data)) })
    } catch (error) {
      return sendError(res, error)
    }
  },
)

function deliveryPhoneCandidates(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length < 10) return []
  const ten = digits.slice(-10)
  return [...new Set([ten, `91${ten}`, `+91${ten}`, `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`])]
}

async function findBuyerDeliveries(uid, phone, orderDocId) {
  const results = new Map()
  if (orderDocId) {
    const snap = await deliveryDb
      .collection('deliveries')
      .where('sourceDocumentId', '==', orderDocId)
      .limit(20)
      .get()
    snap.docs.forEach((docSnap) => results.set(docSnap.id, docSnap.data()))
  }
  if (uid) {
    const snap = await deliveryDb
      .collection('deliveries')
      .where('customerUid', '==', uid)
      .limit(20)
      .get()
    snap.docs.forEach((docSnap) => results.set(docSnap.id, docSnap.data()))
  }
  for (const candidate of deliveryPhoneCandidates(phone)) {
    const snap = await deliveryDb
      .collection('deliveries')
      .where('customerPhone', '==', candidate)
      .limit(20)
      .get()
    snap.docs.forEach((docSnap) => results.set(docSnap.id, docSnap.data()))
  }
  return [...results.entries()]
    .map(([id, data]) => ({ id, data }))
    .filter(({ data }) => buyerCanReadDelivery(data, { uid, phone, orderDocId }))
    .sort((left, right) =>
      String(right.data.updatedAt || right.data.createdAt || '').localeCompare(
        String(left.data.updatedAt || left.data.createdAt || ''),
      ),
    )
    .slice(0, 20)
}

export const buyerDeliveryTracking = onRequest(
  { region: REGION, cors: corsOrigins('buyer'), timeoutSeconds: 30 },
  async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return res.status(204).send('')
      if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required.')
      const decoded = await requireNomadUser(req)
      const uid = String(decoded.uid || '')
      const phone = normalizePhone(decoded.phone_number)
      const body = bodyOf(req)
      const deliveryId = text(body.deliveryId)
      const orderDocId = text(body.orderDocId)
      if (deliveryId) {
        const { id, data } = await readDelivery(deliveryId)
        if (!buyerCanReadDelivery(data, { uid, phone, orderDocId })) {
          throw new HttpError(403, 'not_owner', 'This delivery does not belong to this account.')
        }
        return json(res, 200, { ok: true, delivery: publicBuyerDelivery({ ...data, deliveryId: id }) })
      }
      const deliveries = await findBuyerDeliveries(uid, phone, orderDocId)
      return json(res, 200, {
        ok: true,
        deliveries: deliveries.map(({ id, data }) => publicBuyerDelivery({ ...data, deliveryId: id })),
      })
    } catch (error) {
      return sendError(res, error)
    }
  },
)

async function resolveSeller(decoded) {
  // Never trust NOMAD seller fields for identity: NOMAD marketplace writes are
  // open. Seller identity must be a DELIVERY-owned mapping created by an Admin.
  // Custom claims are acceptable when provisioned by a trusted admin process.
  const claimedSellerId = text(decoded.sellerId)
  const claimedShopId = text(decoded.shopId)
  if (claimedSellerId || claimedShopId) {
    return {
      sellerId: claimedSellerId || claimedShopId,
      shopId: claimedShopId || claimedSellerId,
    }
  }

  const uid = String(decoded.uid || '')
  const mapping = await deliveryDb.collection('seller_identities').doc(uid).get()
  if (!mapping.exists) {
    throw new HttpError(
      403,
      'seller_identity_unmapped',
      'This account is not mapped to a seller store in DELIVERY.',
    )
  }
  const data = mapping.data() || {}
  if (data.active === false) {
    throw new HttpError(403, 'seller_identity_inactive', 'Seller integration access is inactive.')
  }
  const sellerId = text(data.sellerId)
  const shopId = text(data.shopId)
  if (!sellerId && !shopId) {
    throw new HttpError(403, 'seller_identity_unmapped', 'Seller mapping is incomplete.')
  }
  return { sellerId: sellerId || shopId, shopId: shopId || sellerId }
}

export const adminSellerIdentities = onRequest(
  { region: REGION, cors: corsOrigins('admin'), timeoutSeconds: 30 },
  async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return res.status(204).send('')
      if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required.')
      const admin = await requireAdmin(req)
      const body = bodyOf(req)
      const op = text(body.op) || 'list'
      if (op === 'set') {
        const uid = text(body.uid)
        const sellerId = text(body.sellerId)
        const shopId = text(body.shopId)
        if (!uid || (!sellerId && !shopId)) {
          throw new HttpError(400, 'validation_error', 'uid and sellerId/shopId are required.')
        }
        const at = new Date().toISOString()
        await deliveryDb.collection('seller_identities').doc(uid).set({
          uid,
          sellerId,
          shopId,
          active: body.active !== false,
          updatedAt: at,
          updatedBy: admin.uid,
        }, { merge: true })
        await writeIntegrationAudit('seller_identity_set', {
          uid,
          sellerId,
          shopId,
          adminUid: admin.uid,
        })
        return json(res, 200, { ok: true, identity: { uid, sellerId, shopId, active: body.active !== false, updatedAt: at } })
      }
      if (op === 'get') {
        const uid = text(body.uid)
        if (!uid) throw new HttpError(400, 'validation_error', 'uid is required.')
        const snap = await deliveryDb.collection('seller_identities').doc(uid).get()
        if (!snap.exists) throw new HttpError(404, 'not_found', 'Seller identity was not found.')
        return json(res, 200, { ok: true, identity: { uid, ...snap.data() } })
      }
      const snap = await deliveryDb.collection('seller_identities').limit(200).get()
      return json(res, 200, {
        ok: true,
        identities: snap.docs.map((docSnap) => ({ uid: docSnap.id, ...docSnap.data() })),
      })
    } catch (error) {
      return sendError(res, error)
    }
  },
)

export const sellerDeliveryTracking = onRequest(
  { region: REGION, cors: corsOrigins('seller'), timeoutSeconds: 30 },
  async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return res.status(204).send('')
      if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required.')
      const decoded = await requireNomadUser(req)
      const { sellerId, shopId } = await resolveSeller(decoded)
      const body = bodyOf(req)
      const deliveryId = text(body.deliveryId)
      if (deliveryId) {
        const { id, data } = await readDelivery(deliveryId)
        if (!sellerCanReadDelivery(data, { sellerId, shopId })) {
          throw new HttpError(403, 'not_owner', 'This delivery does not belong to this seller.')
        }
        return json(res, 200, { ok: true, delivery: publicSellerDelivery({ ...data, deliveryId: id }) })
      }
      const results = new Map()
      for (const [field, value] of [['nomadSellerId', sellerId], ['nomadShopId', shopId]]) {
        if (!value) continue
        const snap = await deliveryDb.collection('deliveries').where(field, '==', value).limit(50).get()
        snap.docs.forEach((docSnap) => results.set(docSnap.id, docSnap.data()))
      }
      return json(res, 200, {
        ok: true,
        deliveries: [...results.entries()]
          .filter(([, data]) => sellerCanReadDelivery(data, { sellerId, shopId }))
          .map(([id, data]) => publicSellerDelivery({ ...data, deliveryId: id })),
      })
    } catch (error) {
      return sendError(res, error)
    }
  },
)

function adminStatus(status) {
  if (status === 'assigned') return 'Pending'
  if (status === 'accepted' || status === 'pickup_arrived') return 'Assigned'
  if (status === 'picked_up' || status === 'in_transit' || status === 'drop_arrived') return 'In Transit'
  if (status === 'delivered') return 'Completed'
  return 'Cancelled'
}

const PROGRESS = {
  PICKUP_ARRIVED: { from: ['accepted'], to: 'pickup_arrived' },
  IN_TRANSIT: { from: ['picked_up'], to: 'in_transit' },
  DROP_ARRIVED: { from: ['in_transit'], to: 'drop_arrived' },
}

function eventOf(status) {
  return { status, at: new Date().toISOString() }
}

async function partnerAction(req, res) {
  const { decoded } = await requireDeliveryPartner(req)
  const uid = String(decoded.uid)
  const body = bodyOf(req)
  const op = text(body.op) || 'list'
  if (op === 'list') {
    const snap = await deliveryDb
      .collection('deliveries')
      .where('partnerUid', '==', uid)
      .limit(100)
      .get()
    return json(res, 200, {
      ok: true,
      deliveries: snap.docs
        .map((docSnap) => ({ ...docSnap.data(), deliveryId: docSnap.id }))
        .map(publicPartnerDelivery),
    })
  }
  const deliveryId = text(body.deliveryId)
  if (!deliveryId) throw new HttpError(400, 'delivery_required', 'deliveryId is required.')
  if (op === 'get') {
    const { id, data } = await readDelivery(deliveryId)
    if (String(data.partnerUid || '') !== uid) throw new HttpError(403, 'forbidden', 'Not assigned to this partner.')
    return json(res, 200, { ok: true, delivery: publicPartnerDelivery({ ...data, deliveryId: id }) })
  }

  const result = await deliveryDb.runTransaction(async (tx) => {
    const ref = deliveryDb.collection('deliveries').doc(deliveryId)
    const snap = await tx.get(ref)
    if (!snap.exists) throw new HttpError(404, 'delivery_not_found', 'Delivery job was not found.')
    const data = snap.data() || {}
    if (String(data.partnerUid || '') !== uid) {
      throw new HttpError(403, 'forbidden', 'Not assigned to this partner.')
    }
    const now = new Date()
    const at = now.toISOString()
    const events = Array.isArray(data.events) ? data.events : []

    if (op === 'accept') {
      if (data.status !== 'assigned') {
        if (data.status === 'accepted') return data
        throw new HttpError(409, 'invalid_transition', 'This offer is no longer available.')
      }
      if (data.partnerResponse?.decision === 'rejected') {
        throw new HttpError(409, 'offer_rejected', 'This offer was already rejected.')
      }
      if (data.expiresAt && new Date(data.expiresAt).getTime() <= now.getTime()) {
        throw new HttpError(409, 'offer_expired', 'This offer has expired.')
      }
      const next = {
        ...data,
        status: 'accepted',
        adminStatus: adminStatus('accepted'),
        acceptedAt: at,
        events: [...events, eventOf('accepted')],
        updatedAt: at,
      }
      tx.update(ref, {
        status: next.status,
        adminStatus: next.adminStatus,
        acceptedAt: next.acceptedAt,
        events: next.events,
        updatedAt: next.updatedAt,
      })
      return next
    }

    if (op === 'reject') {
      if (data.status !== 'assigned') {
        throw new HttpError(409, 'invalid_transition', 'Only an offered job can be rejected.')
      }
      if (data.partnerResponse?.decision === 'rejected') return data
      const next = {
        ...data,
        partnerResponse: {
          decision: 'rejected',
          at,
          ...(text(body.reason) ? { reason: text(body.reason).slice(0, 160) } : {}),
        },
        updatedAt: at,
      }
      tx.update(ref, { partnerResponse: next.partnerResponse, updatedAt: at })
      return next
    }

    if (op === 'progress') {
      const event = text(body.event).toUpperCase()
      const rule = PROGRESS[event]
      if (!rule) throw new HttpError(400, 'invalid_event', 'Unsupported progress event.')
      if (!rule.from.includes(data.status)) {
        throw new HttpError(409, 'invalid_transition', 'This progress step is not allowed.')
      }
      const next = {
        ...data,
        status: rule.to,
        adminStatus: adminStatus(rule.to),
        events: [...events, eventOf(rule.to)],
        updatedAt: at,
      }
      tx.update(ref, {
        status: next.status,
        adminStatus: next.adminStatus,
        events: next.events,
        updatedAt: at,
      })
      return next
    }

    if (op === 'pickup') {
      if (!['accepted', 'pickup_arrived'].includes(data.status)) {
        throw new HttpError(409, 'invalid_transition', 'Reach the pickup before confirming it.')
      }
      const nextEvents = [...events]
      if (data.status === 'accepted') nextEvents.push(eventOf('pickup_arrived'))
      nextEvents.push(eventOf('picked_up'))
      const next = {
        ...data,
        status: 'picked_up',
        adminStatus: adminStatus('picked_up'),
        events: nextEvents,
        updatedAt: at,
      }
      tx.update(ref, {
        status: next.status,
        adminStatus: next.adminStatus,
        events: next.events,
        updatedAt: at,
      })
      return next
    }

    if (op === 'location') {
      if (!['accepted', 'pickup_arrived', 'picked_up', 'in_transit', 'drop_arrived'].includes(data.status)) {
        throw new HttpError(409, 'invalid_transition', 'Location updates are only allowed during an active job.')
      }
      const latitude = Number(body.latitude)
      const longitude = Number(body.longitude)
      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        throw new HttpError(400, 'validation_error', 'Valid latitude and longitude are required.')
      }
      const accuracy = Number(body.accuracy)
      const next = {
        ...data,
        currentLocation: {
          latitude,
          longitude,
          accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
          updatedAt: at,
        },
        updatedAt: at,
      }
      tx.update(ref, { currentLocation: next.currentLocation, updatedAt: at })
      return next
    }

    throw new HttpError(400, 'invalid_operation', 'Unsupported partner operation.')
  })

  if (op !== 'location') {
    await writeIntegrationAudit(`partner_${op}`, { deliveryId, partnerUid: uid })
  }
  return json(res, 200, { ok: true, delivery: publicPartnerDelivery({ ...result, deliveryId }) })
}

export const partnerDeliveryJobs = onRequest(
  { region: REGION, cors: corsOrigins('partner'), timeoutSeconds: 30 },
  async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return res.status(204).send('')
      if (req.method !== 'POST') return fail(res, 405, 'method_not_allowed', 'POST required.')
      return await partnerAction(req, res)
    } catch (error) {
      return sendError(res, error)
    }
  },
)



/** Shared gateway helpers. These are not HTTP endpoints. */
export {
  requireAdmin,
  requireDeliveryPartner,
  requireNomadUser,
  readDelivery,
  readDeliveryPartner,
  adminStatus,
  writeIntegrationAudit,
}
