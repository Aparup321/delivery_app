import type { CallableRequest } from 'firebase-functions/v2/https'
import { ADMIN_COLLECTION, PARTNERS_COLLECTION } from '../config.js'
import { apiError } from '../errors.js'
import { db } from './firestore.js'

export type AdminRole = 'admin' | 'operator' | 'dispatcher'

export interface AdminActor {
  kind: 'admin'
  uid: string
  role: AdminRole
  email: string | null
}

export interface PartnerActor {
  kind: 'partner'
  uid: string
  profile: Record<string, unknown>
}

export type Actor = AdminActor | PartnerActor

const ADMIN_ROLES: readonly AdminRole[] = ['admin', 'operator', 'dispatcher']

export function requestUid(request: CallableRequest<unknown>): string {
  const uid = request.auth?.uid
  if (!uid) {
    throw apiError('auth/unauthenticated', 'Sign in to continue.')
  }
  return uid
}

export async function requireAdmin(
  request: CallableRequest<unknown>,
  allowed: readonly AdminRole[] = ADMIN_ROLES,
): Promise<AdminActor> {
  const uid = requestUid(request)
  const snapshot = await db.collection(ADMIN_COLLECTION).doc(uid).get()

  if (!snapshot.exists) {
    throw apiError(
      'auth/forbidden',
      'This account is not registered as a delivery administrator.',
    )
  }

  const data = snapshot.data() as Record<string, unknown>
  const role = data.role
  if (
    data.active !== true ||
    typeof role !== 'string' ||
    !ADMIN_ROLES.includes(role as AdminRole) ||
    !allowed.includes(role as AdminRole)
  ) {
    throw apiError(
      'auth/forbidden',
      'This administrator role cannot perform that action.',
    )
  }

  return {
    kind: 'admin',
    uid,
    role: role as AdminRole,
    email: typeof data.email === 'string' ? data.email : null,
  }
}

/**
 * Partner identity is the approved, active `partners/{uid}` record in
 * DELIVERY. A Firebase Auth user alone is not enough: unapproved or suspended
 * accounts cannot read offers or change delivery state.
 */
export async function requirePartner(
  request: CallableRequest<unknown>,
): Promise<PartnerActor> {
  const uid = requestUid(request)
  const snapshot = await db.collection(PARTNERS_COLLECTION).doc(uid).get()

  if (!snapshot.exists) {
    throw apiError(
      'partner/not-approved',
      'Complete your partner application before using delivery actions.',
    )
  }

  const profile = snapshot.data() as Record<string, unknown>
  if (profile.applicationStatus !== 'approved') {
    throw apiError(
      'partner/not-approved',
      'Your partner application is not approved yet.',
    )
  }
  if (profile.status === 'paused') {
    throw apiError(
      'partner/suspended',
      'Your partner account is suspended. Contact operations.',
    )
  }
  if (profile.status !== 'active') {
    throw apiError(
      'partner/not-approved',
      'Your partner account is not active yet.',
    )
  }

  return { kind: 'partner', uid, profile }
}

export function requireRole(actor: Actor, kind: 'admin'): AdminActor
export function requireRole(actor: Actor, kind: 'partner'): PartnerActor
export function requireRole(actor: Actor, kind: Actor['kind']): Actor {
  if (actor.kind !== kind) {
    throw apiError('auth/forbidden', 'This action is not available for your role.')
  }
  return actor
}
