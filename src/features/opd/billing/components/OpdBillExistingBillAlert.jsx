import { AlertTriangle } from 'lucide-react';
import { MoneyAmount } from '@/shared/components/common';
import { formatCurrency } from '@/shared/utils/formatCurrency';

/**
 * Informational existing-bill notice. Does not unlock bill generation.
 */
export default function OpdBillExistingBillAlert({
  billingContext,
  duplicateBills = [],
}) {
  const primary =
    duplicateBills[0] ??
    billingContext?.primaryOpen ??
    billingContext?.todayBills?.[0] ??
    null;

  const show =
    Boolean(primary) ||
    billingContext?.openTodayCount > 0 ||
    billingContext?.appointmentHasBill;

  if (!show) return null;

  const billLabel = primary?.billNumber || primary?.id;

  return (
    <div className="opd-alert opd-alert--warn" role="status">
      <div className="opd-alert__body">
        <p className="opd-alert__title">
          <AlertTriangle size={16} aria-hidden className="opd-alert__title-icon" />
          {billingContext?.appointmentHasBill && billLabel
            ? `Bill #${billLabel} already exists for this appointment`
            : billLabel
              ? `Patient already has Bill #${billLabel}`
              : 'Patient already has a bill for today'}
        </p>
      </div>
    </div>
  );
}

export function OpdBillOutstandingBanner({ outstanding, onNavigate }) {
  if (!(Number(outstanding) > 0.01)) return null;
  return (
    <button
      type="button"
      className="opd-outstanding-banner"
      onClick={onNavigate}
      aria-label={`Outstanding balance ${formatCurrency(outstanding)}. Open billing.`}
    >
      <span className="opd-outstanding-banner__label">Outstanding Balance</span>
      <span className="opd-outstanding-banner__amount">
        <MoneyAmount amount={outstanding} strong />
      </span>
    </button>
  );
}
