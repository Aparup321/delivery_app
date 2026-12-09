import { PARTNERS_COLLECTION } from '../config.js'
import { isActiveDeliveryStatus, type DeliveryStatus } from '../domain/delivery.js'
import { apiError } from '../errors.js'
import type { PartnerActor } from './auth.js'
import { asStatus } from './delivery-record.js'
import { db } from './firestore.js'

export function partnerProfileView(
  profile: Record<string, unknown>,
  uid: string,
) {
  return {
    uid,
    partnerId:
      typeof profile.partnerId === 'string' ? profile.partnerId : uid,
    fullName: typeof profile.fullName === 'string' ? profile.fullName : '',
    phone: typeof profile.phone === 'string' ? profile.phone : '',
    email: typeof profile.email === 'string' ? profile.email : '',
    city: typeof profile.city === 'string' ? profile.city : '',
    addressLine:
      typeof profile.addressLine === 'string' ? profile.addressLine : '',
    pincode: typeof profile.pincode === 'string' ? profile.pincode : '',
    vehicleType:
      typeof profile.vehicleType === 'string' ? profile.vehicleType : '',
    applicationStatus:
      typeof profile.applicationStatus === 'string'
        ? profile.applicationStatus
        : 'draft',
    accountStatus: typeof profile.status === 'string' ? profile.status : 'pending',
    isOnline: profile.isOnline === true,
    availability:
      typeof profile.availability === 'string' ? profile.availability : 'Offline',
    rating: typeof profile.rating === 'number' ? profile.rating : null,
    adminPartnerId:
      typeof profile.adminPartnerId === 'string' ? profile.adminPartnerId : null,
    updatedAt: typeof profile.updatedAt === 'string' ? profile.updatedAt : null,
  }
}

export function getProfile(actor: PartnerActor) {
  return partnerProfileView(actor.profile, actor.uid)
}

export interface AvailabilityInput {
  isOnline: boolean
  location?: {
    latitude: number
    longitude: number
    accuracy?: number | null
  } | null
}

function validLocation(value: AvailabilityInput['location']) {
  if (!value) return null
  if (
    !Number.isFinite(value.latitude) ||
    value.latitude < -90 ||
    value.latitude > 90 ||
    !Number.isFinite(value.longitude) ||
    value.longitude < -180 ||
    value.longitude > 180
  ) {
    throw apiError('delivery/invalid-request', 'The GPS location is invalid.')
  }
  return {
    latitude: value.latitude,
    longitude: value.longitude,
    accuracy:
      typeof value.accuracy === 'number' &&
      Number.isFinite(value.accuracy) &&
      value.accuracy >= 0
        ? value.accuracy
        : null,
  }
}

export async function setAvailability(
  actor: PartnerActor,
  input: AvailabilityInput,
) {
  if (typeof input.isOnline !== 'boolean') {
    throw apiError('delivery/invalid-request', 'isOnline must be true or false.')
  }

  const now = new Date().toISOString()
  const location = validLocation(input.location ?? null)
  const snapshot = await db
    .collection('deliveries')
    .where('partnerUid', '==', actor.uid)
    .get()
  const hasActive = snapshot.docs.some((doc) => {
    const status = asStatus(doc.data().status) as DeliveryStatus | null
    return status !== null && isActiveDeliveryStatus(status)
  })

  const availability = input.isOnline
    ? hasActive
      ? 'On Delivery'
      : 'Available'
    : 'Offline'

  await db
    .collection(PARTNERS_COLLECTION)
    .doc(actor.uid)
    .set(
      {
        partnerId: actor.uid,
        isOnline: input.isOnline,
        availability,
        presenceUpdatedAt: now,
        updatedAt: now,
        ...(location
          ? {
              lastLocation: location,
              lastLocationUpdatedAt: now,
            }
          : {}),
      },
      { merge: true },
    )

  return {
    isOnline: input.isOnline,
    availability,
    presenceUpdatedAt: now,
  }
}
