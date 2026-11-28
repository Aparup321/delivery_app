import { useState } from 'react'
import {
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  FileText,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Star,
  Truck,
  Wallet,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Avatar } from '../../components/common/Avatar'
import { Badge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { IconTile } from '../../components/common/IconTile'
import { Select } from '../../components/common/Select'
import { Toggle } from '../../components/common/Toggle'
import { PayoutUpiDialog } from '../../components/profile/PayoutUpiDialog'
import { ScreenHeader } from '../../components/layout/ScreenHeader'
import { mediaUploadsEnabled } from '../../config/media'
import { useApp } from '../../context/app-store'
import { useAuth } from '../../context/auth'
import { useLanguage } from '../../context/language'
import { usePayoutUpi } from '../../hooks/usePayoutUpi'
import { publishPartnerLocation } from '../../services/deliverySync'
import { languageOptions } from '../../i18n/translations'
import type { Language } from '../../i18n/translations'
import { applicationStatusMeta } from '../../utils/applicationStatus'

export function ProfilePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { session, signOut } = useAuth()
  const {
    onboarding,
    dashboardStats,
    requestAlertsEnabled,
    setRequestAlertsEnabled,
  } = useApp()
  const { language, setLanguage, t } = useLanguage()
  const { upiId, isSaving, error: upiError, save } = usePayoutUpi()
  const [upiOpen, setUpiOpen] = useState(false)

  const displayName = onboarding.fullName.trim() || t('Partner')
  const detailsSaved =
    (location.state as { detailsSaved?: boolean } | null)?.detailsSaved ===
    true
  const documents = [
    { label: 'Aadhaar card', fileName: onboarding.documents.aadhaar },
    { label: 'PAN card', fileName: onboarding.documents.pan },
    { label: 'Driving licence', fileName: onboarding.documents.licence },
    { label: 'Vehicle RC', fileName: onboarding.documents.registration },
    { label: 'Bank passbook', fileName: onboarding.documents.passbook },
  ]

  const applicationStatus = applicationStatusMeta[onboarding.status]
  const isSuspended = onboarding.accountStatus === 'paused'
  const vehicleLabel =
    onboarding.vehicle.type === 'foot'
      ? t('On foot')
      : t(
          `${onboarding.vehicle.type.charAt(0).toUpperCase()}${onboarding.vehicle.type.slice(1)}`,
        )

  async function handleSignOut() {
    // A page refresh must keep the online preference, but an explicit sign-out
    // should release presence for the dispatch console.
    if (session?.uid && !session.uid.startsWith('demo:')) {
      await publishPartnerLocation(session.uid, null, false, 'Offline').catch(
        () => {
          // Sign-out still proceeds when presence cannot be updated.
        },
      )
    }

    // Leave the protected route before the session clears. Otherwise the route
    // guard records /profile as the page to return to after the next sign-in.
    navigate('/login', { replace: true })
    await signOut()
  }

  return (
    <div className="pb-6">
      <ScreenHeader
        title={t('Profile')}
        subtitle={t('Partner account and settings')}
        showBack
        backTo="/"
        right={
          <Avatar
            name={displayName}
            src={onboarding.profilePhoto || undefined}
          />
        }
      />

      <div className="space-y-4 px-4 pt-5">
        {detailsSaved ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-2xl bg-success-soft px-3.5 py-2.5 text-[12px] font-medium text-success"
          >
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            {t('Your details were updated.')}
          </div>
        ) : null}

        <Card padding="lg">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[16px] font-semibold text-ink">{displayName}</p>
              <p className="mt-0.5 text-[11.5px] text-ink-muted">
                {onboarding.adminPartnerId
                  ? t('Partner ID · {id}', { id: onboarding.adminPartnerId })
                  : t('Delivery partner')}
              </p>
            </div>
            <Badge tone={isSuspended ? 'danger' : applicationStatus.tone} size="sm">
              {t(isSuspended ? 'Suspended' : applicationStatus.label)}
            </Badge>
          </div>

          <div className="mt-3 flex items-center gap-3 border-t border-line pt-3 text-[11.5px] text-ink-muted">
            {dashboardStats.rating !== null ? (
              <span className="flex items-center gap-1">
                <Star className="size-3.5 text-warning" aria-hidden="true" />
                {t('{rating} rating', { rating: dashboardStats.rating.toFixed(1) })}
              </span>
            ) : null}
            <span className="flex items-center gap-1">
              <Truck className="size-3.5" aria-hidden="true" />
              {vehicleLabel}
            </span>
          </div>
        </Card>

        <Card padding="md">
          <button
            type="button"
            onClick={() => navigate('/profile/edit')}
            className="flex w-full items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <IconTile size="sm">
              <Pencil className="size-4" aria-hidden="true" />
            </IconTile>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-semibold text-ink">
                {t('Edit details')}
              </span>
              <span className="mt-0.5 block text-[11.5px] text-ink-muted">
                {t('Update your email, address and vehicle')}
              </span>
            </span>
            <ChevronRight className="size-4 text-ink-soft" aria-hidden="true" />
          </button>
        </Card>

        <Card padding="md">
          <div className="flex items-center gap-3">
            <IconTile size="sm">
              <Wallet className="size-4" aria-hidden="true" />
            </IconTile>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold text-ink">
                {t('Payout UPI')}
              </p>
              <p className="mt-0.5 truncate text-[11.5px] text-ink-muted">
                {upiId || t('Not set')}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setUpiOpen(true)}
            >
              {upiId ? t('Change') : t('Add')}
            </Button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
            {t('Earnings, withdrawals and the payment QR use this UPI.')}
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[13px] font-semibold text-ink">
            {t('Contact')}
          </p>

          <ul className="mt-2 space-y-2.5 text-[12px]">
            <li className="flex items-center gap-2.5">
              <IconTile size="sm">
                <Phone className="size-4" aria-hidden="true" />
              </IconTile>
              <span className="text-ink">
                {session ? `+91 ${session.phone}` : t('Not available')}
              </span>
            </li>
            <li className="flex items-center gap-2.5">
              <IconTile size="sm">
                <Mail className="size-4" aria-hidden="true" />
              </IconTile>
              <span className="truncate text-ink">
                {onboarding.email || t('Not added')}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <IconTile size="sm">
                <MapPin className="size-4" aria-hidden="true" />
              </IconTile>
              <span className="text-ink">
                {onboarding.addressLine
                  ? `${onboarding.addressLine}, ${onboarding.city} ${onboarding.pincode}`
                  : `${onboarding.city} · ${t('address not added')}`}
              </span>
            </li>
          </ul>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <IconTile size="sm">
                <Truck className="size-4" aria-hidden="true" />
              </IconTile>
              <p className="text-[13px] font-semibold text-ink">
                {t('Vehicle')}
              </p>
            </div>
            <Badge tone="brand" size="sm">
              {vehicleLabel}
            </Badge>
          </div>
          <p className="mt-2 text-[12px] text-ink">
            {onboarding.vehicle.type === 'foot'
              ? t('Walking delivery')
              : `${onboarding.vehicle.model || t('Model not added')}${onboarding.vehicle.colour ? ` · ${onboarding.vehicle.colour}` : ''}`}
          </p>
          <p className="text-[11.5px] text-ink-muted">
            {onboarding.vehicle.type === 'foot'
              ? t('No vehicle, licence or registration needed')
              : onboarding.vehicle.type === 'bicycle'
                ? t('No licence or registration needed')
                : onboarding.vehicle.registrationNumber ||
                  t('Registration number not added')}
          </p>
          {onboarding.vehicle.type === 'bike' ||
          onboarding.vehicle.type === 'scooter' ? (
            <p className="text-[11.5px] text-ink-muted">
              {t('Licence number')}:{' '}
              {onboarding.documentNumbers.licence || t('Not added')}
            </p>
          ) : null}
        </Card>

        {mediaUploadsEnabled ? (
          <Card padding="md">
            <p className="text-[13px] font-semibold text-ink">
              {t('Documents')}
            </p>

            <ul className="mt-2 divide-y divide-line">
            {documents.map((document) => (
              <li
                key={document.label}
                className="flex items-center justify-between gap-3 py-2"
              >
                <span className="flex items-center gap-2 text-[12px] text-ink">
                  <IconTile size="sm" tone="neutral">
                    <FileText className="size-4" aria-hidden="true" />
                  </IconTile>
                  {t(document.label)}
                </span>
                <Badge
                  tone={document.fileName ? 'success' : 'neutral'}
                  size="sm"
                >
                  {t(document.fileName ? 'Uploaded' : 'Missing')}
                </Badge>
              </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <Card padding="md">
          <div className="flex items-center gap-2">
            <IconTile size="sm">
              <BadgeCheck className="size-4" aria-hidden="true" />
            </IconTile>
            <p className="text-[13px] font-semibold text-ink">
              {t('Application')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/application-status')}
            className="mt-2 flex w-full items-center justify-between gap-3 rounded-xl border border-line px-3 py-3 text-left transition-colors hover:border-brand/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <span className="min-w-0">
              <span className="block text-[12.5px] font-medium text-ink">
                {t('Application status')}
              </span>
              <span className="mt-0.5 block text-[11.5px] text-ink-muted">
                {t('Track verification progress')}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <Badge tone={applicationStatus.tone} size="sm">
                {t(applicationStatus.label)}
              </Badge>
              <ChevronRight
                className="size-4 text-ink-soft"
                aria-hidden="true"
              />
            </span>
          </button>
        </Card>

        <Card padding="md" className="space-y-3">
          <p className="text-[13px] font-semibold text-ink">
            {t('Preferences')}
          </p>

          <Select
            label={t('App language')}
            value={language}
            options={languageOptions}
            onChange={(event) =>
              setLanguage(event.target.value as Language)
            }
          />

          <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-tint px-3.5 py-3">
            <div>
              <p className="text-[12.5px] font-semibold text-ink">
                {t('Alert sound & vibration')}
              </p>
              <p className="text-[11px] text-ink-muted">
                {t('Play a sound and vibrate for new requests')}
              </p>
            </div>
            <Toggle
              checked={requestAlertsEnabled}
              onChange={setRequestAlertsEnabled}
              label={t('Alert sound & vibration')}
            />
          </div>
        </Card>

        <Card padding="md" className="space-y-2">
          <Button
            variant="outline"
            fullWidth
            onClick={() => navigate('/onboarding')}
            rightIcon={<ChevronRight className="size-4" aria-hidden="true" />}
          >
            {t(
              onboarding.status === 'draft'
                ? 'Continue partner setup'
                : 'View partner details',
            )}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => navigate('/support')}
          >
            {t('Help & support')}
          </Button>
          <Button
            variant="danger"
            fullWidth
            onClick={handleSignOut}
            leftIcon={<LogOut className="size-4" aria-hidden="true" />}
          >
            {t('Sign out')}
          </Button>
        </Card>

        {upiOpen ? (
          <PayoutUpiDialog
            initialUpiId={upiId}
            isSaving={isSaving}
            serverError={upiError}
            onSave={save}
            onClose={() => setUpiOpen(false)}
          />
        ) : null}

        <p className="px-1 text-center text-[11px] text-ink-soft">
          {t('Fafo Delivery Partner App · Prototype build')}
        </p>
      </div>
    </div>
  )
}
