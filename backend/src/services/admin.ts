import { randomInt } from 'node:crypto'
import { FieldValue, type Transaction } from 'firebase-admin/firestore'
import { DELIVERY_SECRETS_COLLECTION, PARTNERS_COLLECTION } from '../config.js'
import {
  CODE_MAX_ATTEMPTS,
  hashDeliveryCode,
  isValidDeliveryCodeFormat,
  validateBatchChildren,
  validateManualOrder,
} from '../domain/delivery.js'
import { apiError } from '../errors.js'
import type { AdminActor } from './auth.js'
import { writeAudit } from './audit.js'
import {
  asStatus,
  batchChildren,
  deliveryRef,
  type StoredDelivery,
} from './delivery-record.js'
import { db } from './firestore.js'
import { runIdempotent } from './idempotency.js'
import { requireCodePepper } from '../config.js'

function deliveryIdOf(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length < 1 ||
    value.length > 128 ||
    !/^[A-Za-z0-9_#-]+$/.test(value)
  ) {
    throw apiError('delivery/invalid-request', 'A valid deliveryId is required.')
  }
  return value
}

function expiresAtFrom(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000).toISOString()
}

async function readPartner(
  transaction: Transaction,
  partnerUid: string,
): Promise<Record<string, unknown>> {
  const snapshot = await transaction.get(
    db.collection(PARTNERS_COLLECTION).doc(partnerUid),
  )
  if (!snapshot.exists) {
    throw apiError('admin/not-found', 'That partner account does not exist.')
  }
  const partner = snapshot.data() as Record<string, unknown>
  if (partner.applicationStatus !== 'approved') {
    throw apiError(
      'admin/invalid-assignment',
      'The partner application is not approved.',
    )
  }
  if (partner.status !== 'active') {
    throw apiError(
      'admin/invalid-assignment',
      'The partner account is not active.',
    )
  }
  return partner
}

function partnerIdentity(partner: Record<string, unknown>) {
  return {
    partnerName:
      typeof partner.fullName === 'string' && partner.fullName.trim()
        ? partner.fullName.trim()
        : 'Delivery partner',
    vehicleType:
      typeof partner.vehicleType === 'string' ? partner.vehicleType : '',
  }
}

export interface CreateManualOrderInput {
  deliveryId?: string
  category: 'Grocery' | 'Restaurant'
  pickup: {
    name: string
    address: string
    latitude: number
    longitude: number
  }
  destination: {
    name: string
    address: string
    latitude: number
    longitude: number
  }
  distanceKm: number
  etaMinutes: number
  earnings: number
  itemCount: number
  paymentMode: 'Prepaid' | 'Cash on delivery' | 'UPI'
  customerName?: string
  customerPhone?: string
  customerUid?: string
  orderValue?: number
  collectAmount?: number
  note?: string
  buyerCode?: string
  generateBuyerCode?: boolean
  expiresInMinutes?: number
  reference?: string
}

/**
 * Manual, operator-entered order. The document records `manual_admin`
 * provenance so no consumer can mistake it for a verified NOMAD order. A code
 * may be supplied by a trusted integration or generated once for operator
 * handoff; either way only its HMAC is stored.
 */
export async function createManualDelivery(
  actor: AdminActor,
  input: CreateManualOrderInput,
) {
  const order = validateManualOrder(input)
  const pepper = requireCodePepper()
  const now = new Date().toISOString()
  const ref = deliveryRef(order.deliveryId)

  let generatedCode: string | null = null
  let codeHash: string | null = null
  let codeSource: 'buyer_app' | 'operator_handoff' | null = null

  if (input.buyerCode !== undefined) {
    if (!isValidDeliveryCodeFormat(input.buyerCode)) {
      throw apiError(
        'delivery/invalid-request',
        'buyerCode must be four digits.',
      )
    }
    codeHash = hashDeliveryCode(pepper, order.deliveryId, input.buyerCode)
    codeSource = 'buyer_app'
  } else if (input.generateBuyerCode) {
    generatedCode = String(randomInt(1000, 10000))
    codeHash = hashDeliveryCode(pepper, order.deliveryId, generatedCode)
    codeSource = 'operator_handoff'
  }

  await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref)
    if (existing.exists) {
      throw apiError(
        'delivery/conflict',
        'A delivery with that id already exists.',
      )
    }

    const delivery = {
      deliveryId: order.deliveryId,
      displayId: `#${order.deliveryId}`,
      partnerUid: '',
      partnerName: null,
      vehicleType: null,
      source: 'manual_admin',
      orderSource: 'manual_admin',
      provenance: {
        source: 'manual_admin',
        enteredBy: actor.uid,
        enteredAt: now,
        independentlyVerified: false,
        reference: order.reference,
      },
      category: order.category,
      status: 'assigned',
      adminStatus: 'Pending',
      unassigned: true,
      pickup: order.pickup,
      destination: order.destination,
      distanceKm: order.distanceKm,
      etaMinutes: order.etaMinutes,
      earnings: order.earnings,
      itemCount: order.itemCount,
      paymentMode: order.paymentMode,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerPhoneMasked: order.customerPhoneMasked,
      ...(order.customerUid ? { customerUid: order.customerUid } : {}),
      orderValue: order.orderValue,
      collectAmount: order.collectAmount,
      note: order.note,
      expiresAt: null,
      requestedAt: now,
      acceptedAt: null,
      completedAt: null,
      cancellationReason: null,
      proof: null,
      events: [],
      currentLocation: null,
      createdAt: now,
      updatedAt: now,
    }

    transaction.create(ref, delivery)

    if (codeHash) {
      transaction.create(
        db.collection(DELIVERY_SECRETS_COLLECTION).doc(order.deliveryId),
        {
          deliveryId: order.deliveryId,
          codeHash,
          codeSource,
          attempts: 0,
          maxAttempts: CODE_MAX_ATTEMPTS,
          lockedUntil: null,
          createdAt: now,
          updatedAt: now,
        },
      )
    }

    writeAudit(transaction, {
      deliveryId: order.deliveryId,
      action: 'admin.delivery-created',
      actorUid: actor.uid,
      actorRole: actor.role,
      requestId: `create:${order.deliveryId}`,
      at: now,
      details: {
        orderSource: 'manual_admin',
        independentlyVerified: false,
        codeIssued: codeHash !== null,
        codeSource,
      },
    })
  })

  return {
    deliveryId: order.deliveryId,
    status: 'assigned',
    provenance: 'manual_admin',
    independentlyVerified: false,
    /** Returned once so an operator can hand it to the buyer. Never stored. */
    buyerCode: generatedCode,
    codeIssued: codeHash !== null,
  }
}

export interface AssignInput {
  deliveryId: string
  partnerUid: string
  expiresInMinutes?: number
  reassign?: boolean
  requestId: string
}

export async function assignDelivery(
  actor: AdminActor,
  input: AssignInput,
) {
  const deliveryId = deliveryIdOf(input.deliveryId)
  if (typeof input.partnerUid !== 'string' || !input.partnerUid) {
    throw apiError('admin/invalid-assignment', 'A partner UID is required.')
  }
  const reassign = input.reassign === true

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'admin.assign',
      payload: {
        deliveryId,
        partnerUid: input.partnerUid,
        reassign,
        expiresInMinutes: input.expiresInMinutes ?? 10,
      },
    },
    async (transaction, now) => {
      const ref = deliveryRef(deliveryId)
      const snapshot = await transaction.get(ref)
      if (!snapshot.exists) {
        throw apiError('delivery/not-found', 'That delivery does not exist.')
      }
      const data = snapshot.data() as StoredDelivery
      const status = asStatus(data.status)

      if (status === 'delivered' || status === 'cancelled') {
        throw apiError(
          'admin/invalid-assignment',
          'A closed delivery cannot be assigned.',
        )
      }
      if (data.partnerUid && data.partnerUid !== input.partnerUid) {
        if (!reassign) {
          throw apiError(
            'delivery/conflict',
            'This delivery already belongs to another partner. Reassign explicitly.',
          )
        }
        if (status !== 'assigned') {
          throw apiError(
            'delivery/conflict',
            'An accepted delivery cannot be reassigned. Cancel it first.',
          )
        }
      }

      const partner = await readPartner(transaction, input.partnerUid)
      const identity = partnerIdentity(partner)
      const minutes = Math.min(
        120,
        Math.max(1, Math.round(input.expiresInMinutes ?? 10)),
      )
      const expiresAt = expiresAtFrom(minutes)
      const attempt =
        typeof data.assignmentAttempt === 'number' ? data.assignmentAttempt + 1 : 1

      transaction.update(ref, {
        partnerUid: input.partnerUid,
        partnerName: identity.partnerName,
        vehicleType: identity.vehicleType,
        status: 'assigned',
        adminStatus: 'Pending',
        unassigned: false,
        partnerResponse: FieldValue.delete(),
        expiresAt,
        requestedAt: now,
        assignedAt: now,
        assignedBy: actor.uid,
        assignmentId: `${deliveryId}:${attempt}`,
        assignmentAttempt: attempt,
        updatedAt: now,
      })
      writeAudit(transaction, {
        deliveryId,
        action: reassign ? 'admin.delivery-reassigned' : 'admin.delivery-assigned',
        actorUid: actor.uid,
        actorRole: actor.role,
        requestId: input.requestId,
        at: now,
        details: {
          partnerUid: input.partnerUid,
          attempt,
          expiresAt,
        },
      })

      return {
        deliveryId,
        partnerUid: input.partnerUid,
        assignmentAttempt: attempt,
        expiresAt,
      }
    },
  )
}

export interface AssignBatchInput {
  batchId: string
  partnerUid: string
  deliveries: { deliveryId: string; batchSequence: number }[]
  expiresInMinutes?: number
  requestId: string
}

export async function assignBatch(actor: AdminActor, input: AssignBatchInput) {
  const batchId =
    typeof input.batchId === 'string' && input.batchId.length <= 128
      ? input.batchId
      : ''
  if (!batchId) {
    throw apiError('delivery/invalid-batch', 'A batchId is required.')
  }
  if (!Array.isArray(input.deliveries)) {
    throw apiError('delivery/invalid-batch', 'Batch children are required.')
  }
  const children = validateBatchChildren(
    input.deliveries.map((child) => ({
      deliveryId: deliveryIdOf(child.deliveryId),
      batchSequence: child.batchSequence,
    })),
    input.deliveries.length,
  )
  if (typeof input.partnerUid !== 'string' || !input.partnerUid) {
    throw apiError('admin/invalid-assignment', 'A partner UID is required.')
  }

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'admin.assign-batch',
      payload: {
        batchId,
        partnerUid: input.partnerUid,
        deliveries: children,
        expiresInMinutes: input.expiresInMinutes ?? 10,
      },
    },
    async (transaction, now) => {
      const partner = await readPartner(transaction, input.partnerUid)
      const identity = partnerIdentity(partner)
      const minutes = Math.min(
        120,
        Math.max(1, Math.round(input.expiresInMinutes ?? 10)),
      )
      const expiresAt = expiresAtFrom(minutes)
      const records = await Promise.all(
        children.map(async (child) => {
          const ref = deliveryRef(child.deliveryId)
          const snapshot = await transaction.get(ref)
          if (!snapshot.exists) {
            throw apiError(
              'delivery/not-found',
              `Delivery ${child.deliveryId} does not exist.`,
            )
          }
          const data = snapshot.data() as StoredDelivery
          const status = asStatus(data.status)
          if (status === 'delivered' || status === 'cancelled') {
            throw apiError(
              'admin/invalid-assignment',
              `Delivery ${child.deliveryId} is already closed.`,
            )
          }
          if (data.partnerUid && data.partnerUid !== input.partnerUid) {
            throw apiError(
              'delivery/conflict',
              `Delivery ${child.deliveryId} belongs to another partner.`,
            )
          }
          return { child, ref, data }
        }),
      )

      for (const { child, ref, data } of records) {
        const attempt =
          typeof data.assignmentAttempt === 'number'
            ? data.assignmentAttempt + 1
            : 1
        transaction.update(ref, {
          partnerUid: input.partnerUid,
          partnerName: identity.partnerName,
          vehicleType: identity.vehicleType,
          status: 'assigned',
          adminStatus: 'Pending',
          unassigned: false,
          partnerResponse: FieldValue.delete(),
          batchId,
          batchSize: children.length,
          batchSequence: child.batchSequence,
          expiresAt,
          requestedAt: now,
          assignedAt: now,
          assignedBy: actor.uid,
          assignmentId: `${child.deliveryId}:${attempt}`,
          assignmentAttempt: attempt,
          updatedAt: now,
        })
        writeAudit(transaction, {
          deliveryId: child.deliveryId,
          action: 'admin.delivery-batch-assigned',
          actorUid: actor.uid,
          actorRole: actor.role,
          requestId: input.requestId,
          at: now,
          details: {
            batchId,
            batchSize: children.length,
            partnerUid: input.partnerUid,
            expiresAt,
          },
        })
      }

      return {
        batchId,
        partnerUid: input.partnerUid,
        deliveries: children.map((child) => child.deliveryId),
        expiresAt,
      }
    },
  )
}

export async function cancelDelivery(
  actor: AdminActor,
  input: { deliveryId: string; reason: string; requestId: string },
) {
  const deliveryId = deliveryIdOf(input.deliveryId)
  const reason =
    typeof input.reason === 'string' ? input.reason.trim().slice(0, 200) : ''
  if (reason.length < 3) {
    throw apiError('delivery/invalid-request', 'A cancellation reason is required.')
  }

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'admin.cancel',
      payload: { deliveryId, reason },
    },
    async (transaction, now) => {
      const ref = deliveryRef(deliveryId)
      const snapshot = await transaction.get(ref)
      if (!snapshot.exists) {
        throw apiError('delivery/not-found', 'That delivery does not exist.')
      }
      const data = snapshot.data() as StoredDelivery
      if (data.status === 'delivered') {
        throw apiError(
          'delivery/invalid-transition',
          'A delivered order cannot be cancelled.',
        )
      }
      if (data.status === 'cancelled') {
        return { deliveryId, status: 'cancelled', alreadyCancelled: true }
      }
      transaction.update(ref, {
        status: 'cancelled',
        adminStatus: 'Cancelled',
        cancellationReason: reason,
        partnerUid: '',
        unassigned: true,
        expiresAt: null,
        updatedAt: now,
      })
      writeAudit(transaction, {
        deliveryId,
        action: 'admin.delivery-cancelled',
        actorUid: actor.uid,
        actorRole: actor.role,
        requestId: input.requestId,
        at: now,
        details: { reason },
      })
      return { deliveryId, status: 'cancelled' }
    },
  )
}

export async function setBuyerCode(
  actor: AdminActor,
  input: { deliveryId: string; code: string; requestId: string },
) {
  const deliveryId = deliveryIdOf(input.deliveryId)
  if (!isValidDeliveryCodeFormat(input.code)) {
    throw apiError('delivery/invalid-request', 'The code must be four digits.')
  }
  const pepper = requireCodePepper()

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'admin.set-buyer-code',
      payload: { deliveryId },
    },
    async (transaction, now) => {
      const snapshot = await transaction.get(deliveryRef(deliveryId))
      if (!snapshot.exists) {
        throw apiError('delivery/not-found', 'That delivery does not exist.')
      }
      const data = snapshot.data() as StoredDelivery
      if (data.status === 'delivered') {
        throw apiError(
          'delivery/invalid-transition',
          'A delivered order cannot receive a new code.',
        )
      }
      transaction.set(
        db.collection(DELIVERY_SECRETS_COLLECTION).doc(deliveryId),
        {
          deliveryId,
          codeHash: hashDeliveryCode(pepper, deliveryId, input.code),
          codeSource: 'operator_handoff',
          attempts: 0,
          maxAttempts: CODE_MAX_ATTEMPTS,
          lockedUntil: null,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true },
      )
      writeAudit(transaction, {
        deliveryId,
        action: 'admin.buyer-code-set',
        actorUid: actor.uid,
        actorRole: actor.role,
        requestId: input.requestId,
        at: now,
        details: { reset: true },
      })
      return { deliveryId, codeUpdated: true }
    },
  )
}

export async function listAdminDeliveries(actor: AdminActor) {
  void actor
  const snapshot = await db
    .collection('deliveries')
    .orderBy('updatedAt', 'desc')
    .limit(100)
    .get()
  return {
    deliveries: snapshot.docs.map((doc) => {
      const data = doc.data() as StoredDelivery
      const {
        buyerOtp: _buyerOtp,
        dropOtp: _dropOtp,
        ...safe
      } = data as StoredDelivery & Record<string, unknown>
      return { ...safe, batch: batchChildren(safe) }
    }),
  }
}
