/**
 * Pure adapters for the `/v1` gateway.
 *
 * Existing delivery documents are flat `deliveries/{id}` records. The newer
 * Admin/Partner clients use the versioned API shape. These helpers translate
 * without changing Firestore rules or adding a second data model.
 */

import crypto from 'node:crypto'
import { encryptCode, hashCode, newCode } from './code.js'
import { maskPhone } from './integration-domain.js'

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function number(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function paise(rupees) {
  const n = Number(rupees)
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}

function rupeesFromPaise(paiseValue) {
  const n = Number(paiseValue)
  return Number.isFinite(n) ? Math.round(n) / 100 : 0
}

function iso(value) {
  if (!value) return null
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value).toISOString()
  if (typeof value?.toDate === 'function') {
    try {
      return value.toDate().toISOString()
    } catch {
      return null
    }
  }
  if (typeof value?.seconds === 'number') return new Date(value.seconds * 1000).toISOString()
  return null
}

export function apiStatus(status) {
  const raw = text(status).toLowerCase()
  if (raw === 'unassigned' || raw === 'draft') return 'READY_FOR_ASSIGNMENT'
  if (raw === 'assigned') return 'OFFERED'
  if (raw === 'accepted') return 'ACCEPTED'
  if (raw === 'pickup_arrived') return 'PICKUP_ARRIVED'
  if (raw === 'picked_up') return 'PICKED_UP'
  if (raw === 'in_transit') return 'IN_TRANSIT'
  if (raw === 'drop_arrived') return 'DROP_ARRIVED'
  if (raw === 'delivered') return 'DELIVERED'
  if (raw === 'cancelled') return 'CANCELLED'
  return 'READY_FOR_ASSIGNMENT'
}

export function offerStatus(data, now = Date.now()) {
  if (text(data?.partnerResponse?.decision) === 'rejected') return 'REJECTED'
  const raw = text(data?.status).toLowerCase()
  if (raw === 'accepted' || raw === 'pickup_arrived' || raw === 'picked_up' || raw === 'in_transit' || raw === 'drop_arrived' || raw === 'delivered') return 'ACCEPTED'
  if (raw === 'cancelled') return 'WITHDRAWN'
  const expires = Date.parse(text(data?.expiresAt))
  if (Number.isFinite(expires) && expires <= now) return 'EXPIRED'
  if (text(data?.partnerUid)) return 'PUBLISHED'
  return 'DRAFT'
}

function externalReference(data) {
  const provenance = data?.provenance && typeof data.provenance === 'object' ? data.provenance : {}
  const ref = provenance.externalReference
  if (ref && typeof ref === 'object') {
    return {
      system: text(ref.system) || 'manual',
      displayId: text(ref.displayId || data?.nomadOrderId || data?.deliveryId),
      trust: 'untrusted',
      note: text(ref.note) || null,
    }
  }
  return {
    system: data?.sourceSystem === 'nomad' ? 'nomad' : 'manual',
    displayId: text(data?.nomadOrderId || data?.displayId || data?.deliveryId),
    trust: 'untrusted',
    note: null,
  }
}

function provenance(data) {
  const value = data?.provenance && typeof data.provenance === 'object' ? data.provenance : {}
  return {
    orderData: text(value.orderData) || 'operator_entered',
    operatorVerification: value.operatorVerification || {
      method: 'in_person',
      verifiedBy: '',
      verifiedAt: iso(data?.createdAt) || new Date().toISOString(),
      evidenceRef: '',
    },
    externalReference: externalReference(data),
  }
}

export function adminJob(data, id = text(data?.deliveryId)) {
  const pickup = data?.pickup || {}
  const destination = data?.destination || {}
  const paymentMode = text(data?.paymentMode)
  const mode =
    paymentMode.toLowerCase().includes('cash')
      ? 'cod'
      : paymentMode.toLowerCase().includes('upi')
        ? 'upi'
        : 'prepaid'
  const partnerUid = text(data?.partnerUid)
  return {
    id,
    displayId: text(data?.displayId) || `#${id}`,
    sourceType: text(data?.sourceType).toLowerCase() === 'restaurant' || text(data?.category) === 'Restaurant' ? 'restaurant' : 'grocery',
    externalReference: externalReference(data),
    provenance: provenance(data),
    seller: {
      name: text(pickup.name) || 'Pickup',
      shopId: text(data?.nomadShopId) || null,
      phoneMasked: maskPhone(data?.sellerPhone),
      address: text(pickup.address),
    },
    buyer: {
      name: text(data?.customerName) || 'Customer',
      phoneMasked: text(data?.customerPhoneMasked) || maskPhone(data?.customerPhone),
      address: text(destination.address),
      instructions: text(data?.note) || null,
    },
    pickup: {
      name: text(pickup.name) || 'Pickup',
      address: text(pickup.address),
      latitude: number(pickup.latitude),
      longitude: number(pickup.longitude),
    },
    drop: {
      name: text(destination.name) || 'Delivery address',
      address: text(destination.address),
      latitude: number(destination.latitude),
      longitude: number(destination.longitude),
    },
    package: {
      itemCount: Math.max(0, Math.round(number(data?.itemCount))),
      weightKg: null,
      description: null,
    },
    payment: {
      mode,
      orderValuePaise: paise(data?.orderValue),
      collectAmountPaise: paise(data?.collectAmount),
      partnerEarningsPaise: paise(data?.earnings),
      earningsPaise: paise(data?.earnings),
    },
    schedule: {
      pickupAfter: iso(data?.requestedAt),
      deliverBy: iso(data?.expiresAt),
    },
    status: apiStatus(data?.status),
    deliveryCode: {
      issued: Boolean(text(data?.deliveryCodeHash)),
      version: number(data?.deliveryCodeVersion) || null,
      issuedAt: iso(data?.deliveryCodeIssuedAtMs || data?.deliveryCodeIssuedAt),
      expiresAt: iso(data?.deliveryCodeExpiresAtMs || data?.deliveryCodeExpiresAt),
      consumedAt: iso(data?.deliveryCodeConsumedAtMs || data?.deliveryCodeConsumedAt),
      attemptsRemaining: null,
      lockedUntil: iso(data?.deliveryCodeLockedUntilMs),
    },
    activeOfferId: partnerUid ? `offer_${id}` : null,
    activeAssignmentId: partnerUid ? `assignment_${id}` : null,
    version: number(data?.version) || 1,
    createdAt: iso(data?.createdAt) || new Date().toISOString(),
    updatedAt: iso(data?.updatedAt) || new Date().toISOString(),
    distanceKm: number(data?.distanceKm),
    etaMinutes: number(data?.etaMinutes),
    earnings: number(data?.earnings),
    itemCount: Math.max(0, Math.round(number(data?.itemCount))),
    ...(text(data?.batchId) ? { batchId: text(data.batchId) } : {}),
    ...(number(data?.batchSize) ? { batchSize: number(data.batchSize) } : {}),
    ...(number(data?.batchSequence) ? { batchSequence: number(data.batchSequence) } : {}),
  }
}

export function offer(data, id = text(data?.deliveryId), now = Date.now()) {
  const status = offerStatus(data, now)
  const offerId = `offer_${id}`
  return {
    id: offerId,
    jobId: id,
    partnerId: text(data?.partnerUid),
    status,
    expiresAt: iso(data?.expiresAt),
    createdAt: iso(data?.requestedAt || data?.createdAt),
    respondedAt: iso(data?.acceptedAt || data?.partnerResponse?.at),
    rejectionReason: text(data?.partnerResponse?.reason) || null,
    version: number(data?.version) || 1,
    job: adminJob(data, id),
  }
}

export function bodyOf(value) {
  return value && typeof value === 'object' ? value : {}
}

export function validateManualJob(body) {
  if (!body || typeof body !== 'object') throw new Error('A job body is required.')
  if (!['grocery', 'restaurant'].includes(String(body.sourceType))) {
    throw new Error('sourceType must be grocery or restaurant.')
  }
  const seller = body.seller || {}
  const buyer = body.buyer || {}
  if (!text(seller.name) || !text(seller.phone) || !text(seller.address)) {
    throw new Error('Seller name, phone and address are required.')
  }
  if (!text(buyer.name) || !text(buyer.phone) || !text(buyer.address)) {
    throw new Error('Buyer name, phone and address are required.')
  }
  const hasCoordinate = (value) =>
    value !== null &&
    value !== undefined &&
    value !== '' &&
    Number.isFinite(Number(value))
  if (!hasCoordinate(seller.latitude) || !hasCoordinate(seller.longitude)) {
    throw new Error('Pickup coordinates are required.')
  }
  if (!hasCoordinate(buyer.latitude) || !hasCoordinate(buyer.longitude)) {
    throw new Error('Drop coordinates are required.')
  }
  if (!body.operatorVerification || typeof body.operatorVerification !== 'object') {
    throw new Error('operatorVerification is required.')
  }
  if (!text(body.operatorVerification.evidenceRef)) {
    throw new Error('operatorVerification.evidenceRef is required.')
  }
  return { seller, buyer }
}

function haversineKm(left, right) {
  const lat1 = Number(left.latitude)
  const lon1 = Number(left.longitude)
  const lat2 = Number(right.latitude)
  const lon2 = Number(right.longitude)
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null
  const toRad = (value) => (value * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function buildManualJob(body, admin, now = new Date(), deliveryId = `DLV-${crypto.randomBytes(6).toString('hex').toUpperCase()}`) {
  const { seller, buyer } = validateManualJob(body)
  const payment = body.payment || {}
  const packageInfo = body.package || {}
  const method = text(body.operatorVerification.method) || 'in_person'
  if (!['callback_seller', 'callback_buyer', 'in_person', 'seller_ticket'].includes(method)) {
    throw new Error('operatorVerification.method is not supported.')
  }
  const at = now.toISOString()
  const pickup = {
    name: text(seller.name),
    address: text(seller.address),
    latitude: Number(seller.latitude),
    longitude: Number(seller.longitude),
  }
  const destination = {
    name: text(buyer.name),
    address: text(buyer.address),
    latitude: Number(buyer.latitude),
    longitude: Number(buyer.longitude),
  }
  const phone = text(buyer.phone).replace(/\D/g, '')
  const mode = String(payment.mode || 'prepaid').toLowerCase()
  return {
    deliveryId,
    displayId: `#${deliveryId}`,
    partnerUid: '',
    partnerName: '',
    vehicleType: '',
    partnerPhone: '',
    source: 'live',
    sourceSystem: 'manual',
    sourceType: String(body.sourceType),
    sourceDocumentId: text(body.sourceDocumentId) || null,
    nomadOrderId: null,
    nomadSellerId: null,
    nomadShopId: null,
    category: body.sourceType === 'restaurant' ? 'Restaurant' : 'Grocery',
    status: 'unassigned',
    adminStatus: 'Pending',
    pickup,
    destination,
    distanceKm: Math.round((haversineKm(pickup, destination) ?? 0) * 10) / 10,
    etaMinutes: 30,
    earnings: 0,
    itemCount: Math.max(0, Math.round(Number(packageInfo.itemCount) || 0)),
    paymentMode:
      mode === 'cod' ? 'Cash on delivery' : mode === 'upi' ? 'UPI' : 'Prepaid',
    customerName: text(buyer.name),
    customerPhone: phone,
    customerPhoneMasked: maskPhone(phone),
    customerUid: null,
    orderValue: rupeesFromPaise(payment.orderValuePaise),
    collectAmount: mode === 'cod' ? rupeesFromPaise(payment.collectAmountPaise) : null,
    note: text(buyer.instructions) || null,
    dropOtp: null,
    expiresAt: new Date(
      now.getTime() + OFFER_DEFAULT_TTL_MINUTES * 60_000,
    ).toISOString(),
    requestedAt: at,
    acceptedAt: null,
    completedAt: null,
    cancellationReason: null,
    proof: null,
    events: [],
    currentLocation: null,
    createdAt: at,
    updatedAt: at,
    provenance: {
      orderData: 'operator_entered',
      operatorVerification: {
        method,
        verifiedBy: admin.uid,
        verifiedAt: text(body.operatorVerification.verifiedAt) || at,
        evidenceRef: text(body.operatorVerification.evidenceRef),
      },
      externalReference: {
        system: 'manual',
        trust: 'untrusted',
        displayId: text(body.externalReference?.displayId),
        note: text(body.externalReference?.note) || null,
      },
    },
  }
}

export function apiEvent(event, index = 0) {
  return {
    id: `event_${index}`,
    jobId: '',
    type: String(event?.status || '').toUpperCase(),
    actorType: 'system',
    actorId: null,
    at: iso(event?.at) || new Date().toISOString(),
    data: null,
  }
}

export const OFFER_DEFAULT_TTL_MINUTES = 2
export const CODE_TTL_MS = 24 * 60 * 60 * 1000

/** Clamp an operator-supplied offer window; the default is two minutes. */
export function normalizeOfferTtlMinutes(
  value,
  fallback = OFFER_DEFAULT_TTL_MINUTES,
) {
  const minutes = Number(value)
  if (!Number.isFinite(minutes)) return fallback
  return Math.max(1, Math.min(120, minutes))
}

/**
 * Builds the standard delivery-code fields for an acceptance update.
 * An existing admin-issued code is never rotated by acceptance: the caller
 * receives `null` and keeps the current code fields untouched.
 */
export function buildAcceptanceCodeFields({
  config,
  deliveryId,
  data = {},
  now = Date.now(),
  ttlMs = CODE_TTL_MS,
}) {
  if (text(data.deliveryCodeHash)) return null
  if (!config?.key || !config?.pepper) {
    throw new Error('Delivery code configuration is required')
  }

  const code = newCode()
  const salt = crypto.randomBytes(16).toString('hex')
  const version = (Number(data.deliveryCodeVersion) || 0) + 1
  const encrypted = encryptCode(config.key, deliveryId, code, version)

  return {
    deliveryCodeHash: hashCode(config.pepper, deliveryId, code, salt, version),
    deliveryCodeSalt: salt,
    deliveryCodeVersion: version,
    deliveryCodeIssuedAt: now,
    deliveryCodeExpiresAt: now + ttlMs,
    deliveryCodeAttemptCount: 0,
    deliveryCodeLockedUntilMs: 0,
    deliveryCodeConsumedAt: null,
    deliveryCodeCiphertext: encrypted.ciphertext,
    deliveryCodeIv: encrypted.iv,
    deliveryCodeTag: encrypted.tag,
  }
}

/**
 * Eligible partners for automatic reassignment, nearest first. Approved,
 * active and online partners only; a partner who already rejected the job is
 * skipped. Partners without a recent location are not ranked.
 */
export function rankPartnerCandidates(
  pickup,
  partners,
  rejectedPartnerUids = [],
) {
  const rejected = new Set(
    (Array.isArray(rejectedPartnerUids) ? rejectedPartnerUids : [])
      .map((value) => text(value))
      .filter(Boolean),
  )
  const ranked = []

  for (const partner of Array.isArray(partners) ? partners : []) {
    const partnerUid = text(partner?.uid || partner?.id)
    if (!partnerUid || rejected.has(partnerUid)) continue
    if (String(partner?.applicationStatus || '').toLowerCase() !== 'approved') continue
    if (String(partner?.status || '').toLowerCase() !== 'active') continue
    if (partner?.isOnline !== true) continue
    const distanceKm = haversineKm(pickup, partner?.lastLocation)
    if (distanceKm === null) continue
    ranked.push({ partnerUid, distanceKm: Math.round(distanceKm * 100) / 100 })
  }

  return ranked.sort((left, right) => left.distanceKm - right.distanceKm)
}

/** Stable shape for the partner shop-name verification endpoint. */
export function shopVerificationResult(candidate, requestedName) {
  if (!candidate) {
    return { exists: false, shopId: null, shopName: null }
  }
  return {
    exists: true,
    shopId: text(candidate.id || candidate.shopId || candidate.sellerId),
    shopName:
      text(candidate.name || candidate.shopName || candidate.displayName) ||
      text(requestedName),
  }
}

