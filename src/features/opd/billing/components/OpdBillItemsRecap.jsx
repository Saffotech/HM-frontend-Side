import { ArrowLeft, ChevronDown, List } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/components/common';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';

export default function OpdBillItemsRecap({
  items,
  subtotal,
  tax,
  grandTotal,
  gstPercent,
  partial = false,
  onBack,
}) {
  const validItems = items.filter((row) => row.name && Number(row.unitPrice) > 0);
  const [viewAllOpen, setViewAllOpen] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!viewAllOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!cardRef.current?.contains(event.target)) setViewAllOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setViewAllOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [viewAllOpen]);

  const gstLabel =
    gstPercent != null && Number.isFinite(Number(gstPercent))
      ? `Tax (${Number(gstPercent)}%)`
      : 'Tax (GST)';

  const renderItemRows = (rows) => (
    rows.length ? rows.map((row, index) => (
      <tr key={row.id}>
        <td className="opd-bill-items-recap-table__index">{index + 1}</td>
        <td className="opd-bill-items-recap-table__item">
          <strong>{row.name}</strong>
          <span>Qty {Number(row.qty) || 1} × {formatOpdBillCurrency(Number(row.unitPrice))}</span>
        </td>
        <td>{Number(row.qty) || 1}</td>
        <td className="opd-bill-items-recap-table__amount">{formatOpdBillCurrency(Number(row.unitPrice))}</td>
        <td className="opd-bill-items-recap-table__amount">
          {/* Line totals are server-authoritative; compose has no preview line for extras. */}
          {formatOpdBillCurrency(row.amount)}
        </td>
      </tr>
    )) : (
      <tr>
        <td colSpan={5} className="opd-bill-items-recap-table__empty">No bill items</td>
      </tr>
    )
  );

  return (
    <section
      ref={cardRef}
      className={`opd-bill-payment-card opd-bill-items-card${viewAllOpen ? ' opd-bill-items-card--expanded' : ''}`}
    >
      <header className="opd-bill-payment-card__header opd-bill-payment-card__header--items">
        <List size={19} aria-hidden />
        <h2>Bill Items</h2>
        <button
          type="button"
          className="opd-bill-view-all"
          aria-expanded={viewAllOpen}
          aria-controls="opd-bill-items-view-all"
          onClick={() => setViewAllOpen((open) => !open)}
        >
          View All ({validItems.length})
          <ChevronDown size={15} className={viewAllOpen ? 'opd-bill-view-all__chevron--open' : ''} aria-hidden />
        </button>
      </header>

      {viewAllOpen ? (
        <div id="opd-bill-items-view-all" className="opd-bill-items-view-all" role="region" aria-label="All bill items">
          <div className="opd-bill-items-view-all__scroll">
            <table className="opd-bill-items-recap-table opd-bill-items-recap-table--all">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Item</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Unit Price</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>{renderItemRows(validItems)}</tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="opd-bill-payment-card__body opd-bill-items-card__body">
        {partial ? (
          <p className="opd-bill-items-card__provisional-note">
            Partial server preview — registration and consultation only. Extra services and
            discounts are calculated on the final invoice.
          </p>
        ) : (
          <p className="opd-bill-items-card__provisional-note">
            Totals from server preview.
          </p>
        )}
        <div className="opd-bill-payment-totals opd-bill-payment-totals--items">
          <div>
            <span>{partial ? 'Preview subtotal' : 'Subtotal'}</span>
            <strong>{formatOpdBillCurrency(subtotal)}</strong>
          </div>
          <div>
            <span>{partial ? `Preview ${gstLabel.toLowerCase()}` : gstLabel}</span>
            <strong>{formatOpdBillCurrency(tax)}</strong>
          </div>
          <div className="opd-bill-payment-totals__grand">
            <span>{partial ? 'Preview total' : 'Grand Total'}</span>
            <strong>{formatOpdBillCurrency(grandTotal)}</strong>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="opd-bill-back-to-items"
          onClick={onBack}
        >
          <ArrowLeft size={16} aria-hidden /> Back to Items
        </Button>
      </div>
    </section>
  );
}
