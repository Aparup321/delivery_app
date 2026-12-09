import { HttpsError } from 'firebase-functions/v2/https'

export type DeliveryApiErrorCode =
  | 'auth/unauthenticated'
  | 'auth/forbidden'
  | 'partner/not-approved'
  | 'partner/suspended'
  | 'delivery/not-found'
  | 'delivery/not-assigned'
  | 'delivery/expired'
  | 'delivery/unavailable'
  | 'delivery/invalid-transition'
  | 'delivery/invalid-code'
  | 'delivery/code-locked'
  | 'delivery/no-code'
  | 'delivery/invalid-batch'
  | 'delivery/conflict'
  | 'delivery/invalid-request'
  | 'delivery/rejected'
  | 'admin/not-found'
  | 'admin/invalid-assignment'

const HTTP_STATUS: Record<
  DeliveryApiErrorCode,
  ConstructorParameters<typeof HttpsError>[0]
> = {
  'auth/unauthenticated': 'unauthenticated',
  'auth/forbidden': 'permission-denied',
  'partner/not-approved': 'permission-denied',
  'partner/suspended': 'permission-denied',
  'delivery/not-found': 'not-found',
  'delivery/not-assigned': 'permission-denied',
  'delivery/expired': 'failed-precondition',
  'delivery/unavailable': 'failed-precondition',
  'delivery/invalid-transition': 'failed-precondition',
  'delivery/invalid-code': 'invalid-argument',
  'delivery/code-locked': 'resource-exhausted',
  'delivery/no-code': 'failed-precondition',
  'delivery/invalid-batch': 'failed-precondition',
  'delivery/conflict': 'aborted',
  'delivery/invalid-request': 'invalid-argument',
  'delivery/rejected': 'failed-precondition',
  'admin/not-found': 'not-found',
  'admin/invalid-assignment': 'failed-precondition',
}

export interface ApiErrorDetails {
  [key: string]: unknown
}

/**
 * One error shape for every callable. Clients read `error.details.code` so a
 * network/transport failure stays distinguishable from a domain rejection.
 */
export function apiError(
  code: DeliveryApiErrorCode,
  message: string,
  details: ApiErrorDetails = {},
): HttpsError {
  return new HttpsError(HTTP_STATUS[code], message, {
    code,
    ...details,
  })
}
