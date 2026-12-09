export type DeliveryCategory = 'Grocery' | 'Restaurant'

export type DeliveryStatus =
  | 'assigned'
  | 'accepted'
  | 'pickup_arrived'
  | 'picked_up'
  | 'in_transit'
  | 'drop_arrived'
  | 'delivered'
  | 'cancelled'

export interface DeliveryStop {
  name: string
  address: string
  latitude: number
  longitude: number
}

export interface DeliveryEvent {
  status: DeliveryStatus
  at: string
}

/** Proof captured when the customer confirms the delivery. */
export interface DeliveryProof {
  method: 'otp'
  verifiedAt: string
  /** Optional text-only handover details, used instead of a signature/photo. */
  recipientName?: string
  note?: string
  latitude?: number
  longitude?: number
  accuracy?: number | null
  /** True when the test-only delivery code was used instead of the buyer code. */
  demoOverride?: boolean
}

/** Text-only handover details supplied when the partner closes a delivery. */
export interface DeliveryCompletionProof {
  recipientName?: string
  note?: string
  location?: DeliveryLocation | null
}

/** The partner's answer to an assigned request that they declined. */
export interface DeliveryPartnerResponse {
  decision: 'rejected'
  at: string
  reason?: string
}

/** A delivery job offered to, or handled by, the partner. */
export interface Delivery {
  id: string
  /** Actual Firestore document id; `id` may be a display label. */
  documentId?: string
  /** Shared Admin-created group for orders assigned as one run. */
  batchId?: string
  /** Number of orders the Admin assigned to this batch. */
  batchSize?: number
  /** Admin-defined order in the batch; the partner never changes it. */
  batchSequence?: number
  category: DeliveryCategory
  pickup: DeliveryStop
  destination: DeliveryStop
  distanceKm: number
  etaMinutes: number
  earnings: number
  itemCount: number
  paymentMode: 'Prepaid' | 'Cash on delivery' | 'UPI'
  /** Order value and cash to collect, when the console sends them. */
  orderValue?: number
  collectAmount?: number
  customerName: string
  customerPhone: string
  note?: string
  requestedAt: string
  /** Seconds the partner has to respond to an offered request. */
  expiresInSeconds?: number
  /** Absolute offer deadline from delivery_admin, when the admin set one. */
  expiresAt?: string
  /**
   * 4-digit completion code generated in the buyer app. This is the primary
   * code the buyer shows the partner at handover.
   */
  buyerOtp?: string
  /**
   * Legacy delivery code issued by delivery_admin. Used only when the buyer
   * app has not written `buyerOtp` for this order.
   */
  dropOtp?: string
  /** Set when this partner already declined the assigned request. */
  partnerResponse?: DeliveryPartnerResponse
  /** True for records written by delivery_admin rather than local demo data. */
  isLive?: boolean
  acceptedAt?: string
  completedAt?: string
  status: DeliveryStatus
  events: DeliveryEvent[]
  proof?: DeliveryProof
  cancellationReason?: string
}

/** Partner position shared on the delivery document while a job is active. */
export interface DeliveryLocation {
  latitude: number
  longitude: number
  accuracy: number | null
  updatedAt: string
}
