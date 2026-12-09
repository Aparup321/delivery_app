import { DELIVERY_PROJECT_ID, NOMAD_PROJECT_ID } from './domain/delivery.js'

/**
 * The backend is hard-pinned to the DELIVERY project. A misconfigured
 * environment must fail closed instead of writing to another Firebase project.
 */
export const DELIVERY_PROJECT = DELIVERY_PROJECT_ID

export function assertDeliveryProject(): void {
  const configured = process.env.DELIVERY_PROJECT_ID ?? DELIVERY_PROJECT_ID
  if (configured !== DELIVERY_PROJECT_ID) {
    throw new Error(
      `Refusing to start: DELIVERY_PROJECT_ID must be ${DELIVERY_PROJECT_ID}.`,
    )
  }

  const ambient = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT
  if (ambient === NOMAD_PROJECT_ID) {
    throw new Error(
      'Refusing to start against the NOMAD project. DELIVERY is the only permitted database.',
    )
  }
}

export function requireCodePepper(): string {
  const pepper = process.env.DELIVERY_CODE_PEPPER ?? ''
  if (pepper.length < 16) {
    throw new Error('DELIVERY_CODE_PEPPER must be set to at least 16 characters.')
  }
  return pepper
}

/** Development-only override; false unless explicitly enabled. */
export function demoDeliveryCode(): string | null {
  if (process.env.ALLOW_DEMO_DELIVERY_CODE !== 'true') return null
  const code = (process.env.DEMO_DELIVERY_CODE ?? '').trim()
  return /^\d{4}$/.test(code) ? code : null
}

export const FUNCTIONS_REGION = process.env.DELIVERY_FUNCTIONS_REGION ?? 'asia-south1'
export const ADMIN_COLLECTION = 'admin_users'
export const PARTNERS_COLLECTION = 'partners'
export const DELIVERIES_COLLECTION = 'deliveries'
export const DELIVERY_SECRETS_COLLECTION = 'delivery_secrets'
export const AUDIT_COLLECTION = 'delivery_audit'
export const IDEMPOTENCY_COLLECTION = 'delivery_idempotency'
