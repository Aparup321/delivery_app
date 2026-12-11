/**
 * Pure HTTP client for the DELIVERY Partner API v1.
 *
 * This module has no Firebase or browser-specific imports, so contract tests
 * can call it with a mocked `fetch`, token provider and device id. The app
 * wrapper in `deliveryApi.ts` supplies Firebase Auth and the base URL.
 */

export interface ApiErrorEnvelope {
  error?: {
    code?: string
    message?: string
    details?: unknown
    requestId?: string
    retryable?: boolean
  }
}

export class DeliveryApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: unknown
  readonly requestId: string | null
  readonly retryable: boolean

  constructor(
    status: number,
    code: string,
    message: string,
    details: unknown = null,
    requestId: string | null = null,
    retryable = false,
  ) {
    super(message)
    this.name = 'DeliveryApiError'
    this.status = status
    this.code = code
    this.details = details
    this.requestId = requestId
    this.retryable = retryable
  }
}

export interface DeliveryApiClientOptions {
  baseUrl: string
  getToken: () => Promise<string>
  fetchImpl?: typeof fetch
  getDeviceId?: () => string
  appVersion?: string
  /** Default request timeout; uploads are not part of this contract. */
  timeoutMs?: number
  /** Injectable for deterministic tests. */
  newId?: () => string
}

export interface RequestOptions {
  idempotencyKey?: string
  signal?: AbortSignal
}

export interface PartnerSessionResponse {
  partner: Record<string, unknown>
  permissions: string[]
  activeJobs: number
  maxActiveJobs: number
  serverTime: string
}

export interface OfferRecord {
  id: string
  jobId: string
  partnerId: string
  status: 'DRAFT' | 'PUBLISHED' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'WITHDRAWN'
  expiresAt: string | null
  createdAt: string
  respondedAt: string | null
  rejectionReason: string | null
  version: number
  job?: JobRecord
}

export interface JobRecord {
  id: string
  displayId: string
  sourceType: 'grocery' | 'restaurant'
  status:
    | 'DRAFT'
    | 'READY_FOR_ASSIGNMENT'
    | 'OFFERED'
    | 'ACCEPTED'
    | 'PICKUP_ARRIVED'
    | 'PICKED_UP'
    | 'IN_TRANSIT'
    | 'DROP_ARRIVED'
    | 'DELIVERED'
    | 'CANCELLED'
  seller?: Record<string, unknown>
  buyer?: Record<string, unknown>
  pickup?: Record<string, unknown>
  drop?: Record<string, unknown>
  package?: Record<string, unknown>
  payment?: Record<string, unknown>
  schedule?: Record<string, unknown>
  provenance?: Record<string, unknown>
  externalReference?: Record<string, unknown>
  deliveryCode?: Record<string, unknown>
  activeOfferId?: string | null
  activeAssignmentId?: string | null
  version?: number
  createdAt?: string
  updatedAt?: string
  currentLocation?: Record<string, unknown> | null
  proof?: Record<string, unknown> | null
  events?: Array<Record<string, unknown>>
  /** Optional fields some deployments include for the partner list UI. */
  distanceKm?: number
  etaMinutes?: number
  earnings?: number
  itemCount?: number
  batchId?: string
  batchSize?: number
  batchSequence?: number
}

export interface JobStatusResponse {
  status: JobRecord['status']
  events: Array<Record<string, unknown>>
  updatedAt: string
  serverTime: string
}

export interface VerifyCodeResponse {
  valid: true
  verificationToken: string
  expiresAt: string
  attemptsRemaining: number
}

export interface ShopVerificationResponse {
  exists: boolean
  shopId: string | null
  shopName: string | null
}

export interface CompletionProofInput {
  recipientName?: string
  note?: string
  latitude?: number
  longitude?: number
  accuracy?: number | null
}

export interface DeliveryApiClient {
  session(): Promise<PartnerSessionResponse>
  offers(): Promise<OfferRecord[]>
  offer(offerId: string): Promise<OfferRecord>
  acceptOffer(offerId: string): Promise<Record<string, unknown>>
  rejectOffer(
    offerId: string,
    reason?: string,
  ): Promise<Record<string, unknown>>
  jobs(): Promise<JobRecord[]>
  job(jobId: string): Promise<JobRecord>
  jobStatus(jobId: string): Promise<JobStatusResponse>
  progress(
    jobId: string,
    event: 'PICKUP_ARRIVED' | 'IN_TRANSIT' | 'DROP_ARRIVED',
    location?: { latitude: number; longitude: number; accuracy?: number | null },
  ): Promise<Record<string, unknown>>
  pickup(
    jobId: string,
    location?: { latitude: number; longitude: number; accuracy?: number | null },
  ): Promise<Record<string, unknown>>
  location(
    jobId: string,
    location: {
      latitude: number
      longitude: number
      accuracy: number | null
      capturedAt: string
    },
  ): Promise<{ accepted: boolean; updatedAt: string }>
  verifyCode(jobId: string, code: string): Promise<VerifyCodeResponse>
  verifyShop(shopName: string): Promise<ShopVerificationResponse>
  complete(
    jobId: string,
    verificationToken: string,
    proof: CompletionProofInput,
  ): Promise<{ job?: JobRecord; verified?: boolean; deliveryStatus?: string }>
}

function trimBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '')
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export function createDeliveryApiClient(
  options: DeliveryApiClientOptions,
): DeliveryApiClient {
  const base = trimBase(options.baseUrl)
  const doFetch = options.fetchImpl ?? fetch
  const newId = options.newId ?? randomId
  const timeoutMs = options.timeoutMs ?? 15_000
  let sessionPromise: Promise<PartnerSessionResponse> | null = null

  if (!base) {
    throw new Error('A DELIVERY API base URL is required')
  }

  async function request<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: Record<string, unknown>,
    requestOptions: RequestOptions = {},
  ): Promise<T> {
    const token = await options.getToken()
    if (!token) {
      throw new DeliveryApiError(
        401,
        'UNAUTHENTICATED',
        'Sign in again to reach the delivery service.',
      )
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'Cache-Control': 'no-store',
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (requestOptions.idempotencyKey) {
      headers['Idempotency-Key'] = requestOptions.idempotencyKey
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    const abort = () => controller.abort()
    requestOptions.signal?.addEventListener('abort', abort)

    let response: Response
    try {
      response = await doFetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      })
    } catch (error) {
      if (error instanceof DeliveryApiError) throw error
      throw new DeliveryApiError(
        0,
        'NETWORK_UNAVAILABLE',
        'The delivery service could not be reached. Check your connection and retry.',
        null,
        null,
        true,
      )
    } finally {
      clearTimeout(timeout)
      requestOptions.signal?.removeEventListener('abort', abort)
    }

    const contentType = response.headers.get('content-type') ?? ''
    const payload: unknown = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : null

    if (!response.ok) {
      const envelope = (payload ?? {}) as ApiErrorEnvelope
      const detail = envelope.error
      throw new DeliveryApiError(
        response.status,
        detail?.code ?? `HTTP_${response.status}`,
        detail?.message ??
          (response.status === 404
            ? 'The delivery service endpoint was not found. Confirm the gateway is deployed.'
            : 'The delivery service rejected this request.'),
        detail?.details ?? null,
        detail?.requestId ?? null,
        detail?.retryable ?? response.status >= 500,
      )
    }

    return payload as T
  }

  function pageData<T>(payload: unknown): T[] {
    if (Array.isArray(payload)) return payload as T[]
    if (typeof payload === 'object' && payload !== null) {
      const record = payload as Record<string, unknown>
      if (Array.isArray(record.data)) return record.data as T[]
    }
    return []
  }

  async function session(): Promise<PartnerSessionResponse> {
    if (!sessionPromise) {
      sessionPromise = request<PartnerSessionResponse>(
        'POST',
        '/v1/auth/partner/session',
        {
          deviceId: options.getDeviceId?.() ?? 'unknown-device',
          appVersion: options.appVersion ?? '1.0.0',
        },
      ).catch((error) => {
        sessionPromise = null
        throw error
      })
    }
    return sessionPromise
  }

  async function withSession<T>(run: () => Promise<T>): Promise<T> {
    await session()
    return run()
  }

  return {
    session,

    async offers() {
      return withSession(async () => {
        const payload = await request<unknown>('GET', '/v1/partner/offers')
        return pageData<OfferRecord>(payload)
      })
    },

    async offer(offerId) {
      return withSession(() =>
        request<OfferRecord>(
          'GET',
          `/v1/partner/offers/${encodeURIComponent(offerId)}`,
        ),
      )
    },

    async acceptOffer(offerId) {
      return withSession(() =>
        request('POST', `/v1/partner/offers/${encodeURIComponent(offerId)}/accept`, {}, {
          idempotencyKey: newId(),
        }),
      )
    },

    async rejectOffer(offerId, reason) {
      return withSession(() =>
        request(
          'POST',
          `/v1/partner/offers/${encodeURIComponent(offerId)}/reject`,
          reason ? { reason } : {},
          { idempotencyKey: newId() },
        ),
      )
    },

    async jobs() {
      return withSession(async () => {
        const payload = await request<unknown>('GET', '/v1/partner/jobs')
        return pageData<JobRecord>(payload)
      })
    },

    async job(jobId) {
      return withSession(() =>
        request<JobRecord>(
          'GET',
          `/v1/partner/jobs/${encodeURIComponent(jobId)}`,
        ),
      )
    },

    async jobStatus(jobId) {
      return withSession(() =>
        request<JobStatusResponse>(
          'GET',
          `/v1/partner/jobs/${encodeURIComponent(jobId)}/status`,
        ),
      )
    },

    async progress(jobId, event, location) {
      return withSession(() =>
        request(
          'POST',
          `/v1/partner/jobs/${encodeURIComponent(jobId)}/progress`,
          {
            eventId: newId(),
            event,
            ...(location ? { location } : {}),
          },
          { idempotencyKey: newId() },
        ),
      )
    },

    async pickup(jobId, location) {
      return withSession(() =>
        request(
          'POST',
          `/v1/partner/jobs/${encodeURIComponent(jobId)}/pickup`,
          {
            eventId: newId(),
            ...(location ? { location } : {}),
          },
          { idempotencyKey: newId() },
        ),
      )
    },

    async location(jobId, location) {
      return withSession(() =>
        request<{ accepted: boolean; updatedAt: string }>(
          'POST',
          `/v1/partner/jobs/${encodeURIComponent(jobId)}/location`,
          {
            ...location,
            capturedAt: location.capturedAt,
          },
        ),
      )
    },

    async verifyCode(jobId, code) {
      return withSession(() =>
        request<VerifyCodeResponse>(
          'POST',
          `/v1/partner/jobs/${encodeURIComponent(jobId)}/verify-code`,
          {
            code,
            deviceId: options.getDeviceId?.() ?? 'unknown-device',
          },
        ),
      )
    },

    async verifyShop(shopName) {
      return request<ShopVerificationResponse>(
        'POST',
        '/v1/partner/referral/verify-shop',
        { shopName },
      )
    },

    async complete(jobId, verificationToken, proof) {
      return withSession(() =>
        request<{ job?: JobRecord; verified?: boolean; deliveryStatus?: string }>(
          'POST',
          `/v1/partner/jobs/${encodeURIComponent(jobId)}/complete`,
          {
            verificationToken,
            proof: {
              ...(proof.recipientName
                ? { recipientName: proof.recipientName }
                : {}),
              ...(proof.note ? { note: proof.note } : {}),
              ...(typeof proof.latitude === 'number'
                ? { latitude: proof.latitude }
                : {}),
              ...(typeof proof.longitude === 'number'
                ? { longitude: proof.longitude }
                : {}),
              ...(proof.accuracy !== undefined
                ? { accuracy: proof.accuracy }
                : {}),
            },
          },
          { idempotencyKey: newId() },
        ),
      )
    },
  }
}
