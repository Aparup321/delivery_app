import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CODE_MAX_ATTEMPTS,
  adminStatusFor,
  canTransition,
  canonicalPayload,
  codeAttemptDecision,
  deliveryCodeMatches,
  hashDeliveryCode,
  isOfferExpired,
  nextDeliveryStatus,
  registerFailedCodeAttempt,
  validateBatchChildren,
  validateManualOrder,
  type ManualOrderInput,
} from '../src/domain/delivery.ts'

const baseOrder: ManualOrderInput = {
  category: 'Grocery',
  pickup: {
    name: 'FreshMart',
    address: 'Park Street',
    latitude: 22.55,
    longitude: 88.35,
  },
  destination: {
    name: 'Buyer',
    address: 'Salt Lake',
    latitude: 22.58,
    longitude: 88.41,
  },
  distanceKm: 4.2,
  etaMinutes: 16,
  earnings: 90,
  itemCount: 4,
  paymentMode: 'Prepaid',
  customerName: 'A Buyer',
  customerPhone: '+91 98300 12345',
}

test('delivery state machine moves one step forward', () => {
  assert.equal(nextDeliveryStatus('accepted'), 'pickup_arrived')
  assert.equal(nextDeliveryStatus('pickup_arrived'), 'picked_up')
  assert.equal(nextDeliveryStatus('picked_up'), 'in_transit')
  assert.equal(nextDeliveryStatus('in_transit'), 'drop_arrived')
  assert.equal(nextDeliveryStatus('drop_arrived'), 'delivered')
  assert.equal(nextDeliveryStatus('delivered'), null)
})

test('delivery state machine rejects skips and terminal moves', () => {
  assert.equal(canTransition('accepted', 'pickup_arrived'), true)
  assert.equal(canTransition('accepted', 'delivered'), false)
  assert.equal(canTransition('delivered', 'cancelled'), false)
  assert.equal(canTransition('assigned', 'cancelled'), false)
  assert.equal(canTransition('drop_arrived', 'cancelled'), true)
})

test('admin status mirrors the console workflow', () => {
  assert.equal(adminStatusFor('assigned'), 'Pending')
  assert.equal(adminStatusFor('accepted'), 'Assigned')
  assert.equal(adminStatusFor('picked_up'), 'In Transit')
  assert.equal(adminStatusFor('delivered'), 'Completed')
  assert.equal(adminStatusFor('cancelled'), 'Cancelled')
})

test('offer expiry is server-evaluated', () => {
  const now = new Date('2026-12-10T10:00:00.000Z')
  assert.equal(isOfferExpired('2026-12-10T10:01:00.000Z', now), false)
  assert.equal(isOfferExpired('2026-12-10T09:59:00.000Z', now), true)
  assert.equal(isOfferExpired(null, now), false)
  assert.equal(isOfferExpired('not-a-date', now), true)
})

test('delivery code is compared through an HMAC', () => {
  const pepper = 'a-test-pepper-that-is-long-enough'
  const hash = hashDeliveryCode(pepper, 'DLV-1', '4821')
  assert.equal(deliveryCodeMatches(pepper, 'DLV-1', '4821', hash), true)
  assert.equal(deliveryCodeMatches(pepper, 'DLV-1', '1234', hash), false)
  assert.equal(deliveryCodeMatches(pepper, 'DLV-2', '4821', hash), false)
  assert.equal(deliveryCodeMatches(pepper, 'DLV-1', '482', hash), false)
})

test('failed code attempts lock after the limit', () => {
  const now = new Date('2026-12-10T10:00:00.000Z')
  let state = { attempts: 0, lockedUntil: null as string | null }
  assert.equal(codeAttemptDecision(state, now), 'ok')

  for (let attempt = 1; attempt < CODE_MAX_ATTEMPTS; attempt += 1) {
    state = registerFailedCodeAttempt(state, now)
    assert.equal(codeAttemptDecision(state, now), 'ok')
  }

  state = registerFailedCodeAttempt(state, now)
  assert.equal(codeAttemptDecision(state, now), 'locked')
  assert.ok(state.lockedUntil)
  assert.equal(
    codeAttemptDecision(state, new Date('2030-01-01T00:00:00.000Z')),
    'exhausted',
  )
})

test('manual order normalisation masks the phone and keeps audit provenance', () => {
  const order = validateManualOrder(baseOrder, new Date('2026-12-10T10:00:00.000Z'))
  assert.equal(order.deliveryId.startsWith('DLV-'), true)
  assert.equal(order.customerPhoneMasked, '+91 ••••• 2345')
  assert.equal(order.expiresInMinutes, 10)
  assert.equal(order.earnings, 90)
})

test('manual order rejects unsafe ids and invalid coordinates', () => {
  assert.throws(
    () => validateManualOrder({ ...baseOrder, deliveryId: '../bad' }),
    /deliveryId/,
  )
  assert.throws(
    () =>
      validateManualOrder({
        ...baseOrder,
        pickup: { ...baseOrder.pickup, latitude: 100 },
      }),
    /latitude/,
  )
  assert.throws(
    () => validateManualOrder({ ...baseOrder, paymentMode: 'Crypto' }),
    /paymentMode/,
  )
})

test('batch validation accepts 2-3 unique children', () => {
  const children = validateBatchChildren(
    [
      { deliveryId: 'DLV-2', batchSequence: 2 },
      { deliveryId: 'DLV-1', batchSequence: 1 },
    ],
    2,
  )
  assert.deepEqual(
    children.map((child) => child.deliveryId),
    ['DLV-1', 'DLV-2'],
  )
  assert.throws(
    () =>
      validateBatchChildren(
        [
          { deliveryId: 'DLV-1', batchSequence: 1 },
          { deliveryId: 'DLV-1', batchSequence: 2 },
        ],
        2,
      ),
    /unique/,
  )
  assert.throws(
    () => validateBatchChildren([{ deliveryId: 'DLV-1', batchSequence: 1 }], 1),
    /two or three/,
  )
})

test('canonical payload is stable regardless of key order', () => {
  assert.equal(
    canonicalPayload({ b: 2, a: { d: 4, c: 3 } }),
    canonicalPayload({ a: { c: 3, d: 4 }, b: 2 }),
  )
  assert.notEqual(canonicalPayload({ a: 1 }), canonicalPayload({ a: 2 }))
})
