import { useCallback } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, Input } from '@/shared/components/common';
import OpdBillServiceDescriptionInput from './OpdBillServiceDescriptionInput';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';

export default function OpdBillItemsTable({
  items,
  itemsScrollRef,
  services = [],
  servicesLoading = false,
  servicesError = false,
  focusRowId,
  onFocusHandled,
  onUpdateItem,
  onSelectService,
  onRemoveItem,
  allowManualPriceEntry = true,
  needsPriceReason = () => false,
}) {
  const handleDescriptionFocused = useCallback(() => {
    if (focusRowId) onFocusHandled?.(focusRowId);
  }, [focusRowId, onFocusHandled]);

  return (
    <div className="items-table-wrap">
      <div className="items-table-wrap__scroll" ref={itemsScrollRef}>
        <table className="data-table data-table--stack opd-bill-items-table">
          <colgroup>
            <col className="opd-bill-items-table__description" />
            <col className="opd-bill-items-table__qty" />
            <col className="opd-bill-items-table__price" />
            <col className="opd-bill-items-table__subtotal" />
            <col className="opd-bill-items-table__remove" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col">Qty</th>
              <th scope="col">Unit Price</th>
              <th scope="col">Amount</th>
              <th scope="col" className="opd-bill-items-table__action-heading">Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const showReason = allowManualPriceEntry && needsPriceReason(item);
              return (
                <tr key={item.id}>
                  <td data-label="Description">
                    <OpdBillServiceDescriptionInput
                      value={item.name}
                      services={services}
                      servicesLoading={servicesLoading}
                      servicesError={servicesError}
                      autoFocus={item.id === focusRowId}
                      onChange={(value) => onUpdateItem(item.id, 'name', value)}
                      onSelectService={(service) => onSelectService(item.id, service)}
                      onAutoFocusHandled={handleDescriptionFocused}
                    />
                    {showReason ? (
                      <Input
                        className="opd-bill-items-table__reason-input"
                        label="Price reason"
                        value={item.priceReason ?? ''}
                        onChange={(e) => onUpdateItem(item.id, 'priceReason', e.target.value)}
                        placeholder="Why is this price different?"
                        required
                      />
                    ) : null}
                  </td>
                  <td data-label="Qty">
                    <Input
                      className="opd-bill-items-table__qty-input"
                      type="number"
                      min={1}
                      step={1}
                      value={item.qty}
                      onChange={(e) => onUpdateItem(item.id, 'qty', Number(e.target.value))}
                    />
                  </td>
                  <td data-label="Unit Price">
                    <div className="opd-bill-items-table__price-input">
                      <span aria-hidden="true">₹</span>
                      <Input
                        className="opd-bill-items-table__price-field"
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) =>
                          onUpdateItem(item.id, 'unitPrice', Number(e.target.value))
                        }
                        disabled={!allowManualPriceEntry}
                        readOnly={!allowManualPriceEntry}
                      />
                    </div>
                  </td>
                  <td className="col-money" data-label="Amount">
                    <div className="opd-bill-items-table__subtotal-value">
                      {/* Compose never multiplies qty × price; server invoice supplies amounts. */}
                      <strong>{formatOpdBillCurrency(item.amount)}</strong>
                    </div>
                  </td>
                  <td data-label="Action">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRemoveItem(item.id)}
                      disabled={items.length === 1}
                      aria-label={`Remove ${item.name || 'blank'} service row`}
                      className="opd-bill-items-table__delete"
                    >
                      <Trash2 size={16} aria-hidden />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

    </div>
  );
}
