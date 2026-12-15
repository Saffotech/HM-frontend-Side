/**
 * Hospital charge heads — shared by insurance cashless and self / pay-and-claim billing.
 */

import '../styles/hospitalCharges.css';
import { Fragment, memo, useRef, useState } from 'react';
import { BedDouble, ReceiptText, Trash2 } from 'lucide-react';
import { Button } from '@/shared/components/common';
import {
  calculateInsuranceChargeTotals,
  createCustomChargeHead,
  groupHospitalChargeBuckets,
  isDefaultChargeHead,
  isDiscountCharge,
  sortInsuranceChargeHeads,
} from '@/features/ipd/utils/insuranceChargeHeads';
import { toast } from '@/shared/utils/toast';
import { formatCurrency, formatMoneyDigits, currencyAmountLabel, getCurrencySymbol } from '@/shared/utils/formatCurrency';

function chargeBreakdown(head, dailyCharges) {
  const lines = dailyCharges.filter((line) => isDefaultChargeHead(head)
    ? line.charge_category === head.charge_category
    : line.head === head.label);
  const quantity = lines.reduce((sum, line) => sum + Number(line.quantity), 0);
  const amount = lines.reduce((sum, line) => sum + Number(line.amount), 0);
  if (!(quantity > 0) || Math.abs(amount - Number(head.amount)) > 0.005) return null;
  const rate = Number(lines[0].amount) / Number(lines[0].quantity);
  const uniform = lines.every((line) => Math.abs(Number(line.amount) - rate * Number(line.quantity)) < 0.005);
  return { quantity, rate: uniform ? rate : null };
}

function IpdHospitalChargesCard({
  dailyCharges = [],
  charges,
  onChargesChange,
  onSave,
  saving = false,
  hint = '',
  compactLayout = false,
  readOnly = false,
}) {
  const [focusHead, setFocusHead] = useState('room');
  const [newHeadLabel, setNewHeadLabel] = useState('');
  const [newHeadAmount, setNewHeadAmount] = useState('');
  const editStartRef = useRef('');
  const chargeScrollRef = useRef(null);

  const hospitalChargeBuckets = groupHospitalChargeBuckets(charges);
  const totals = calculateInsuranceChargeTotals(charges);

  const persistCharges = (next) => {
    onChargesChange(next);
    onSave?.(next);
  };

  const setAmount = (id, value) => {
    onChargesChange(
      charges.map((row) => (row.id === id ? { ...row, amount: value } : row)),
    );
  };

  const setLabel = (id, value) => {
    onChargesChange(
      charges.map((row) => (row.id === id ? { ...row, label: value } : row)),
    );
  };

  const commitAmount = (id, value) => {
    if (String(value) === editStartRef.current) return;
    persistCharges(
      charges.map((row) => (row.id === id ? { ...row, amount: value } : row)),
    );
  };

  const commitLabel = (id, value) => {
    if (String(value) === editStartRef.current) return;
    persistCharges(
      charges.map((row) => (row.id === id ? { ...row, label: value } : row)),
    );
  };

  const removeCharge = (id) => {
    persistCharges(charges.filter((row) => row.id !== id));
  };

  const addChargeHead = () => {
    const label = newHeadLabel.trim();
    if (!label) {
      toast.error('Enter a charge head name');
      return;
    }
    const amount = Number(newHeadAmount) || 0;
    persistCharges(
      sortInsuranceChargeHeads([
        ...charges,
        createCustomChargeHead(label, amount),
      ]),
    );
    setNewHeadLabel('');
    setNewHeadAmount('');
    window.setTimeout(() => {
      const list = chargeScrollRef.current;
      if (list) list.scrollTop = list.scrollHeight;
    }, 0);
  };

  return (
    <div className={compactLayout ? "ipd-card ipd-hospital-charges--compact" : "ipd-card"}>
      <div className="ipd-card__head">
        <h2 className="ipd-card__title">{compactLayout ? 'Hospital charges' : 'Hospital Charges'}</h2>
        {saving ? <span className="ipd-page__subtitle">Saving…</span> : null}
      </div>
      <div className="ipd-card__body ipd-ins-charge-card">
        {hint ? <p className="ipd-ins-charge-card__hint">{hint}</p> : null}

        <div className="ipd-ins-charge-bucket">
          <div className="ipd-ins-charge-scroll" ref={chargeScrollRef}>
          <table className="ipd-ins-charge-table">
            <colgroup>
              <col />
              <col className="ipd-ins-charge-table__col-amount" />
              <col className="ipd-ins-charge-table__col-action" />
            </colgroup>
            <thead>
              <tr>
                <th>Charge head</th>
                <th className="ipd-num">{currencyAmountLabel('Amount')}</th>
                <th className="ipd-ins-charge-table__action" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {hospitalChargeBuckets.map((bucket) => (
                <Fragment key={bucket.id}>
                  <tr className="ipd-ins-charge-table__section">
                    <th colSpan={compactLayout ? 5 : 3} scope="rowgroup">
                      {bucket.label}
                      {compactLayout && <><span>Rate</span><span>Qty</span><span>Total</span><span /></>}
                    </th>
                  </tr>
                  {bucket.rows.map((row) => {
                    const breakdown = compactLayout ? chargeBreakdown(row, dailyCharges) : null;
                    const medicineNames = compactLayout && row.charge_category === 'pharmacy'
                      ? [...new Set(dailyCharges
                        .filter((line) => line.charge_category === 'pharmacy')
                        .map((line) => line.item_name?.trim())
                        .filter(Boolean))]
                      : [];
                    const displayLabel = medicineNames.join(', ') || row.label;
                    return (
                    <tr
                      key={row.id}
                      className={`ipd-ins-charge-table__row${
                        focusHead === row.id ? ' ipd-ins-charge-table__row--focus' : ''
                      }${isDiscountCharge(row) ? ' ipd-ins-charge-table__row--discount' : ''}`}
                    >
                      <td data-label="Charge head">
                        {isDefaultChargeHead(row) ? (
                          <span className="ipd-ins-charge-table__label">
                            {compactLayout && (row.charge_category === 'room'
                              ? <BedDouble size={17} aria-hidden="true" />
                              : <ReceiptText size={17} aria-hidden="true" />)}
                            {displayLabel}
                          </span>
                        ) : readOnly ? (
                          <span className="ipd-ins-charge-table__label">{row.label}</span>
                        ) : (
                          <input
                            className="ipd-input ipd-ins-charge-table__name-input"
                            value={row.label}
                            disabled={saving}
                            onFocus={() => {
                              setFocusHead(row.id);
                              editStartRef.current = String(row.label ?? '');
                            }}
                            onChange={(e) => setLabel(row.id, e.target.value)}
                            onBlur={(e) => commitLabel(row.id, e.target.value)}
                            aria-label="Charge head name"
                          />
                        )}
                      </td>
                      {compactLayout && <>
                        <td className="ipd-charge-number" data-label="Rate">{formatCurrency(breakdown?.rate, { empty: '—' })}</td>
                        <td className="ipd-charge-number" data-label="Qty">
                          {breakdown ? `${breakdown.quantity}${row.charge_category === 'room' ? ' d' : ''}` : '—'}
                        </td>
                      </>}
                      <td className="ipd-num" data-label="Amount">
                        <div className={compactLayout ? 'ipd-charge-value' : undefined}>
                        {compactLayout && <span className="ipd-charge-value__symbol" aria-hidden="true">{getCurrencySymbol()}</span>}
                        {compactLayout && !readOnly && (
                          <span className="ipd-head-amount-display" aria-hidden="true">
                            {formatMoneyDigits(row.amount || 0, { minimumFractionDigits: 2 })}
                          </span>
                        )}
                        {readOnly ? (
                          compactLayout
                            ? formatMoneyDigits(row.amount, { minimumFractionDigits: 2 }) || '—'
                            : formatCurrency(row.amount, { empty: '—' })
                        ) : (
                          <input
                            className="ipd-input ipd-ins-charge-input ipd-ins-charge-table__amount-input"
                            value={row.amount}
                            disabled={saving}
                            onFocus={() => {
                              setFocusHead(row.id);
                              editStartRef.current = String(row.amount ?? '');
                            }}
                            onChange={(e) =>
                              setAmount(row.id, e.target.value.replace(/[^\d.]/g, ''))
                            }
                            onBlur={(e) =>
                              commitAmount(row.id, e.target.value.replace(/[^\d.]/g, ''))
                            }
                            inputMode="decimal"
                            aria-label={`Amount for ${displayLabel}`}
                          />
                        )}
                        </div>
                      </td>
                      <td className="ipd-ins-charge-table__action" data-label="Actions">
                        {!readOnly && !isDefaultChargeHead(row) ? (
                          <button
                            type="button"
                            className="ipd-text-link ipd-ins-charge-remove"
                            disabled={saving}
                            onClick={() => removeCharge(row.id)}
                            aria-label={`Remove ${row.label}`}
                          >
                            {compactLayout ? <Trash2 size={16} aria-hidden="true" /> : 'Remove'}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
          </div>
          <table className="ipd-ins-charge-table ipd-ins-charge-table--footer">
            <colgroup>
              <col />
              <col className="ipd-ins-charge-table__col-amount" />
              <col className="ipd-ins-charge-table__col-action" />
            </colgroup>
            <tbody>
              {!readOnly ? (
                <tr className="ipd-ins-charge-table__add-row">
                  <td colSpan={3}>
                    {compactLayout && <p className="ipd-add-head-label">Add a charge head</p>}
                    <div className="ipd-ins-charge-table__add">
                      <input
                        className="ipd-input ipd-ins-charge-table__name-input"
                        value={newHeadLabel}
                        onChange={(e) => setNewHeadLabel(e.target.value)}
                        placeholder={compactLayout ? 'e.g. Pharmacy, Lab tests' : 'New charge head'}
                        aria-label="New charge head"
                      />
                      <input
                        className="ipd-input ipd-ins-charge-input ipd-ins-charge-table__amount-input"
                        value={newHeadAmount}
                        onChange={(e) =>
                          setNewHeadAmount(e.target.value.replace(/[^\d.]/g, ''))
                        }
                        placeholder={compactLayout ? `${getCurrencySymbol()} 0` : '0'}
                        inputMode="decimal"
                        aria-label="New charge amount"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={addChargeHead}
                        disabled={saving}
                      >
                        + Add
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : null}
              <tr className="ipd-ins-charge-table__total-row">
                <th scope="row">Gross bill</th>
                <td className="ipd-num">
                  <strong>{formatCurrency(totals.displayGross, { empty: '—' })}</strong>
                </td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default memo(IpdHospitalChargesCard);
