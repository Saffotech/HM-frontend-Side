import { ArrowRight } from 'lucide-react';
import { Button } from '@/shared/components/common';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';

export default function OpdBillItemsStepFooter({
  subtotal,
  tax,
  grandTotal,
  gstPercent = 5,
  onContinue,
  disabled,
}) {
  return (
    <div className="opd-bill-items-footer">
      <div className="opd-bill-items-footer__totals">
        <div className="opd-bill-items-footer__row">
          <span>Subtotal</span>
          <span>{formatOpdBillCurrency(subtotal)}</span>
        </div>
        <div className="opd-bill-items-footer__row">
          <span>Tax ({Number.isFinite(Number(gstPercent)) ? Number(gstPercent) : 5}%)</span>
          <span>{formatOpdBillCurrency(tax)}</span>
        </div>
        <div className="opd-bill-items-footer__row opd-bill-items-footer__row--total">
          <span>Grand Total</span>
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
