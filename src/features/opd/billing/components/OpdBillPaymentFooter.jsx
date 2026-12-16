import { CreditCard, FileCheck2 } from 'lucide-react';
import { Label, Input, Button } from '@/shared/components/common';
import { PAYMENT_MODES } from '@/shared/constants';
import { requiresTransactionReference } from '@/shared/utils/validators';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';

export default function OpdBillPaymentFooter({
  mode,
  setMode,
  setPaymentRef,
  payLater,
  setPayLater,
  amountReceived,
  setAmountReceived,
  paymentRef,
  fieldErrors,
  grandTotal,
  paymentCapAvailable = false,
  partialPreview = false,
  createBillPending,
  patientId,
  serviceReady,
  selectedPatient,
  patientApptsFetched,
  billGenerationBlocked,
  enabledPaymentModes,
}) {
  const visibleModes = enabledPaymentModes && enabledPaymentModes.length
    ? enabledPaymentModes
    : PAYMENT_MODES;
  return (
    <div className="opd-bill-payment-side">
      <section className="opd-bill-payment-card opd-bill-payment-details-card">
        <header className="opd-bill-payment-card__header opd-bill-payment-card__header--payment">
          <CreditCard size={19} aria-hidden />
          <h2>Payment Details</h2>
        </header>
        <div className="opd-bill-payment-card__body opd-bill-payment-details-card__body">
          <div className="opd-bill-payment-mode">
            <Label>Payment Mode</Label>
            <div className="mode-buttons">
              {visibleModes.map((paymentMode) => (
                <button
                  key={paymentMode}
                  type="button"
                  className={`mode-btn${mode === paymentMode ? ' mode-btn--active' : ''}`}
                  aria-pressed={mode === paymentMode}
                  onClick={() => {
                    setMode(paymentMode);
                    if (!requiresTransactionReference(paymentMode)) setPaymentRef('');
                  }}
                >
                  {paymentMode}
                </button>
              ))}
            </div>
          </div>

          <label className="opd-pay-later">
            <input
              type="checkbox"
              checked={payLater}
              onChange={(event) => setPayLater(event.target.checked)}
            />
            Pay later (no payment now)
          </label>

          {!payLater ? (
            <>
              <Input
                label="Amount Received (₹)"
                type="number"
                min={0}
                max={paymentCapAvailable ? grandTotal : undefined}
                step="0.01"
                value={amountReceived}
                onChange={(event) => setAmountReceived(event.target.value)}
                placeholder={
                  paymentCapAvailable
                    ? `Max ${formatOpdBillCurrency(grandTotal)}`
                    : 'Enter amount received'
                }
              />
              {partialPreview ? (
                <p className="opd-bill-payment-balance-note">
                  Preview total excludes extra services. The server confirms the final bill
                  amount when generating.
                </p>
              ) : null}
              {requiresTransactionReference(mode) ? (
                <Input
                  label="Transaction / Reference No"
                  value={paymentRef}
                  onChange={(event) => setPaymentRef(event.target.value)}
                  error={fieldErrors.paymentRef}
                  placeholder="e.g. UPI ref or card auth code"
                />
              ) : null}
              <div className="opd-bill-payment-balance">
                <span>Balance after save</span>
                <strong>—</strong>
              </div>
            </>
          ) : null}
        </div>
      </section>

      <Button
        type="submit"
        size="lg"
        className="opd-bill-generate-submit"
        disabled={
          createBillPending ||
          !patientId ||
          !serviceReady ||
          (Boolean(selectedPatient) && !patientApptsFetched) ||
          billGenerationBlocked
        }
      >
        <FileCheck2 size={18} aria-hidden />
        {createBillPending ? 'Saving...' : 'Generate & Save Bill'}
      </Button>
    </div>
  );
}
