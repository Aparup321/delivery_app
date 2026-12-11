import { auth } from '../firebase'
import { isFirebaseConfigured } from '../firebase/config'
import {
  createDeliveryApiClient,
  DeliveryApiError,
  type DeliveryApiClient,
} from './deliveryApiClient'

/**
 * Gateway root, without `/v1`; the client appends the versioned paths.
 * The env value wins. The deterministic Cloud Functions URL is used when the
 * build is configured for DELIVERY but no explicit URL is supplied, so a
 * missing setting cannot silently fall back to Firestore.
 */
const defaultBaseUrl =
  'https://asia-south1-delivery-231a0.cloudfunctions.net/deliveryApi'
const configuredBaseUrl = String(
  import.meta.env.VITE_DELIVERY_API_BASE_URL ?? '',
).trim()
const baseUrl = configuredBaseUrl || (isFirebaseConfigured ? defaultBaseUrl : '')

export const isDeliveryBackendConfigured = Boolean(baseUrl)

const DEVICE_KEY = 'fafo.partner.deviceId'

function deviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY)
    if (existing) return existing
    const next =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `device-${Date.now().toString(36)}`
    window.localStorage.setItem(DEVICE_KEY, next)
    return next
  } catch {
    return 'unknown-device'
  }
}

async function idToken(): Promise<string> {
  const user = auth?.currentUser
  if (!user) {
    throw new DeliveryApiError(
      401,
      'UNAUTHENTICATED',
      'Sign in again to reach the delivery service.',
    )
  }
  return user.getIdToken()
}

export const deliveryApi: DeliveryApiClient | null = baseUrl
  ? createDeliveryApiClient({
      baseUrl,
      getToken: idToken,
      getDeviceId: deviceId,
      appVersion: import.meta.env.VITE_APP_VERSION ?? '1.0.0',
    })
  : null

export function requireDeliveryApi(): DeliveryApiClient {
  if (!deliveryApi) {
    throw new DeliveryApiError(
      0,
      'DELIVERY_API_NOT_CONFIGURED',
      'The delivery service is not configured for this build. Contact operations.',
      null,
      null,
      false,
    )
  }
  return deliveryApi
}

export { DeliveryApiError }
export type { DeliveryApiClient }

export function verifyReferralShop(shopName: string) {
  return requireDeliveryApi().verifyShop(shopName)
}
