import test from 'node:test'
import assert from 'node:assert/strict'
import { codeConfig, decryptCode } from './code.js'
import {
  adminJob,
  apiStatus,
  buildAcceptanceCodeFields,
  buildManualJob,
  offer,
  offerStatus,
  normalizeOfferTtlMinutes,
  rankPartnerCandidates,
  shopVerificationResult,
  OFFER_DEFAULT_TTL_MINUTES,
} from './gateway-domain.js'

const BODY = {
  sourceType: 'grocery',
  externalReference: { system: 'manual', displayId: 'TICKET-1', note: 'operator note' },
  seller: {
    name: 'Shop',
    phone: '9000000001',
    address: 'Pickup address',
    latitude: 22.58,
    longitude: 88.46,
  },
  buyer: {
    name: 'Buyer',
    phone: '9000000002',
    address: 'Drop address',
    latitude: 22.57,
    longitude: 88.41,
    instructions: 'Gate 2',
  },
  package: { itemCount: 3 },
  payment: { mode: 'cod', orderValuePaise: 42000, collectAmountPaise: 42000 },
  schedule: { pickupAfter: '2026-12-10T10:00:00.000Z', deliverBy: null },
  operatorVerification: {
    method: 'callback_seller',
    verifiedAt: '2026-12-10T09:00:00.000Z',
    evidenceRef: 'OPS-1',
  },
}

const ADMIN = { uid: 'admin-1' }

test('manual job captures operator provenance and a canonical source-free record', () => {
  const doc = buildManualJob(
    BODY,
    ADMIN,
    new Date('2026-12-10T09:00:00.000Z'),
    'DLV-TEST-1',
  )
  assert.equal(doc.deliveryId, 'DLV-TEST-1')
  assert.equal(doc.status, 'unassigned')
  assert.equal(doc.sourceDocumentId, null)
  assert.equal(doc.customerPhoneMasked, '+91 ••••• 0002')
  assert.equal(doc.orderValue, 420)
  assert.equal(doc.collectAmount, 420)
  assert.equal(doc.provenance.orderData, 'operator_entered')
  assert.equal(doc.provenance.operatorVerification.verifiedBy, 'admin-1')
  assert.equal(doc.provenance.externalReference.trust, 'untrusted')
  assert.equal(doc.provenance.externalReference.displayId, 'TICKET-1')
  assert.equal(Object.prototype.hasOwnProperty.call(doc, 'buyerOtp'), false)
  assert.equal(doc.dropOtp, null)
})

test('manual job rejects missing verification evidence and coordinates', () => {
  assert.throws(
    () => buildManualJob({ ...BODY, operatorVerification: { method: 'in_person', evidenceRef: '' } }, ADMIN),
    /evidenceRef/,
  )
  assert.throws(
    () => buildManualJob({ ...BODY, seller: { ...BODY.seller, latitude: null } }, ADMIN),
    /coordinates/,
  )
})

test('admin API job has uppercase status and paise amounts', () => {
  const doc = buildManualJob(BODY, ADMIN, new Date('2026-12-10T09:00:00.000Z'), 'DLV-TEST-1')
  const job = adminJob(doc, 'DLV-TEST-1')
  assert.equal(job.id, 'DLV-TEST-1')
  assert.equal(job.status, 'READY_FOR_ASSIGNMENT')
  assert.equal(job.payment.orderValuePaise, 42000)
  assert.equal(job.payment.collectAmountPaise, 42000)
  assert.equal(job.buyer.phoneMasked, '+91 ••••• 0002')
  assert.equal(job.externalReference.trust, 'untrusted')
})

test('assigned jobs become OFFERED and accepted jobs become ACCEPTED', () => {
  const doc = buildManualJob(BODY, ADMIN, new Date('2026-12-10T09:00:00.000Z'), 'DLV-TEST-1')
  assert.equal(apiStatus('assigned'), 'OFFERED')
  assert.equal(adminJob({ ...doc, status: 'assigned', partnerUid: 'partner-1' }, 'DLV-TEST-1').status, 'OFFERED')
  assert.equal(apiStatus('accepted'), 'ACCEPTED')
  assert.equal(apiStatus('delivered'), 'DELIVERED')
  assert.equal(apiStatus('cancelled'), 'CANCELLED')
})

test('offers reflect acceptance, rejection and expiry', () => {
  const now = Date.parse('2026-12-10T09:00:00.000Z')
  const base = buildManualJob(BODY, ADMIN, new Date(now), 'DLV-TEST-1')
  assert.equal(offerStatus({ ...base, status: 'assigned', partnerUid: 'partner-1' }, now), 'PUBLISHED')
  assert.equal(offerStatus({ ...base, status: 'accepted', partnerUid: 'partner-1' }, now), 'ACCEPTED')
  assert.equal(
    offerStatus(
      { ...base, status: 'assigned', partnerUid: 'partner-1', partnerResponse: { decision: 'rejected' } },
      now,
    ),
    'REJECTED',
  )
  assert.equal(
    offerStatus({ ...base, status: 'assigned', partnerUid: 'partner-1', expiresAt: '2026-12-10T08:59:00.000Z' }, now),
    'EXPIRED',
  )
})

test('offer payload includes the job and stable synthetic id', () => {
  const doc = buildManualJob(BODY, ADMIN, new Date('2026-12-10T09:00:00.000Z'), 'DLV-TEST-1')
  const value = offer({ ...doc, status: 'assigned', partnerUid: 'partner-1' }, 'DLV-TEST-1')
  assert.equal(value.id, 'offer_DLV-TEST-1')
  assert.equal(value.jobId, 'DLV-TEST-1')
  assert.equal(value.partnerId, 'partner-1')
  assert.equal(value.job.id, 'DLV-TEST-1')
})

test('offer window defaults to two minutes and keeps the 1-120 clamp', () => {
  assert.equal(OFFER_DEFAULT_TTL_MINUTES, 2)
  assert.equal(normalizeOfferTtlMinutes(undefined), 2)
  assert.equal(normalizeOfferTtlMinutes(0.5), 1)
  assert.equal(normalizeOfferTtlMinutes(2), 2)
  assert.equal(normalizeOfferTtlMinutes(500), 120)
  assert.equal(normalizeOfferTtlMinutes('bad'), 2)
})

test('acceptance mints a standard code without rotating an existing one', () => {
  const config = codeConfig('test-only-pepper-0123456789abcdef')
  const now = Date.parse('2026-12-10T09:00:00.000Z')
  const fields = buildAcceptanceCodeFields({
    config,
    deliveryId: 'DLV-TEST-1',
    data: {},
    now,
  })
  assert.ok(fields)
  assert.equal(fields.deliveryCodeVersion, 1)
  assert.equal(fields.deliveryCodeIssuedAt, now)
  assert.equal(fields.deliveryCodeExpiresAt, now + 24 * 60 * 60 * 1000)
  assert.equal(fields.deliveryCodeAttemptCount, 0)
  assert.match(fields.deliveryCodeHash, /^[a-f0-9]{64}$/)
  const code = decryptCode(config.key, 'DLV-TEST-1', fields)
  assert.match(code, /^\d{4}$/)

  assert.equal(
    buildAcceptanceCodeFields({
      config,
      deliveryId: 'DLV-TEST-1',
      data: { deliveryCodeHash: 'existing' },
      now,
    }),
    null,
  )
})

test('nearest eligible partners are ranked, rejected and offline skipped', () => {
  const pickup = { latitude: 22.58, longitude: 88.46 }
  const ranked = rankPartnerCandidates(
    pickup,
    [
      { uid: 'far', applicationStatus: 'approved', status: 'active', isOnline: true, lastLocation: { latitude: 22.7, longitude: 88.6 } },
      { uid: 'near', applicationStatus: 'approved', status: 'active', isOnline: true, lastLocation: { latitude: 22.581, longitude: 88.461 } },
      { uid: 'rejected', applicationStatus: 'approved', status: 'active', isOnline: true, lastLocation: { latitude: 22.5801, longitude: 88.4601 } },
      { uid: 'offline', applicationStatus: 'approved', status: 'active', isOnline: false, lastLocation: { latitude: 22.5802, longitude: 88.4602 } },
      { uid: 'paused', applicationStatus: 'approved', status: 'paused', isOnline: true, lastLocation: { latitude: 22.5803, longitude: 88.4603 } },
    ],
    ['rejected'],
  )
  assert.deepEqual(ranked.map((entry) => entry.partnerUid), ['near', 'far'])
  assert.equal(ranked[0].distanceKm < ranked[1].distanceKm, true)
})

test('shop verification returns only the public match shape', () => {
  assert.deepEqual(shopVerificationResult(null, 'No Shop'), {
    exists: false,
    shopId: null,
    shopName: null,
  })
  assert.deepEqual(
    shopVerificationResult({ id: 'shop-1', name: 'Spice Villa' }, 'spice villa'),
    { exists: true, shopId: 'shop-1', shopName: 'Spice Villa' },
  )
})
