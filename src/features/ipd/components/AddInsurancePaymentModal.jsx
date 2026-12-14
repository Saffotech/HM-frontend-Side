/**
 * Add Insurance Payment modal — collects payment details for the claim API.
 */

import { useEffect, useRef, useState } from 'react';
import { Modal, Button, DateInput } from '@/shared/components/common';
import { formatCurrency, currencyAmountLabel } from '@/shared/utils/formatCurrency';
import { validateInsurancePaymentAmount } from '@/features/ipd/utils/insurancePaymentValidation';

const PAYMENT_MODES = [
  'Bank Transfer',
  'NEFT',
  'RTGS',
  'Cheque',
  'Other',
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY = {
  amount: '',
  paymentDate: todayIso(),
  paymentMode: 'NEFT',
  reference: '',
  remarks: '',
};

export default function AddInsurancePaymentModal({
  open,
  onClose,
  outstanding = 0,
  approvedAmount = 0,
  receivedAmount = 0,
  submitting = false,
  onSave,
}) {
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState('');
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setValues({ ...EMPTY, paymentDate: todayIso() });
    setError('');
    submitLockRef.current = false;
  }, [open]);

  useEffect(() => {
    if (!submitting) submitLockRef.current = false;
  }, [submitting]);

  const set = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const handleClose = () => {
    if (submitting) return;
    setValues(EMPTY);
    setError('');
    onClose?.();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting || submitLockRef.current) return;
    const amountError = validateInsurancePaymentAmount(values.amount, outstanding);
    if (amountError) {
      setError(amountError);
      return;
    }
    if (!values.paymentDate) {
      setError('Payment date is required');
      return;
    }
    if (!values.paymentMode) {
      setError('Select a payment mode');
      return;
    }

    submitLockRef.current = true;
    try {
      await onSave?.({
        amount: Number(values.amount),
        paymentDate: values.paymentDate,
        paymentMode: values.paymentMode,
        reference: values.reference.trim(),
        remarks: values.remarks.trim(),
      });
    } catch (err) {
      submitLockRef.current = false;
      setError(err?.message || 'Insurance payment failed');
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={handleClose}
      title="Add Insurance Payment"
      size="md"
      panelClassName="ipd-ins-pay-modal"
      footer={
        <div className="ipd-xfer-modal__actions">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="ipd-ins-pay-form" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save Payment'}
          </Button>
        </div>
      }
    >
      <form
        id="ipd-ins-pay-form"
        className="ipd-modal-form"
        onSubmit={onSubmit}
      >
        <p className="ipd-page__subtitle" style={{ margin: '0 0 0.35rem' }}>
          Approved amount: {formatCurrency(approvedAmount, { empty: '—' })}
        </p>
        <p className="ipd-page__subtitle" style={{ margin: '0 0 0.35rem' }}>
          Received from insurer: {formatCurrency(receivedAmount, { empty: '—' })}
        </p>
        <p className="ipd-page__subtitle" style={{ margin: '0 0 0.85rem' }}>
          Insurance outstanding for this claim: {formatCurrency(outstanding, { empty: '—' })}
        </p>

        <div className="ipd-form-grid ipd-ins-pay-modal__grid">
          <div className="ipd-toolbar__field">
            <label className="ipd-toolbar__label" htmlFor="ipd-ins-pay-amount">
              {currencyAmountLabel('Amount')}
            </label>
            <input
              id="ipd-ins-pay-amount"
              className="ipd-input"
              value={values.amount}
              onChange={(e) => set('amount', e.target.value)}
              inputMode="decimal"
              placeholder="Enter amount"
              disabled={submitting}
            />
          </div>

          <div className="ipd-toolbar__field">
            <label className="ipd-toolbar__label" htmlFor="ipd-ins-pay-date">
              Payment Date
            </label>
            <DateInput
              id="ipd-ins-pay-date"
              className="ipd-date-input"
              value={values.paymentDate}
              onChange={(e) => set('paymentDate', e.target.value)}
              placeholder="DD/MM/YYYY"
              aria-label="Payment date"
              disabled={submitting}
            />
          </div>

          <div className="ipd-toolbar__field">
            <label className="ipd-toolbar__label" htmlFor="ipd-ins-pay-mode">
              Payment Mode
            </label>
            <select
              id="ipd-ins-pay-mode"
              className="ipd-select"
              value={values.paymentMode}
              onChange={(e) => set('paymentMode', e.target.value)}
              disabled={submitting}
            >
              {PAYMENT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>

          <div className="ipd-toolbar__field">
            <label className="ipd-toolbar__label" htmlFor="ipd-ins-pay-ref">
              Reference Number
            </label>
            <input
              id="ipd-ins-pay-ref"
              className="ipd-input"
              value={values.reference}
              onChange={(e) => set('reference', e.target.value)}
              placeholder="Optional"
              disabled={submitting}
            />
          </div>

          <div className="ipd-toolbar__field ipd-form-grid--full">
            <label className="ipd-toolbar__label" htmlFor="ipd-ins-pay-remarks">
              Remarks
            </label>
            <textarea
              id="ipd-ins-pay-remarks"
              className="ipd-textarea"
              rows={3}
              value={values.remarks}
              onChange={(e) => set('remarks', e.target.value)}
              placeholder="Optional notes"
              disabled={submitting}
            />
          </div>
        </div>

        {error ? (
          <p className="ipd-field-error" role="alert" style={{ marginTop: '0.65rem' }}>
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
