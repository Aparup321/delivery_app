import { useCallback, useState } from 'react'
import { useApp } from '../context/app-store'
import { useAuth } from '../context/auth'
import { updatePayoutUpi } from '../services/partnerProfile'

/**
 * Payout UPI read/save shared by Profile and the delivery handover card.
 * Demo sessions update only the local onboarding state.
 */
export function usePayoutUpi() {
  const { session } = useAuth()
  const { onboarding, updateOnboarding } = useApp()
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  const save = useCallback(
    async (upiId: string): Promise<boolean> => {
      const normalized = upiId.trim().toLowerCase()
      setError('')
      setIsSaving(true)

      try {
        if (session?.uid && !session.uid.startsWith('demo:')) {
          await updatePayoutUpi(session.uid, normalized)
        }

        updateOnboarding({ upiId: normalized })
        return true
      } catch {
        setError('Your payout UPI could not be saved. Try again.')
        return false
      } finally {
        setIsSaving(false)
      }
    },
    [session, updateOnboarding],
  )

  return { upiId: onboarding.upiId, isSaving, error, save }
}
