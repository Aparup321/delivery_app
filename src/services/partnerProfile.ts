import { doc, setDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import type { OnboardingState } from '../types/onboarding'

const UPI_PATTERN = /^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,32}$/

export interface PartnerDetailUpdate {
  email: string
  addressLine: string
  city: string
  pincode: string
  vehicle: OnboardingState['vehicle']
}

/**
 * Saves the details a partner may change after onboarding. Email and address
 * live on `partners/{uid}`; vehicle details have their own document. Both
 * writes are in one batch so an address/vehicle mismatch cannot be committed.
 *
 * Verified identity fields (name, mobile number, KYC numbers, bank details)
 * are deliberately not part of this update.
 */
export async function updatePartnerDetails(
  uid: string,
  details: PartnerDetailUpdate,
): Promise<void> {
  if (!db || !uid || uid.startsWith('demo:')) {
    return
  }

  const now = new Date().toISOString()
  const batch = writeBatch(db)

  batch.update(doc(db, 'partners', uid), {
    // The rules require partnerId to stay equal to the authenticated UID.
    partnerId: uid,
    email: details.email,
    addressLine: details.addressLine,
    city: details.city,
    pincode: details.pincode,
    vehicleType: details.vehicle.type,
    updatedAt: now,
  })

  batch.update(doc(db, 'vehicles', uid), {
    partnerId: uid,
    type: details.vehicle.type,
    model: details.vehicle.model.trim(),
    colour: details.vehicle.colour.trim(),
    registrationNumber: details.vehicle.registrationNumber.trim(),
    updatedAt: now,
  })

  await batch.commit()
}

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
