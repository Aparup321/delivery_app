import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import {
  DEMO_PROOF_OTP,
  initialHistory,
  initialRequests,
} from '../mock/deliveries'
import { initialNotifications } from '../mock/notifications'
import { isFirebaseConfigured } from '../firebase/config'
import { initialOnboarding } from '../mock/onboarding'
import { initialTickets } from '../mock/support'
import {
  earningsSummary,
  dashboardStats as mockDashboardStats,
} from '../mock/earnings'
import {
  loadPartnerOnboarding,
  savePartnerOnboarding,
  watchPartnerAccount,
} from '../services/partnerOnboarding'
import {
  deliveryDocumentId,
  publishPartnerLocation,
  publishPartnerStatus,
  type PartnerLocation,
} from '../services/deliverySync'
import {
  acceptAssignedBatch,
  acceptAssignedDelivery,
  advanceDeliveryStatus,
  cancelActiveDelivery,
  completeDeliveryWithOtp,
  publishDeliveryLocation,
  rejectAssignedBatch,
  rejectAssignedDelivery,
  subscribePartnerDeliveries,
} from '../services/deliveryRequests'
import { usePartnerTracking } from '../hooks/usePartnerTracking'
import { useWakeLock } from '../hooks/useWakeLock'
import type { AppNotification } from '../types/notification'
import type {
  OnboardingFiles,
  OnboardingState,
  OnboardingStatus,
  SubmitOnboardingOptions,
} from '../types/onboarding'
import type { SupportTicket } from '../types/support'
import type {
  Delivery,
  DeliveryCompletionProof,
  DeliveryLocation,
} from '../types/delivery'
import {
  publishSupportTicket,
  subscribePartnerSupportTickets,
} from '../services/supportTickets'
import { subscribePartnerWithdrawals } from '../services/withdrawals'
import {
  markAllPartnerNotificationsRead,
  markPartnerNotificationRead,
  persistPartnerNotification,
  subscribePartnerNotifications,
} from '../services/partnerNotifications'
import { todayDateString } from '../utils/date'
import { MAX_ACTIVE_ORDERS, groupDeliveryRequests } from '../utils/delivery'
import {
  notifyIfBackground,
  requestNotificationPermission,
} from '../utils/browserNotifications'
import { translate } from '../i18n/translations'
import { isCompleteApplication } from '../utils/onboardingValidation'
import { AppContext } from './app-store'
import type { DashboardStats } from './app-store'
import { deliveryReducer } from './deliveryReducer'
import { useAuth } from './auth'

const ONBOARDING_STORAGE_PREFIX = 'fafo.partner.onboarding'
const REQUEST_ALERTS_KEY = 'fafo.partner.requestAlerts'
const PRESENCE_SYNC_ERROR =
  'Your online status could not be saved to the server. Check your connection and try again.'

/** Each verified mobile number keeps its own onboarding draft. */
function onboardingKey(phone: string): string {
  return `${ONBOARDING_STORAGE_PREFIX}.${phone}`
}

function readOnboarding(phone: string | null): OnboardingState {
  if (!phone) {
    return initialOnboarding
  }

  try {
    const raw = window.localStorage.getItem(onboardingKey(phone))
    if (!raw) {
      return initialOnboarding
    }

    const parsed = JSON.parse(raw) as Partial<OnboardingState>
    if (typeof parsed !== 'object' || parsed === null) {
      return initialOnboarding
    }

    // Earlier drafts stored the Aadhaar number at the top level.
    const legacyAadhaarNumber = (
      parsed as { aadhaarNumber?: string }
    ).aadhaarNumber

    return {
      ...initialOnboarding,
      ...parsed,
      documentNumbers: {
        ...initialOnboarding.documentNumbers,
        ...parsed.documentNumbers,
        aadhaar:
          parsed.documentNumbers?.aadhaar ?? legacyAadhaarNumber ?? '',
      },
      documents: { ...initialOnboarding.documents, ...parsed.documents },
      vehicle: { ...initialOnboarding.vehicle, ...parsed.vehicle },
      addressLocation:
        typeof parsed.addressLocation?.latitude === 'number' &&
        typeof parsed.addressLocation?.longitude === 'number'
          ? {
              latitude: parsed.addressLocation.latitude,
              longitude: parsed.addressLocation.longitude,
            }
          : null,
      training: Array.from(
        { length: initialOnboarding.training.length },
        (_, index) => parsed.training?.[index] ?? false,
      ),
    }
  } catch {
    return initialOnboarding
  }
}

/**
 * A local record qualifies for restoration when it was actually submitted, or
 * when an earlier draft reset stripped the submitted flag but left every
 * mandatory field valid. The reset also forced the wizard to step 0, while an
 * unfinished application keeps the step the partner was editing.
 */
function hasSubmittedLocalApplication(state: OnboardingState): boolean {
  if (state.status !== 'draft' && Boolean(state.submittedAt)) {
    return true
  }

  return state.step === 0 && isCompleteApplication(state)
}

/** Resets a live account with no remote application to a fresh wizard. */
function draftOnboarding(state: OnboardingState): OnboardingState {
  const wasSubmitted = state.status !== 'draft' || Boolean(state.submittedAt)

  return {
    ...state,
    step: wasSubmitted ? 0 : state.step,
    status: 'draft',
    submittedAt: null,
    statusUpdatedAt: null,
    accountStatus: 'pending',
    rejectionReason: null,
    suspensionReason: null,
    accountStatusUpdatedAt: null,
    adminPartnerId: null,
    reviewedBy: null,
    reviewedAt: null,
  }
}

/** Active-delivery statuses: everything between offer and a final outcome. */
function isActiveStatus(delivery: Delivery): boolean {
  return !['assigned', 'delivered', 'cancelled'].includes(delivery.status)
}

/** Newest first, using the completion time with sensible fallbacks. */
function historySort(left: Delivery, right: Delivery): number {
  const leftAt = left.completedAt ?? left.acceptedAt ?? left.requestedAt
  const rightAt = right.completedAt ?? right.acceptedAt ?? right.requestedAt

  return rightAt.localeCompare(leftAt)
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()

  return (
    <AppDataProvider
      key={session?.uid ?? 'signed-out'}
      phone={session?.phone ?? null}
      uid={session?.uid ?? null}
    >
      {children}
    </AppDataProvider>
  )
}

function AppDataProvider({
  children,
  phone,
  uid,
}: {
  children: ReactNode
  phone: string | null
  uid: string | null
}) {
  const remoteEnabled = Boolean(
    uid && isFirebaseConfigured && !uid.startsWith('demo:'),
  )
  // Firebase is configured but Authentication failed, so the app fell back to
  // the device-only demo session. It has no verified application and must not
  // inherit an old locally approved state from an earlier session.
  const unverifiedDemoSession = Boolean(
    uid && isFirebaseConfigured && uid.startsWith('demo:'),
  )
  // The local reducer only drives the offline prototype. A live account keeps
  // every delivery in Firestore, so mock requests can never leak into the
  // production flow.
  const [demoDeliveries, dispatch] = useReducer(deliveryReducer, remoteEnabled
    ? { requests: [], activeDelivery: null, history: [] }
    : {
        requests: initialRequests,
        activeDelivery: null,
        history: initialHistory,
      })
  const [liveDeliveries, setLiveDeliveries] = useState<Delivery[]>([])
  const [liveLocations, setLiveLocations] = useState<
    Record<string, DeliveryLocation | null>
  >({})
  const [liveLoaded, setLiveLoaded] = useState(false)
  const [isOnline, setOnlineState] = useState(false)
  const [accountPresenceLoaded, setAccountPresenceLoaded] = useState(false)
  const isOnlineRef = useRef(false)
  const accountPresenceRestoredRef = useRef(false)
  // Demo fixtures are the offline prototype's content. A live account starts
  // with empty lists so a brand-new number never sees demo data; real records
  // arrive from Firestore.
  const [notifications, setNotifications] = useState<AppNotification[]>(
    remoteEnabled ? [] : initialNotifications,
  )
  const [requestAlertsEnabled, setRequestAlertsState] = useState(() => {
    try {
      return window.localStorage.getItem(REQUEST_ALERTS_KEY) !== 'false'
    } catch {
      return true
    }
  })
  const setRequestAlertsEnabled = useCallback((enabled: boolean) => {
    setRequestAlertsState(enabled)
    try {
      window.localStorage.setItem(REQUEST_ALERTS_KEY, String(enabled))
    } catch {
      // The preference remains in memory when storage is unavailable.
    }
  }, [])
  const [tickets, setTickets] = useState<SupportTicket[]>(
    remoteEnabled ? [] : initialTickets,
  )
  const [onboarding, setOnboarding] = useState<OnboardingState>(() => {
    const local = readOnboarding(phone)

    if (!unverifiedDemoSession) {
      // A live account is reconciled with Firestore while the gate shows its
      // loading state; keeping the local copy first lets a submitted
      // application be restored into a newly created stable account.
      return local
    }

    // A demo fallback while Firebase is configured has no verified
    // application, so it must start the wizard until a real submission exists.
    // Preserve draft progress, but reset a locally submitted application back
    // to the first step.
    const wasSubmitted = local.status !== 'draft' || Boolean(local.submittedAt)

    return {
      ...local,
      step: wasSubmitted ? 0 : local.step,
      status: 'draft',
      submittedAt: null,
      statusUpdatedAt: null,
      accountStatus: 'pending',
      rejectionReason: null,
      suspensionReason: null,
      accountStatusUpdatedAt: null,
      adminPartnerId: null,
      reviewedBy: null,
      reviewedAt: null,
    }
  })
  const [isLoading, setIsLoading] = useState(remoteEnabled)
  const [liveSyncError, setLiveSyncError] = useState<string | null>(null)
  const [liveRetryToken, setLiveRetryToken] = useState(0)
  const [deliverySyncError, setDeliverySyncError] = useState<string | null>(
    null,
  )
  const [deliveryRetryToken, setDeliveryRetryToken] = useState(0)
  const [deliveryActionPending, setDeliveryActionPending] = useState<
    string | null
  >(null)
  const [deliveryActionPendingId, setDeliveryActionPendingId] = useState<
    string | null
  >(null)
  const [deliveryActionError, setDeliveryActionError] = useState<string | null>(
    null,
  )
  const canGoOnline =
    onboarding.status === 'approved' && onboarding.accountStatus === 'active'

  // An Administrator decision can revoke online access between renders. React's
  // documented "adjust state when an input changes" pattern resets the switch in
  // the same pass, so the partner is shown offline before anything can dispatch.
  const [wasAllowedOnline, setWasAllowedOnline] = useState(canGoOnline)
  if (wasAllowedOnline !== canGoOnline) {
    setWasAllowedOnline(canGoOnline)

    if (!canGoOnline) {
      setOnlineState(false)
    }
  }

  const setOnline = useCallback(
    (online: boolean) => {
      const allowed = online && canGoOnline
      isOnlineRef.current = allowed
      setOnlineState(allowed)
    },
    [canGoOnline],
  )

  useEffect(() => {
    isOnlineRef.current = isOnline
  }, [isOnline])

  // Ask once when the partner deliberately goes online. The in-app alert works
  // without this permission; the browser alert covers a background tab.
  useEffect(() => {
    if (isOnline && requestAlertsEnabled) {
      void requestNotificationPermission()
    }
  }, [isOnline, requestAlertsEnabled])

  useEffect(() => {
    if (!phone || isLoading) {
      return
    }

    // A submitted or reviewed application no longer needs a local draft. Remove
    // the stored copy so identity, KYC and payout data do not outlive the
    // application on this device.
    if (onboarding.status !== 'draft') {
      try {
        window.localStorage.removeItem(onboardingKey(phone))
      } catch {
        // Storage can be blocked; nothing else to do.
      }
      return
    }

    // Typing updates onboarding on every keystroke. Persisting the whole draft
    // synchronously (including a photo preview) blocks the input on mobile, so
    // wait until the partner pauses before writing to localStorage.
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          onboardingKey(phone),
          JSON.stringify(onboarding),
        )
      } catch {
        // Progress stays in memory when storage is blocked.
      }
    }, 400)

    return () => window.clearTimeout(timer)
  }, [onboarding, phone, isLoading])

  useEffect(() => {
    if (!remoteEnabled || !uid) {
      return
    }

    const accountUid = uid
    const accountPhone = phone
    let active = true
    const local = readOnboarding(accountPhone)

    async function loadRemoteWithRetry() {
      try {
        return await loadPartnerOnboarding(accountUid)
      } catch {
        // A fresh tab can briefly race the Firestore session during startup.
        // Retry once before falling back to the locally stored application.
        await new Promise((resolve) => window.setTimeout(resolve, 1_200))
        return loadPartnerOnboarding(accountUid)
      }
    }

    async function loadOrRestore() {
      const remote = await loadRemoteWithRetry()

      if (!active) {
        return
      }

      if (remote) {
        // Firestore is authoritative for a live account. Set the complete
        // application together with the loading flag so the gate cannot see
        // the temporary draft state and redirect an already-registered
        // partner to the data-entry wizard.
        setOnboarding(remote)
        setLiveSyncError(null)
        setIsLoading(false)
        return
      }

      // The account has no remote application, but this device holds a
      // submitted one for the same number. This happens after the old demo
      // bridge orphaned an anonymous account by switching numbers, or when a
      // stable account was created after clearing the browser's Firebase
      // session. Restore the submission instead of reopening the wizard with
      // the same data.
      if (accountPhone && hasSubmittedLocalApplication(local)) {
        try {
          await savePartnerOnboarding({
            uid: accountUid,
            phone: accountPhone,
            state: local,
            files: { documents: {} },
            skipUploads: true,
          })

          const restored = await loadPartnerOnboarding(accountUid)

          if (!active) {
            return
          }

          setOnboarding(
            restored ?? {
              ...local,
              status: 'submitted',
              submittedAt: local.submittedAt ?? new Date().toISOString(),
              accountStatus: 'pending',
            },
          )
          setLiveSyncError(null)
          setIsLoading(false)
          return
        } catch {
          if (!active) {
            return
          }

          // Keep the partner out of the wizard, but show an unverified state
          // until the submission reaches Firestore. Retry re-runs this effect.
          setOnboarding({
            ...local,
            status: 'submitted',
            accountStatus: 'pending',
          })
          setLiveSyncError(
            'Your application is saved on this device but could not be restored to Firebase. Check your connection and retry.',
          )
          setIsLoading(false)
          return
        }
      }

      // A genuinely new account starts the mandatory wizard.
      setOnboarding(draftOnboarding(local))
      setIsLoading(false)
    }

    void loadOrRestore().catch(() => {
      if (!active) {
        return
      }

      // An unavailable read must not reopen the wizard with submitted data.
      // Keep the local state and surface the failure with a retry action.
      if (hasSubmittedLocalApplication(local)) {
        setOnboarding({
          ...local,
          status: 'submitted',
          accountStatus: 'pending',
        })
        setLiveSyncError(
          'Could not verify your application with Firebase. Check your connection and retry.',
        )
      } else {
        setOnboarding(draftOnboarding(local))
        setLiveSyncError(
          'Could not load your application from Firebase. Check your connection and retry.',
        )
      }

      setIsLoading(false)
    })

    return () => {
      active = false
    }
  }, [remoteEnabled, uid, phone, liveRetryToken])

  // Real-event notifications for live sessions: the first delivery snapshot
  // and account snapshot are baselines, and every later change the partner did
  // not make themselves becomes an in-app notification.
  const seenDeliveriesRef = useRef(new Map<string, string>())
  const deliveriesBaselinedRef = useRef(false)
  const lastAccountStatusRef = useRef<string | null>(null)
  const lastApplicationStatusRef = useRef<string | null>(null)
  const seenTicketStatusesRef = useRef(new Map<string, string>())
  const ticketsBaselinedRef = useRef(false)
  const seenWithdrawalStatusesRef = useRef(new Map<string, string>())
  const withdrawalsBaselinedRef = useRef(false)

  const notificationsRef = useRef<AppNotification[]>([])
  const persistedNotificationIds = useRef<Set<string>>(new Set())
  const requestAlertsRef = useRef(requestAlertsEnabled)

  useEffect(() => {
    notificationsRef.current = notifications
  }, [notifications])

  useEffect(() => {
    requestAlertsRef.current = requestAlertsEnabled
  }, [requestAlertsEnabled])

  const addLiveNotifications = useCallback(
    (items: AppNotification[]) => {
      if (items.length === 0) {
        return
      }

      const known = new Set(notificationsRef.current.map((item) => item.id))
      const additions = items.filter((item) => !known.has(item.id))

      if (additions.length === 0) {
        return
      }

      const first = additions[0]

      if (first.type !== 'request' || requestAlertsRef.current) {
        notifyIfBackground(
          translate('en', first.title, first.vars),
          translate('en', first.body, first.vars),
        )
      }

      if (remoteEnabled && uid && !uid.startsWith('demo:')) {
        for (const item of additions) {
          const key = `${uid}:${item.id}`

          if (persistedNotificationIds.current.has(key)) {
            continue
          }

          persistedNotificationIds.current.add(key)
          void persistPartnerNotification(uid, item).catch(() => {
            persistedNotificationIds.current.delete(key)
          })
        }
      }

      setNotifications((current) => {
        const existing = new Set(current.map((item) => item.id))
        const fresh = additions.filter((item) => !existing.has(item.id))
        return fresh.length > 0
          ? [...fresh, ...current].slice(0, 50)
          : current
      })
    },
    [remoteEnabled, uid],
  )

  // Persisted text notifications survive a reload; the delivery listener still
  // generates them, and this feed supplies the read state on later launches.
  useEffect(() => {
    if (!remoteEnabled || !uid || isLoading) {
      return
    }

    let active = true
    const unsubscribe = subscribePartnerNotifications(
      uid,
      (stored) => {
        if (!active) {
          return
        }

        setNotifications((current) => {
          const merged = new Map(current.map((item) => [item.id, item]))

          for (const item of stored) {
            merged.set(item.id, item)
          }

          return [...merged.values()]
            .sort((a, b) => b.at.localeCompare(a.at))
            .slice(0, 50)
        })
      },
      () => {
        // The in-memory event feed keeps working when the stored feed fails.
      },
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [remoteEnabled, uid, isLoading])

  // Support tickets are stored for the operations console; the same feed keeps
  // them visible here after a refresh and turns an Administrator resolution into
  // a notification.
  useEffect(() => {
    if (!remoteEnabled || !uid || isLoading) {
      return
    }

    const control = { active: true }
    const unsubscribe = subscribePartnerSupportTickets(
      uid,
      (stored) => {
        if (!control.active) {
          return
        }

        const seen = seenTicketStatusesRef.current

        if (!ticketsBaselinedRef.current) {
          for (const ticket of stored) {
            seen.set(ticket.id, ticket.status)
          }
          ticketsBaselinedRef.current = true
          setTickets(stored)
          return
        }

        const fresh: AppNotification[] = []

        for (const ticket of stored) {
          const previous = seen.get(ticket.id)
          seen.set(ticket.id, ticket.status)

          if (
            previous !== undefined &&
            previous !== 'Resolved' &&
            ticket.status === 'Resolved'
          ) {
            fresh.push({
              id: `live-ticket-resolved-${ticket.id}-${ticket.updatedAt ?? ticket.createdAt}`,
              type: 'support',
              title: 'Your support ticket was resolved',
              body: 'Ticket {id} is resolved. Open Support to review it.',
              vars: { id: ticket.id },
              at: new Date().toISOString(),
              isRead: false,
            })
          }
        }

        setTickets(stored)
        addLiveNotifications(fresh)
      },
      () => {
        // The locally submitted ticket remains visible if the feed fails.
      },
    )

    return () => {
      control.active = false
      unsubscribe()
    }
  }, [addLiveNotifications, remoteEnabled, uid, isLoading])

  // Payout decisions arrive on the same live feed the Earnings page reads. A
  // status change from the operations console becomes a notification.
  useEffect(() => {
    if (!remoteEnabled || !uid || isLoading) {
      return
    }

    const control = { active: true }
    const unsubscribe = subscribePartnerWithdrawals(
      uid,
      (withdrawals) => {
        if (!control.active) {
          return
        }

        const seen = seenWithdrawalStatusesRef.current

        if (!withdrawalsBaselinedRef.current) {
          for (const withdrawal of withdrawals) {
            seen.set(withdrawal.id, withdrawal.status)
          }
          withdrawalsBaselinedRef.current = true
          return
        }

        const fresh: AppNotification[] = []

        for (const withdrawal of withdrawals) {
          const previous = seen.get(withdrawal.id)
          seen.set(withdrawal.id, withdrawal.status)

          if (previous === undefined || previous === withdrawal.status) {
            continue
          }

          const amount = `₹${withdrawal.amount.toLocaleString('en-IN')}`

          if (withdrawal.status === 'paid') {
            fresh.push({
              id: `live-withdrawal-paid-${withdrawal.id}-${withdrawal.updatedAt}`,
              type: 'payment',
              title: 'Payment approved',
              body: '{amount} was sent to {upi}. Check Earnings for the status.',
              vars: { amount, upi: withdrawal.upiId },
              at: new Date().toISOString(),
              isRead: false,
            })
          } else if (withdrawal.status === 'rejected') {
            fresh.push({
              id: `live-withdrawal-rejected-${withdrawal.id}-${withdrawal.updatedAt}`,
              type: 'payment',
              title: 'Payment request rejected',
              body: 'Request {id} was rejected. Open Earnings for details.',
              vars: { id: withdrawal.id },
              at: new Date().toISOString(),
              isRead: false,
            })
          }
        }

        addLiveNotifications(fresh)
      },
      () => {
        // The Earnings page already surfaces its own load error.
      },
    )

    return () => {
      control.active = false
      unsubscribe()
    }
  }, [addLiveNotifications, remoteEnabled, uid, isLoading])

  // A ref keeps the stale-snapshot guard without a mutable closure variable.
  const accountWatcherActiveRef = useRef(true)
  const deliveriesWatcherActiveRef = useRef(true)

  useEffect(() => {
    if (!remoteEnabled || !uid) {
      return
    }

    accountWatcherActiveRef.current = true
    let unsubscribe: (() => void) | null = null
    let reportTimer: number | undefined

    try {
      unsubscribe = watchPartnerAccount(
        uid,
        (snapshot) => {
          if (!accountWatcherActiveRef.current) {
            return
          }

          setLiveSyncError(null)

          // Administrator decisions become notifications. The first snapshot
          // only records the baseline so a reload never replays old decisions.
          const previousStatus = lastAccountStatusRef.current
          const previousApplicationStatus = lastApplicationStatusRef.current
          lastAccountStatusRef.current = snapshot.accountStatus
          lastApplicationStatusRef.current = snapshot.applicationStatus

          const kycApproved =
            previousApplicationStatus !== null &&
            previousApplicationStatus !== 'approved' &&
            snapshot.applicationStatus === 'approved'

          if (kycApproved) {
            addLiveNotifications([
              {
                id: `live-kyc-approved-${snapshot.statusUpdatedAt ?? ''}`,
                type: 'account',
                title: 'Your KYC was approved',
                body:
                  snapshot.accountStatus === 'active'
                    ? 'Your documents passed verification. You can now go online and receive delivery requests.'
                    : 'Your documents passed verification.',
                at: new Date().toISOString(),
                isRead: false,
              },
            ])
          }

          if (previousStatus !== null && previousStatus !== snapshot.accountStatus) {
            if (snapshot.accountStatus === 'active' && !kycApproved) {
              addLiveNotifications([
                {
                  id: `live-account-active-${snapshot.statusUpdatedAt ?? ''}`,
                  type: 'account',
                  title: 'Your account was approved',
                  body: 'You can now go online and receive delivery requests.',
                  at: new Date().toISOString(),
                  isRead: false,
                },
              ])
            } else if (snapshot.accountStatus === 'paused') {
              addLiveNotifications([
                {
                  id: `live-account-paused-${snapshot.statusUpdatedAt ?? ''}`,
                  type: 'account',
                  title: 'Your account was suspended',
                  body: '{reason} Check the Profile page for details.',
                  vars: { reason: snapshot.suspensionReason ?? '' },
                  at: new Date().toISOString(),
                  isRead: false,
                },
              ])
            }
          }

          setOnboarding((current) => {
            const hasSubmittedApplication =
              snapshot.applicationStatus !== 'draft' ||
              Boolean(snapshot.submittedAt)

            // A stale sign-in snapshot must not move a submitted partner back
            // into the data-entry wizard.
            if (!hasSubmittedApplication && current.status !== 'draft') {
              return current
            }

            return {
              ...current,
              status: snapshot.applicationStatus,
              submittedAt: snapshot.submittedAt ?? current.submittedAt,
              statusUpdatedAt:
                snapshot.statusUpdatedAt ?? current.statusUpdatedAt,
              rejectionReason: snapshot.rejectionReason,
              accountStatus: snapshot.accountStatus,
              suspensionReason: snapshot.suspensionReason,
              accountStatusUpdatedAt: snapshot.accountStatusUpdatedAt,
              adminPartnerId: snapshot.adminPartnerId,
              reviewedBy: snapshot.reviewedBy,
              reviewedAt: snapshot.reviewedAt,
              step: hasSubmittedApplication ? 0 : current.step,
            }
          })

          const onlineAllowed =
            snapshot.applicationStatus === 'approved' &&
            snapshot.accountStatus === 'active'
          if (!accountPresenceRestoredRef.current) {
            accountPresenceRestoredRef.current = true
            // Do not overwrite a manual online toggle made while the first
            // snapshot was still loading.
            if (!isOnlineRef.current) {
              const restored = onlineAllowed && snapshot.isOnline
              isOnlineRef.current = restored
              setOnlineState(restored)
            }
          } else if (!onlineAllowed) {
            isOnlineRef.current = false
            setOnlineState(false)
          }
          setAccountPresenceLoaded(true)
        },
        () => {
          if (accountWatcherActiveRef.current) {
            // Presence publishing must not stay disabled forever when the
            // account listener fails; the heartbeat below will retry.
            setAccountPresenceLoaded(true)
            setLiveSyncError(
              'Live Administrator updates are unavailable. Check your connection and retry.',
            )
          }
        },
      )
    } catch {
      // Defer the fallback so mounting does not trigger a second render.
      reportTimer = window.setTimeout(() => {
        if (accountWatcherActiveRef.current) {
          setAccountPresenceLoaded(true)
          setLiveSyncError(
            'Live Administrator updates are unavailable. Check your connection and retry.',
          )
        }
      }, 0)
    }

    return () => {
      accountWatcherActiveRef.current = false
      window.clearTimeout(reportTimer)
      unsubscribe?.()
    }
  }, [remoteEnabled, uid, liveRetryToken, addLiveNotifications])

  const retryLiveSync = useCallback(() => {
    setLiveSyncError(null)
    setLiveRetryToken((value) => value + 1)
  }, [])

  // Live subscription to the deliveries assigned to this partner. Firestore
  // rules limit the query to the signed-in UID, so assigned requests arrive
  // without polling and no other partner's deliveries can appear here. The
  // provider remounts per session UID, so demo sessions simply never start it.
  useEffect(() => {
    if (!remoteEnabled || !uid) {
      return
    }

    deliveriesWatcherActiveRef.current = true

    const unsubscribe = subscribePartnerDeliveries(
      uid,
      (snapshot) => {
        if (!deliveriesWatcherActiveRef.current) {
          return
        }

        setLiveDeliveries(snapshot.deliveries)
        setLiveLocations(snapshot.locations)
        setLiveLoaded(true)
        setDeliverySyncError(null)

        // Turn snapshot changes the partner did not make themselves into
        // notifications. The first snapshot is the baseline, so reloading the
        // app never replays old events.
        const seen = seenDeliveriesRef.current
        const fresh: AppNotification[] = []

        if (!deliveriesBaselinedRef.current) {
          for (const delivery of snapshot.deliveries) {
            seen.set(delivery.id, delivery.status)
            // An order assigned while the app was closed is still actionable
            // when the partner opens the app. Surface it once instead of
            // treating the first snapshot as an invisible baseline.
            if (
              delivery.status === 'assigned' &&
              !delivery.partnerResponse &&
              (!delivery.expiresAt || new Date(delivery.expiresAt).getTime() > Date.now())
            ) {
              fresh.push({
                id: `live-${delivery.id}-assigned`,
                type: 'request',
                title: 'New delivery request {id}',
                body: '{category} · {pickup} to {drop}. Accept before it expires.',
                vars: {
                  id: delivery.id,
                  category: delivery.category,
                  pickup: delivery.pickup.name,
                  drop: delivery.destination.name,
                },
                at: new Date().toISOString(),
                isRead: false,
              })
            }
          }
          deliveriesBaselinedRef.current = true
          addLiveNotifications(fresh)
          if (fresh.length > 0) {
            void requestNotificationPermission()
          }
          return
        }

        const currentIds = new Set(snapshot.deliveries.map((d) => d.id))

        for (const delivery of snapshot.deliveries) {
          const previous = seen.get(delivery.id)
          seen.set(delivery.id, delivery.status)

          if (previous === undefined && delivery.status === 'assigned') {
            fresh.push({
              id: `live-${delivery.id}-assigned`,
              type: 'request',
              title: 'New delivery request {id}',
              body: '{category} · {pickup} to {drop}. Accept before it expires.',
              vars: {
                id: delivery.id,
                category: delivery.category,
                pickup: delivery.pickup.name,
                drop: delivery.destination.name,
              },
              at: new Date().toISOString(),
              isRead: false,
            })
            // Ask once for browser alerts so background offers can surface.
            void requestNotificationPermission()
            continue
          }

          if (
            previous !== undefined &&
            previous !== 'cancelled' &&
            delivery.status === 'cancelled'
          ) {
            fresh.push({
              id: `live-${delivery.id}-cancelled`,
              type: 'delivery',
              title: 'Delivery {id} was cancelled',
              body: '{reason}',
              vars: {
                id: delivery.id,
                reason: delivery.cancellationReason ?? '',
              },
              at: new Date().toISOString(),
              isRead: false,
            })
          }
        }

        for (const [id, status] of seen) {
          if (currentIds.has(id)) {
            continue
          }

          seen.delete(id)

          if (status === 'assigned') {
            fresh.push({
              id: `live-${id}-gone`,
              type: 'request',
              title: 'The offer for {id} is no longer available',
              body: 'This request expired or was assigned to another partner.',
              vars: { id },
              at: new Date().toISOString(),
              isRead: false,
            })
          }
        }

        addLiveNotifications(fresh)
      },
      (error) => {
        if (!deliveriesWatcherActiveRef.current) {
          return
        }

        setLiveLoaded(true)
        setDeliverySyncError(error.message)
      },
    )

    return () => {
      deliveriesWatcherActiveRef.current = false
      unsubscribe()
    }
  }, [remoteEnabled, uid, deliveryRetryToken, addLiveNotifications])

  // Expired offers must disappear even when no new Firestore snapshot arrives.
  // The clock runs only while an offer has an absolute deadline.
  const [requestClock, setRequestClock] = useState(() => Date.now())

  useEffect(() => {
    if (!remoteEnabled) {
      return
    }

    const hasExpiringOffer = liveDeliveries.some(
      (delivery) =>
        delivery.status === 'assigned' &&
        !delivery.partnerResponse &&
        delivery.expiresAt,
    )

    if (!hasExpiringOffer) {
      return
    }

    const timer = window.setInterval(() => setRequestClock(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [remoteEnabled, liveDeliveries])

  // Live mode derives every list from Firestore; demo mode keeps the reducer.
  const requests = useMemo(() => {
    if (!remoteEnabled) {
      return demoDeliveries.requests
    }

    const now = requestClock

    return liveDeliveries
      .filter(
        (delivery) =>
          delivery.status === 'assigned' &&
          !delivery.partnerResponse &&
          (!delivery.expiresAt ||
            new Date(delivery.expiresAt).getTime() > now),
      )
      .sort((a, b) =>
        (a.expiresAt ?? '9999').localeCompare(b.expiresAt ?? '9999'),
      )
  }, [remoteEnabled, demoDeliveries.requests, liveDeliveries, requestClock])

  const activeDeliveries = useMemo(() => {
    if (!remoteEnabled) {
      return demoDeliveries.activeDelivery
        ? [demoDeliveries.activeDelivery]
        : []
    }

    return liveDeliveries
      .filter(isActiveStatus)
      .sort((left, right) =>
        (left.acceptedAt ?? left.requestedAt).localeCompare(
          right.acceptedAt ?? right.requestedAt,
        ),
      )
  }, [remoteEnabled, demoDeliveries.activeDelivery, liveDeliveries])

  const activeDelivery = activeDeliveries[0] ?? null
  const activeDeliveryId = activeDelivery?.id ?? null
  const hasActiveDeliveries = activeDeliveries.length > 0

  const history = useMemo(() => {
    if (!remoteEnabled) {
      return demoDeliveries.history
    }

    return liveDeliveries
      .filter((delivery) => !isActiveStatus(delivery))
      .sort(historySort)
  }, [remoteEnabled, demoDeliveries.history, liveDeliveries])

  useWakeLock(remoteEnabled && hasActiveDeliveries)

  // Headline dashboard figures. Live sessions compute them from real
  // deliveries completed today and show no rating until one exists; the
  // offline prototype keeps its labelled demo figures.
  const dashboardStats = useMemo<DashboardStats>(() => {
    if (!remoteEnabled) {
      return {
        deliveriesToday: earningsSummary.deliveriesToday,
        earningsToday: earningsSummary.today,
        rating: mockDashboardStats.rating,
      }
    }

    const today = todayDateString()
    const todays = history.filter(
      (delivery) =>
        delivery.status === 'delivered' &&
        delivery.completedAt !== undefined &&
        new Date(delivery.completedAt).toDateString() === today,
    )

    return {
      deliveriesToday: todays.length,
      earningsToday: todays.reduce((sum, delivery) => sum + delivery.earnings, 0),
      rating: null,
    }
  }, [remoteEnabled, history])

  const retryDeliverySync = useCallback(() => {
    setDeliverySyncError(null)
    setDeliveryActionError(null)
    setDeliveryRetryToken((value) => value + 1)
  }, [])

  /**
   * Runs one delivery action against Firestore, surfacing a single pending
   * flag and one actionable error message. The boolean return lets screens
   * navigate only when the change actually landed.
   */
  const runDeliveryAction = useCallback(
    async (
      action: string,
      id: string | null,
      run: () => Promise<void | boolean>,
    ): Promise<boolean> => {
      setDeliveryActionPending(action)
      setDeliveryActionPendingId(id)
      setDeliveryActionError(null)

      try {
        const result = await run()
        return result !== false
      } catch (error) {
        setDeliveryActionError(
          error instanceof Error ? error.message : 'The delivery update failed. Try again.',
        )
        return false
      } finally {
        setDeliveryActionPending(null)
        setDeliveryActionPendingId(null)
      }
    },
    [],
  )

  const acceptRequests = useCallback(
    (ids: string[]) => {
      const uniqueIds = [...new Set(ids)]
      const selected = uniqueIds.flatMap((id) => {
        const request = requests.find((item) => item.id === id)
        return request ? [request] : []
      })

      if (selected.length !== uniqueIds.length || selected.length === 0) {
        setDeliveryActionError(
          'This request is no longer in the list. Refresh to see the latest requests.',
        )
        return Promise.resolve(false)
      }

      if (hasActiveDeliveries) {
        setDeliveryActionError(
          'Finish your active delivery before accepting another request.',
        )
        return Promise.resolve(false)
      }

      if (selected.length > MAX_ACTIVE_ORDERS) {
        setDeliveryActionError(
          'This batch has more orders than you can carry at once.',
        )
        return Promise.resolve(false)
      }

      if (selected.length > 1) {
        const batchId = selected[0]?.batchId
        const complete = groupDeliveryRequests(requests).batches.find(
          (batch) => batch.batchId === batchId,
        )

        if (
          !batchId ||
          !complete ||
          complete.deliveries.length !== selected.length ||
          selected.some(
            (delivery) =>
              !complete.deliveries.some((item) => item.id === delivery.id),
          )
        ) {
          setDeliveryActionError(
            'This batch is incomplete. Wait for every order before accepting it.',
          )
          return Promise.resolve(false)
        }

        if (!uid || uid.startsWith('demo:')) {
          setDeliveryActionError(
            'Batch requests need a live Firebase session.',
          )
          return Promise.resolve(false)
        }

        return runDeliveryAction('accept-batch', batchId, () =>
          acceptAssignedBatch(uid, complete.deliveries),
        )
      }

      const request = selected[0]

      if (!request) {
        return Promise.resolve(false)
      }

      // Offline prototype: the reducer keeps the local state consistent.
      if (!uid || uid.startsWith('demo:')) {
        dispatch({ type: 'accept', id: request.id, at: new Date().toISOString() })
        return Promise.resolve(true)
      }

      return runDeliveryAction('accept', request.id, () =>
        acceptAssignedDelivery(uid, request),
      )
    },
    [
      requests,
      hasActiveDeliveries,
      runDeliveryAction,
      uid,
    ],
  )

  const acceptRequest = useCallback(
    (id: string) => {
      const request = requests.find((item) => item.id === id)

      if (!request) {
        setDeliveryActionError(
          'This request is no longer in the list. Refresh to see the latest requests.',
        )
        return Promise.resolve(false)
      }

      if (request.batchId) {
        const batch = groupDeliveryRequests(requests).batches.find(
          (item) => item.batchId === request.batchId,
        )

        if (!batch) {
          setDeliveryActionError(
            'This batch is incomplete. Wait for every order before accepting it.',
          )
          return Promise.resolve(false)
        }

        return acceptRequests(batch.deliveries.map((item) => item.id))
      }

      return acceptRequests([id])
    },
    [acceptRequests, requests],
  )

  const rejectRequests = useCallback(
    (ids: string[], reason = '') => {
      const uniqueIds = [...new Set(ids)]
      const selected = uniqueIds.flatMap((id) => {
        const request = requests.find((item) => item.id === id)
        return request ? [request] : []
      })

      if (selected.length !== uniqueIds.length || selected.length === 0) {
        return Promise.resolve()
      }

      if (selected.length > 1) {
        const batchId = selected[0]?.batchId
        const complete = groupDeliveryRequests(requests).batches.find(
          (batch) => batch.batchId === batchId,
        )

        if (
          !batchId ||
          !complete ||
          complete.deliveries.length !== selected.length ||
          selected.some(
            (delivery) =>
              !complete.deliveries.some((item) => item.id === delivery.id),
          )
        ) {
          setDeliveryActionError(
            'This batch is incomplete. Wait for every order before rejecting it.',
          )
          return Promise.resolve()
        }

        if (!uid || uid.startsWith('demo:')) {
          setDeliveryActionError(
            'Batch requests need a live Firebase session.',
          )
          return Promise.resolve()
        }

        return runDeliveryAction('reject-batch', batchId, () =>
          rejectAssignedBatch(uid, complete.deliveries, reason),
        ).then(() => undefined)
      }

      const request = selected[0]

      if (!request) {
        return Promise.resolve()
      }

      if (!uid || uid.startsWith('demo:')) {
        dispatch({ type: 'reject', id: request.id })
        return Promise.resolve()
      }

      return runDeliveryAction('reject', request.id, () =>
        rejectAssignedDelivery(uid, request, reason),
      ).then(() => undefined)
    },
    [requests, runDeliveryAction, uid],
  )

  const rejectRequest = useCallback(
    (id: string, reason = '') => {
      const request = requests.find((item) => item.id === id)

      if (!request) {
        return Promise.resolve()
      }

      if (request.batchId) {
        const batch = groupDeliveryRequests(requests).batches.find(
          (item) => item.batchId === request.batchId,
        )

        if (!batch) {
          setDeliveryActionError(
            'This batch is incomplete. Wait for every order before rejecting it.',
          )
          return Promise.resolve()
        }

        return rejectRequests(batch.deliveries.map((item) => item.id), reason)
      }

      return rejectRequests([id], reason)
    },
    [rejectRequests, requests],
  )

  const findActiveDelivery = useCallback(
    (deliveryId?: string): Delivery | null => {
      if (!deliveryId) {
        return activeDelivery
      }

      return (
        activeDeliveries.find(
          (delivery) =>
            delivery.id === deliveryId ||
            delivery.documentId === deliveryId,
        ) ?? null
      )
    },
    [activeDelivery, activeDeliveries],
  )

  const advanceDelivery = useCallback(
    (deliveryId?: string) => {
      const delivery = findActiveDelivery(deliveryId)

      if (!delivery) {
        return Promise.resolve(false)
      }

      if (!uid || uid.startsWith('demo:')) {
        dispatch({ type: 'advance', at: new Date().toISOString() })
        return Promise.resolve(true)
      }

      return runDeliveryAction('advance', delivery.id, () =>
        advanceDeliveryStatus(uid, delivery),
      )
    },
    [findActiveDelivery, runDeliveryAction, uid],
  )

  const completeDelivery = useCallback(
    (otp: string, proof: DeliveryCompletionProof = {}, deliveryId?: string) => {
      const delivery = findActiveDelivery(deliveryId)

      if (!delivery) {
        return Promise.resolve(false)
      }

      // Offline prototype (no Firebase session, or a device-only fallback):
      // verify against the delivery's demo code locally.
      if (!uid || uid.startsWith('demo:')) {
        if (delivery.status !== 'drop_arrived') {
          return Promise.resolve(false)
        }

        if (
          otp.trim() !==
          (delivery.buyerOtp ?? delivery.dropOtp ?? DEMO_PROOF_OTP)
        ) {
          return Promise.resolve(false)
        }

        dispatch({ type: 'complete', at: new Date().toISOString() })
        return Promise.resolve(true)
      }

      return runDeliveryAction('complete', delivery.id, () =>
        completeDeliveryWithOtp(uid, delivery, otp, proof),
      )
    },
    [findActiveDelivery, runDeliveryAction, uid],
  )

  const cancelDelivery = useCallback(
    (reason: string, deliveryId?: string) => {
      const delivery = findActiveDelivery(deliveryId)

      if (!delivery) {
        return Promise.resolve(false)
      }

      if (!uid || uid.startsWith('demo:')) {
        dispatch({
          type: 'cancel',
          reason,
          at: new Date().toISOString(),
        })
        return Promise.resolve(true)
      }

      return runDeliveryAction('cancel', delivery.id, () =>
        cancelActiveDelivery(uid, delivery, reason),
      )
    },
    [findActiveDelivery, runDeliveryAction, uid],
  )

  // Availability is read by the presence interval without re-subscribing GPS
  // every time a delivery starts or ends.
  const hasActiveDeliveryRef = useRef(false)

  useEffect(() => {
    hasActiveDeliveryRef.current = hasActiveDeliveries
  }, [hasActiveDeliveries])

  // A failed or slow account listener must not disable presence forever. After
  // a short grace period, let the heartbeat try; if the write is rejected the
  // banner below reports it.
  useEffect(() => {
    if (!remoteEnabled || !uid || isLoading || accountPresenceLoaded) {
      return
    }

    const timer = window.setTimeout(
      () => setAccountPresenceLoaded(true),
      8_000,
    )
    return () => window.clearTimeout(timer)
  }, [remoteEnabled, uid, isLoading, accountPresenceLoaded])

  // Publish presence as soon as the switch changes and then heartbeat every
  // minute while online. This must not depend on a GPS fix: a denied location
  // permission would otherwise leave isOnline false and make an online partner
  // look unavailable to the administrator.
  useEffect(() => {
    if (
      !remoteEnabled ||
      !uid ||
      isLoading ||
      !accountPresenceLoaded
    ) {
      return
    }

    const availability: 'Available' | 'On Delivery' | 'Offline' = isOnline
      ? activeDeliveryId
        ? 'On Delivery'
        : 'Available'
      : 'Offline'
    let active = true

    const publish = () => {
      void publishPartnerStatus(uid, isOnline, availability)
        .then(() => {
          if (!active) {
            return
          }
          setDeliverySyncError((current) =>
            current === PRESENCE_SYNC_ERROR ? null : current,
          )
        })
        .catch(() => {
          if (active) {
            setDeliverySyncError(PRESENCE_SYNC_ERROR)
          }
        })
    }

    publish()

    if (!isOnline) {
      return () => {
        active = false
      }
    }

    const timer = window.setInterval(publish, 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [
    remoteEnabled,
    uid,
    isLoading,
    accountPresenceLoaded,
    isOnline,
    activeDeliveryId,
  ])

  // Share the partner's last known position while they are online. This is
  // best-effort: geolocation may be unavailable or denied, but presence is
  // already published above and work continues.
  // Wait until the first Firestore read has settled: a merge write started
  // before that read can surface as a location-only document locally and make
  // a submitted partner look like a brand-new sign-in, which sends them to the
  // wizard.
  useEffect(() => {
    if (!remoteEnabled || !uid || isLoading || !isOnline) {
      return
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return
    }

    const control = { cancelled: false }

    const update = () => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (control.cancelled) {
            return
          }

          const location: PartnerLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: Number.isFinite(position.coords.accuracy)
              ? position.coords.accuracy
              : null,
            updatedAt: new Date().toISOString(),
          }

          void publishPartnerLocation(
            uid,
            location,
            true,
            hasActiveDeliveryRef.current ? 'On Delivery' : 'Available',
          ).catch(() => {
            // The next status change retries the delivery document.
          })
        },
        () => {
          // Permission denied or unavailable: online work still continues.
        },
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
      )
    }

    update()
    const timer = window.setInterval(update, 60_000)

    return () => {
      control.cancelled = true
      window.clearInterval(timer)
    }
  }, [remoteEnabled, uid, isOnline, isLoading])

  // Active-work GPS tracking. The hook throttles publishes by time and
  // movement; each accepted fix is written to every active order so operations
  // can see the partner on whichever batch child it has open.
  const handleTrackingPublish = useCallback(
    (location: PartnerLocation) => {
      if (!hasActiveDeliveries || !uid || uid.startsWith('demo:')) {
        return
      }

      void Promise.all(
        activeDeliveries.map((delivery) =>
          publishDeliveryLocation(delivery, location),
        ),
      )
        .then(() => setDeliverySyncError(null))
        .catch((error: unknown) => {
          setDeliverySyncError(
            error instanceof Error
              ? error.message
              : 'Your location could not be shared with operations. It will retry automatically.',
          )
        })
    },
    [activeDeliveries, hasActiveDeliveries, uid],
  )

  const { status: trackingStatus, position: trackingPosition } =
    usePartnerTracking({
      enabled: hasActiveDeliveries,
      onPublish: handleTrackingPublish,
    })

  const shareLocationNow = useCallback(() => {
    if (activeDeliveries.length === 0 || !uid || uid.startsWith('demo:')) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setDeliverySyncError('This device cannot share its location.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location: PartnerLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
          updatedAt: new Date().toISOString(),
        }
        void Promise.all(
          activeDeliveries.map((delivery) =>
            publishDeliveryLocation(delivery, location),
          ),
        )
          .then(() => setDeliverySyncError(null))
          .catch((error: unknown) => {
            setDeliverySyncError(error instanceof Error ? error.message : 'Your location could not be shared. Try again.')
          })
      },
      (error) => {
        setDeliverySyncError(
          error.code === error.PERMISSION_DENIED
            ? 'Allow location permission for this site, then try again.'
            : 'Your location is unavailable right now. Move to an open area and try again.',
        )
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    )
  }, [activeDeliveries, uid])

  // The partner marker prefers this device's GPS fix; when sharing is denied
  // or paused, the last position stored on the delivery document still shows
  // where the partner was last seen.
  const trackingLocation: DeliveryLocation | null =
    trackingPosition ??
    (activeDelivery
      ? liveLocations[deliveryDocumentId(activeDelivery.id)] ?? null
      : null)

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((current) =>
      current.map((item) =>
        item.id === id ? { ...item, isRead: true } : item,
      ),
    )

    if (remoteEnabled && uid && !uid.startsWith('demo:')) {
      void markPartnerNotificationRead(uid, id).catch(() => {
        // The local read state remains even if the stored feed is unavailable.
      })
    }
  }, [remoteEnabled, uid])

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((current) =>
      current.map((item) => ({ ...item, isRead: true })),
    )

    if (remoteEnabled && uid && !uid.startsWith('demo:')) {
      void markAllPartnerNotificationsRead(uid).catch(() => {
        // The local list remains marked read.
      })
    }
  }, [remoteEnabled, uid])

  const createTicket = useCallback((subject: string, message: string) => {
    const ticket: SupportTicket = {
      id: `#SUP-${Date.now().toString().slice(-4)}`,
      subject: subject.trim().slice(0, 120),
      message: message.trim().slice(0, 2000),
      status: 'Open',
      createdAt: new Date().toISOString(),
    }
    setTickets((current) => [ticket, ...current])
    void publishSupportTicket(uid ?? '', ticket).catch(() => {
      // The local ticket remains visible if the network is unavailable.
    })
  }, [uid])

  const updateOnboarding = useCallback((patch: Partial<OnboardingState>) => {
    setOnboarding((current) => ({ ...current, ...patch }))
  }, [])

  const submitOnboarding = useCallback(
    async (files: OnboardingFiles, options?: SubmitOnboardingOptions) => {
      const at = new Date().toISOString()
      const isDemoSession = !uid || uid.startsWith('demo:')

      if (isDemoSession) {
        if (isFirebaseConfigured) {
          // Writing to localStorage and showing "submitted" would fake a
          // Firebase submission. Block it so the setup problem stays visible.
          const error = new Error(
            'Firebase is not connected. Reconnect from the banner, then submit again.',
          )
          Object.assign(error, { code: 'firebase/not-connected' })
          throw error
        }
      } else {
        await savePartnerOnboarding({
          uid,
          phone: phone ?? '',
          state: onboarding,
          files,
          skipUploads: options?.skipUploads,
        })
      }

      setOnboarding((current) => ({
        ...current,
        status: 'submitted',
        submittedAt: at,
        statusUpdatedAt: at,
        accountStatus: 'pending',
        accountStatusUpdatedAt: at,
        rejectionReason: null,
        suspensionReason: null,
        step: 0,
      }))
    },
    [uid, phone, onboarding],
  )

  const setApplicationStatus = useCallback(
    (status: OnboardingStatus) => {
      // Live accounts are controlled by delivery_admin. This helper exists only
      // for the offline prototype.
      if (remoteEnabled) {
        return
      }

      setOnboarding((current) => {
        const at = new Date().toISOString()
        return {
          ...current,
          status,
          submittedAt:
            current.submittedAt ?? (status === 'draft' ? null : at),
          statusUpdatedAt: at,
          accountStatus: status === 'approved' ? 'active' : 'pending',
          accountStatusUpdatedAt: at,
          rejectionReason:
            status === 'rejected' ? current.rejectionReason : null,
          suspensionReason: null,
        }
      })
    },
    [remoteEnabled],
  )

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications],
  )

  const value = useMemo(
    () => ({
      isOnline,
      canGoOnline,
      setOnline,
      isLiveSession: remoteEnabled,
      dashboardStats,
      requests,
      activeDeliveries,
      activeDelivery,
      history,
      acceptRequest,
      acceptRequests,
      rejectRequest,
      rejectRequests,
      advanceDelivery,
      completeDelivery,
      cancelDelivery,
      deliveryActionPending,
      deliveryActionPendingId,
      deliveryActionError,
      deliveryRequestsLoading: remoteEnabled && !liveLoaded,
      trackingStatus,
      trackingPosition: trackingLocation,
      shareLocationNow,
      notifications,
      unreadNotifications,
      requestAlertsEnabled,
      setRequestAlertsEnabled,
      markNotificationRead,
      markAllNotificationsRead,
      tickets,
      createTicket,
      isLoading,
      onboarding,
      updateOnboarding,
      submitOnboarding,
      setApplicationStatus,
      liveSyncError,
      retryLiveSync,
      deliverySyncError,
      retryDeliverySync,
    }),
    [
      isOnline,
      canGoOnline,
      setOnline,
      remoteEnabled,
      dashboardStats,
      requests,
      activeDeliveries,
      activeDelivery,
      history,
      acceptRequest,
      acceptRequests,
      rejectRequest,
      rejectRequests,
      advanceDelivery,
      completeDelivery,
      cancelDelivery,
      deliveryActionPending,
      deliveryActionPendingId,
      deliveryActionError,
      liveLoaded,
      trackingStatus,
      trackingLocation,
      shareLocationNow,
      notifications,
      unreadNotifications,
      requestAlertsEnabled,
      setRequestAlertsEnabled,
      markNotificationRead,
      markAllNotificationsRead,
      tickets,
      createTicket,
      isLoading,
      onboarding,
      updateOnboarding,
      submitOnboarding,
      setApplicationStatus,
      liveSyncError,
      retryLiveSync,
      deliverySyncError,
      retryDeliverySync,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
