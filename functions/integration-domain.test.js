import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildDeliveryDocument,
  buyerCanReadDelivery,
  deliveryEligibility,
  generateDeliveryId,
  normalizeNomadOrder,
  publicAdminDelivery,
  publicBuyerDelivery,
  sellerCanReadDelivery,
} from './integration-domain.js'

const ORDER = {
  orderId: 'GRC-ORD-20261210-00042',
  module: 'grocery',
  shopType: 'grocer',
  status: 'ready',
  sellerId: 'seller-1',
  shopId: 'shop-1',
  sellerName: 'Nomad Fresh Basket',
  sellerPhone: '+919000000001',
  buyerName: 'Buyer One',
  buyerPhone: '+919000000002',
  buyerAddress: '12 Test Road',
  deliveryAddress: '12 Test Road, Flat 3',
  buyerLandmark: 'Near park',
  items: [
    { name: 'Rice', quantity: 2 },
    { name: 'Dal', quantity: 1 },
  ],
  total: 420,
  totalAmount: 420,
  paymentMode: 'cod',
  fulfillmentType: 'delivery',
  sellerLocation: { lat: 22.58, lng: 88.46 },
  buyerLocation: { lat: 22.57, lng: 88.41 },
  createdAt: '2026-12-10T09:00:00.000Z',
}

const SELLER = {
  id: 'seller-1',
  shopName: 'Nomad Fresh Basket',
  phone: '+919000000001',
  addressLine: 'Shop 1',
  city: 'Kolkata',
  pincode: '700156',
  location: { latitude: 22.58, longitude: 88.46 },
}

function delivery(overrides = {}) {
  return {
    deliveryId: 'DLV-1',
    displayId: '#DLV-1',
    status: 'assigned',
    category: 'Grocery',
    partnerName: 'Partner',
    partnerPhone: '+919000000003',
    customerName: 'Buyer One',
    customerPhone: '+919000000002',
    customerPhoneMasked: '+91 ••••• 0002',
    sourceDocumentId: 'nomad-order-1',
    nomadOrderId: 'GRC-ORD-20261210-00042',
    nomadSellerId: 'seller-1',
    nomadShopId: 'shop-1',
    events: [],
    ...overrides,
  }
}

test('grocery delivery orders are eligible; pickup and self-consumption are not', () => {
  assert.equal(deliveryEligibility(ORDER).eligible, true)
  assert.equal(
    deliveryEligibility({ ...ORDER, fulfillmentType: 'pickup' }).eligible,
    false,
  )
  assert.equal(
    deliveryEligibility({ ...ORDER, orderType: 'self_consumption' }).eligible,
    false,
  )
  assert.equal(
    deliveryEligibility({ ...ORDER, status: 'cancelled' }).eligible,
    false,
  )
  assert.equal(
    deliveryEligibility({ ...ORDER, module: 'service' }).eligible,
    false,
  )
})

test('NOMAD order normalizes into the shared delivery shape', () => {
  const normalized = normalizeNomadOrder('nomad-order-1', ORDER, SELLER)
  assert.equal(normalized.docId, 'nomad-order-1')
  assert.equal(normalized.orderId, 'GRC-ORD-20261210-00042')
  assert.equal(normalized.category, 'Grocery')
  assert.equal(normalized.itemCount, 3)
  assert.equal(normalized.orderValue, 420)
  assert.equal(normalized.paymentMode, 'Cash on delivery')
  assert.equal(normalized.collectAmount, 420)
  assert.equal(normalized.pickup.latitude, 22.58)
  assert.equal(normalized.destination.longitude, 88.41)
  assert.ok(normalized.distanceKm > 0)
  assert.equal(normalized.eligibility.eligible, true)
})

test('delivery document keeps the canonical NOMAD reference and untrusted provenance', () => {
  const doc = buildDeliveryDocument({
    orderDocId: 'nomad-order-1',
    order: ORDER,
    seller: SELLER,
    partner: { id: 'partner-1', name: 'Partner', vehicle: 'Bike', phone: '+919000000003' },
    operator: { method: 'callback_seller', evidenceRef: 'OPS-1', verifiedBy: 'admin-1' },
    now: new Date('2026-12-10T09:10:00.000Z'),
    deliveryId: 'DLV-TEST-1',
  })
  assert.equal(doc.sourceSystem, 'nomad')
  assert.equal(doc.sourceDocumentId, 'nomad-order-1')
  assert.equal(doc.nomadOrderId, 'GRC-ORD-20261210-00042')
  assert.equal(doc.nomadSellerId, 'seller-1')
  assert.equal(doc.provenance.orderData, 'nomad_read_only')
  assert.equal(doc.provenance.externalReference.trust, 'untrusted')
  assert.equal(doc.provenance.operatorVerification.verifiedBy, 'admin-1')
  assert.equal(doc.status, 'assigned')
  assert.equal(doc.partnerUid, 'partner-1')
  assert.equal(doc.customerPhoneMasked, '+91 ••••• 0002')
  assert.equal(doc.dropOtp, null)
  assert.equal(Object.prototype.hasOwnProperty.call(doc, 'buyerOtp'), false)
  assert.equal(doc.deliveryCodeHash, undefined)
})

test('build rejects missing operator attestation or coordinates', () => {
  assert.throws(
    () =>
      buildDeliveryDocument({
        orderDocId: 'nomad-order-1',
        order: ORDER,
        seller: SELLER,
        operator: {},
        deliveryId: 'DLV-TEST-2',
      }),
    /operatorVerification/,
  )
  assert.throws(
    () =>
      buildDeliveryDocument({
        orderDocId: 'nomad-order-1',
        order: { ...ORDER, sellerLocation: null, buyerLocation: null },
        seller: { ...SELLER, location: null },
        operator: { method: 'in_person', evidenceRef: 'OPS-2' },
        deliveryId: 'DLV-TEST-3',
      }),
    /coordinates/,
  )
})

test('buyer access requires the canonical order id for a source-linked delivery', () => {
  const data = delivery()
  assert.equal(buyerCanReadDelivery(data, { uid: '', phone: '9000000002', orderDocId: 'nomad-order-1' }), true)
  assert.equal(buyerCanReadDelivery(data, { uid: '', phone: '9000000002', orderDocId: '' }), false)
  assert.equal(buyerCanReadDelivery(data, { uid: '', phone: '9000000002', orderDocId: 'other' }), false)
  assert.equal(buyerCanReadDelivery({ ...data, sourceDocumentId: '' }, { uid: '', phone: '9000000002', orderDocId: '' }), true)
  assert.equal(buyerCanReadDelivery({ ...data, customerUid: 'uid-1' }, { uid: 'uid-2', phone: '9000000002', orderDocId: 'nomad-order-1' }), false)
})

test('seller access is scoped to the source seller or shop', () => {
  assert.equal(sellerCanReadDelivery(delivery(), { sellerId: 'seller-1', shopId: '' }), true)
  assert.equal(sellerCanReadDelivery(delivery(), { sellerId: '', shopId: 'shop-1' }), true)
  assert.equal(sellerCanReadDelivery(delivery(), { sellerId: 'seller-2', shopId: 'shop-2' }), false)
  assert.equal(
    sellerCanReadDelivery(delivery({ nomadSellerId: '', nomadShopId: '' }), {
      sellerId: 'seller-1',
      shopId: '',
    }),
    false,
  )
})

test('public buyer view never exposes codes, hashes or raw buyer phone', () => {
  const view = publicBuyerDelivery(
    delivery({
      deliveryCodeHash: 'hash',
      deliveryCodeCiphertext: 'cipher',
      customerPhone: '+919000000002',
    }),
  )
  assert.equal(Object.prototype.hasOwnProperty.call(view, 'deliveryCodeHash'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(view, 'deliveryCodeCiphertext'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(view, 'customerPhone'), false)
  assert.equal(view.partner.phoneMasked, '+91 ••••• 0003')
})

test('admin view exposes code status but no plaintext or hash', () => {
  const view = publicAdminDelivery(
    delivery({
      deliveryCodeHash: 'hash',
      deliveryCodeVersion: 2,
      deliveryCodeIssuedAt: 1_700_000_000_000,
      deliveryCodeExpiresAt: 1_700_086_400_000,
    }),
  )
  assert.equal(view.deliveryCode.issued, true)
  assert.equal(view.deliveryCode.version, 2)
  assert.equal(Object.prototype.hasOwnProperty.call(view, 'deliveryCodeHash'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(view, 'deliveryCodeCiphertext'), false)
})

test('delivery ids are opaque and namespaced', () => {
  const id = generateDeliveryId(new Date('2026-12-10T09:00:00.000Z'))
  assert.match(id, /^DLV-[A-Z0-9]+-[A-F0-9]{6}$/)
  assert.notEqual(id, generateDeliveryId(new Date('2026-12-10T09:00:00.000Z')))
})
