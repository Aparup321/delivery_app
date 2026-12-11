/**
 * Pure domain helpers for the read-only NOMAD -> DELIVERY integration.
 *
 * The NOMAD order document is mutable and is never treated as proof of
 * ownership or integrity. The Admin operator's attestation is recorded
 * separately, and all delivery writes stay in DELIVERY.
 */

import crypto from 'node:crypto'
import { buyerOwns } from './code.js'

export const NOMAD_PROJECT_ID = 'nomad-815ab'
export const DELIVERY_PROJECT_ID = 'delivery-231a0'

const ELIGIBLE_MODULES = new Set(['grocery', 'food', 'restaurant', ''])
const TERMINAL_ORDER_STATUSES = new Set([
  'cancelled',
  'canceled',
  'rejected',
  'completed',
  'delivered',
  'refunded',
])
const SELF_CONSUMPTION_MARKERS = new Set([
  'self',
  'self_consumption',
  'self-consumption',
  'internal',
  'stock',
])

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function asNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function round(value, digits = 2) {
  return Number(Number(value).toFixed(digits))
}

function haversineKm(left, right) {
  if (!left || !right) return 0
  const lat1 = Number(left.latitude)
  const lon1 = Number(left.longitude)
  const lat2 = Number(right.latitude)
  const lon2 = Number(right.longitude)
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return 0
  const radius = 6371
  const toRad = (value) => (value * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function coordinatePair(value) {
  if (!value || typeof value !== 'object') return null
  const latitude = Number(value.latitude ?? value.lat)
  const longitude = Number(value.longitude ?? value.lng ?? value.lon)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null
  return { latitude, longitude }
}

function stop(name, address, coordinates) {
  const latitude = Number(coordinates?.latitude)
  const longitude = Number(coordinates?.longitude)
  return {
    name: text(name) || 'Location',
    address: text(address),
    latitude: Number.isFinite(latitude) ? latitude : 0,
    longitude: Number.isFinite(longitude) ? longitude : 0,
  }
}

export function orderModule(order) {
  return text(order?.module ?? order?.moduleId).toLowerCase()
}

export function isSupportedModule(order) {
  return ELIGIBLE_MODULES.has(orderModule(order))
}

export function isSelfConsumptionOrder(order) {
  const markers = [
    order?.orderType,
    order?.commercialKind,
    order?.source,
    order?.saleKey,
  ]
    .map((value) => text(value).toLowerCase())
    .filter(Boolean)
  return markers.some((value) => SELF_CONSUMPTION_MARKERS.has(value))
}

export function isPickupOrder(order) {
  const fulfillment = text(order?.fulfillmentType ?? order?.fulfillment).toLowerCase()
  return (
    order?.isPickup === true ||
    order?.pickupOnly === true ||
    fulfillment === 'pickup' ||
    fulfillment === 'self_pickup'
  )
}

export function isTerminalOrder(order) {
  return TERMINAL_ORDER_STATUSES.has(text(order?.status).toLowerCase())
}

export function deliveryEligibility(order) {
  if (!order) return { eligible: false, reason: 'Order not found.' }
  if (!isSupportedModule(order)) {
    return { eligible: false, reason: 'Only grocery and restaurant orders are supported.' }
  }
  if (isPickupOrder(order)) {
    return { eligible: false, reason: 'This is a pickup order.' }
  }
  if (isSelfConsumptionOrder(order)) {
    return { eligible: false, reason: 'Self-consumption orders are not deliveries.' }
  }
  if (isTerminalOrder(order)) {
    return { eligible: false, reason: 'This order is already terminal.' }
  }
  if (!text(order.buyerPhone ?? order.customerPhone)) {
    return { eligible: false, reason: 'The order has no buyer phone for verification.' }
  }
  if (!text(order.buyerAddress ?? order.deliveryAddress)) {
    return { eligible: false, reason: 'The order has no delivery address.' }
  }
  return { eligible: true, reason: '' }
}

function orderCategory(order) {
  return orderModule(order) === 'grocery' ? 'Grocery' : 'Restaurant'
}

function orderPaymentMode(order) {
  const raw = text(order.paymentMode ?? order.paymentMethod).toLowerCase()
  if (raw.includes('cash') || raw === 'cod') return 'Cash on delivery'
  if (raw.includes('upi')) return 'UPI'
  return 'Prepaid'
}

function orderItemCount(order) {
  if (!Array.isArray(order.items)) return 0
  return order.items.reduce((total, item) => {
    const quantity = Number(item?.quantity ?? item?.qty ?? 1)
    return total + (Number.isFinite(quantity) && quantity > 0 ? quantity : 1)
  }, 0)
}

function sellerAddress(seller) {
  if (!seller) return ''
  return [
    seller.addressLine,
    seller.address,
    seller.city,
    seller.pincode,
  ]
    .map(text)
    .filter(Boolean)
    .join(', ')
}

function sellerCoordinates(seller) {
  return (
    coordinatePair(seller?.location) ||
    coordinatePair(seller?.geoPoint) ||
    coordinatePair(seller?.coordinates) ||
    coordinatePair({ latitude: seller?.latitude, longitude: seller?.longitude })
  )
}

function buyerCoordinates(order) {
  return (
    coordinatePair(order?.buyerLocation) ||
    coordinatePair(order?.deliveryLocation) ||
    coordinatePair(order?.dropLocation) ||
    null
  )
}

export function normalizeNomadOrder(docId, order, seller = null) {
  const eligibility = deliveryEligibility(order)
  const sellerId = text(order?.sellerId ?? order?.shopId)
  const shopId = text(order?.shopId ?? order?.sellerId)
  const pickupCoordinates =
    coordinatePair(order?.sellerLocation) ||
    sellerCoordinates(seller) ||
    null
  const dropCoordinates = buyerCoordinates(order)
  const itemCount = orderItemCount(order)
  const orderValue = asNumber(order?.totalAmount ?? order?.total ?? order?.subtotal)
  const paymentMode = orderPaymentMode(order)

  return {
    docId,
    orderId: text(order?.orderId) || docId,
    displayId: text(order?.orderId) || docId,
    category: orderCategory(order),
    module: orderModule(order) || 'food',
    sellerId,
    shopId,
    sellerName: text(order?.sellerName) || text(seller?.shopName) || text(seller?.name),
    sellerPhone: text(order?.sellerPhone) || text(seller?.phone),
    sellerAddress: sellerAddress(seller),
    buyerName: text(order?.buyerName ?? order?.customerName) || 'Customer',
    buyerPhone: text(order?.buyerPhone ?? order?.customerPhone),
    buyerAddress: [
      text(order?.deliveryAddress ?? order?.buyerAddress),
      text(order?.buyerLandmark),
    ]
      .filter(Boolean)
      .join(', '),
    buyerUid: text(order?.buyerId) || null,
    itemCount,
    orderValue,
    collectAmount: paymentMode === 'Cash on delivery' ? asNumber(order?.collectAmount ?? orderValue) : null,
    paymentMode,
    pickup: stop(
      text(order?.sellerName) || text(seller?.shopName) || text(seller?.name) || 'Pickup',
      text(order?.sellerAddress ?? order?.pickupAddress) || sellerAddress(seller),
      pickupCoordinates,
    ),
    destination: stop(
      text(order?.buyerName ?? order?.customerName) || 'Customer',
      text(order?.deliveryAddress ?? order?.buyerAddress),
      dropCoordinates,
    ),
    distanceKm: round(haversineKm(pickupCoordinates, dropCoordinates), 1),
    etaMinutes: 0,
    status: text(order?.status),
    createdAt: order?.createdAt || null,
    updatedAt: order?.updatedAt || null,
    source: 'nomad',
    sourceDocumentId: docId,
    eligibility,
  }
}

export function generateDeliveryId(now = new Date()) {
  const stamp = now.getTime().toString(36).toUpperCase()
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `DLV-${stamp}-${suffix}`
}

export function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length < 4) return null
  return `+91 ••••• ${digits.slice(-4)}`
}

function operatorVerification(value) {
  if (!value || typeof value !== 'object') {
    throw new Error('operatorVerification is required.')
  }
  const method = text(value.method)
  const evidenceRef = text(value.evidenceRef)
  if (!['callback_seller', 'callback_buyer', 'in_person', 'seller_ticket'].includes(method)) {
    throw new Error('operatorVerification.method is not supported.')
  }
  if (!evidenceRef) {
    throw new Error('operatorVerification.evidenceRef is required.')
  }
  return {
    method,
    evidenceRef,
    verifiedAt: value.verifiedAt || new Date().toISOString(),
  }
}

function overrideStop(base, value) {
  if (!value || typeof value !== 'object') return base
  return stop(
    text(value.name) || base.name,
    text(value.address) || base.address,
    coordinatePair(value) || { latitude: base.latitude, longitude: base.longitude },
  )
}

export function buildDeliveryDocument({
  orderDocId,
  order,
  seller = null,
  partner = null,
  operator,
  overrides = {},
  now = new Date(),
  deliveryId = generateDeliveryId(now),
}) {
  const normalized = normalizeNomadOrder(orderDocId, order, seller)
  if (!normalized.eligibility.eligible) {
    throw new Error(normalized.eligibility.reason)
  }
  const pickup = overrideStop(normalized.pickup, overrides.pickup)
  const destination = overrideStop(normalized.destination, overrides.destination)
  const hasUsableCoordinates = (value) =>
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    !(value.latitude === 0 && value.longitude === 0)
  if (!hasUsableCoordinates(pickup)) {
    throw new Error('Pickup coordinates are required; supply overrides.pickup.')
  }
  if (!hasUsableCoordinates(destination)) {
    throw new Error('Drop coordinates are required; supply overrides.destination.')
  }

  const partnerUid = text(partner?.partnerAppUid ?? partner?.id)
  const partnerName = text(partner?.name)
  const partnerVehicle = text(partner?.vehicle)
  const at = now.toISOString()
  const expiresAt = new Date(now.getTime() + (overrides.expiresInMinutes || 10) * 60_000).toISOString()
  const distanceKm = asNumber(overrides.distanceKm || normalized.distanceKm)
  const etaMinutes = asNumber(overrides.etaMinutes || normalized.etaMinutes || 0)
  const earnings = asNumber(overrides.earnings)

  return {
    deliveryId,
    displayId: `#${deliveryId}`,
    partnerUid,
    partnerName,
    vehicleType: partnerVehicle,
    partnerPhone: text(partner?.phone ?? overrides.partnerPhone),
    source: 'live',
    sourceSystem: 'nomad',
    sourceType: normalized.category,
    sourceDocumentId: orderDocId,
    nomadOrderId: normalized.orderId,
    nomadSellerId: normalized.sellerId,
    nomadShopId: normalized.shopId,
    sellerId: normalized.sellerId,
    shopId: normalized.shopId,
    category: normalized.category,
    status: partnerUid ? 'assigned' : 'unassigned',
    adminStatus: 'Pending',
    pickup,
    destination,
    distanceKm: round(distanceKm, 1),
    etaMinutes: Math.max(0, Math.round(etaMinutes)),
    earnings: Math.max(0, Math.round(earnings)),
    itemCount: normalized.itemCount,
    paymentMode: normalized.paymentMode,
    customerName: normalized.buyerName,
    customerPhone: normalized.buyerPhone,
    customerPhoneMasked: maskPhone(normalized.buyerPhone),
    customerUid: null,
    orderValue: normalized.orderValue,
    collectAmount: normalized.collectAmount,
    note: text(overrides.note) || null,
    dropOtp: null,
    expiresAt,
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
      orderData: 'nomad_read_only',
      operatorVerification: {
        ...operatorVerification(operator),
        verifiedBy: text(operator?.verifiedBy),
      },
      externalReference: {
        system: 'nomad',
        trust: 'untrusted',
        documentId: orderDocId,
        displayId: normalized.orderId,
      },
    },
  }
}

export function buyerCanReadDelivery(data, { uid, phone, orderDocId }) {
  const sourceDocumentId = text(data?.sourceDocumentId)
  if (sourceDocumentId && orderDocId && sourceDocumentId !== orderDocId) return false
  if (sourceDocumentId && !orderDocId) {
    // A source-linked delivery still requires the canonical order id in the request.
    return false
  }
  return buyerOwns(data, uid, phone, orderDocId)
}

export function sellerCanReadDelivery(data, { sellerId, shopId }) {
  const deliverySellerId = text(data?.nomadSellerId)
  const deliveryShopId = text(data?.nomadShopId)
  if (sellerId && deliverySellerId === sellerId) return true
  if (shopId && deliveryShopId === shopId) return true
  return Boolean(
    (sellerId && !deliverySellerId && text(data?.sellerId) === sellerId) ||
      (shopId && !deliveryShopId && text(data?.shopId) === shopId),
  )
}

export function publicBuyerDelivery(data) {
  return {
    deliveryId: text(data?.deliveryId),
    displayId: text(data?.displayId) || text(data?.deliveryId),
    status: text(data?.status),
    adminStatus: text(data?.adminStatus),
    category: text(data?.category),
    partner: {
      name: text(data?.partnerName) || 'Delivery partner',
      vehicleType: text(data?.vehicleType),
      phoneMasked: maskPhone(data?.partnerPhone),
    },
    pickup: data?.pickup || null,
    destination: data?.destination || null,
    currentLocation: data?.currentLocation || null,
    etaMinutes: asNumber(data?.etaMinutes),
    events: Array.isArray(data?.events) ? data.events.slice(-20) : [],
    acceptedAt: text(data?.acceptedAt) || null,
    completedAt: text(data?.completedAt) || null,
    cancellationReason: text(data?.cancellationReason) || null,
    updatedAt: text(data?.updatedAt) || null,
  }
}

export function publicPartnerDelivery(data) {
  return {
    ...publicBuyerDelivery(data),
    customer: {
      name: text(data?.customerName) || 'Customer',
      phone: text(data?.customerPhone) || '',
      phoneMasked: text(data?.customerPhoneMasked) || maskPhone(data?.customerPhone),
      address: text(data?.destination?.address),
      instructions: text(data?.note) || null,
    },
    payment: {
      mode: text(data?.paymentMode),
      orderValue: asNumber(data?.orderValue),
      collectAmount: asNumber(data?.collectAmount),
    },
    proof: data?.proof || null,
    deliveryCode: {
      issued: Boolean(text(data?.deliveryCodeHash)),
    },
  }
}

export function publicSellerDelivery(data) {
  return {
    deliveryId: text(data?.deliveryId),
    displayId: text(data?.displayId) || text(data?.deliveryId),
    status: text(data?.status),
    adminStatus: text(data?.adminStatus),
    category: text(data?.category),
    buyer: {
      name: text(data?.customerName) || 'Customer',
      phoneMasked: text(data?.customerPhoneMasked) || maskPhone(data?.customerPhone),
      address: text(data?.destination?.address),
    },
    partner: {
      name: text(data?.partnerName) || null,
      vehicleType: text(data?.vehicleType) || null,
      phoneMasked: maskPhone(data?.partnerPhone),
    },
    pickup: data?.pickup || null,
    destination: data?.destination || null,
    etaMinutes: asNumber(data?.etaMinutes),
    events: Array.isArray(data?.events) ? data.events.slice(-20) : [],
    acceptedAt: text(data?.acceptedAt) || null,
    completedAt: text(data?.completedAt) || null,
    cancellationReason: text(data?.cancellationReason) || null,
    updatedAt: text(data?.updatedAt) || null,
  }
}

export function publicAdminDelivery(data) {
  return {
    ...publicBuyerDelivery(data),
    sourceDocumentId: text(data?.sourceDocumentId) || null,
    nomadOrderId: text(data?.nomadOrderId) || null,
    nomadSellerId: text(data?.nomadSellerId) || null,
    nomadShopId: text(data?.nomadShopId) || null,
    provenance: data?.provenance || null,
    customerName: text(data?.customerName) || null,
    customerPhoneMasked: text(data?.customerPhoneMasked) || maskPhone(data?.customerPhone),
    deliveryCode: {
      issued: Boolean(text(data?.deliveryCodeHash)),
      version: asNumber(data?.deliveryCodeVersion),
      issuedAt: asNumber(data?.deliveryCodeIssuedAt)
        ? new Date(Number(data.deliveryCodeIssuedAt)).toISOString()
        : null,
      expiresAt: asNumber(data?.deliveryCodeExpiresAt)
        ? new Date(Number(data.deliveryCodeExpiresAt)).toISOString()
        : null,
      consumedAt: asNumber(data?.deliveryCodeConsumedAt)
        ? new Date(Number(data.deliveryCodeConsumedAt)).toISOString()
        : null,
    },
  }
}
