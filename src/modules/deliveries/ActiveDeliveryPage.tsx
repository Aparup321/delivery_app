import { useState } from 'react'
import {
  AlertTriangle,
  Crosshair,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Wallet,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { Input } from '../../components/common/Input'
import { OptionButton } from '../../components/common/OptionButton'
import { SectionHeading } from '../../components/common/SectionHeading'
import { DeliveryMap } from '../../components/deliveries/DeliveryMap'
import { DeliveryChatDialog } from '../../components/deliveries/DeliveryChatDialog'
import { DeliveryTimeline } from '../../components/deliveries/DeliveryTimeline'
import { PaymentQr } from '../../components/deliveries/PaymentQr'
import { PayoutUpiDialog } from '../../components/profile/PayoutUpiDialog'
import { ScreenHeader } from '../../components/layout/ScreenHeader'
import {
  demoDeliveryOtp,
  demoDeliveryOtpEnabled,
} from '../../config/demoDelivery'
import { useApp } from '../../context/app-store'
import { useAuth } from '../../context/auth'
import { useLanguage } from '../../context/language'
import type { Delivery } from '../../types/delivery'
import type { TrackingStatus } from '../../hooks/usePartnerTracking'
import {
  compareBatchOrder,
  deliveryStatusLabels,
  nextDeliveryAction,
} from '../../utils/delivery'
import { formatCurrency, formatTime } from '../../utils/format'
import { navigationUrl } from '../../utils/navigation'
import { useDeliveryMessages } from '../../hooks/useDeliveryMessages'
import { useNow } from '../../hooks/useNow'
import { usePayoutUpi } from '../../hooks/usePayoutUpi'

const issueReasons = [
  'Customer is unreachable',
  'Address could not be found',
  'Customer refused the order',
  'Order was damaged',
  'Vehicle breakdown',
]

/** A fix older than this is shown as stale, not as a live position. */
const STALE_LOCATION_MS = 2 * 60 * 1000

const trackingStatusLabels: Record<TrackingStatus, string> = {
  idle: 'Location sharing off',
  requesting: 'Finding your location…',
  active: 'Sharing your live location',
  paused: 'Location paused while the app is in the background',
  denied: 'Location permission denied — your position is not shared',
  unavailable: 'Your location is temporarily unavailable',
  unsupported: 'This device cannot share its location',
  error: 'Finding your location is taking longer than usual',
}

const trackingStatusTones: Record<TrackingStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'brand'> = {
  idle: 'neutral',
  requesting: 'warning',
  active: 'success',
  paused: 'warning',
  denied: 'danger',
  unavailable: 'warning',
  unsupported: 'neutral',
  error: 'warning',
}

export function ActiveDeliveryPage() {
  const navigate = useNavigate()
  const { deliveryId } = useParams()
  const { t, locale } = useLanguage()
  const {
    activeDeliveries,
    advanceDelivery,
    completeDelivery,
    cancelDelivery,
    createTicket,
    deliveryActionPending,
    deliveryActionError,
    isLiveSession,
    trackingStatus,
    trackingPosition,
    shareLocationNow,
    onboarding,
  } = useApp()
  const activeDelivery = deliveryId
    ? activeDeliveries.find(
        (delivery) =>
          delivery.id === deliveryId || delivery.documentId === deliveryId,
      ) ?? null
    : activeDeliveries[0] ?? null
  const [showIssues, setShowIssues] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [upiOpen, setUpiOpen] = useState(false)
  const [otp, setOtp] = useState('')
  const [otpError, setOtpError] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [handoverNote, setHandoverNote] = useState('')
  const [actionError, setActionError] = useState('')
  const { session } = useAuth()
  const {
    upiId: payoutUpi,
    isSaving: payoutSaving,
    error: payoutError,
    save: savePayoutUpi,
  } = usePayoutUpi()
  const now = useNow(15_000)
  const locationAgeMs = trackingPosition
    ? now - new Date(trackingPosition.updatedAt).getTime()
    : null
  const isLocationStale =
    locationAgeMs !== null && locationAgeMs > STALE_LOCATION_MS
  const deliveryChatId =
    activeDelivery?.documentId ?? activeDelivery?.id ?? ''
  const {
    messages,
    error: messageError,
    isSending,
    send,
  } = useDeliveryMessages({
    deliveryId: deliveryChatId,
    uid: session?.uid ?? '',
    isLive: isLiveSession,
    enabled: Boolean(activeDelivery),
  })
  const batchMembers = activeDelivery?.batchId
    ? activeDeliveries
        .filter((delivery) => delivery.batchId === activeDelivery.batchId)
        .sort(compareBatchOrder)
    : []

  function activeOrderPath(delivery: Delivery): string {
    return `/deliveries/active/${encodeURIComponent(
      delivery.documentId ?? delivery.id,
    )}`
  }

  function nextBatchDestination(delivery: Delivery): string {
    const remaining = batchMembers.filter(
      (item) =>
        item.id !== delivery.id &&
        item.status !== 'delivered' &&
        item.status !== 'cancelled',
    )

    return remaining[0]
      ? activeOrderPath(remaining[0])
      : '/history'
  }

  if (!activeDelivery) {
    return (
      <div className="pb-8">
        <ScreenHeader
          title={t('Active delivery')}
          subtitle={t('No delivery in progress')}
          showBack
          backTo="/deliveries"
        />
        <div className="px-4 pt-6">
          <EmptyState
            icon={MapPin}
            title={t('No active delivery')}
            description={t(
              'Accept a delivery request to see the route, timeline and delivery actions here.',
            )}
            action={
              <Button onClick={() => navigate('/deliveries')}>
                {t('View requests')}
              </Button>
            }
          />
        </div>
      </div>
    )
  }

  const actionLabel = nextDeliveryAction[activeDelivery.status]
  const isAwaitingDropCode = activeDelivery.status === 'drop_arrived'
  // Before pickup the map and navigation lead to the shop; afterwards they
  // lead to the customer's drop location.
  const focus: 'pickup' | 'destination' =
    activeDelivery.status === 'accepted' || activeDelivery.status === 'pickup_arrived'
      ? 'pickup'
      : 'destination'
  const pendingAction = deliveryActionPending
  const contactNumber = activeDelivery.customerPhone.replace(/[^\d+]/g, '')
  const canContact = contactNumber.replace(/\D/g, '').length >= 10

  async function handleAdvance() {
    setActionError('')
    setOtpError('')

    if (!activeDelivery) {
      return
    }

    const advanced = await advanceDelivery(activeDelivery.id)

    if (!advanced) {
      setActionError(
        deliveryActionError ??
          'The delivery status could not be updated. Check your connection and try again.',
      )
    }
  }

  async function handleComplete() {
    setActionError('')

    if (!activeDelivery) {
      return
    }

    if (otp.length !== 4) {
      setOtpError('Enter the 4-digit code shown in the buyer app.')
      return
    }

    const completed = await completeDelivery(
      otp,
      {
        recipientName,
        note: handoverNote,
        location: trackingPosition,
      },
      activeDelivery.id,
    )

    if (!completed) {
      setOtpError(
        deliveryActionError ??
          'That code does not match. Ask the buyer again and retry.',
      )
      return
    }

    setOtp('')
    setOtpError('')
    setRecipientName('')
    setHandoverNote('')
    navigate(
      activeDelivery.batchId
        ? nextBatchDestination(activeDelivery)
        : '/history',
    )
  }

  async function handleCancel(reason: string) {
    setActionError('')

    const delivery = activeDelivery

    if (!delivery) {
      setActionError(
        'This delivery is no longer active. Return to Orders to refresh.',
      )
      return
    }

    const cancelled = await cancelDelivery(reason, delivery.id)

    if (cancelled) {
      createTicket(
        `Delivery issue · ${delivery.id}`,
        `${reason}\nPickup: ${delivery.pickup.name}\nDrop: ${delivery.destination.name}`,
      )
      navigate(
        delivery.batchId
          ? nextBatchDestination(delivery)
          : '/deliveries',
      )
    } else {
      setActionError(
        deliveryActionError ??
          'The delivery could not be cancelled. Check your connection and try again.',
      )
    }
  }

  return (
    <div className="pb-8">
      <ScreenHeader
        title={t('Active delivery')}
        subtitle={activeDelivery.id}
        showBack
        backTo="/deliveries"
        right={
          <Badge tone="brand" size="sm">
            {t(deliveryStatusLabels[activeDelivery.status])}
          </Badge>
        }
      />

      <div className="space-y-4 px-4 pt-5">
        {batchMembers.length > 1 && activeDelivery.batchId ? (
          <Card padding="sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-bold text-ink">
                {t('Batch')} · {activeDelivery.batchId}
              </p>
              <Badge tone="brand" size="sm">
                {t('{count} orders', { count: batchMembers.length })}
              </Badge>
            </div>
            <div className="mt-2 space-y-1.5">
              {batchMembers.map((delivery) => {
                const isCurrent = delivery.id === activeDelivery.id

                return (
                  <button
                    key={delivery.documentId ?? delivery.id}
                    type="button"
                    onClick={() => {
                      if (!isCurrent) {
                        navigate(activeOrderPath(delivery), { replace: true })
                      }
                    }}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={[
                      'flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
                      isCurrent
                        ? 'border-brand/35 bg-brand-tint'
                        : 'border-line bg-surface hover:bg-canvas',
                    ].join(' ')}
                  >
                    <span className="min-w-0 truncate text-[11.5px] font-semibold text-ink">
                      {delivery.batchSequence
                        ? `${delivery.batchSequence}. ${delivery.id}`
                        : delivery.id}
                    </span>
                    <span className="shrink-0 text-[10.5px] text-ink-muted">
                      {t(deliveryStatusLabels[delivery.status])}
                    </span>
                  </button>
                )
              })}
            </div>
          </Card>
        ) : null}

        <Card padding="md">
          <div className="flex items-center justify-between gap-2">
            <Badge
              tone={activeDelivery.category === 'Grocery' ? 'success' : 'warning'}
              size="sm"
            >
              {t(activeDelivery.category)}
            </Badge>
            <span className="text-[11.5px] text-ink-muted">
              {t(activeDelivery.paymentMode)}
              {activeDelivery.paymentMode === 'Cash on delivery' &&
              activeDelivery.collectAmount
                ? ` · ${t('Collect {amount}', {
                    amount: formatCurrency(
                      activeDelivery.collectAmount,
                      locale,
                    ),
                  })}`
                : null}
            </span>
          </div>

          <div className="mt-3 space-y-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid size-6 place-items-center rounded-full bg-success-soft text-success">
                <MapPin className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-medium text-ink-muted">
                  {t('Pickup')}
                </p>
                <p className="text-[12.5px] font-semibold text-ink">
                  {activeDelivery.pickup.name}
                </p>
                <p className="text-[11.5px] text-ink-muted">
                  {activeDelivery.pickup.address}
                </p>
              </div>
              <a
                href={navigationUrl(activeDelivery.pickup)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink-muted transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                aria-label={t('Navigate to pickup')}
              >
                <Navigation className="size-4" aria-hidden="true" />
              </a>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid size-6 place-items-center rounded-full bg-danger-soft text-danger">
                <Navigation className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-medium text-ink-muted">
                  {t('Deliver to')}
                </p>
                <p className="text-[12.5px] font-semibold text-ink">
                  {activeDelivery.destination.name}
                </p>
                <p className="text-[11.5px] text-ink-muted">
                  {activeDelivery.destination.address}
                </p>
              </div>
              <a
                href={navigationUrl(activeDelivery.destination)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink-muted transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                aria-label={t('Navigate to drop')}
              >
                <Navigation className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-4 border-t border-line pt-3 text-[11.5px] font-medium text-ink-muted">
            <span>{t('{count} km', { count: activeDelivery.distanceKm })}</span>
            <span>{t('{count} min', { count: activeDelivery.etaMinutes })}</span>
            <span className="flex items-center gap-1">
              <Wallet className="size-3.5" aria-hidden="true" />
              {formatCurrency(activeDelivery.earnings, locale)}
            </span>
          </div>
        </Card>

        <div>
          <Button
            fullWidth
            leftIcon={<Navigation className="size-4" aria-hidden="true" />}
            onClick={() => {
              const target =
                focus === 'pickup'
                  ? activeDelivery.pickup
                  : activeDelivery.destination
              window.open(
                navigationUrl(target),
                '_blank',
                'noopener,noreferrer',
              )
            }}
          >
            {t('Go to map with live route')}
          </Button>
          <p className="mt-1.5 text-center text-[10.5px] leading-relaxed text-ink-soft">
            {t(
              'Opens Google Maps with live traffic and turn-by-turn directions.',
            )}
          </p>
        </div>

        <section aria-label={t('Current location')}>
          <SectionHeading
            title={t('Current location')}
            subtitle={t('Live map, route and your last shared position')}
          />

          <div className="mt-2 space-y-2">
            <DeliveryMap
              pickup={activeDelivery.pickup}
              destination={activeDelivery.destination}
              partnerLocation={trackingPosition}
              focus={focus}
            />

            <Card padding="sm">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                  <Crosshair className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <Badge
                    tone={
                      isLocationStale
                        ? 'warning'
                        : trackingStatusTones[trackingStatus]
                    }
                    size="sm"
                  >
                    {t(
                      isLocationStale
                        ? 'Your last location may be stale'
                        : trackingStatusLabels[trackingStatus],
                    )}
                  </Badge>
                  {trackingPosition ? (
                    <p className="mt-1.5 text-[11px] text-ink-muted">
                      {isLocationStale
                        ? t('Last shared {time} · position may be outdated', {
                            time: formatTime(trackingPosition.updatedAt, locale),
                          })
                        : t('Updated {time}', {
                            time: formatTime(trackingPosition.updatedAt, locale),
                          })}
                    </p>
                  ) : null}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto shrink-0"
                  onClick={shareLocationNow}
                >
                  {t('Share location now')}
                </Button>
              </div>
            </Card>
          </div>
        </section>

        <Card padding="md">
          <SectionHeading title={t('Delivery progress')} />
          <div className="mt-4">
            <DeliveryTimeline delivery={activeDelivery} />
          </div>
        </Card>

        {activeDelivery.note ? (
          <Card padding="sm" className="border-warning/20 bg-warning-soft">
            <p className="text-[11.5px] font-semibold text-ink">
              {t('Customer note')}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {activeDelivery.note}
            </p>
          </Card>
        ) : null}

        {actionError || deliveryActionError ? (
          <Card
            padding="sm"
            className="border-danger/30 bg-danger-soft"
            role="alert"
          >
            <p className="text-[12px] font-medium text-danger">
              {t(actionError || deliveryActionError || '')}
            </p>
          </Card>
        ) : null}

        <div className="space-y-2">
          {isAwaitingDropCode ? (
            <Card padding="md">
              <SectionHeading
                title={t("Verify buyer's code")}
                subtitle={t(
                  'Ask the buyer to share the 4-digit code shown in their app.',
                )}
              />

              {payoutUpi ? (
                <div className="mt-3">
                  <PaymentQr
                    upiId={payoutUpi}
                    payeeName={onboarding.fullName}
                    amount={
                      activeDelivery.paymentMode === 'Cash on delivery'
                        ? activeDelivery.collectAmount
                        : activeDelivery.paymentMode === 'UPI'
                          ? activeDelivery.orderValue
                          : undefined
                    }
                    reference={activeDelivery.id}
                  />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted">
                    {t(
                      'The buyer can scan this to pay before showing the delivery code.',
                    )}
                  </p>
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-warning/30 bg-warning-soft px-3 py-2.5">
                  <p className="text-[11.5px] font-medium text-ink">
                    {t('Add a payout UPI to show the payment QR.')}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => setUpiOpen(true)}
                  >
                    {t('Add payout UPI')}
                  </Button>
                </div>
              )}

              <div className="mt-3">
                <Input
                  label={t("Buyer's delivery code")}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  placeholder={t('4-digit code')}
                  value={otp}
                  error={otpError ? t(otpError) : undefined}
                  hint={
                    demoDeliveryOtpEnabled
                      ? t(
                          'Demo build: use {code} to complete the delivery.',
                          { code: demoDeliveryOtp },
                        )
                      : undefined
                  }
                  onChange={(event) => {
                    setOtp(event.target.value.replace(/\D/g, ''))
                    setOtpError('')
                  }}
                />
                <div className="mt-3 space-y-2.5">
                  <Input
                    label={t('Recipient name (optional)')}
                    value={recipientName}
                    maxLength={80}
                    placeholder={t('Who received the order?')}
                    onChange={(event) => setRecipientName(event.target.value)}
                  />
                  <Input
                    label={t('Handover note (optional)')}
                    value={handoverNote}
                    maxLength={280}
                    placeholder={t('Gate, floor or a short handover note')}
                    onChange={(event) => setHandoverNote(event.target.value)}
                  />
                </div>
              </div>
              {isLiveSession &&
              !activeDelivery.buyerOtp &&
              !activeDelivery.dropOtp ? (
                <p
                  role="status"
                  className="mt-2 rounded-xl bg-warning-soft px-3 py-2 text-[11.5px] font-medium text-warning"
                >
                  {t(
                    demoDeliveryOtpEnabled
                      ? 'No buyer code has arrived yet. Use the demo code shown above for testing, or contact operations.'
                      : 'No buyer code has arrived for this delivery. Contact operations to verify the drop and complete it.',
                  )}
                </p>
              ) : null}
              <Button
                className="mt-3"
                fullWidth
                size="lg"
                isLoading={pendingAction === 'complete'}
                onClick={() => void handleComplete()}
              >
                {t('Complete delivery')}
              </Button>
            </Card>
          ) : (
            <Button
              fullWidth
              size="lg"
              isLoading={pendingAction === 'advance'}
              onClick={() => void handleAdvance()}
            >
              {actionLabel ? t(actionLabel) : t('Delivery completed')}
            </Button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              disabled={pendingAction !== null}
              onClick={() => setChatOpen(true)}
              leftIcon={
                <MessageCircle className="size-4" aria-hidden="true" />
              }
            >
              {t('Message customer')}
            </Button>
            <Button
              variant="secondary"
              disabled={!canContact}
              title={
                canContact
                  ? undefined
                  : t('Customer contact is not available for this delivery.')
              }
              onClick={() => {
                window.location.href = `tel:${contactNumber}`
              }}
              leftIcon={<Phone className="size-4" aria-hidden="true" />}
            >
              {t('Contact')}
            </Button>
            <Button
              variant="outline"
              fullWidth
              className="col-span-2"
              disabled={pendingAction !== null}
              onClick={() => setShowIssues((value) => !value)}
              leftIcon={<AlertTriangle className="size-4" aria-hidden="true" />}
            >
              {t('Cancel delivery')}
            </Button>
            {!canContact ? (
              <p className="col-span-2 rounded-xl bg-canvas px-3 py-2 text-center text-[10.5px] text-ink-muted">
                {t(
                  'Customer contact is not shared for this delivery. Use support if you need help.',
                )}
              </p>
            ) : null}
          </div>
        </div>

        {showIssues ? (
          <Card padding="md">
            <SectionHeading
              title={t('Why cancel this delivery?')}
              subtitle={t('This cancels the delivery and informs support.')}
            />
            <div className="mt-3 space-y-2">
              {issueReasons.map((reason) => (
                <OptionButton
                  key={reason}
                  tone="danger"
                  disabled={pendingAction !== null}
                  onClick={() => void handleCancel(reason)}
                >
                  {t(reason)}
                </OptionButton>
              ))}
            </div>
          </Card>
        ) : null}

        {chatOpen ? (
          <DeliveryChatDialog
            delivery={activeDelivery}
            messages={messages}
            isSending={isSending}
            error={messageError}
            isLive={isLiveSession}
            onSend={send}
            onClose={() => setChatOpen(false)}
          />
        ) : null}

        {upiOpen ? (
          <PayoutUpiDialog
            initialUpiId={payoutUpi}
            phone={session?.phone ?? ''}
            isSaving={payoutSaving}
            serverError={payoutError}
            onSave={savePayoutUpi}
            onClose={() => setUpiOpen(false)}
          />
        ) : null}
      </div>
    </div>
  )
}
