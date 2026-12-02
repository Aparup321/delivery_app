import { doc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'

const UPI_PATTERN = /^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,32}$/

/** True for a UPI-shaped payout address. */
export function isValidUpiId(value: string): boolean {
  return UPI_PATTERN.test(value.trim())
}

/**
 * Adds or changes the payout UPI after onboarding. Firestore rules allow this
 * field to stay editable because a withdrawal may also change it; the payment
 * QR reads the same value.
 */
export async function updatePayoutUpi(
  uid: string,
  upiId: string,
): Promise<void> {
  const normalized = upiId.trim().toLowerCase()

  if (!UPI_PATTERN.test(normalized)) {
    throw new Error('invalid-upi')
  }

  if (!db || !uid || uid.startsWith('demo:')) {
    return
  }

  await setDoc(
    doc(db, 'partners', uid),
    {
      partnerId: uid,
      upiId: normalized,
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  )
}
