import { setGlobalOptions } from 'firebase-functions/v2'
import { onCall, type CallableRequest } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { FUNCTIONS_REGION } from './config.js'
import { requireAdmin, requirePartner } from './services/auth.js'
import {
  acceptBatch,
  acceptOffer,
  advanceDelivery,
  completeDelivery,
  getPartnerDelivery,
  listPartnerDeliveries,
  publishPartnerLocation,
  rejectBatch,
  rejectOffer,
} from './services/operations.js'
import { getProfile, setAvailability } from './services/partner.js'
import {
  assignBatch,
  assignDelivery,
  cancelDelivery,
  createManualDelivery,
  listAdminDeliveries,
  setBuyerCode,
} from './services/admin.js'
import { expireOffers } from './services/expiry.js'
import type {
  AssignBatchInput,
  AssignInput,
  CreateManualOrderInput,
} from './services/admin.js'
import type {
  AdvanceInput,
  BatchActionInput,
  CompleteInput,
  OfferActionInput,
} from './services/operations.js'
import type { AvailabilityInput } from './services/partner.js'

setGlobalOptions({
  region: FUNCTIONS_REGION,
  maxInstances: 20,
  memory: '256MiB',
  timeoutSeconds: 60,
  enforceAppCheck: process.env.ENFORCE_APP_CHECK === 'true',
})

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Request data must be an object')
  }
  return value as Record<string, unknown>
}

/* ---------------------------------------------------------------- partner */

export const partnerGetProfile = onCall(async (request: CallableRequest) => {
  const actor = await requirePartner(request)
  return { profile: getProfile(actor), serverTime: new Date().toISOString() }
})

export const partnerSetAvailability = onCall(
  async (request: CallableRequest) => {
    const actor = await requirePartner(request)
    return setAvailability(actor, record(request.data) as unknown as AvailabilityInput)
  },
)

export const partnerListDeliveries = onCall(async (request: CallableRequest) => {
  const actor = await requirePartner(request)
  return listPartnerDeliveries(actor)
})

export const partnerGetDelivery = onCall(async (request: CallableRequest) => {
  const actor = await requirePartner(request)
  const data = record(request.data)
  return {
    delivery: await getPartnerDelivery(actor, data.deliveryId),
  }
})

export const partnerAcceptOffer = onCall(async (request: CallableRequest) => {
  const actor = await requirePartner(request)
  return acceptOffer(actor, record(request.data) as unknown as OfferActionInput)
})

export const partnerRejectOffer = onCall(async (request: CallableRequest) => {
  const actor = await requirePartner(request)
  return rejectOffer(
    actor,
    record(request.data) as unknown as OfferActionInput & { reason?: string },
  )
})

export const partnerAcceptBatch = onCall(async (request: CallableRequest) => {
  const actor = await requirePartner(request)
  return acceptBatch(actor, record(request.data) as unknown as BatchActionInput)
})

export const partnerRejectBatch = onCall(async (request: CallableRequest) => {
  const actor = await requirePartner(request)
  return rejectBatch(
    actor,
    record(request.data) as unknown as BatchActionInput & { reason?: string },
  )
})

export const partnerAdvanceDelivery = onCall(
  async (request: CallableRequest) => {
    const actor = await requirePartner(request)
    return advanceDelivery(actor, record(request.data) as unknown as AdvanceInput)
  },
)

export const partnerCompleteDelivery = onCall(
  async (request: CallableRequest) => {
    const actor = await requirePartner(request)
    return completeDelivery(
      actor,
      record(request.data) as unknown as CompleteInput,
    )
  },
)

export const partnerPublishLocation = onCall(
  async (request: CallableRequest) => {
    const actor = await requirePartner(request)
    return publishPartnerLocation(
      actor,
      record(request.data) as unknown as {
        deliveryId: string
        latitude: number
        longitude: number
        accuracy?: number | null
      },
    )
  },
)

/* ------------------------------------------------------------------ admin */

export const adminCreateDelivery = onCall(async (request: CallableRequest) => {
  const actor = await requireAdmin(request, ['admin', 'operator'])
  return createManualDelivery(
    actor,
    record(request.data) as unknown as CreateManualOrderInput,
  )
})

export const adminAssignDelivery = onCall(async (request: CallableRequest) => {
  const actor = await requireAdmin(request, ['admin', 'dispatcher'])
  return assignDelivery(actor, record(request.data) as unknown as AssignInput)
})

export const adminAssignBatch = onCall(async (request: CallableRequest) => {
  const actor = await requireAdmin(request, ['admin', 'dispatcher'])
  return assignBatch(actor, record(request.data) as unknown as AssignBatchInput)
})

export const adminCancelDelivery = onCall(async (request: CallableRequest) => {
  const actor = await requireAdmin(request, ['admin', 'dispatcher'])
  return cancelDelivery(
    actor,
    record(request.data) as unknown as {
      deliveryId: string
      reason: string
      requestId: string
    },
  )
})

export const adminSetBuyerCode = onCall(async (request: CallableRequest) => {
  const actor = await requireAdmin(request, ['admin', 'operator'])
  return setBuyerCode(
    actor,
    record(request.data) as unknown as {
      deliveryId: string
      code: string
      requestId: string
    },
  )
})

export const adminListDeliveries = onCall(async (request: CallableRequest) => {
  const actor = await requireAdmin(request)
  return listAdminDeliveries(actor)
})

export const expireAssignedOffers = onSchedule(
  {
    schedule: 'every 1 minutes',
    timeZone: 'Asia/Kolkata',
  },
  async () => {
    await expireOffers()
  },
)
