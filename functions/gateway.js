/**
 * `/v1` HTTP gateway for the FAFO delivery ecosystem.
 *
 * The existing Firebase functions remain available. This gateway provides the
 * stable REST paths the Admin/Partner clients were built against, and maps them
 * onto the same `deliveries` records in DELIVERY. It never writes to NOMAD.
 *
 * The four-digit completion flow here uses the same pepper, HMAC salt/version
 * scheme and delivery-code fields as the existing buyerDeliveryCode /
 * partnerVerifyDeliveryCode service. The existing service remains compatible.
 */

import crypto from 'node:crypto'
import { onRequest } from 'firebase-functions/v2/https'
import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import {
  codeConfig,
  encryptCode,
  hashCode,
  newCode,
  safeEqualHex,
} from './code.js'
import {
  adminJob,
  apiEvent,
  bodyOf,
  buildAcceptanceCodeFields,
  buildManualJob,
  normalizeOfferTtlMinutes,
  offer,
  rankPartnerCandidates,
  shopVerificationResult,
} from './gateway-domain.js'
import {
  adminStatus,
  isNomadReadReady,
  readDelivery,
  readDeliveryPartner,
  readShopByName,
  requireAdmin,
  requireDeliveryPartner,
  requireDeliveryPartnerRecord,
  writeIntegrationAudit,
} from './integration.js'

const REGION = 'asia-south1'
const CODE_TOKEN_TTL_MS = 2 * 60 * 1000
const CODE_TTL_MS = 24 * 60 * 60 * 1000
const MAX_AUTO_ASSIGN_ATTEMPTS = Math.max(
  1,
  Math.min(10, Number(process.env.OFFER_MAX_ASSIGN_ATTEMPTS) || 3),
)

if (!getApps().some((app) => app.name === '[DEFAULT]')) initializeApp()
const db = getFirestore()

class ApiError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function json(res, status, body) {
  res.status(status).set('Cache-Control', 'no-store').json(body)
}

function fail(res, status, code, message, details = undefined) {
  json(res, status, { error: { code, message, ...(details ? { details } : {}) } })
}

function sendError(res, error) {
  if (error instanceof ApiError) {
    return fail(res, error.status, error.code, error.message, error.details)
  }
  if (typeof error?.status === 'number' && typeof error?.code === 'string') {
    return fail(res, error.status, error.code, error.message, error.details)
  }
  console.error('delivery gateway error:', error?.code || error?.message || error)
  return fail(res, 500, 'INTERNAL', 'The delivery request failed.')
}

function pathOf(req) {
  const raw = String(req.originalUrl || req.url || req.path || '/').split('?')[0]
  let path = raw
  if (path.startsWith('/deliveryApi/')) path = path.slice('/deliveryApi'.length)
  else if (path === '/deliveryApi') path = '/'
  if (!path.startsWith('/v1')) path = `/v1${path.startsWith('/') ? path : `/${path}`}`
  return path.replace(/\/+$/, '') || '/v1'
}

function routeMatch(path, pattern) {
  const match = path.match(pattern)
  return match ? match.slice(1).map((value) => decodeURIComponent(value)) : null
}

function codeConfigOrThrow() {
  const config = codeConfig(process.env.DELIVERY_CODE_PEPPER)
  if (!config) {
    throw new ApiError(503, 'NOT_CONFIGURED', 'The delivery code service is not configured.')
  }
  return config
}

function gatewayCors() {
  const origins = [
    'BUYER_APP_ORIGINS',
    'SELLER_APP_ORIGINS',
    'ADMIN_APP_ORIGINS',
    'PARTNER_APP_ORIGINS',
  ]
    .flatMap((key) =>
      String(process.env[key] || '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
    )
  return origins.length ? [...new Set(origins)] : true
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}

function activeJobs(partnerUid) {
  return db.collection('deliveries').where('partnerUid', '==', partnerUid).limit(100).get()
}

async function adminSession(req) {
  const admin = await requireAdmin(req)
  const claims = admin || {}
  const permissions = Array.isArray(claims.permissions) ? claims.permissions.map(String) : [
    'delivery.jobs.read',
    'delivery.jobs.create',
    'delivery.jobs.assign',
    'delivery.jobs.cancel',
    'delivery.codes.issue',
  ]
  return { adminId: String(admin.uid), permissions, serverTime: new Date().toISOString() }
}

async function listJobs(query = {}) {
  const limit = Math.max(1, Math.min(100, Number(query.limit) || 50))
  const snap = await db.collection('deliveries').limit(limit * 3).get()
  const rows = snap.docs.map((docSnap) => ({ id: docSnap.id, data: docSnap.data() }))
  const filtered = rows.filter(({ data }) => {
    if (query.status && String(data.status || '').toUpperCase() !== String(query.status).toUpperCase()) {
      if (apiStatusOf(data) !== String(query.status).toUpperCase()) return false
    }
    if (query.sourceType) {
      const type = String(data.sourceType || data.category || '').toLowerCase()
      if (type !== String(query.sourceType).toLowerCase()) return false
    }
    if (query.partnerId && String(data.partnerUid || '') !== String(query.partnerId)) return false
    return true
  })
  return {
    items: filtered.slice(0, limit).map(({ id, data }) => adminJob(data, id)),
    nextCursor: null,
  }
}

function apiStatusOf(data) {
  return adminJob(data).status
}

async function createManualJob(req, body, admin) {
  const displayId = text(body?.externalReference?.displayId)
  if (displayId) {
    const duplicate = await db
      .collection('deliveries')
      .where('provenance.externalReference.displayId', '==', displayId)
      .limit(3)
      .get()
    if (!duplicate.empty && !body.duplicateOverride) {
      throw new ApiError(
        409,
        'DUPLICATE_JOB_CANDIDATE',
        'A similar delivery job already exists. Review it before creating another.',
        {
          candidates: duplicate.docs.map((docSnap) => ({
            jobId: docSnap.id,
            displayId: docSnap.data()?.displayId || docSnap.id,
            status: apiStatusOf(docSnap.data() || {}),
            createdAt: docSnap.data()?.createdAt || null,
          })),
        },
      )
    }
  }
  let document
  try {
    document = buildManualJob(body, admin)
  } catch (error) {
    throw new ApiError(400, 'VALIDATION_ERROR', error.message)
  }
  await db.collection('deliveries').doc(document.deliveryId).set(document)
  await writeIntegrationAudit('gateway_manual_job_created', {
    deliveryId: document.deliveryId,
    adminUid: admin.uid,
    externalReference: document.provenance.externalReference,
  })
  return adminJob(document, document.deliveryId)
}

async function issueCode(deliveryId, body, admin) {
  const config = codeConfigOrThrow()
  const { data } = await readDelivery(deliveryId)
  if (['delivered', 'cancelled'].includes(String(data.status || ''))) {
    throw new ApiError(409, 'INVALID_TRANSITION', 'This delivery is terminal.')
  }
  const rotate = body.rotate === true
  if (text(data.deliveryCodeHash) && !rotate) {
    throw new ApiError(409, 'CODE_ALREADY_ISSUED', 'A delivery code has already been issued. Rotate it explicitly.')
  }
  const code = newCode()
  const salt = crypto.randomBytes(16).toString('hex')
  const version = (Number(data.deliveryCodeVersion) || 0) + 1
  const encrypted = encryptCode(config.key, deliveryId, code, version)
  const now = Date.now()
  const expiresAt = now + CODE_TTL_MS
  await db.collection('deliveries').doc(deliveryId).update({
    deliveryCodeHash: hashCode(config.pepper, deliveryId, code, salt, version),
    deliveryCodeSalt: salt,
    deliveryCodeVersion: version,
    deliveryCodeIssuedAt: now,
    deliveryCodeExpiresAt: expiresAt,
    deliveryCodeAttemptCount: 0,
    deliveryCodeLockedUntilMs: 0,
    deliveryCodeConsumedAt: null,
    deliveryCodeCiphertext: encrypted.ciphertext,
    deliveryCodeIv: encrypted.iv,
    deliveryCodeTag: encrypted.tag,
    updatedAt: new Date(now).toISOString(),
  })
  await writeIntegrationAudit('gateway_code_issued', {
    deliveryId,
    adminUid: admin.uid,
    codeVersion: version,
    reason: text(body.reason),
  })
  return {
    code,
    codeVersion: version,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
  }
}

async function assignPartner(deliveryId, partnerUid, admin, expiresInMinutes) {
  const partner = await readDeliveryPartner(partnerUid)
  const at = new Date().toISOString()
  const ttlMinutes = normalizeOfferTtlMinutes(expiresInMinutes)
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000).toISOString()
  await db.collection('deliveries').doc(deliveryId).update({
    partnerUid,
    partnerName: text(partner.name),
    vehicleType: text(partner.vehicle),
    partnerPhone: text(partner.phone),
    status: 'assigned',
    adminStatus: 'Pending',
    expiresAt,
    partnerResponse: null,
    updatedAt: at,
  })
  await writeIntegrationAudit('gateway_partner_assigned', { deliveryId, partnerUid, adminUid: admin.uid })
  const fresh = await readDelivery(deliveryId)
  return adminJob(fresh.data, deliveryId)
}

function onlinePartners() {
  return db
    .collection('partners')
    .where('isOnline', '==', true)
    .limit(100)
    .get()
}

/**
 * Internal expiry sweep. Clears an expired offer and, when capacity allows,
 * assigns the nearest eligible online partner. NOMAD is not read here.
 */
async function expireDueOffers(now = new Date()) {
  const snap = await db
    .collection('deliveries')
    .where('status', '==', 'assigned')
    .limit(100)
    .get()
  const partnersSnapshot = await onlinePartners()
  const partners = partnersSnapshot.docs.map((docSnap) => ({
    uid: docSnap.id,
    ...docSnap.data(),
  }))
  const results = []

  for (const docSnap of snap.docs) {
    const data = docSnap.data() || {}
    const expiresAt = Date.parse(String(data.expiresAt || ''))
    if (!Number.isFinite(expiresAt) || expiresAt > now.getTime()) continue

    const expiredPartnerUid = text(data.partnerUid)
    const attempts = Number(data.autoAssignmentAttempts) || 0
    const previousRejected = Array.isArray(data.rejectedPartnerUids)
      ? data.rejectedPartnerUids.map(String).filter(Boolean)
      : []
    const rejected = [
      ...previousRejected,
      ...(expiredPartnerUid ? [expiredPartnerUid] : []),
    ]
    const ranked =
      attempts < MAX_AUTO_ASSIGN_ATTEMPTS
        ? rankPartnerCandidates(data.pickup, partners, rejected)
        : []
    const candidate = ranked[0] || null
    const at = now.toISOString()
    const events = Array.isArray(data.events) ? data.events : []
    const update = {
      partnerUid: '',
      partnerName: null,
      vehicleType: null,
      partnerPhone: null,
      status: 'unassigned',
      adminStatus: 'Pending',
      partnerResponse: null,
      rejectedPartnerUids: [...new Set(rejected)],
      expiresAt: null,
      offerExpiredAt: at,
      autoAssignmentAttempts: attempts + 1,
      updatedAt: at,
      events: [...events, { status: 'unassigned', at }],
    }

    if (candidate) {
      const partner = partners.find((item) => item.uid === candidate.partnerUid)
      const ttlMinutes = normalizeOfferTtlMinutes()
      update.partnerUid = candidate.partnerUid
      update.partnerName = text(partner?.fullName || partner?.name)
      update.vehicleType = text(partner?.vehicleType || partner?.vehicle)
      update.partnerPhone = text(partner?.phone)
      update.status = 'assigned'
      update.adminStatus = 'Pending'
      update.expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString()
      update.assignmentAttempt = (Number(data.assignmentAttempt) || 0) + 1
      update.events = [...events, { status: 'assigned', at }]
      update.autoAssignedAt = at
    }

    const changed = await db.runTransaction(async (transaction) => {
      const fresh = await transaction.get(docSnap.ref)
      if (!fresh.exists) return false
      const current = fresh.data() || {}
      if (String(current.status || '') !== 'assigned') return false
      if (String(current.partnerUid || '') !== expiredPartnerUid) return false
      const currentExpiry = Date.parse(String(current.expiresAt || ''))
      if (!Number.isFinite(currentExpiry) || currentExpiry > now.getTime()) return false
      transaction.update(docSnap.ref, update)
      return true
    })
    if (!changed) continue

    if (candidate) {
      await writeIntegrationAudit('gateway_offer_auto_reassigned', {
        deliveryId: docSnap.id,
        previousPartnerUid: expiredPartnerUid,
        partnerUid: candidate.partnerUid,
        distanceKm: candidate.distanceKm,
      })
    } else {
      await writeIntegrationAudit('gateway_offer_expired', {
        deliveryId: docSnap.id,
        previousPartnerUid: expiredPartnerUid,
        attempts,
      })
    }
    results.push({
      deliveryId: docSnap.id,
      partnerUid: candidate?.partnerUid || null,
      distanceKm: candidate?.distanceKm ?? null,
    })
  }

  return { expired: results.length, assignments: results }
}


async function partnerSession(req) {
  const { decoded, partner } = await requireDeliveryPartner(req)
  const snap = await activeJobs(String(decoded.uid))
  const active = snap.docs.filter((docSnap) => {
    const status = String(docSnap.data()?.status || '')
    return !['delivered', 'cancelled', 'unassigned'].includes(status)
  }).length
  return {
    partner: {
      id: text(partner.partnerId) || String(decoded.uid),
      uid: String(decoded.uid),
      fullName: text(partner.fullName || partner.name),
      phoneMasked: text(partner.phoneMasked),
      email: text(partner.email) || null,
      city: text(partner.city) || null,
      vehicleType: text(partner.vehicle),
      serviceAreas: Array.isArray(partner.serviceAreas) ? partner.serviceAreas : [],
      status: text(partner.status),
      applicationStatus: text(partner.applicationStatus),
      kycStatus: text(partner.kycStatus || partner.applicationStatus),
      availability: text(partner.availability || (partner.isOnline ? 'available' : 'offline')),
      activeJobs: active,
      maxActiveJobs: Number(partner.maxActiveJobs) || 3,
      version: Number(partner.version) || 1,
    },
    permissions: ['partner.offers.respond', 'partner.jobs.execute'],
    activeJobs: active,
    maxActiveJobs: Number(partner.maxActiveJobs) || 3,
    serverTime: new Date().toISOString(),
  }
}

async function partnerOffers(partnerUid, offerId = '') {
  const snap = await db.collection('deliveries').where('partnerUid', '==', partnerUid).limit(100).get()
  let rows = snap.docs
    .map((docSnap) => ({ id: docSnap.id, data: docSnap.data() }))
    .filter(({ data }) => String(data.status || '') === 'assigned')
    .filter(({ data }) => String(data.partnerResponse?.decision || '') !== 'rejected')
    .filter(({ data }) => {
      const expires = Date.parse(String(data.expiresAt || ''))
      return !Number.isFinite(expires) || expires > Date.now()
    })
  if (offerId) rows = rows.filter(({ id }) => `offer_${id}` === offerId || id === offerId)
  return rows.map(({ id, data }) => offer(data, id))
}

async function findDeliveryByOffer(partnerUid, offerId) {
  const id = offerId.startsWith('offer_') ? offerId.slice('offer_'.length) : offerId
  const { data } = await readDelivery(id)
  if (String(data.partnerUid || '') !== partnerUid) {
    throw new ApiError(403, 'FORBIDDEN', 'This offer is not assigned to this partner.')
  }
  return { id, data }
}

async function partnerAction(req, path, body) {
  const { decoded } = await requireDeliveryPartner(req)
  const uid = String(decoded.uid)
  const match = routeMatch(path, /^\/v1\/partner\/offers\/([^/]+)\/(accept|reject)$/)
  if (match) {
    const [, offerId, action] = match
    const { id, data } = await findDeliveryByOffer(uid, offerId)
    const now = new Date().toISOString()
    const events = Array.isArray(data.events) ? data.events : []
    if (action === 'accept') {
      if (data.status === 'accepted') return { offer: offer(data, id), job: adminJob(data, id) }
      if (data.status !== 'assigned') throw new ApiError(409, 'INVALID_TRANSITION', 'This offer is no longer available.')
      if (data.expiresAt && Date.parse(data.expiresAt) <= Date.now()) throw new ApiError(409, 'OFFER_EXPIRED', 'This offer has expired.')
      if (data.partnerResponse?.decision === 'rejected') throw new ApiError(409, 'OFFER_ALREADY_ACCEPTED', 'This offer was already rejected.')
      const acceptanceUpdate = {
        status: 'accepted',
        adminStatus: 'Assigned',
        acceptedAt: now,
        events: [...events, { status: 'accepted', at: now }],
        updatedAt: now,
      }
      if (!text(data.deliveryCodeHash)) {
        const codeFields = buildAcceptanceCodeFields({
          config: codeConfigOrThrow(),
          deliveryId: id,
          data,
          now: Date.parse(now),
        })
        if (codeFields) Object.assign(acceptanceUpdate, codeFields)
      }
      await db.collection('deliveries').doc(id).update(acceptanceUpdate)
      await writeIntegrationAudit('gateway_offer_accepted', {
        deliveryId: id,
        partnerUid: uid,
        codeIssued: !text(data.deliveryCodeHash),
      })
      const fresh = await readDelivery(id)
      return { offer: offer(fresh.data, id), job: adminJob(fresh.data, id) }
    }
    if (data.status !== 'assigned') throw new ApiError(409, 'INVALID_TRANSITION', 'Only an offered job can be rejected.')
    const rejectedPartnerUids = Array.isArray(data.rejectedPartnerUids)
      ? data.rejectedPartnerUids.map(String)
      : []
    if (!rejectedPartnerUids.includes(uid)) rejectedPartnerUids.push(uid)
    await db.collection('deliveries').doc(id).update({
      partnerResponse: {
        decision: 'rejected',
        at: now,
        ...(text(body.reason) ? { reason: text(body.reason).slice(0, 160) } : {}),
      },
      rejectedPartnerUids,
      updatedAt: now,
    })
    const fresh = await readDelivery(id)
    return { offer: offer(fresh.data, id), job: adminJob(fresh.data, id) }
  }

  const jobMatch = routeMatch(path, /^\/v1\/partner\/jobs\/([^/]+)\/(status|progress|pickup|location|verify-code|complete)$/)
  if (!jobMatch) throw new ApiError(404, 'NOT_FOUND', 'Unknown partner endpoint.')
  const [, jobId, action] = jobMatch
  const { data } = await readDelivery(jobId)
  if (String(data.partnerUid || '') !== uid) throw new ApiError(403, 'FORBIDDEN', 'This delivery is not assigned to this partner.')
  const now = new Date().toISOString()
  const events = Array.isArray(data.events) ? data.events : []

  if (action === 'status') {
    return { status: apiStatusOf(data), events: events.map((event, index) => apiEvent(event, index)), updatedAt: data.updatedAt || now, serverTime: now }
  }

  if (action === 'progress') {
    const event = text(body.event).toUpperCase()
    const transitions = {
      PICKUP_ARRIVED: { from: ['accepted'], to: 'pickup_arrived' },
      IN_TRANSIT: { from: ['picked_up'], to: 'in_transit' },
      DROP_ARRIVED: { from: ['in_transit'], to: 'drop_arrived' },
    }
    const rule = transitions[event]
    if (!rule || !rule.from.includes(String(data.status))) {
      throw new ApiError(409, 'INVALID_TRANSITION', 'This progress step is not allowed.')
    }
    await db.collection('deliveries').doc(jobId).update({
      status: rule.to,
      adminStatus: adminStatus(rule.to),
      events: [...events, { status: rule.to, at: now }],
      updatedAt: now,
    })
    const fresh = await readDelivery(jobId)
    return { job: adminJob(fresh.data, jobId), status: adminStatus(rule.to) }
  }

  if (action === 'pickup') {
    if (!['accepted', 'pickup_arrived'].includes(String(data.status))) {
      throw new ApiError(409, 'INVALID_TRANSITION', 'Reach the pickup before confirming it.')
    }
    const nextEvents = [...events]
    if (data.status === 'accepted') nextEvents.push({ status: 'pickup_arrived', at: now })
    nextEvents.push({ status: 'picked_up', at: now })
    await db.collection('deliveries').doc(jobId).update({
      status: 'picked_up',
      adminStatus: 'In Transit',
      events: nextEvents,
      updatedAt: now,
    })
    const fresh = await readDelivery(jobId)
    return { job: adminJob(fresh.data, jobId) }
  }

  if (action === 'location') {
    if (!['accepted', 'pickup_arrived', 'picked_up', 'in_transit', 'drop_arrived'].includes(String(data.status))) {
      throw new ApiError(409, 'INVALID_TRANSITION', 'Location updates are only allowed during an active job.')
    }
    const latitude = Number(body.latitude)
    const longitude = Number(body.longitude)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Valid latitude and longitude are required.')
    }
    const accuracy = Number(body.accuracy)
    await db.collection('deliveries').doc(jobId).update({
      currentLocation: {
        latitude,
        longitude,
        accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null,
        updatedAt: now,
      },
      updatedAt: now,
    })
    return { accepted: true, updatedAt: now }
  }

  if (action === 'verify-code') {
    const config = codeConfigOrThrow()
    if (String(data.status) !== 'drop_arrived') {
      throw new ApiError(409, 'INVALID_TRANSITION', 'Reach the drop location before verifying the code.')
    }
    const lockedUntil = Number(data.deliveryCodeLockedUntilMs) || 0
    if (lockedUntil > Date.now()) {
      throw new ApiError(423, 'CODE_LOCKED', 'Too many incorrect attempts. Ask the buyer for a new code.', {
        retryAfterSeconds: Math.ceil((lockedUntil - Date.now()) / 1000),
      })
    }
    const hash = text(data.deliveryCodeHash)
    const salt = text(data.deliveryCodeSalt)
    const version = Number(data.deliveryCodeVersion) || 0
    const expires = Number(data.deliveryCodeExpiresAt) || 0
    if (!hash || !salt || !version) throw new ApiError(409, 'CODE_NOT_ISSUED', 'No delivery code has been issued.')
    if (!expires || expires <= Date.now()) throw new ApiError(410, 'CODE_EXPIRED', 'The delivery code has expired.')
    if (!/^\d{4}$/.test(text(body.code))) throw new ApiError(400, 'VALIDATION_ERROR', 'Enter the four-digit code.')
    const expected = hashCode(config.pepper, jobId, text(body.code), salt, version)
    if (!safeEqualHex(expected, hash)) {
      const attempts = (Number(data.deliveryCodeAttemptCount) || 0) + 1
      await db.collection('deliveries').doc(jobId).update({
        deliveryCodeAttemptCount: attempts,
        deliveryCodeLockedUntilMs: attempts >= 5 ? Date.now() + 15 * 60_000 : 0,
        updatedAt: now,
      })
      throw new ApiError(422, 'CODE_INVALID', 'Incorrect delivery code.', {
        attemptsRemaining: Math.max(0, 5 - attempts),
      })
    }
    const token = crypto.randomBytes(32).toString('hex')
    const tokenExpires = Date.now() + CODE_TOKEN_TTL_MS
    await db.collection('deliveries').doc(jobId).update({
      completionTokenHash: sha256(token),
      completionTokenExpiresAt: tokenExpires,
      completionTokenPartnerUid: uid,
      updatedAt: now,
    })
    return {
      valid: true,
      verificationToken: token,
      expiresAt: new Date(tokenExpires).toISOString(),
      attemptsRemaining: Math.max(0, 5 - (Number(data.deliveryCodeAttemptCount) || 0)),
    }
  }

  if (action === 'complete') {
    const token = text(body.verificationToken)
    const tokenHash = text(data.completionTokenHash)
    const tokenExpires = Number(data.completionTokenExpiresAt) || 0
    if (!token || !tokenHash || tokenHash !== sha256(token) || tokenExpires <= Date.now() || text(data.completionTokenPartnerUid) !== uid) {
      throw new ApiError(409, 'INVALID_TRANSITION', 'The verification token is invalid or expired.')
    }
    if (String(data.status) === 'delivered') return { job: adminJob(data, jobId) }
    if (String(data.status) !== 'drop_arrived') throw new ApiError(409, 'INVALID_TRANSITION', 'The delivery is not at the drop location.')
    const proof = body.proof && typeof body.proof === 'object' ? body.proof : {}
    const completedAt = new Date().toISOString()
    const nextProof = {
      method: 'otp',
      verifiedAt: completedAt,
      ...(text(proof.recipientName) ? { recipientName: text(proof.recipientName).slice(0, 80) } : {}),
      ...(text(proof.note) ? { note: text(proof.note).slice(0, 280) } : {}),
      ...(Number.isFinite(Number(proof.latitude)) ? { latitude: Number(proof.latitude) } : {}),
      ...(Number.isFinite(Number(proof.longitude)) ? { longitude: Number(proof.longitude) } : {}),
      ...(Number.isFinite(Number(proof.accuracy)) ? { accuracy: Number(proof.accuracy) } : {}),
    }
    await db.collection('deliveries').doc(jobId).update({
      status: 'delivered',
      adminStatus: 'Completed',
      completedAt,
      proof: nextProof,
      events: [...events, { status: 'delivered', at: completedAt }],
      updatedAt: completedAt,
      deliveryCodeConsumedAt: Date.now(),
      deliveryCodeHash: null,
      deliveryCodeCiphertext: null,
      deliveryCodeIv: null,
      deliveryCodeTag: null,
      completionTokenHash: null,
      completionTokenExpiresAt: 0,
      completionTokenPartnerUid: null,
    })
    await writeIntegrationAudit('gateway_delivery_completed', { deliveryId: jobId, partnerUid: uid })
    const fresh = await readDelivery(jobId)
    return { job: adminJob(fresh.data, jobId), verified: true, deliveryStatus: 'delivered' }
  }

  throw new ApiError(404, 'NOT_FOUND', 'Unknown partner endpoint.')
}

async function handle(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).send('')
  const path = pathOf(req)
  const body = bodyOf(req.body)
  if (/\/(verify-code|complete)$/.test(path) && !['POST'].includes(req.method)) {
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'POST required.')
  }

  if (path === '/v1/auth/partner/session' && req.method === 'POST') {
    return json(res, 200, await partnerSession(req))
  }
  if (path === '/v1/admin/session' && req.method === 'GET') {
    return json(res, 200, await adminSession(req))
  }
  if (path === '/v1/internal/offers/expire-due' && req.method === 'POST') {
    await requireAdmin(req)
    const result = await expireDueOffers(new Date())
    return json(res, 200, {
      expired: result.expired,
      offerIds: result.assignments.map((item) => item.deliveryId),
      assignments: result.assignments,
    })
  }
  if (path === '/v1/admin/delivery-jobs' && req.method === 'GET') {
    await requireAdmin(req)
    return json(res, 200, await listJobs(req.query || {}))
  }
  if (path === '/v1/admin/delivery-jobs' && req.method === 'POST') {
    const admin = await requireAdmin(req)
    return json(res, 201, await createManualJob(req, body, admin))
  }
  const adminJobMatch = routeMatch(path, /^\/v1\/admin\/delivery-jobs\/([^/]+)$/)
  if (adminJobMatch && req.method === 'GET') {
    await requireAdmin(req)
    const { id, data } = await readDelivery(adminJobMatch[0])
    return json(res, 200, adminJob(data, id))
  }
  const adminJobAction = routeMatch(path, /^\/v1\/admin\/delivery-jobs\/([^/]+)\/(delivery-code|offers|cancel)$/)
  if (adminJobAction && req.method === 'POST') {
    const admin = await requireAdmin(req)
    const [jobId, action] = adminJobAction
    if (action === 'delivery-code') return json(res, 200, await issueCode(jobId, body, admin))
    if (action === 'cancel') {
      await db.collection('deliveries').doc(jobId).update({
        status: 'cancelled',
        adminStatus: 'Cancelled',
        cancellationReason: text(body.reason) || 'Cancelled by operations',
        updatedAt: new Date().toISOString(),
      })
      const fresh = await readDelivery(jobId)
      return json(res, 200, adminJob(fresh.data, jobId))
    }
    const partnerUid = text(body.partnerId)
    if (!partnerUid) throw new ApiError(400, 'VALIDATION_ERROR', 'partnerId is required.')
    const job = await assignPartner(jobId, partnerUid, admin, body.expiresInSeconds ? Number(body.expiresInSeconds) / 60 : undefined)
    return json(res, 200, offer(job, jobId))
  }
  const adminOfferAction = routeMatch(path, /^\/v1\/admin\/delivery-jobs\/([^/]+)\/offers\/([^/]+)\/(publish|withdraw|expire)$/)
  if (adminOfferAction && req.method === 'POST') {
    await requireAdmin(req)
    const [jobId, , action] = adminOfferAction
    if (action === 'withdraw' || action === 'expire') {
      await db.collection('deliveries').doc(jobId).update({
        partnerUid: '',
        status: 'unassigned',
        adminStatus: 'Pending',
        updatedAt: new Date().toISOString(),
      })
    }
    const { data } = await readDelivery(jobId)
    return json(res, 200, offer(data, jobId))
  }
  const adminReassign = routeMatch(path, /^\/v1\/admin\/delivery-jobs\/([^/]+)\/assignments\/([^/]+)\/reassign$/)
  if (adminReassign && req.method === 'POST') {
    const admin = await requireAdmin(req)
    const [jobId] = adminReassign
    const partnerUid = text(body.partnerId)
    if (!partnerUid) throw new ApiError(400, 'VALIDATION_ERROR', 'partnerId is required.')
    const job = await assignPartner(jobId, partnerUid, admin, body.expiresInSeconds ? Number(body.expiresInSeconds) / 60 : undefined)
    return json(res, 200, { assignment: { id: `assignment_${jobId}`, jobId, partnerId: partnerUid, status: 'ACTIVE' }, offer: offer(job, jobId) })
  }
  const adminEvents = routeMatch(path, /^\/v1\/admin\/delivery-jobs\/([^/]+)\/events$/)
  if (adminEvents && req.method === 'GET') {
    await requireAdmin(req)
    const { data } = await readDelivery(adminEvents[0])
    return json(res, 200, {
      items: (Array.isArray(data.events) ? data.events : []).map((event, index) => ({ ...apiEvent(event, index), jobId: adminEvents[0] })),
      nextCursor: null,
    })
  }

  if (path === '/v1/partner/offers' && req.method === 'GET') {
    const { decoded } = await requireDeliveryPartner(req)
    return json(res, 200, { data: await partnerOffers(String(decoded.uid)) })
  }
  const partnerOffer = routeMatch(path, /^\/v1\/partner\/offers\/([^/]+)$/)
  if (partnerOffer && req.method === 'GET') {
    const { decoded } = await requireDeliveryPartner(req)
    const offers = await partnerOffers(String(decoded.uid), partnerOffer[0])
    if (!offers.length) throw new ApiError(404, 'NOT_FOUND', 'Offer not found.')
    return json(res, 200, offers[0])
  }
  if (path === '/v1/partner/jobs' && req.method === 'GET') {
    const { decoded } = await requireDeliveryPartner(req)
    const snap = await activeJobs(String(decoded.uid))
    return json(res, 200, {
      data: snap.docs
        .map((docSnap) => ({ id: docSnap.id, data: docSnap.data() }))
        .filter(({ data }) => String(data.status || '') !== 'unassigned')
        .map(({ id, data }) => adminJob(data, id)),
    })
  }
  const partnerJob = routeMatch(path, /^\/v1\/partner\/jobs\/([^/]+)$/)
  if (partnerJob && req.method === 'GET') {
    const { decoded } = await requireDeliveryPartner(req)
    const { id, data } = await readDelivery(partnerJob[0])
    if (String(data.partnerUid || '') !== String(decoded.uid)) throw new ApiError(403, 'FORBIDDEN', 'Not assigned.')
    return json(res, 200, adminJob(data, id))
  }
  const partnerStatusGet = routeMatch(path, /^\/v1\/partner\/jobs\/([^/]+)\/status$/)
  if (partnerStatusGet && req.method === 'GET') {
    const { decoded } = await requireDeliveryPartner(req)
    const { data } = await readDelivery(partnerStatusGet[0])
    if (String(data.partnerUid || '') !== String(decoded.uid)) throw new ApiError(403, 'FORBIDDEN', 'Not assigned.')
    return json(res, 200, {
      status: apiStatusOf(data),
      events: (Array.isArray(data.events) ? data.events : []).map((event, index) => apiEvent(event, index)),
      updatedAt: data.updatedAt || new Date().toISOString(),
      serverTime: new Date().toISOString(),
    })
  }
  if (path === '/v1/partner/referral/verify-shop' && req.method === 'POST') {
    await requireDeliveryPartnerRecord(req)
    if (!isNomadReadReady()) {
      throw new ApiError(
        503,
        'nomad_integration_unconfigured',
        'The read-only NOMAD service account is not configured.',
      )
    }
    const shopName = text(body.shopName)
    if (!shopName || shopName.length > 120) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'A shop name is required.')
    }
    const candidate = await readShopByName(shopName)
    return json(res, 200, shopVerificationResult(candidate, shopName))
  }
  if (path.startsWith('/v1/partner/')) {
    if (req.method !== 'POST') return fail(res, 405, 'METHOD_NOT_ALLOWED', 'POST required.')
    return json(res, 200, await partnerAction(req, path, body))
  }

  return fail(res, 404, 'NOT_FOUND', 'Unknown delivery endpoint.')
}

export const deliveryApi = onRequest(
  { region: REGION, cors: gatewayCors(), timeoutSeconds: 60 },
  async (req, res) => {
    try {
      return await handle(req, res)
    } catch (error) {
      return sendError(res, error)
    }
  },
)
