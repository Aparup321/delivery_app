import { useState } from 'react'
import {
  BadgeCheck,
  Bell,
  ChevronRight,
  ClipboardList,
  LifeBuoy,
  Moon,
  Package,
  Sun,
  UserRound,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Avatar } from '../../components/common/Avatar'
import { AnimatedNumber } from '../../components/common/AnimatedNumber'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { IconButton } from '../../components/common/IconButton'
import { IconTile } from '../../components/common/IconTile'
import { RejectOfferDialog } from '../../components/deliveries/RejectOfferDialog'
import { SectionHeading } from '../../components/common/SectionHeading'
import { Toggle } from '../../components/common/Toggle'
import { useApp } from '../../context/app-store'
import { useLanguage } from '../../context/language'
import { useTheme } from '../../context/useTheme'
import { applicationStatusMeta } from '../../utils/applicationStatus'
import {
  deliveryStatusLabels,
  groupDeliveryRequests,
} from '../../utils/delivery'
import { formatCurrency, formatDate } from '../../utils/format'
import { revealStyle } from '../../utils/reveal'

interface QuickAction {
  label: string
  to: string
  icon: LucideIcon
}

const quickActions: QuickAction[] = [
  { label: 'Find requests', to: '/deliveries', icon: Package },
  { label: 'My orders', to: '/history', icon: ClipboardList },
  { label: 'Earnings', to: '/earnings', icon: Wallet },
  { label: 'Support', to: '/support', icon: LifeBuoy },
  { label: 'Notifications', to: '/notifications', icon: Bell },
  { label: 'Profile', to: '/profile', icon: UserRound },
]

export function HomePage() {
  const navigate = useNavigate()
  const {
    isOnline,
    canGoOnline,
    setOnline,
    dashboardStats,
    requests,
    activeDeliveries,
    activeDelivery,
    acceptRequest,
    rejectRequest,
    deliveryActionPending,
    deliveryActionPendingId,
    deliveryActionError,
    deliveryRequestsLoading,
    unreadNotifications,
    onboarding,
  } = useApp()
  const { t, locale } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const [showReject, setShowReject] = useState(false)
  const { singles, batches } = groupDeliveryRequests(requests)
  const nextRequest = singles[0] ?? batches[0]?.deliveries[0]
  const nextBatch = nextRequest?.batchId
    ? batches.find((batch) => batch.batchId === nextRequest.batchId)
    : undefined
  const nextOfferId = nextBatch?.batchId ?? nextRequest?.id ?? ''
  const nextEarnings = nextBatch
    ? nextBatch.deliveries.reduce(
        (total, delivery) => total + delivery.earnings,
        0,
      )
    : (nextRequest?.earnings ?? 0)
  const displayName = onboarding.fullName.trim() || t('Partner')
  const firstName = displayName.split(' ')[0] ?? displayName
  const applicationStatus = applicationStatusMeta[onboarding.status]

  async function handleAccept(id: string) {
    const accepted = await acceptRequest(id)

    if (accepted) {
      const delivery = requests.find((item) => item.id === id)
      navigate(
        delivery
          ? `/deliveries/active/${encodeURIComponent(
              delivery.documentId ?? delivery.id,
            )}`
          : '/deliveries/active',
      )
    }
  }

  return (
    <div className="pb-6">
      <header className="bg-surface px-5 pb-3 pt-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/profile"
            aria-label={t('Open profile')}
            className="flex min-w-0 items-center gap-3 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <Avatar
              name={displayName}
              src={onboarding.profilePhoto || undefined}
              className="ring-2 ring-brand-soft"
            />
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-ink-muted">
                {t('Delivery partner')}
              </p>
              <h1 className="truncate text-[19px] font-semibold tracking-tight text-ink">
                {firstName}
              </h1>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="relative">
              <IconButton
                label={
                  unreadNotifications > 0
                    ? t('Notifications, {count} unread', {
                        count: unreadNotifications,
                      })
                    : t('Notifications')
                }
                variant="soft"
                onClick={() => navigate('/notifications')}
              >
                <Bell className="size-5" aria-hidden="true" />
              </IconButton>
              {unreadNotifications > 0 ? (
                <span
                  key={unreadNotifications}
                  className="badge-pop absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[11px] font-semibold text-on-danger"
                >
                  {unreadNotifications}
                </span>
              ) : null}
            </div>

            <IconButton
              label={
                theme === 'dark'
                  ? t('Switch to light mode')
                  : t('Switch to dark mode')
              }
              variant="soft"
              onClick={toggleTheme}
            >
              {theme === 'dark' ? (
                <Sun className="size-5" aria-hidden="true" />
              ) : (
                <Moon className="size-5" aria-hidden="true" />
              )}
            </IconButton>
          </div>
        </div>
      </header>

      <div className="space-y-4 px-4 pt-1">
        <Card padding="md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={
                  isOnline
                    ? 'status-pulse size-2.5 shrink-0 rounded-full bg-success ring-4 ring-success-soft'
                    : 'size-2.5 shrink-0 rounded-full bg-ink-soft ring-4 ring-canvas'
                }
              />
              <div>
                <p className="text-[13.5px] font-semibold text-ink">
                  {t(isOnline ? 'You are Online' : 'You are Offline')}
                </p>
                <p className="text-[11.5px] text-ink-muted">
                  {t(
                    !canGoOnline
                      ? onboarding.accountStatus === 'paused'
                        ? 'Account suspended'
                        : 'Approval required'
                      : isOnline
                        ? activeDelivery
                          ? 'On a delivery'
                          : 'Receiving delivery requests'
                        : 'Go online to receive requests',
                  )}
                </p>
              </div>
            </div>
            <Toggle
              checked={isOnline}
              onChange={setOnline}
              disabled={!canGoOnline}
              label={t('Availability')}
            />
          </div>
        </Card>

        {onboarding.accountStatus === 'paused' ? (
          <Card padding="md" className="border-danger/30 bg-danger-soft">
            <p className="text-[12.5px] font-semibold text-danger">
              {t('Account suspended')}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
              {onboarding.suspensionReason ||
                t(
                  'An administrator suspended this account. Contact support for help.',
                )}
            </p>
            <p className="mt-2 text-[11px] text-ink-soft">
              {t(
                'You cannot go online or receive requests while the account is suspended.',
              )}
            </p>
          </Card>
        ) : onboarding.status === 'rejected' ? (
          <Card padding="md" className="border-danger/30 bg-danger-soft">
            <p className="text-[12.5px] font-semibold text-danger">
              {t('Application rejected')}
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
              {onboarding.rejectionReason ||
                t(
                  'Your application was not approved. Review the reason and contact support.',
                )}
            </p>
            <Button
              className="mt-3"
              size="sm"
              variant="outline"
              onClick={() => navigate('/application-status')}
            >
              {t('View application status')}
            </Button>
          </Card>
        ) : null}

        {onboarding.status !== 'approved' ? (
          <Card padding="md">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <IconTile size="sm">
                  <BadgeCheck className="size-4" aria-hidden="true" />
                </IconTile>
                <p className="text-[13px] font-semibold text-ink">
                  {t(applicationStatus.headline)}
                </p>
              </div>
              <Badge tone={applicationStatus.tone} size="sm">
                {t(applicationStatus.label)}
              </Badge>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-ink-muted">
              {t(applicationStatus.description)}
            </p>
            {onboarding.submittedAt ? (
              <p className="mt-1 text-[11px] text-ink-soft">
                {t('Submitted')} {formatDate(onboarding.submittedAt, locale)}
              </p>
            ) : null}
            <Button
              className="-ml-2 mt-2"
              size="sm"
              variant="ghost"
              onClick={() =>
                navigate(
                  onboarding.status === 'draft'
                    ? '/onboarding'
                    : '/application-status',
                )
              }
              rightIcon={<ChevronRight className="size-4" aria-hidden="true" />}
            >
              {t(
                onboarding.status === 'draft'
                  ? 'Continue setup'
                  : 'Track status',
              )}
            </Button>
          </Card>
        ) : null}

        {activeDelivery ? (
          <Card padding="md">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11.5px] font-medium text-ink-muted">
                  {t('Active delivery')}
                </p>
                <p className="mt-0.5 text-[13.5px] font-semibold text-ink">
                  {activeDeliveries.length > 1
                    ? t('{count} orders', { count: activeDeliveries.length })
                    : activeDelivery.id}
                </p>
              </div>
              <Badge tone="brand" size="sm">
                {activeDelivery.batchId
                  ? t('Batch')
                  : t(deliveryStatusLabels[activeDelivery.status])}
              </Badge>
            </div>
            <p className="mt-1.5 text-[12px] text-ink-muted">
              {activeDelivery.batchId
                ? `${activeDelivery.batchId} · ${t('{count} orders', {
                    count: activeDeliveries.length,
                  })}`
                : `${activeDelivery.pickup.name} → ${activeDelivery.destination.name}`}
            </p>
            <Button
              className="mt-3"
              fullWidth
              variant="secondary"
              onClick={() => navigate('/deliveries/active')}
              rightIcon={<ChevronRight className="size-4" aria-hidden="true" />}
            >
              {t('Continue delivery')}
            </Button>
          </Card>
        ) : null}

        <div className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-card border border-line bg-surface shadow-card">
          <Link
            to="/deliveries"
            className="reveal-up px-3 py-3 transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            style={revealStyle(0)}
          >
            <p className="text-[11px] font-medium text-ink-muted">
              {t('Deliveries')}
            </p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums leading-none text-ink">
              <AnimatedNumber value={dashboardStats.deliveriesToday} />
            </p>
          </Link>
          <Link
            to="/earnings"
            className="reveal-up px-3 py-3 transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            style={revealStyle(1)}
          >
            <p className="text-[11px] font-medium text-ink-muted">
              {t('Earnings')}
            </p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums leading-none text-ink">
              <AnimatedNumber
                value={dashboardStats.earningsToday}
                format={(next) => formatCurrency(Math.round(next), locale)}
              />
            </p>
          </Link>
          <Link
            to="/profile"
            className="reveal-up px-3 py-3 transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            style={revealStyle(2)}
          >
            <p className="text-[11px] font-medium text-ink-muted">
              {t('Rating')}
            </p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums leading-none text-ink">
              {dashboardStats.rating === null ? (
                t('New')
              ) : (
                <AnimatedNumber
                  value={dashboardStats.rating}
                  format={(next) => next.toFixed(1)}
                />
              )}
            </p>
          </Link>
        </div>

        <section>
          <SectionHeading title={t('Quick actions')} />
          <div className="mt-2 grid grid-cols-2 gap-x-2">
            {quickActions.map(({ label, to, icon: Icon }, index) => (
              <Link
                key={label}
                to={to}
                className="reveal-up flex items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                style={revealStyle(index + 2)}
              >
                <IconTile size="sm">
                  <Icon
                    className="size-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </IconTile>
                <span className="text-[12.5px] font-medium leading-tight text-ink">
                  {t(label)}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <SectionHeading
            title={t('New requests')}
            subtitle={
              isOnline
                ? t('{count} waiting', { count: requests.length })
                : t('Offline')
            }
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/deliveries')}
              >
                {t('View all')}
              </Button>
            }
          />
          {isOnline && nextRequest && !activeDelivery ? (
            <Card padding="md" className="mt-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-ink">
                      {nextBatch?.batchId ?? nextRequest.id}
                    </span>
                    <Badge
                      tone={
                        nextRequest.category === 'Grocery' ? 'success' : 'warning'
                      }
                      size="sm"
                    >
                      {nextBatch
                        ? t('{count} orders', {
                            count: nextBatch.deliveries.length,
                          })
                        : t(nextRequest.category)}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-[12px] text-ink-muted">
                    {nextRequest.pickup.name} → {nextRequest.destination.name}
                  </p>
                </div>
                <p className="shrink-0 text-[13px] font-semibold tabular-nums text-brand-deep">
                  {formatCurrency(nextEarnings, locale)}
                </p>
              </div>

              <div className="mt-2 flex items-center gap-3 text-[11.5px] text-ink-muted">
                <span>
                  {t('{count} km', { count: nextRequest.distanceKm })}
                </span>
                <span>
                  {t('{count} min', { count: nextRequest.etaMinutes })}
                </span>
                <span>
                  {t('{count} items', { count: nextRequest.itemCount })}
                </span>
              </div>

              {deliveryActionError &&
              deliveryActionPendingId === nextOfferId ? (
                <p
                  role="alert"
                  className="mt-2 text-[11.5px] font-medium text-danger"
                >
                  {t(deliveryActionError)}
                </p>
              ) : null}

              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  disabled={deliveryActionPending !== null}
                  isLoading={
                    deliveryActionPending ===
                      (nextBatch ? 'reject-batch' : 'reject') &&
                    deliveryActionPendingId === nextOfferId
                  }
                  onClick={() => setShowReject(true)}
                >
                  {t('Reject')}
                </Button>
                <Button
                  disabled={deliveryActionPending !== null}
                  isLoading={
                    deliveryActionPending ===
                      (nextBatch ? 'accept-batch' : 'accept') &&
                    deliveryActionPendingId === nextOfferId
                  }
                  onClick={() => void handleAccept(nextRequest.id)}
                >
                  {t('Accept')}
                </Button>
              </div>
              {nextBatch ? (
                <p className="mt-2 text-[10.5px] leading-relaxed text-ink-soft">
                  {t(
                    'Accepting applies to all {count} orders in this batch.',
                    { count: nextBatch.deliveries.length },
                  )}
                </p>
              ) : null}
            </Card>
          ) : (
            <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
              {t(
                activeDelivery
                  ? 'Finish your active delivery before accepting another request.'
                  : isOnline
                    ? deliveryRequestsLoading
                      ? 'Checking for new requests…'
                      : 'No requests right now. Stay online to get the next job.'
                    : 'Turn on availability to start receiving nearby grocery and restaurant requests.',
              )}
            </p>
          )}
        </section>
      </div>

      {showReject && nextRequest ? (
        <RejectOfferDialog
          isBusy={
            deliveryActionPending ===
              (nextBatch ? 'reject-batch' : 'reject') &&
            deliveryActionPendingId === nextOfferId
          }
          onCancel={() => setShowReject(false)}
          onConfirm={(reason) => {
            setShowReject(false)
            void rejectRequest(nextRequest.id, reason)
          }}
        />
      ) : null}
    </div>
  )
}
