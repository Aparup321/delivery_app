/**
 * Removes partner-specific data that must not outlive an explicit sign-out or a
 * submitted application. Preferences (theme, language, alert sound) are kept.
 * Keys are namespaced under `fafo.partner.*` so this only touches this app's
 * data.
 */
const ONBOARDING_PREFIX = 'fafo.partner.onboarding.'
const PHONE_PREFIX = 'fafo.partner.phone.'
const UPI_PREFIX = 'fafo.partner.upi.'
const WITHDRAWALS_PREFIX = 'fafo.partner.withdrawals.'
const MESSAGES_PREFIX = 'fafo.partner.messages.'

export interface PartnerLocalIdentity {
  phone?: string | null
  uid?: string | null
}

export function clearPartnerLocalData({
  phone,
  uid,
}: PartnerLocalIdentity): void {
  try {
    if (phone) {
      window.localStorage.removeItem(`${ONBOARDING_PREFIX}${phone}`)
    }

    if (uid) {
      window.localStorage.removeItem(`${PHONE_PREFIX}${uid}`)
      window.localStorage.removeItem(`${UPI_PREFIX}${uid}`)
      window.localStorage.removeItem(`${WITHDRAWALS_PREFIX}${uid}`)
    }

    // Demo chat keys are per delivery, so remove every thread.
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index)

      if (key?.startsWith(MESSAGES_PREFIX)) {
        window.localStorage.removeItem(key)
      }
    }
  } catch {
    // Storage can be blocked; the in-memory session still signs out.
  }
}
