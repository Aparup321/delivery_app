import { FieldValue } from 'firebase-admin/firestore'
import { writeAudit } from './audit.js'
import { deliveryRef, asStatus } from './delivery-record.js'
import { db } from './firestore.js'

const MAX_PER_RUN = 200

/**
 * Clears expired offers from the partner's queue without deleting the record.
 * Runs on a schedule once deployed; the accept transaction independently
 * refuses an expired deadline, so a missed run is not a security gap.
 */
export async function expireOffers(now: Date = new Date()): Promise<number> {
  const iso = now.toISOString()
  const snapshot = await db
    .collection('deliveries')
    .where('status', '==', 'assigned')
    .where('expiresAt', '<=', iso)
    .limit(MAX_PER_RUN)
    .get()

  let expired = 0
  for (const doc of snapshot.docs) {
    const data = doc.data()
    if (!data.partnerUid) continue
    if (asStatus(data.status) !== 'assigned') continue

    await db.runTransaction(async (transaction) => {
      const fresh = await transaction.get(deliveryRef(doc.id))
      if (!fresh.exists) return
      const current = fresh.data() as Record<string, unknown>
      if (
        current.status !== 'assigned' ||
        !current.partnerUid ||
        typeof current.expiresAt !== 'string' ||
        new Date(current.expiresAt).getTime() > now.getTime()
      ) {
        return
      }

      transaction.update(deliveryRef(doc.id), {
        partnerUid: '',
        unassigned: true,
        offerExpiredAt: iso,
        partnerResponse: FieldValue.delete(),
        updatedAt: iso,
      })
      writeAudit(transaction, {
        deliveryId: doc.id,
        action: 'offer.expired',
        actorUid: 'system',
        actorRole: 'system',
        requestId: `expire:${doc.id}`,
        at: iso,
        details: { previousPartnerUid: String(current.partnerUid) },
      })
      expired += 1
    })
  }

  return expired
}
