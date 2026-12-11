import { useState } from 'react'
import { Clock3, MapPin, Wallet } from 'lucide-react'
import { Badge } from '../common/Badge'
import { Button } from '../common/Button'
import { Card } from '../common/Card'
import { RejectOfferDialog } from './RejectOfferDialog'
import { useLanguage } from '../../context/language'
import { useNow } from '../../hooks/useNow'
import type { Delivery } from '../../types/delivery'
import { formatCountdown, formatCurrency } from '../../utils/format'

export interface BatchRequestCardProps {
  batchId: string
  deliveries: Delivery[]
  onAccept: () => void
  onReject: (reason: string) => void
  isAccepting?: boolean
  isRejecting?: boolean
  isBusy?: boolean
}

/** One offer card for an Admin-grouped run that must be accepted together. */
export function BatchRequestCard({
  batchId,
  deliveries,
  onAccept,
  onReject,
  isAccepting = false,
  isRejecting = false,
  isBusy = false,
}: BatchRequestCardProps) {
  const { t, locale } = useLanguage()
  const [showReject, setShowReject] = useState(false)
  const expiry = Math.min(
    ...deliveries.map((delivery) => {
      const at = delivery.expiresAt ? new Date(delivery.expiresAt).getTime() : NaN
      return Number.isFinite(at) ? at : Number.MAX_SAFE_INTEGER
    }),
  )
  const deadline = Number.isFinite(expiry) && expiry < Number.MAX_SAFE_INTEGER
    ? expiry
    : null
  const now = useNow(deadline === null ? 15_000 : 1_000)
  const secondsLeft =
    deadline === null
      ? null
      : Math.max(0, Math.round((deadline - now) / 1_000))
  const isFinished = secondsLeft !== null && secondsLeft <= 0
  const totalEarnings = deliveries.reduce(
    (total, delivery) => total + delivery.earnings,
    0,
  )
  const totalItems = deliveries.reduce(
    (total, delivery) => total + delivery.itemCount,
    0,
  )
  const busy = isAccepting || isRejecting || isBusy

  return (
    <>
      <Card padding="md">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="brand" size="sm">
                {t('Batch')}
              </Badge>
              <span className="text-[13px] font-bold text-ink">{batchId}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-ink-muted">
              {t('{count} orders', { count: deliveries.length })} ·{' '}
              {t('{count} items', { count: totalItems })}
            </p>
          </div>

          {secondsLeft !== null ? (
            <Badge tone={isFinished ? 'danger' : 'warning'} size="sm">
              <Clock3 className="size-3" aria-hidden="true" />
              {isFinished
                ? t('Expired')
                : formatCountdown(secondsLeft)}
            </Badge>
          ) : null}
        </div>

        <div className="mt-3 space-y-2">
          {deliveries.map((delivery, index) => (
            <div
              key={delivery.documentId ?? delivery.id}
              className="rounded-xl border border-line bg-canvas px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-[12.5px] font-semibold text-ink">
                  {delivery.batchSequence ?? index + 1}. {delivery.id}
                </p>
                <span className="shrink-0 text-[11.5px] font-semibold text-brand-deep">
                  {formatCurrency(delivery.earnings, locale)}
                </span>
              </div>
              <p className="mt-1 flex items-start gap-1.5 text-[11.5px] text-ink-muted">
                <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  {delivery.pickup.name} → {delivery.destination.name}
                </span>
              </p>
              <p className="mt-0.5 truncate pl-5 text-[10.5px] text-ink-soft">
                {delivery.pickup.address} → {delivery.destination.address}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-end gap-2 border-t border-line pt-3 text-[11.5px] font-medium text-ink-muted">
          <Wallet className="size-3.5" aria-hidden="true" />
          {formatCurrency(totalEarnings, locale)}
        </div>

        <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
          {t('Accepting applies to all {count} orders in this batch.', {
            count: deliveries.length,
          })}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            onClick={() => setShowReject(true)}
            disabled={busy || isFinished}
            isLoading={isRejecting}
          >
            {t('Reject')}
          </Button>
          <Button
            onClick={onAccept}
            disabled={busy || isFinished}
            isLoading={isAccepting}
          >
            {t('Accept')}
          </Button>
        </div>
      </Card>

      {showReject ? (
        <RejectOfferDialog
          isBusy={isRejecting}
          onCancel={() => setShowReject(false)}
          onConfirm={(reason) => {
            setShowReject(false)
            onReject(reason)
          }}
        />
      ) : null}
    </>
  )
}
