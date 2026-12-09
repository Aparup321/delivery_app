import { createHash } from 'node:crypto'
import type { Transaction } from 'firebase-admin/firestore'
import { IDEMPOTENCY_COLLECTION } from '../config.js'
import { apiError } from '../errors.js'
import { db } from './firestore.js'

export interface IdempotencyOptions {
  uid: string
  requestId: string
  action: string
  payload: unknown
}

interface IdempotencyRecord {
  uid: string
  requestId: string
  action: string
  payloadHash: string
  result: unknown
  createdAt: string
}

/** Stable JSON and a short digest; the raw payload is never stored. */
export function payloadFingerprint(payload: unknown): string {
  return createHash('sha256').update(stableJson(payload)).digest('hex')
}

function stableJson(value: unknown): string {
  if (value === undefined) return 'undefined'
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  const record = value as Record<string, unknown>
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`)
    .join(',')}}`
}

export function assertRequestId(requestId: unknown): string {
  if (
    typeof requestId !== 'string' ||
    requestId.length < 8 ||
    requestId.length > 128 ||
    !/^[A-Za-z0-9:_-]+$/.test(requestId)
  ) {
    throw apiError(
      'delivery/invalid-request',
      'A stable requestId (8-128 characters) is required for this action.',
    )
  }
  return requestId
}

export function idempotencyRef(uid: string, requestId: string) {
  return db
    .collection(IDEMPOTENCY_COLLECTION)
    .doc(`${uid}_${requestId}`)
}

/**
 * Runs `handler` once per (uid, requestId, action). A retry returns the stored
 * result instead of repeating the write. Reusing the id for a different action
 * or payload is rejected rather than silently treated as a success.
 */
export async function runIdempotent<T>(
  options: IdempotencyOptions,
  handler: (transaction: Transaction, now: string) => Promise<T>,
): Promise<T> {
  const requestId = assertRequestId(options.requestId)
  const ref = idempotencyRef(options.uid, requestId)
  const fingerprint = payloadFingerprint(options.payload)

  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref)

    if (existing.exists) {
      const record = existing.data() as IdempotencyRecord
      if (
        record.action !== options.action ||
        record.payloadHash !== fingerprint
      ) {
        throw apiError(
          'delivery/conflict',
          'This request id was already used for a different action.',
        )
      }
      return record.result as T
    }

    const now = new Date().toISOString()
    const result = await handler(transaction, now)

    transaction.set(ref, {
      uid: options.uid,
      requestId,
      action: options.action,
      payloadHash: fingerprint,
      result,
      createdAt: now,
    } satisfies IdempotencyRecord)

    return result
  })
}
