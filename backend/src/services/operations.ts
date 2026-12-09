import { randomUUID } from 'node:crypto'
import { DELIVERY_SECRETS_COLLECTION } from '../config.js'
import {
  CODE_MAX_ATTEMPTS,
  canTransition,
  codeAttemptDecision,
  deliveryCodeMatches,
  hashDeliveryCode,
  isValidDeliveryCodeFormat,
  nextDeliveryStatus,
  registerFailedCodeAttempt,
  validateBatchChildren,
  type BatchChildInput,
  type DeliveryStatus,
} from '../domain/delivery.js'
import { apiError } from '../errors.js'
import { writeAudit } from './audit.js'
import {
  asStatus,
  assertOfferAcceptable,
  assertPartnerOwns,
  batchChildren,
  deliveryRef,
  nextEvents,
  partnerDeliveryView,
  readDelivery,
  type StoredDelivery,
} from './delivery-record.js'
import { demoDeliveryCode, requireCodePepper } from '../config.js'
import { db } from './firestore.js'
import { runIdempotent } from './idempotency.js'
import type { PartnerActor } from './auth.js'

export interface OfferActionInput {
  deliveryId: string
  requestId: string
}

export interface BatchActionInput {
  batchId: string
  deliveryIds: string[]
  requestId: string
}

export interface AdvanceInput extends OfferActionInput {
  expectedStatus: DeliveryStatus
}

export interface CompleteInput extends OfferActionInput {
  code: string
  recipientName?: string
  note?: string
  location?: {
    latitude: number
    longitude: number
    accuracy?: number | null
  }
}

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

export async function listPartnerDeliveries(actor: PartnerActor) {
  const snapshot = await db
    .collection('deliveries')
    .where('partnerUid', '==', actor.uid)
    .get()

  const deliveries = snapshot.docs
    .map((doc) => partnerDeliveryView(doc.data() as StoredDelivery))
    .sort((left, right) => {
      const leftAt =
        (left.updatedAt as string | undefined) ??
        (left.requestedAt as string | undefined) ??
        ''
      const rightAt =
        (right.updatedAt as string | undefined) ??
        (right.requestedAt as string | undefined) ??
        ''
      return rightAt.localeCompare(leftAt)
    })

  return { deliveries, serverTime: new Date().toISOString() }
}

export async function getPartnerDelivery(
  actor: PartnerActor,
  deliveryIdInput: unknown,
) {
  const deliveryId = deliveryIdOf(deliveryIdInput)
  const snapshot = await deliveryRef(deliveryId).get()
  if (!snapshot.exists) {
    throw apiError('delivery/not-found', 'This delivery no longer exists.')
  }
  const data = snapshot.data() as StoredDelivery
  assertPartnerOwns(data, actor.uid)
  return partnerDeliveryView(data)
}

export async function acceptOffer(
  actor: PartnerActor,
  input: OfferActionInput,
) {
  const deliveryId = deliveryIdOf(input.deliveryId)

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'offer.accept',
      payload: { deliveryId },
    },
    async (transaction, now) => {
      const { data } = await readDelivery(transaction, deliveryId)
      const { batchId } = batchChildren(data)
      if (batchId) {
        throw apiError(
          'delivery/invalid-batch',
          'This offer belongs to a batch. Accept the whole batch instead.',
        )
      }

      assertPartnerOwns(data, actor.uid)
      // A retry after a successful acceptance is a success, not a conflict.
      if (data.status === 'accepted') {
        return {
          deliveryId,
          status: 'accepted' as DeliveryStatus,
          acceptedAt: String(data.acceptedAt ?? now),
          alreadyAccepted: true,
        }
      }

      assertOfferAcceptable(data, actor.uid, new Date(now))

      const events = nextEvents(data, 'accepted', now)
      transaction.update(deliveryRef(deliveryId), {
        status: 'accepted',
        adminStatus: 'Assigned',
        acceptedAt: now,
        events,
        updatedAt: now,
      })
      writeAudit(transaction, {
        deliveryId,
        action: 'offer.accepted',
        actorUid: actor.uid,
        actorRole: 'partner',
        requestId: input.requestId,
        at: now,
        details: { previousStatus: data.status ?? null },
      })

      return { deliveryId, status: 'accepted' as DeliveryStatus, acceptedAt: now }
    },
  )
}

export async function rejectOffer(
  actor: PartnerActor,
  input: OfferActionInput & { reason?: string },
) {
  const deliveryId = deliveryIdOf(input.deliveryId)
  const reason =
    typeof input.reason === 'string' ? input.reason.trim().slice(0, 160) : ''

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'offer.reject',
      payload: { deliveryId, reason },
    },
    async (transaction, now) => {
      const { data } = await readDelivery(transaction, deliveryId)
      assertPartnerOwns(data, actor.uid)

      if (data.status === 'cancelled') {
        throw apiError('delivery/unavailable', 'This delivery was cancelled.')
      }
      if (data.status !== 'assigned') {
        throw apiError(
          'delivery/unavailable',
          'This offer is no longer available.',
        )
      }
      if (data.partnerResponse) {
        return { deliveryId, rejected: true, alreadyRejected: true }
      }

      transaction.update(deliveryRef(deliveryId), {
        partnerResponse: {
          decision: 'rejected',
          at: now,
          ...(reason ? { reason } : {}),
        },
        updatedAt: now,
      })
      writeAudit(transaction, {
        deliveryId,
        action: 'offer.rejected',
        actorUid: actor.uid,
        actorRole: 'partner',
        requestId: input.requestId,
        at: now,
        details: { reason: reason || null },
      })

      return { deliveryId, rejected: true }
    },
  )
}

export async function acceptBatch(
  actor: PartnerActor,
  input: BatchActionInput,
) {
  const batchId =
    typeof input.batchId === 'string' && input.batchId.length <= 128
      ? input.batchId
      : ''
  if (!batchId) {
    throw apiError('delivery/invalid-batch', 'A batchId is required.')
  }
  if (!Array.isArray(input.deliveryIds) || input.deliveryIds.length === 0) {
    throw apiError('delivery/invalid-batch', 'Batch children are required.')
  }

  const deliveryIds = input.deliveryIds.map(deliveryIdOf)
  if (new Set(deliveryIds).size !== deliveryIds.length) {
    throw apiError('delivery/invalid-batch', 'Batch children must be unique.')
  }
  const batchSize = deliveryIds.length
  const sequenceInput: BatchChildInput[] = deliveryIds.map((deliveryId, index) => ({
    deliveryId,
    batchSequence: index + 1,
  }))
  validateBatchChildren(sequenceInput, batchSize)

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'offer.accept-batch',
      payload: { batchId, deliveryIds: [...deliveryIds].sort() },
    },
    async (transaction, now) => {
      const records = await Promise.all(
        deliveryIds.map(async (deliveryId) => {
          const { data } = await readDelivery(transaction, deliveryId)
          return { deliveryId, data }
        }),
      )

      const sizes = new Set(
        records
          .map(({ data }) => batchChildren(data))
          .map((batch) => `${batch.batchId}:${batch.batchSize}`),
      )
      if (
        sizes.size !== 1 ||
        !records.every(
          ({ data }) =>
            data.batchId === batchId && data.batchSize === records.length,
        ) ||
        records.length > 3 ||
        records.length < 2
      ) {
        throw apiError(
          'delivery/invalid-batch',
          'This batch is incomplete or does not match its size.',
        )
      }

      const sequences = records
        .map(({ data }) => data.batchSequence)
        .sort((left, right) => Number(left) - Number(right))
      if (
        sequences.some(
          (sequence, index) =>
            !Number.isInteger(sequence) || sequence !== index + 1,
        )
      ) {
        throw apiError(
          'delivery/invalid-batch',
          'Batch sequence numbers are incomplete.',
        )
      }

      if (records.every(({ data }) => data.status === 'accepted')) {
        return {
          batchId,
          accepted: records.map(({ deliveryId }) => deliveryId),
          acceptedAt: now,
          alreadyAccepted: true,
        }
      }

      for (const { data } of records) {
        assertOfferAcceptable(data, actor.uid, new Date(now))
      }

      for (const { deliveryId, data } of records) {
        transaction.update(deliveryRef(deliveryId), {
          status: 'accepted',
          adminStatus: 'Assigned',
          acceptedAt: now,
          events: nextEvents(data, 'accepted', now),
          updatedAt: now,
        })
        writeAudit(transaction, {
          deliveryId,
          action: 'offer.batch-accepted',
          actorUid: actor.uid,
          actorRole: 'partner',
          requestId: input.requestId,
          at: now,
          details: { batchId, batchSize: records.length },
        })
      }

      return {
        batchId,
        accepted: records.map(({ deliveryId }) => deliveryId),
        acceptedAt: now,
      }
    },
  )
}

export async function rejectBatch(
  actor: PartnerActor,
  input: BatchActionInput & { reason?: string },
) {
  const batchId =
    typeof input.batchId === 'string' && input.batchId.length <= 128
      ? input.batchId
      : ''
  if (!batchId || !Array.isArray(input.deliveryIds) || !input.deliveryIds.length) {
    throw apiError('delivery/invalid-batch', 'Batch details are required.')
  }
  const deliveryIds = input.deliveryIds.map(deliveryIdOf)
  const reason =
    typeof input.reason === 'string' ? input.reason.trim().slice(0, 160) : ''

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'offer.reject-batch',
      payload: { batchId, deliveryIds: [...deliveryIds].sort(), reason },
    },
    async (transaction, now) => {
      const records = await Promise.all(
        deliveryIds.map(async (deliveryId) => {
          const { data } = await readDelivery(transaction, deliveryId)
          return { deliveryId, data }
        }),
      )

      if (!records.every(({ data }) => data.batchId === batchId)) {
        throw apiError('delivery/invalid-batch', 'This batch does not match.')
      }

      for (const { deliveryId, data } of records) {
        assertPartnerOwns(data, actor.uid)
        if (data.status !== 'assigned') {
          throw apiError('delivery/unavailable', 'This offer is no longer available.')
        }
        transaction.update(deliveryRef(deliveryId), {
          partnerResponse: {
            decision: 'rejected',
            at: now,
            ...(reason ? { reason } : {}),
          },
          updatedAt: now,
        })
        writeAudit(transaction, {
          deliveryId,
          action: 'offer.batch-rejected',
          actorUid: actor.uid,
          actorRole: 'partner',
          requestId: input.requestId,
          at: now,
          details: { batchId, reason: reason || null },
        })
      }

      return { batchId, rejected: deliveryIds }
    },
  )
}

export async function advanceDelivery(
  actor: PartnerActor,
  input: AdvanceInput,
) {
  const deliveryId = deliveryIdOf(input.deliveryId)
  const expected = input.expectedStatus

  return runIdempotent(
    {
      uid: actor.uid,
      requestId: input.requestId,
      action: 'delivery.advance',
      payload: { deliveryId, expectedStatus: expected },
    },
    async (transaction, now) => {
      const { data } = await readDelivery(transaction, deliveryId)
      assertPartnerOwns(data, actor.uid)

      const current = asStatus(data.status)
      if (!current) {
        throw apiError('delivery/unavailable', 'This delivery has an unknown status.')
      }
      if (current === 'delivered' || current === 'cancelled') {
        throw apiError(
          'delivery/invalid-transition',
          'This delivery is already closed.',
        )
      }
      if (current !== expected) {
        const targetForExpected = nextDeliveryStatus(expected)
        if (targetForExpected && current === targetForExpected) {
          return {
            deliveryId,
            previousStatus: expected,
            status: current,
            alreadyAdvanced: true,
          }
        }
        throw apiError(
          'delivery/conflict',
          'This delivery moved on while you were offline. Refresh and retry.',
        )
      }

      const target = nextDeliveryStatus(current)
      if (!target || !canTransition(current, target)) {
        throw apiError(
          'delivery/invalid-transition',
          'This delivery cannot move forward from its current state.',
        )
      }

      transaction.update(deliveryRef(deliveryId), {
        status: target,
        adminStatus:
          target === 'accepted' || target === 'pickup_arrived'
            ? 'Assigned'
            : target === 'delivered'
              ? 'Completed'
              : 'In Transit',
        events: nextEvents(data, target, now),
        ...(target === 'delivered' ? { completedAt: now } : {}),
        updatedAt: now,
      })
      writeAudit(transaction, {
        deliveryId,
        action: 'delivery.status',
        actorUid: actor.uid,
        actorRole: 'partner',
        requestId: input.requestId,
        at: now,
        details: { previousStatus: current, status: target },
      })

      return { deliveryId, previousStatus: current, status: target }
    },
  )
}

interface CompletionSecret {
  deliveryId: string
  codeHash: string
  codeSource: 'buyer_app' | 'operator_handoff' | 'legacy'
  attempts: number
  maxAttempts: number
  lockedUntil: string | null
  createdAt: string
  updatedAt: string
}

function secretRef(deliveryId: string) {
  return db.collection(DELIVERY_SECRETS_COLLECTION).doc(deliveryId)
}

function legacyCodeOf(data: StoredDelivery): {
  code: string | null
  source: 'buyer_app' | 'legacy'
} {
  if (isValidDeliveryCodeFormat(String(data.buyerOtp ?? ''))) {
    return { code: String(data.buyerOtp), source: 'buyer_app' }
  }
  if (isValidDeliveryCodeFormat(String(data.dropOtp ?? ''))) {
    return { code: String(data.dropOtp), source: 'legacy' }
  }
  return { code: null, source: 'legacy' }
}

function validateProof(input: CompleteInput) {
  const recipientName =
    typeof input.recipientName === 'string'
      ? input.recipientName.trim().slice(0, 80)
      : ''
  const note =
    typeof input.note === 'string' ? input.note.trim().slice(0, 280) : ''
  let location:
    | { latitude: number; longitude: number; accuracy: number | null }
    | undefined

  if (input.location) {
    const { latitude, longitude, accuracy } = input.location
    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw apiError('delivery/invalid-request', 'The GPS location is invalid.')
    }
    location = {
      latitude,
      longitude,
      accuracy:
        typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy >= 0
          ? accuracy
          : null,
    }
  }

  return { recipientName, note, location }
}

/**
 * Server-authoritative completion. The code never leaves the backend: it is
 * compared against a per-delivery HMAC, failed attempts are counted in a
 * server-only document, and the delivered status, proof, audit row and
 * idempotency record are written in one transaction.
 */
export async function completeDelivery(
  actor: PartnerActor,
  input: CompleteInput,
) {
  const deliveryId = deliveryIdOf(input.deliveryId)
  const code = typeof input.code === 'string' ? input.code.trim() : ''
  const proofInput = validateProof(input)
  const pepper = requireCodePepper()

  return db.runTransaction(async (transaction) => {
    const { data } = await readDelivery(transaction, deliveryId)
    assertPartnerOwns(data, actor.uid)

    const status = asStatus(data.status)
    if (status === 'delivered') {
      return { deliveryId, status: 'delivered', alreadyCompleted: true }
    }
    if (status !== 'drop_arrived') {
      throw apiError(
        'delivery/invalid-transition',
        'Reach the drop location before completing the delivery.',
      )
    }

    const requestId = input.requestId
    if (
      typeof requestId !== 'string' ||
      requestId.length < 8 ||
      requestId.length > 128 ||
      !/^[A-Za-z0-9:_-]+$/.test(requestId)
    ) {
      throw apiError(
        'delivery/invalid-request',
        'A stable requestId is required for completion.',
      )
    }

    const fingerprint = JSON.stringify({ deliveryId, code })
    const idempotencyDoc = db
      .collection('delivery_idempotency')
      .doc(`${actor.uid}_${requestId}`)
    const existing = await transaction.get(idempotencyDoc)
    if (existing.exists) {
      const record = existing.data() as { action?: string; result?: unknown }
      if (record.action !== 'delivery.complete') {
        throw apiError(
          'delivery/conflict',
          'This request id was already used for a different action.',
        )
      }
      return record.result as Record<string, unknown>
    }

    const now = new Date().toISOString()
    const secretDoc = await transaction.get(secretRef(deliveryId))
    let secret = secretDoc.exists
      ? (secretDoc.data() as CompletionSecret)
      : null

    if (!secret) {
      const legacy = legacyCodeOf(data)
      if (!legacy.code) {
        throw apiError(
          'delivery/no-code',
          'No buyer delivery code is available for this order. Contact operations.',
        )
      }
      secret = {
        deliveryId,
        codeHash: hashDeliveryCode(pepper, deliveryId, legacy.code),
        codeSource: legacy.source,
        attempts: 0,
        maxAttempts: CODE_MAX_ATTEMPTS,
        lockedUntil: null,
        createdAt: now,
        updatedAt: now,
      }
    }

    const decision = codeAttemptDecision(secret, new Date(now))
    if (decision === 'locked' || decision === 'exhausted') {
      throw apiError(
        'delivery/code-locked',
        'Too many incorrect codes. Contact operations to reset the code.',
        { lockedUntil: secret.lockedUntil, maxAttempts: secret.maxAttempts },
      )
    }

    const matches =
      deliveryCodeMatches(pepper, deliveryId, code, secret.codeHash) ||
      (demoDeliveryCode() !== null && code === demoDeliveryCode())
    const primaryMatches = deliveryCodeMatches(
      pepper,
      deliveryId,
      code,
      secret.codeHash,
    )

    if (!matches) {
      const next = registerFailedCodeAttempt(secret, new Date(now))
      transaction.set(secretRef(deliveryId), {
        ...secret,
        attempts: next.attempts,
        lockedUntil: next.lockedUntil,
        updatedAt: now,
      })
      writeAudit(transaction, {
        deliveryId,
        action: 'delivery.code-failed',
        actorUid: actor.uid,
        actorRole: 'partner',
        requestId,
        at: now,
        details: {
          attempts: next.attempts,
          maxAttempts: secret.maxAttempts,
          locked: next.lockedUntil !== null,
        },
      })

      return {
        ...{ deliveryId, status: 'drop_arrived' as const, verified: false },
        __failure: true,
        attemptsRemaining: Math.max(0, secret.maxAttempts - next.attempts),
        lockedUntil: next.lockedUntil,
      }
    }

    const handover: Record<string, unknown> = {
      method: 'otp',
      verifiedAt: now,
      ...(proofInput.recipientName
        ? { recipientName: proofInput.recipientName }
        : {}),
      ...(proofInput.note ? { note: proofInput.note } : {}),
      ...(proofInput.location
        ? {
            latitude: proofInput.location.latitude,
            longitude: proofInput.location.longitude,
            accuracy: proofInput.location.accuracy,
          }
        : {}),
      ...(demoDeliveryCode() !== null && !primaryMatches
        ? { demoOverride: true }
        : {}),
    }

    const result = {
      deliveryId,
      status: 'delivered' as const,
      verified: true,
      completedAt: now,
    }

    transaction.update(deliveryRef(deliveryId), {
      status: 'delivered',
      adminStatus: 'Completed',
      completedAt: now,
      proof: handover,
      events: nextEvents(data, 'delivered', now),
      updatedAt: now,
    })
    transaction.set(
      secretRef(deliveryId),
      {
        ...secret,
        attempts: secret.attempts,
        updatedAt: now,
      },
      { merge: true },
    )
    transaction.set(idempotencyDoc, {
      uid: actor.uid,
      requestId,
      action: 'delivery.complete',
      payloadHash: fingerprint,
      result,
      createdAt: now,
    })
    writeAudit(transaction, {
      deliveryId,
      action: 'delivery.completed',
      actorUid: actor.uid,
      actorRole: 'partner',
      requestId,
      at: now,
      details: {
        codeSource: secret.codeSource,
        attempts: secret.attempts,
        recipientName: proofInput.recipientName || null,
      },
    })

    return { ...result, __failure: false }
  }).then((result) => {
    if ((result as { __failure?: boolean }).__failure) {
      const failure = result as {
        attemptsRemaining: number
        lockedUntil: string | null
      }
      throw apiError(
        'delivery/invalid-code',
        'That code does not match. Ask the buyer again and retry.',
        {
          attemptsRemaining: failure.attemptsRemaining,
          lockedUntil: failure.lockedUntil,
        },
      )
    }
    const { __failure: _failure, ...clean } = result as Record<string, unknown>
    return clean
  })
}

export async function publishPartnerLocation(
  actor: PartnerActor,
  input: {
    deliveryId: string
    latitude: number
    longitude: number
    accuracy?: number | null
  },
) {
  const deliveryId = deliveryIdOf(input.deliveryId)
  if (
    !Number.isFinite(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    !Number.isFinite(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    throw apiError('delivery/invalid-request', 'The GPS location is invalid.')
  }

  const ref = deliveryRef(deliveryId)
  await db.runTransaction(async (transaction) => {
    const { data } = await readDelivery(transaction, deliveryId)
    assertPartnerOwns(data, actor.uid)
    const status = asStatus(data.status)
    if (!status || status === 'delivered' || status === 'cancelled') {
      throw apiError(
        'delivery/invalid-transition',
        'This delivery is not active.',
      )
    }
    const now = new Date().toISOString()
    transaction.update(ref, {
      currentLocation: {
        latitude: input.latitude,
        longitude: input.longitude,
        accuracy:
          typeof input.accuracy === 'number' && input.accuracy >= 0
            ? input.accuracy
            : null,
        updatedAt: now,
      },
      updatedAt: now,
    })
  })

  return { deliveryId, publishedAt: new Date().toISOString() }
}

export function newRequestId(): string {
  return randomUUID()
}
