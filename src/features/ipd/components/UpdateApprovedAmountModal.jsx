import { useEffect, useState } from 'react';
import { Modal, Button } from '@/shared/components/common';
import { validateUpdateApprovedAmount } from '@/features/ipd/utils/claimStatusConstants';
import { currencyAmountLabel } from '@/shared/utils/formatCurrency';

export default function UpdateApprovedAmountModal({
  open,
  claimedAmount,
  currentApprovedAmount,
  onClose,
  onConfirm,
}) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setAmount(currentApprovedAmount == null ? '' : String(currentApprovedAmount));
    setError('');
  }, [open, currentApprovedAmount]);

  const submit = (event) => {
    event.preventDefault();
    const validationError = amount.trim()
      ? validateUpdateApprovedAmount(claimedAmount, amount)
      : 'Enter a valid approved amount.';
    if (validationError) {
      setError(validationError);
      return;
    }
    onConfirm?.({ approvedAmount: Number(amount) });
    onClose?.();
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Update approved amount"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="ipd-update-approved-form">Save changes</Button>
        </>
      )}
    >
      <form id="ipd-update-approved-form" onSubmit={submit}>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-update-approved-amount">
            {currencyAmountLabel('Approved Claim Amount')}
          </label>
          <input
            id="ipd-update-approved-amount"
            className="ipd-input"
            inputMode="decimal"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError('');
            }}
          />
        </div>
        {error && <p className="ipd-form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
