import {
  deliveryApi,
  DeliveryApiError,
  isDeliveryBackendConfigured,
  requireDeliveryApi,
} from './deliveryApi'
import type {
  JobRecord,
  OfferRecord,
} from './deliveryApiClient'
import type { PartnerLocation } from './deliverySync'
import type {
  Delivery,
  DeliveryCategory,
  DeliveryCompletionProof,
  DeliveryEvent,
  DeliveryLocation,
  DeliveryProof,
  DeliveryStatus,
} from '../types/delivery'

/** Stable codes the UI can turn into an actionable message. */
export type DeliveryActionCode =
  | 'firebase/not-connected'
  | 'delivery/not-found'
  | 'delivery/not-assigned'
  | 'delivery/expired'
  | 'delivery/unavailable'
  | 'delivery/invalid-transition'
  | 'delivery/invalid-batch'
  | 'delivery/no-otp'
  | 'delivery/invalid-code'
  | 'delivery/code-locked'
  | 'delivery/verification-unavailable'
  | 'delivery/service-unavailable'
  | 'delivery/conflict'
  | 'firestore/permission-denied'
  | 'firestore/unavailable'

export class DeliveryActionError extends Error {
  readonly code: DeliveryActionCode | string

  constructor(code: DeliveryActionCode | string, message: string) {
    super(message)
    this.name = 'DeliveryActionError'
    this.code = code
  }
}

function apiFailure(error: unknown): DeliveryActionError {
  if (error instanceof DeliveryActionError) return error

  if (error instanceof DeliveryApiError) {
    const code = error.code
    const mapped: DeliveryActionCode =
      code === 'OFFER_EXPIRED'
        ? 'delivery/expired'
        : code === 'OFFER_ALREADY_ACCEPTED' ||
            code === 'INVALID_TRANSITION' ||
            code === 'CONFLICT' ||
            code === 'ALREADY_DELIVERED' ||
            code === 'PRECONDITION_FAILED'
          ? 'delivery/conflict'
          : code === 'CODE_INVALID'
            ? 'delivery/invalid-code'
            : code === 'CODE_LOCKED' || code === 'RATE_LIMITED'
              ? 'delivery/code-locked'
              : code === 'CODE_NOT_ISSUED' || code === 'CODE_EXPIRED'
                ? 'delivery/no-otp'
                : code === 'NETWORK_UNAVAILABLE' ||
                    code === 'DELIVERY_API_NOT_CONFIGURED' ||
                    code === 'NOT_CONFIGURED' ||
                    code === 'HTTP_404'
                  ? 'delivery/service-unavailable'
                  : code === 'PARTNER_NOT_APPROVED' ||
                      code === 'ACCOUNT_PAUSED' ||
                      code === 'UNAUTHENTICATED' ||
                      code === 'FORBIDDEN'
                    ? 'firebase/not-connected'
                    : 'delivery/unavailable'

    return new DeliveryActionError(mapped, error.message)
  }

  return new DeliveryActionError(
    'delivery/unavailable',
    error instanceof Error
      ? error.message
      : 'The delivery service could not complete that action.',
  )
}

function requireOfferId(delivery: Delivery): string {
  if (!delivery.offerId) {
    throw new DeliveryActionError(
      'delivery/unavailable',
      'This request has no backend offer id. Refresh the offer list.',
    )
  }
  return delivery.offerId
}

function requireJobId(delivery: Delivery): string {
  if (!delivery.documentId) {
    throw new DeliveryActionError(
      'delivery/unavailable',
      'This job has no backend id. Refresh the job list.',
    )
  }
  return delivery.documentId
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function paise(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return Math.round(value) / 100
}

function categoryOf(job: JobRecord): DeliveryCategory {
  return job.sourceType === 'restaurant' ? 'Restaurant' : 'Grocery'
}

function statusOf(value: JobRecord['status']): DeliveryStatus {
  switch (value) {
    case 'ACCEPTED':
      return 'accepted'
    case 'PICKUP_ARRIVED':
      return 'pickup_arrived'
    case 'PICKED_UP':
      return 'picked_up'
    case 'IN_TRANSIT':
      return 'in_transit'
    case 'DROP_ARRIVED':
      return 'drop_arrived'
    case 'DELIVERED':
      return 'delivered'
    case 'CANCELLED':
      return 'cancelled'
    default:
      // DRAFT, READY_FOR_ASSIGNMENT and OFFERED are all request-stage jobs
      // for the partner UI.
      return 'assigned'
  }
}

function stop(
  primary: Record<string, unknown> | undefined,
  fallback: Record<string, unknown> | undefined,
  fallbackName: string,
) {
  const source = primary ?? fallback ?? {}
  return {
    name: text(source.name) || fallbackName,
    address: text(source.address),
    latitude: number(source.latitude),
    longitude: number(source.longitude),
  }
}

function eventsOf(job: JobRecord): DeliveryEvent[] {
  if (!Array.isArray(job.events)) return []
  const events: DeliveryEvent[] = []
  for (const event of job.events) {
    const type = text(event.type).toUpperCase()
    const at = text(event.at)
    if (!at) continue
    const status: DeliveryStatus | null =
      type.includes('DELIVERED')
        ? 'delivered'
        : type.includes('DROP_ARRIVED')
          ? 'drop_arrived'
          : type.includes('IN_TRANSIT')
            ? 'in_transit'
            : type.includes('PICKED_UP')
              ? 'picked_up'
              : type.includes('PICKUP_ARRIVED')
                ? 'pickup_arrived'
                : type.includes('ACCEPTED')
                  ? 'accepted'
                  : type.includes('CANCELLED')
                    ? 'cancelled'
                    : null
    if (status) events.push({ status, at })
  }
  return events
}

function proofOf(job: JobRecord): DeliveryProof | undefined {
  const proof = job.proof
  if (!proof || typeof proof !== 'object') return undefined
  const verifiedAt = text(proof.verifiedAt)
  if (!verifiedAt) return undefined
  return {
    method: 'otp',
    verifiedAt,
    ...(text(proof.recipientName)
      ? { recipientName: text(proof.recipientName) }
      : {}),
    ...(text(proof.note) ? { note: text(proof.note) } : {}),
    ...(typeof proof.latitude === 'number' ? { latitude: proof.latitude } : {}),
    ...(typeof proof.longitude === 'number'
      ? { longitude: proof.longitude }
      : {}),
    ...(typeof proof.accuracy === 'number' || proof.accuracy === null
      ? { accuracy: proof.accuracy as number | null }
      : {}),
  }
}

/**
 * Maps an approved-contract job into the existing UI model. The API does not
 * return a delivery code; the client never receives one.
 */
export function jobToDelivery(
  job: JobRecord,
  offer?: OfferRecord,
): Delivery {
  const payment = job.payment ?? {}
  const mode = text(payment.mode).toLowerCase()
  const packageInfo = job.package ?? {}
  const buyer = job.buyer ?? {}
  const seller = job.seller ?? {}
  const earnings = paise(payment.partnerEarningsPaise) ?? paise(payment.earningsPaise)
  const distance =
    typeof job.distanceKm === 'number'
      ? job.distanceKm
      : typeof (payment as Record<string, unknown>).distanceMeters === 'number'
        ? number((payment as Record<string, unknown>).distanceMeters) / 1000
        : 0

  return {
    id: job.displayId || job.id,
    documentId: job.id,
    offerId: offer?.id ?? job.activeOfferId ?? undefined,
    batchId: job.batchId,
    batchSize: job.batchSize,
    batchSequence: job.batchSequence,
    category: categoryOf(job),
    pickup: stop(job.pickup, seller, 'Pickup'),
    destination: stop(job.drop, buyer, 'Delivery address'),
    distanceKm: distance,
    etaMinutes: number(
      job.etaMinutes ?? (job as unknown as Record<string, unknown>).eta,
    ),
    earnings: earnings ?? 0,
    itemCount: number(packageInfo.itemCount ?? job.itemCount),
    paymentMode:
      mode === 'cod'
        ? 'Cash on delivery'
        : mode === 'upi'
          ? 'UPI'
          : 'Prepaid',
    orderValue: paise(payment.orderValuePaise),
    collectAmount: paise(payment.collectAmountPaise),
    customerName: text(buyer.name) || 'Customer',
    customerPhone: text(buyer.phoneMasked) || text(buyer.phone),
    note: text(buyer.instructions),
    requestedAt: job.createdAt ?? new Date().toISOString(),
    expiresAt: offer?.expiresAt ?? undefined,
    isLive: true,
    acceptedAt:
      job.status === 'ACCEPTED' ||
      job.status === 'PICKUP_ARRIVED' ||
      job.status === 'PICKED_UP' ||
      job.status === 'IN_TRANSIT' ||
      job.status === 'DROP_ARRIVED' ||
      job.status === 'DELIVERED'
        ? job.updatedAt
        : undefined,
    completedAt: job.status === 'DELIVERED' ? job.updatedAt : undefined,
    status: statusOf(job.status),
    events: eventsOf(job),
    proof: proofOf(job),
  }
}

interface LiveDeliverySnapshot {
  deliveries: Delivery[]
  locations: Record<string, DeliveryLocation | null>
}

function locationsOf(jobs: JobRecord[]): Record<string, DeliveryLocation | null> {
  const locations: Record<string, DeliveryLocation | null> = {}
  for (const job of jobs) {
    const value = job.currentLocation
    if (!value || typeof value !== 'object') {
      locations[job.id] = null
      continue
    }
    if (
      typeof value.latitude === 'number' &&
      typeof value.longitude === 'number' &&
      typeof value.updatedAt === 'string'
    ) {
      locations[job.id] = {
        latitude: value.latitude,
        longitude: value.longitude,
        accuracy:
          typeof value.accuracy === 'number' || value.accuracy === null
            ? (value.accuracy as number | null)
            : null,
        updatedAt: value.updatedAt,
      }
    } else {
      locations[job.id] = null
    }
  }
  return locations
}

async function readOffers(): Promise<Delivery[]> {
  const api = requireDeliveryApi()
  const offers = await api.offers()
  const deliveries: Delivery[] = []

  for (const offer of offers) {
    let detail = offer
    if (!detail.job) {
      try {
        detail = await api.offer(offer.id)
      } catch {
        detail = offer
      }
    }
    const job = detail.job
    if (!job) continue
    deliveries.push(jobToDelivery(job, detail))
  }

  return deliveries
}

async function readJobs(): Promise<{ deliveries: Delivery[]; jobs: JobRecord[] }> {
  const api = requireDeliveryApi()
  const jobs = (await api.jobs()).filter(
    (job) =>
      job.status !== 'OFFERED' &&
      job.status !== 'READY_FOR_ASSIGNMENT' &&
      job.status !== 'DRAFT',
  )
  // The list endpoint omits events; the status endpoint supplies the timeline
  // for active jobs. History rows stay as-is to avoid an N+1 over every page.
  const enriched = await Promise.all(
    jobs.map(async (job) => {
      if (job.status === 'DELIVERED' || job.status === 'CANCELLED') return job
      try {
        const status = await api.jobStatus(job.id)
        return { ...job, events: status.events }
      } catch {
        return job
      }
    }),
  )
  return {
    deliveries: enriched.map((job) => jobToDelivery(job)),
    jobs: enriched,
  }
}

/**
 * Polls the two read endpoints because the approved contract has no socket or
 * change-feed. Firestore is never read for delivery data.
 */
const refreshCallbacks = new Set<() => void>()

export function refreshPartnerDeliveries(): void {
  for (const refresh of refreshCallbacks) refresh()
}

export function subscribePartnerDeliveries(
  uid: string,
  onUpdate: (snapshot: LiveDeliverySnapshot) => void,
  onError: (error: DeliveryActionError) => void,
): () => void {
  void uid

  if (!isDeliveryBackendConfigured || !deliveryApi) {
    onError(
      new DeliveryActionError(
        'delivery/service-unavailable',
        'The delivery service is not configured for this build. Contact operations.',
      ),
    )
    return () => {}
  }

  let active = true
  let inFlight = false
  let timer: number | null = null

  const refresh = async () => {
    if (!active || inFlight) return
    inFlight = true
    try {
      const [offerDeliveries, jobResult] = await Promise.all([
        readOffers(),
        readJobs(),
      ])
      if (!active) return

      const byJob = new Map<string, Delivery>()
      for (const delivery of jobResult.deliveries) {
        if (delivery.documentId) byJob.set(delivery.documentId, delivery)
      }
      for (const delivery of offerDeliveries) {
        if (delivery.documentId) byJob.set(delivery.documentId, delivery)
      }

      onUpdate({
        deliveries: [...byJob.values()],
        locations: locationsOf(jobResult.jobs),
      })
    } catch (error) {
      if (active) onError(apiFailure(error))
    } finally {
      inFlight = false
    }
  }

  void refresh()
  refreshCallbacks.add(refresh)
  timer = window.setInterval(() => void refresh(), 8_000)

  return () => {
    active = false
    refreshCallbacks.delete(refresh)
    if (timer !== null) window.clearInterval(timer)
  }
}

export async function acceptAssignedDelivery(
  uid: string,
  delivery: Delivery,
): Promise<void> {
  void uid
  try {
    await requireDeliveryApi().acceptOffer(requireOfferId(delivery))
    refreshPartnerDeliveries()
  } catch (error) {
    throw apiFailure(error)
  }
}

/**
 * The approved first-release contract has no grouped batch endpoint. Existing
 * batch UI is preserved, but acceptance calls the single-offer endpoint for
 * each child and is not atomic.
 */
export async function acceptAssignedBatch(
  uid: string,
  deliveries: Delivery[],
): Promise<void> {
  void uid
  try {
    const api = requireDeliveryApi()
    for (const delivery of deliveries) {
      await api.acceptOffer(requireOfferId(delivery))
    }
    refreshPartnerDeliveries()
  } catch (error) {
    throw apiFailure(error)
  }
}

export async function rejectAssignedDelivery(
  uid: string,
  delivery: Delivery,
  reason = '',
): Promise<void> {
  void uid
  try {
    await requireDeliveryApi().rejectOffer(requireOfferId(delivery), reason)
    refreshPartnerDeliveries()
  } catch (error) {
    throw apiFailure(error)
  }
}

export async function rejectAssignedBatch(
  uid: string,
  deliveries: Delivery[],
  reason = '',
): Promise<void> {
  void uid
  try {
    const api = requireDeliveryApi()
    for (const delivery of deliveries) {
      await api.rejectOffer(requireOfferId(delivery), reason)
    }
    refreshPartnerDeliveries()
  } catch (error) {
    throw apiFailure(error)
  }
}

export async function advanceDeliveryStatus(
  uid: string,
  delivery: Delivery,
): Promise<void> {
  void uid
  const jobId = requireJobId(delivery)

  try {
    const api = requireDeliveryApi()
    switch (delivery.status) {
      case 'accepted':
        await api.progress(jobId, 'PICKUP_ARRIVED')
        refreshPartnerDeliveries()
        return
      case 'pickup_arrived':
        await api.pickup(jobId)
        refreshPartnerDeliveries()
        return
      case 'picked_up':
        await api.progress(jobId, 'IN_TRANSIT')
        refreshPartnerDeliveries()
        return
      case 'in_transit':
        await api.progress(jobId, 'DROP_ARRIVED')
        refreshPartnerDeliveries()
        return
      default:
        throw new DeliveryActionError(
          'delivery/invalid-transition',
          'This delivery cannot move further from here.',
        )
    }
  } catch (error) {
    throw apiFailure(error)
  }
}

/**
 * Completion is two backend calls: verify-code returns a short-lived token and
 * complete consumes it. The four-digit code is never compared, stored or
 * returned by this client, and the job is never written to Firestore here.
 */
export async function completeDeliveryWithOtp(
  uid: string,
  delivery: Delivery,
  otp: string,
  proof: DeliveryCompletionProof = {},
): Promise<boolean> {
  void uid
  const jobId = requireJobId(delivery)

  try {
    const api = requireDeliveryApi()
    const verified = await api.verifyCode(jobId, otp.trim())
    if (!verified.verificationToken) {
      throw new DeliveryActionError(
        'delivery/verification-unavailable',
        'The delivery service did not issue a completion token.',
      )
    }

    await api.complete(jobId, verified.verificationToken, {
      recipientName: proof.recipientName,
      note: proof.note,
      latitude: proof.location?.latitude,
      longitude: proof.location?.longitude,
      ...(typeof proof.location?.accuracy === 'number'
        ? { accuracy: proof.location.accuracy }
        : {}),
    })
    refreshPartnerDeliveries()
    return true
  } catch (error) {
    // A lost response after a successful completion must not surface as a
    // failure. Re-read the gateway state; the job being delivered is the
    // backend's idempotent success signal.
    if (
      error instanceof DeliveryApiError &&
      (error.code === 'INVALID_TRANSITION' || error.code === 'ALREADY_DELIVERED')
    ) {
      try {
        const job = await requireDeliveryApi().job(jobId)
        if (job.status === 'DELIVERED') {
          refreshPartnerDeliveries()
          return true
        }
      } catch {
        // Fall through to the original error.
      }
    }
    throw apiFailure(error)
  }
}

export async function cancelActiveDelivery(
  _uid: string,
  _delivery: Delivery,
  _reason = '',
): Promise<void> {
  throw new DeliveryActionError(
    'delivery/unavailable',
    'Cancellation is handled by operations in this release. Contact support.',
  )
}

export async function publishDeliveryLocation(
  delivery: Delivery,
  location: PartnerLocation,
): Promise<void> {
  const jobId = requireJobId(delivery)
  try {
    await requireDeliveryApi().location(jobId, {
      latitude: location.latitude,
      longitude: location.longitude,
      accuracy: location.accuracy,
      capturedAt: location.updatedAt,
    })
  } catch (error) {
    throw apiFailure(error)
  }
}
