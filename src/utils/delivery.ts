import type { Delivery, DeliveryStatus } from '../types/delivery'

/**
 * Temporary partner-side ceiling until dispatch publishes a vehicle-specific
 * capacity. The Admin App must not group more orders than this.
 */
export const MAX_ACTIVE_ORDERS = 3

/** The order a delivery moves through after it is accepted. */
export const deliveryProgression: DeliveryStatus[] = [
  'accepted',
  'pickup_arrived',
  'picked_up',
  'in_transit',
  'drop_arrived',
  'delivered',
]

export const deliveryStatusLabels: Record<DeliveryStatus, string> = {
  assigned: 'New request',
  accepted: 'Order accepted',
  pickup_arrived: 'At pickup',
  picked_up: 'Picked up',
  in_transit: 'On the way',
  drop_arrived: 'At drop',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

/** The next action label shown on the active delivery screen. */
export const nextDeliveryAction: Partial<Record<DeliveryStatus, string>> = {
  accepted: 'I have reached the pickup',
  pickup_arrived: 'Confirm pickup',
  picked_up: 'Start the delivery',
  in_transit: 'I have reached the drop',
}

/** Status that requires the customer's delivery code before it can close. */
export function isAwaitingProof(status: DeliveryStatus): boolean {
  return status === 'drop_arrived'
}

/** The next milestone in the normal progression, if there is one. */
export function nextDeliveryStatus(
  status: DeliveryStatus,
): DeliveryStatus | null {
  const index = deliveryProgression.indexOf(status)

  if (index < 0 || index === deliveryProgression.length - 1) {
    return null
  }

  return deliveryProgression[index + 1] ?? null
}

export function isDeliveryActive(delivery: Delivery): boolean {
  return delivery.status !== 'delivered' && delivery.status !== 'cancelled'
}

/**
 * The outcome this partner sees in history.
 *
 * A declined offer keeps `status: 'assigned'` on the shared document so the
 * console can reassign it, and an unassigned record leaves this partner's
 * listener. Until then it is a cancellation for this partner, not a delivery.
 */
export function deliveryOutcome(
  delivery: Delivery,
): 'delivered' | 'cancelled' {
  return delivery.status === 'delivered' ? 'delivered' : 'cancelled'
}

/** True when this partner declined the offer rather than delivering it. */
export function isDeclinedByPartner(delivery: Delivery): boolean {
  return delivery.partnerResponse?.decision === 'rejected'
}

export interface DeliveryBatchOffer {
  batchId: string
  deliveries: Delivery[]
  batchSize: number
}

/**
 * Groups Admin-assigned offers that share a batch id. A batch is only offered
 * when every expected order has arrived, so the partner can never accept a
 * partial batch. Malformed or incomplete groups are withheld until dispatch
 * republishes them.
 */
export function groupDeliveryRequests(requests: Delivery[]): {
  singles: Delivery[]
  batches: DeliveryBatchOffer[]
} {
  const singles: Delivery[] = []
  const grouped = new Map<string, Delivery[]>()

  for (const delivery of requests) {
    if (!delivery.batchId) {
      singles.push(delivery)
      continue
    }

    const items = grouped.get(delivery.batchId) ?? []
    items.push(delivery)
    grouped.set(delivery.batchId, items)
  }

  const batches: DeliveryBatchOffer[] = []

  for (const [batchId, deliveries] of grouped) {
    const expected = Math.round(
      deliveries[0]?.batchSize ?? Number.NaN,
    )

    if (
      !Number.isFinite(expected) ||
      expected < 2 ||
      expected > MAX_ACTIVE_ORDERS ||
      deliveries.length !== expected ||
      deliveries.some(
        (delivery) => Math.round(delivery.batchSize ?? Number.NaN) !== expected,
      )
    ) {
      continue
    }

    batches.push({
      batchId,
      deliveries: [...deliveries].sort(compareBatchOrder),
      batchSize: expected,
    })
  }

  return { singles, batches }
}

/** Stable Admin-provided sequence; missing sequences keep request order. */
export function compareBatchOrder(left: Delivery, right: Delivery): number {
  const leftSequence = left.batchSequence ?? Number.MAX_SAFE_INTEGER
  const rightSequence = right.batchSequence ?? Number.MAX_SAFE_INTEGER

  return (
    leftSequence - rightSequence ||
    left.requestedAt.localeCompare(right.requestedAt)
  )
}
