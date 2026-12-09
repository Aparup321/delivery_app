import type { Transaction } from 'firebase-admin/firestore'
import { AUDIT_COLLECTION } from '../config.js'
import { db } from './firestore.js'

export interface AuditEntry {
  deliveryId: string
  action: string
  actorUid: string
  actorRole: 'admin' | 'operator' | 'dispatcher' | 'partner' | 'system'
  requestId: string
  at: string
  /** Small, non-secret facts only: never codes, phone numbers or full docs. */
  details?: Record<string, string | number | boolean | null>
}

/** Appends one immutable audit row inside the caller's transaction. */
export function writeAudit(
  transaction: Transaction,
  entry: AuditEntry,
): void {
  const ref = db.collection(AUDIT_COLLECTION).doc()
  transaction.set(ref, {
    ...entry,
    serverProject: 'delivery-231a0',
    createdAt: entry.at,
  })
}
