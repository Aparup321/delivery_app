import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { assertDeliveryProject, DELIVERY_PROJECT } from '../config.js'

assertDeliveryProject()

if (getApps().length === 0) {
  initializeApp({ projectId: DELIVERY_PROJECT })
}

export const db = getFirestore()

export function nowIso(): string {
  return new Date().toISOString()
}
