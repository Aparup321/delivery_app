import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Wallet, X } from 'lucide-react'
import { Button } from '../common/Button'
import { IconButton } from '../common/IconButton'
import { IconTile } from '../common/IconTile'
import { Input } from '../common/Input'
import { useLanguage } from '../../context/language'
import { useModalFocus } from '../../hooks/useModalFocus'
import { isValidUpiId } from '../../services/partnerProfile'

export interface PayoutUpiDialogProps {
  initialUpiId: string
  isSaving: boolean
  serverError: string
  onSave: (upiId: string) => Promise<boolean>
  onClose: () => void
}

/**
 * Adds or changes the payout UPI after onboarding. Used from Profile and from
 * the delivery handover card when a legacy application has no UPI yet.
 */
export function PayoutUpiDialog({
  initialUpiId,
  isSaving,
  serverError,
  onSave,
  onClose,
}: PayoutUpiDialogProps) {
  const { t } = useLanguage()
  const dialogRef = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState(initialUpiId)
  const [error, setError] = useState('')
  useModalFocus(dialogRef, onClose)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!isValidUpiId(value)) {
      setError('Enter a valid UPI ID, for example name@bank.')
      return
    }

    const saved = await onSave(value.trim())

    if (saved) {
      onClose()
    }
  }

  return createPortal(
    <div
      className="overlay-enter fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-3"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payout-upi-title"
        className="dialog-enter w-full max-w-[398px] rounded-2xl bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-float"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTile size="sm">
              <Wallet className="size-4" aria-hidden="true" />
            </IconTile>
            <h2
              id="payout-upi-title"
              className="text-[15px] font-bold tracking-tight text-ink"
            >
              {t('Payout UPI')}
            </h2>
          </div>
          <IconButton label={t('Close')} variant="ghost" onClick={onClose}>
            <X className="size-4" aria-hidden="true" />
          </IconButton>
        </div>

        <p className="mt-2 text-[11.5px] leading-relaxed text-ink-muted">
          {t('Earnings and withdrawals are sent to this UPI ID.')}
        </p>

        <form className="mt-3 space-y-3" onSubmit={(event) => void handleSubmit(event)}>
          <Input
            label={t('UPI ID')}
            required
            inputMode="email"
            autoComplete="off"
            placeholder={t('name@bank')}
            value={value}
            error={error ? t(error) : undefined}
            onChange={(event) => {
              setValue(event.target.value)
              setError('')
            }}
          />

          <p className="text-[11px] leading-relaxed text-ink-muted">
            {t('You can change it any time.')}
          </p>

          {serverError ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {t(serverError)}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={onClose} disabled={isSaving}>
              {t('Cancel')}
            </Button>
            <Button type="submit" isLoading={isSaving}>
              {t('Save UPI')}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
