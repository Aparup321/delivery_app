import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Wallet, X } from 'lucide-react'
import { Button } from '../common/Button'
import { IconButton } from '../common/IconButton'
import { IconTile } from '../common/IconTile'
import { Input } from '../common/Input'
import { OtpInput } from '../common/OtpInput'
import { useLanguage } from '../../context/language'
import { useModalFocus } from '../../hooks/useModalFocus'
import { DEMO_OTP, OTP_LENGTH } from '../../mock/auth'
import { isValidUpiId } from '../../services/partnerProfile'

type PayoutUpiStep = 'edit' | 'verify'

export interface PayoutUpiDialogProps {
  initialUpiId: string
  /** Registered mobile number shown beside the demo OTP step. */
  phone: string
  isSaving: boolean
  serverError: string
  onSave: (upiId: string) => Promise<boolean>
  onClose: () => void
}

/**
 * Adds or changes the payout UPI after onboarding. Used from Profile and from
 * the delivery handover card when a legacy application has no UPI yet. Saving
 * requires the demo phone OTP; a production build must issue and verify that
 * challenge on the backend for the registered number.
 */
export function PayoutUpiDialog({
  initialUpiId,
  phone,
  isSaving,
  serverError,
  onSave,
  onClose,
}: PayoutUpiDialogProps) {
  const { t } = useLanguage()
  const dialogRef = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState<PayoutUpiStep>('edit')
  const [value, setValue] = useState(initialUpiId)
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const registeredPhone = phone
    ? `+91 ${phone.slice(0, 2)}••••${phone.slice(-4)}`
    : ''
  useModalFocus(dialogRef, onClose)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (step === 'edit') {
      if (!isValidUpiId(value)) {
        setError('Enter a valid UPI ID, for example name@bank.')
        return
      }

      setError('')
      setStep('verify')
      return
    }

    if (otp.length !== OTP_LENGTH) {
      setError('Enter the {length}-digit code to continue.')
      return
    }

    if (otp !== DEMO_OTP) {
      setError('That code is not correct. Check the digits and try again.')
      return
    }

    setError('')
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
        className="dialog-enter max-h-[92dvh] w-full max-w-[398px] overflow-y-auto overscroll-contain rounded-2xl bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-float"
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
          {step === 'edit' ? (
            <>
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
                {t('You can change it any time.')}{' '}
                {t(
                  'We will send a {length}-digit code to your registered mobile number.',
                  { length: OTP_LENGTH },
                )}
              </p>
            </>
          ) : (
            <>
              <p className="text-[12px] leading-relaxed text-ink-muted">
                {t(
                  'We will send a {length}-digit code to your registered mobile number.',
                  { length: OTP_LENGTH },
                )}
              </p>

              {registeredPhone ? (
                <p className="rounded-xl bg-brand-tint px-3 py-2.5 text-[12px] text-ink-muted">
                  {t('Mobile number')}:{' '}
                  <span className="font-semibold text-ink">
                    {registeredPhone}
                  </span>
                </p>
              ) : null}

              <OtpInput
                value={otp}
                onChange={(next) => {
                  setOtp(next)
                  setError('')
                }}
                length={OTP_LENGTH}
                autoFocus
                hasError={Boolean(error)}
                label={t('Verification code')}
              />

              <div className="rounded-xl bg-brand-tint px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-muted">
                {t('No SMS is sent in this prototype. Use the code {code}.', {
                  code: DEMO_OTP,
                })}
              </div>
            </>
          )}

          {step === 'verify' && error ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {t(error, { length: OTP_LENGTH })}
            </p>
          ) : null}

          {serverError ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {t(serverError)}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            {step === 'edit' ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={isSaving}
                >
                  {t('Cancel')}
                </Button>
                <Button type="submit">{t('Continue')}</Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setStep('edit')
                    setOtp('')
                    setError('')
                  }}
                  disabled={isSaving}
                >
                  {t('Back')}
                </Button>
                <Button type="submit" isLoading={isSaving}>
                  {t('Save UPI')}
                </Button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
