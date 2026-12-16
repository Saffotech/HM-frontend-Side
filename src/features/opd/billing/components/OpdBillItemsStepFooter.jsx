import { ArrowRight } from 'lucide-react';
import { Button } from '@/shared/components/common';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';

export default function OpdBillItemsStepFooter({
  subtotal,
  tax,
  grandTotal,
  gstPercent,
  partial = false,
  previewLoading = false,
  previewError = false,
  onContinue,
  disabled,
}) {
  const gstLabel =
    gstPercent != null && Number.isFinite(Number(gstPercent))
      ? `Tax (${Number(gstPercent)}%)`
      : 'Tax (GST)';

  return (
    <div className="opd-bill-items-footer">
      <div className="opd-bill-items-footer__totals">
        {previewLoading ? (
          <p className="opd-bill-items-footer__provisional-note" role="status">
            Loading server preview totals…
          </p>
        ) : null}
        {previewError ? (
          <p className="opd-bill-items-footer__provisional-note" role="alert">
            Could not load server preview totals. Retry after selecting department and doctor.
          </p>
        ) : null}
        {partial ? (
          <p className="opd-bill-items-footer__provisional-note">
            Partial server preview — registration and consultation only. Extra services and
            discounts are calculated on the final invoice.
          </p>
        ) : (
          <p className="opd-bill-items-footer__provisional-note">
            Totals from server preview. Final invoice totals are confirmed when the bill is generated.
          </p>
        )}
        <div className="opd-bill-items-footer__row">
          <span>{partial ? 'Preview subtotal' : 'Subtotal'}</span>
          <span>{formatOpdBillCurrency(subtotal)}</span>
        </div>
        <div className="opd-bill-items-footer__row">
          <span>{partial ? `Preview ${gstLabel.toLowerCase()}` : gstLabel}</span>
          <span>{formatOpdBillCurrency(tax)}</span>
        </div>
        <div className="opd-bill-items-footer__row opd-bill-items-footer__row--total">
          <span>{partial ? 'Preview total' : 'Grand Total'}</span>
          <strong>{formatOpdBillCurrency(grandTotal)}</strong>
        </div>
      </div>
      <Button
        type="button"
        size="lg"
        className="opd-bill-items-footer__btn"
        onClick={onContinue}
        disabled={disabled}
      >
        Continue to Payment <ArrowRight size={18} />
      </Button>
    </div>
  );
}
