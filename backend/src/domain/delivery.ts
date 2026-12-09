import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * DELIVERY-only domain rules. These functions are pure so the critical
 * workflow can be tested without Firestore, credentials or the emulator.
 */

export const DELIVERY_PROJECT_ID = 'delivery-231a0'
export const NOMAD_PROJECT_ID = 'nomad-815ab'

export type DeliveryStatus =
  | 'assigned'
  | 'accepted'
  | 'pickup_arrived'
  | 'picked_up'
  | 'in_transit'
  | 'drop_arrived'
  | 'delivered'
  | 'cancelled'

export type DeliveryCategory = 'Grocery' | 'Restaurant'
export type PaymentMode = 'Prepaid' | 'Cash on delivery' | 'UPI'

export const DELIVERY_STATUSES: readonly DeliveryStatus[] = [
  'assigned',
  'accepted',
  'pickup_arrived',
  'picked_up',
  'in_transit',
  'drop_arrived',
  'delivered',
  'cancelled',
]

const NEXT_STATUS: Record<DeliveryStatus, DeliveryStatus | null> = {
  assigned: 'accepted',
  accepted: 'pickup_arrived',
  pickup_arrived: 'picked_up',
  picked_up: 'in_transit',
  in_transit: 'drop_arrived',
  drop_arrived: 'delivered',
  delivered: null,
  cancelled: null,
}

/** Mirrors delivery_admin's title-case workflow labels. */
export function adminStatusFor(status: DeliveryStatus): string {
  if (status === 'assigned') return 'Pending'
  if (status === 'accepted' || status === 'pickup_arrived') return 'Assigned'
  if (
    status === 'picked_up' ||
    status === 'in_transit' ||
    status === 'drop_arrived'
  ) {
    return 'In Transit'
  }
  if (status === 'delivered') return 'Completed'
  return 'Cancelled'
}

export function nextDeliveryStatus(
  status: DeliveryStatus,
): DeliveryStatus | null {
  return NEXT_STATUS[status]
}

/** One forward step, or a cancellation from any active status. */
export function canTransition(
  previous: DeliveryStatus,
  next: DeliveryStatus,
): boolean {
  if (previous === next) return true
  if (next === 'cancelled') {
    return (
      previous === 'accepted' ||
      previous === 'pickup_arrived' ||
      previous === 'picked_up' ||
      previous === 'in_transit' ||
      previous === 'drop_arrived'
    )
  }
  return NEXT_STATUS[previous] === next
}

export function isActiveDeliveryStatus(status: DeliveryStatus): boolean {
  return status !== 'assigned' && status !== 'delivered' && status !== 'cancelled'
}

export function isOfferExpired(
  expiresAt: string | null | undefined,
  now: Date,
): boolean {
  if (!expiresAt) return false
  const deadline = new Date(expiresAt)
  if (!Number.isFinite(deadline.getTime())) return true
  return deadline.getTime() <= now.getTime()
}

/* ------------------------------------------------------------------ codes */

export const DELIVERY_CODE_LENGTH = 4
export const CODE_MAX_ATTEMPTS = 5
export const CODE_LOCK_MINUTES = 15

export function isValidDeliveryCodeFormat(code: string): boolean {
  return new RegExp(`^\\d{${DELIVERY_CODE_LENGTH}}$`).test(code)
}

/**
 * HMAC keeps the four-digit code out of Firestore and logs. The pepper is a
 * server-only environment secret; a short numeric code must never be hashed
 * with a plain digest because the space is only 10,000 values.
 */
export function hashDeliveryCode(
  pepper: string,
  deliveryId: string,
  code: string,
): string {
  if (!pepper) {
    throw new Error('DELIVERY_CODE_PEPPER is required')
  }
  return createHmac('sha256', pepper)
    .update(`${deliveryId}:${code}`)
    .digest('hex')
}

export function deliveryCodeMatches(
  pepper: string,
  deliveryId: string,
  code: string,
  expectedHash: string,
): boolean {
  if (!isValidDeliveryCodeFormat(code)) return false
  const actual = Buffer.from(hashDeliveryCode(pepper, deliveryId, code), 'hex')
  const expected = Buffer.from(expectedHash, 'hex')
  return (
    actual.length === expected.length && timingSafeEqual(actual, expected)
  )
}

export interface CodeAttemptState {
  attempts: number
  lockedUntil: string | null
}

export type CodeAttemptDecision = 'ok' | 'locked' | 'exhausted'

export function codeAttemptDecision(
  state: CodeAttemptState,
  now: Date,
  maxAttempts = CODE_MAX_ATTEMPTS,
): CodeAttemptDecision {
  if (state.lockedUntil) {
    const until = new Date(state.lockedUntil)
    if (Number.isFinite(until.getTime()) && until.getTime() > now.getTime()) {
      return 'locked'
    }
  }
  return state.attempts >= maxAttempts ? 'exhausted' : 'ok'
}

export function registerFailedCodeAttempt(
  state: CodeAttemptState,
  now: Date,
  maxAttempts = CODE_MAX_ATTEMPTS,
  lockMinutes = CODE_LOCK_MINUTES,
): CodeAttemptState {
  const attempts = state.attempts + 1
  const lockedUntil =
    attempts >= maxAttempts
      ? new Date(now.getTime() + lockMinutes * 60_000).toISOString()
      : null
  return { attempts, lockedUntil }
}

/* ---------------------------------------------------------- manual orders */

export interface StopInput {
  name: string
  address: string
  latitude: number
  longitude: number
}

export interface ManualOrderInput {
  deliveryId?: string
  category: DeliveryCategory
  pickup: StopInput
  destination: StopInput
  distanceKm: number
  etaMinutes: number
  earnings: number
  itemCount: number
  paymentMode: PaymentMode
  customerName?: string
  customerPhone?: string
  customerUid?: string
  orderValue?: number
  collectAmount?: number
  note?: string
  /** Trusted buyer integration may supply the code; manual operators may not. */
  buyerCode?: string
  /** When true the backend generates a code and returns it once to the operator. */
  generateBuyerCode?: boolean
  expiresInMinutes?: number
  reference?: string
}

export interface NormalisedManualOrder {
  deliveryId: string
  category: DeliveryCategory
  pickup: StopInput
  destination: StopInput
  distanceKm: number
  etaMinutes: number
  earnings: number
  itemCount: number
  paymentMode: PaymentMode
  customerName: string | null
  customerPhone: string | null
  customerPhoneMasked: string | null
  customerUid: string | null
  orderValue: number | null
  collectAmount: number | null
  note: string | null
  reference: string | null
  expiresInMinutes: number
}

export const MANUAL_ORDER_DEFAULT_EXPIRY_MINUTES = 10
export const MANUAL_ORDER_MAX_EXPIRY_MINUTES = 120

function text(
  value: unknown,
  field: string,
  min: number,
  max: number,
  optional = false,
): string | null {
  if (value === undefined || value === null || value === '') {
    if (optional) return null
    throw new Error(`${field} is required`)
  }
  if (typeof value !== 'string') throw new Error(`${field} must be text`)
  const trimmed = value.trim()
  if (trimmed.length < min || trimmed.length > max) {
    throw new Error(`${field} must be ${min}-${max} characters`)
  }
  return trimmed
}

function numberInRange(
  value: unknown,
  field: string,
  min: number,
  max: number,
  optional = false,
): number | null {
  if (value === undefined || value === null) {
    if (optional) return null
    throw new Error(`${field} is required`)
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${field} must be a number`)
  }
  if (value < min || value > max) {
    throw new Error(`${field} must be between ${min} and ${max}`)
  }
  return value
}

function stop(value: unknown, field: string): StopInput {
  if (typeof value !== 'object' || value === null) {
    throw new Error(`${field} is required`)
  }
  const record = value as Record<string, unknown>
  return {
    name: text(record.name, `${field}.name`, 1, 120) as string,
    address: text(record.address, `${field}.address`, 1, 300) as string,
    latitude: numberInRange(record.latitude, `${field}.latitude`, -90, 90) as number,
    longitude: numberInRange(
      record.longitude,
      `${field}.longitude`,
      -180,
      180,
    ) as number,
  }
}

export function maskPhone(phone: string | null): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 4) return null
  return `+91 ••••• ${digits.slice(-4)}`
}

/**
 * Normalises operator-entered data. Everything here is unverified metadata:
 * the provenance block written with the document records that it came from a
 * manual admin form, never from a mutable NOMAD order.
 */
export function validateManualOrder(
  input: unknown,
  now: Date = new Date(),
): NormalisedManualOrder {
  if (typeof input !== 'object' || input === null) {
    throw new Error('Order details are required')
  }
  const record = input as Record<string, unknown>

  if (record.category !== 'Grocery' && record.category !== 'Restaurant') {
    throw new Error('category must be Grocery or Restaurant')
  }
  if (
    record.paymentMode !== 'Prepaid' &&
    record.paymentMode !== 'Cash on delivery' &&
    record.paymentMode !== 'UPI'
  ) {
    throw new Error('paymentMode is not supported')
  }

  const deliveryId =
    text(record.deliveryId, 'deliveryId', 1, 64, true) ??
    `DLV-${now.getTime().toString(36).toUpperCase()}`
  if (!/^[A-Za-z0-9_-]+$/.test(deliveryId)) {
    throw new Error('deliveryId may only contain letters, numbers, _ and -')
  }

  const customerPhone = text(record.customerPhone, 'customerPhone', 6, 20, true)
  const expiresInMinutes =
    (numberInRange(
      record.expiresInMinutes,
      'expiresInMinutes',
      1,
      MANUAL_ORDER_MAX_EXPIRY_MINUTES,
      true,
    ) as number | null) ?? MANUAL_ORDER_DEFAULT_EXPIRY_MINUTES

  return {
    deliveryId,
    category: record.category,
    pickup: stop(record.pickup, 'pickup'),
    destination: stop(record.destination, 'destination'),
    distanceKm: numberInRange(record.distanceKm, 'distanceKm', 0.1, 200) as number,
    etaMinutes: Math.round(
      numberInRange(record.etaMinutes, 'etaMinutes', 1, 600) as number,
    ),
    earnings: numberInRange(record.earnings, 'earnings', 0, 100000) as number,
    itemCount: Math.max(
      0,
      Math.round(numberInRange(record.itemCount, 'itemCount', 0, 500) as number),
    ),
    paymentMode: record.paymentMode,
    customerName: text(record.customerName, 'customerName', 1, 120, true),
    customerPhone,
    customerPhoneMasked: maskPhone(customerPhone),
    customerUid: text(record.customerUid, 'customerUid', 1, 128, true),
    orderValue: numberInRange(record.orderValue, 'orderValue', 0, 1000000, true),
    collectAmount: numberInRange(
      record.collectAmount,
      'collectAmount',
      0,
      1000000,
      true,
    ),
    note: text(record.note, 'note', 1, 500, true),
    reference: text(record.reference, 'reference', 1, 120, true),
    expiresInMinutes,
  }
}

/* ---------------------------------------------------------------- batches */

export const MIN_BATCH_ORDERS = 2
export const MAX_BATCH_ORDERS = 3

export interface BatchChildInput {
  deliveryId: string
  batchSequence: number
}

export function validateBatchChildren(
  children: readonly BatchChildInput[],
  batchSize: number,
): BatchChildInput[] {
  if (
    batchSize < MIN_BATCH_ORDERS ||
    batchSize > MAX_BATCH_ORDERS ||
    !Number.isInteger(batchSize)
  ) {
    throw new Error('A batch must contain two or three deliveries')
  }
  if (children.length !== batchSize) {
    throw new Error('The batch child count does not match batchSize')
  }
  const ids = new Set<string>()
  for (const child of children) {
    if (!child.deliveryId || ids.has(child.deliveryId)) {
      throw new Error('Every batch child needs a unique deliveryId')
    }
    if (
      !Number.isInteger(child.batchSequence) ||
      child.batchSequence < 1 ||
      child.batchSequence > batchSize
    ) {
      throw new Error('batchSequence must be between 1 and batchSize')
    }
    ids.add(child.deliveryId)
  }
  return [...children].sort(
    (left, right) => left.batchSequence - right.batchSequence,
  )
}

/* ------------------------------------------------------------ idempotency */

/** Stable JSON so the same logical request hashes identically. */
export function canonicalPayload(value: unknown): string {
  if (value === undefined) return 'undefined'
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) {
    return `[${value.map(canonicalPayload).join(',')}]`
  }
  const record = value as Record<string, unknown>
  const keys = Object.keys(record).sort()
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${canonicalPayload(record[key])}`)
    .join(',')}}`
}
