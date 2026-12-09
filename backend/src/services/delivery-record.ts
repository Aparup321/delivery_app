import type { DocumentSnapshot, Transaction } from 'firebase-admin/firestore'
import { DELIVERIES_COLLECTION } from '../config.js'
import {
  DELIVERY_STATUSES,
  type DeliveryStatus,
  adminStatusFor,
  isActiveDeliveryStatus,
} from '../domain/delivery.js'
import { apiError } from '../errors.js'
import { db } from './firestore.js'

export interface StoredDeliveryEvent {
  status: DeliveryStatus
  at: string
}

export type StoredDelivery = Record<string, unknown> & {
  status?: string
  partnerUid?: string
  partnerResponse?: unknown
  events?: StoredDeliveryEvent[]
  expiresAt?: string | null
  dropOtp?: string | null
  buyerOtp?: string | null
}

export function asStatus(value: unknown): DeliveryStatus | null {
  return typeof value === 'string' &&
    (DELIVERY_STATUSES as readonly string[]).includes(value)
    ? (value as DeliveryStatus)
    : null
}

export function asEvents(value: unknown): StoredDeliveryEvent[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (entry): entry is StoredDeliveryEvent =>
      typeof entry === 'object' &&
      entry !== null &&
      asStatus((entry as Record<string, unknown>).status) !== null &&
      typeof (entry as Record<string, unknown>).at === 'string',
  )
}

export function deliveryRef(deliveryId: string) {
  return db.collection(DELIVERIES_COLLECTION).doc(deliveryId)
}

export async function readDelivery(
  transaction: Transaction,
  deliveryId: string,
): Promise<{ data: StoredDelivery; snapshot: DocumentSnapshot }> {
  const snapshot = await transaction.get(deliveryRef(deliveryId))
  if (!snapshot.exists) {
    throw apiError('delivery/not-found', 'This delivery no longer exists.')
  }
  return {
    data: snapshot.data() as StoredDelivery,
    snapshot,
  }
}

export function assertPartnerOwns(data: StoredDelivery, uid: string): void {
  if (data.partnerUid !== uid) {
    throw apiError(
      'delivery/not-assigned',
      'This delivery is assigned to another partner.',
    )
  }
}

export function assertOfferAcceptable(
  data: StoredDelivery,
  uid: string,
  now: Date,
): void {
  assertPartnerOwns(data, uid)

  if (data.status === 'cancelled') {
    throw apiError('delivery/unavailable', 'This delivery was cancelled.')
  }
  if (data.status !== 'assigned') {
    throw apiError(
      'delivery/unavailable',
      'This offer is no longer available. Refresh your list.',
    )
  }
  if (data.partnerResponse) {
    throw apiError(
      'delivery/rejected',
      'You already declined this offer. Operations will reassign it.',
    )
  }
  if (data.expiresAt) {
    const deadline = new Date(data.expiresAt)
    if (!Number.isFinite(deadline.getTime()) || deadline <= now) {
      throw apiError(
        'delivery/expired',
        'This request expired before it could be accepted.',
      )
    }
  }
}

export function eventFor(
  status: DeliveryStatus,
  at: string,
): StoredDeliveryEvent {
  return { status, at }
}

export function nextEvents(
  data: StoredDelivery,
  status: DeliveryStatus,
  at: string,
): StoredDeliveryEvent[] {
  return [...asEvents(data.events), eventFor(status, at)]
}

export function isActive(data: StoredDelivery): boolean {
  const status = asStatus(data.status)
  return status ? isActiveDeliveryStatus(status) : false
}

/** Status values the Admin console uses for its own record. */
export function adminStatusOf(status: DeliveryStatus): string {
  return adminStatusFor(status)
}

/**
 * What a partner may read. Delivery codes and provenance internals are
 * removed; codes live in `delivery_secrets` and are only compared on the
 * server.
 */
export function partnerDeliveryView(
  data: StoredDelivery,
): Record<string, unknown> & { deliveryCodeMode: 'backend' } {
  const {
    buyerOtp: _buyerOtp,
    dropOtp: _dropOtp,
    codeHash: _codeHash,
    ...safe
  } = data
  return {
    ...safe,
    deliveryCodeMode: 'backend',
  }
}

export function batchChildren(
  data: Record<string, unknown>,
): { batchId: string | null; batchSize: number | null } {
  const batchId = typeof data.batchId === 'string' ? data.batchId : null
  const batchSize =
    typeof data.batchSize === 'number' && Number.isInteger(data.batchSize)
      ? data.batchSize
      : null
  return { batchId, batchSize }
}
