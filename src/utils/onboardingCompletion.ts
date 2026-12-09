import type { OnboardingState } from '../types/onboarding'

/**
 * Percentage of the partner application that is complete, using only fields
 * that are already persisted in DELIVERY. File uploads stay excluded because
 * the current build deliberately bypasses Storage.
 */
export function onboardingCompletion(state: OnboardingState): number {
  const motorised =
    state.vehicle.type === 'bike' || state.vehicle.type === 'scooter'
  const checks: boolean[] = [
    state.fullName.trim().length >= 3,
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim()),
    Boolean(state.dateOfBirth),
    state.city.trim().length > 0,
    state.addressLine.trim().length >= 8,
    /^\d{6}$/.test(state.pincode),
    state.addressLocation !== null,
    state.upiId.trim().length > 0,
    state.documentNumbers.aadhaar.replace(/\D/g, '').length === 12,
    state.documentNumbers.pan.trim().length === 10,
    state.vehicle.type === 'foot' || state.vehicle.model.trim().length > 0,
    !motorised || state.vehicle.registrationNumber.trim().length > 0,
    !motorised || state.documentNumbers.licence.trim().length > 0,
    state.training.length > 0 && state.training.every(Boolean),
  ]

  const completed = checks.filter(Boolean).length
  return Math.round((completed / checks.length) * 100)
}
