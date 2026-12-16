import { useState } from 'react';
import { Modal, Button } from '@/shared/components/common';
import { CLAIM_STATUS, validateRejectTransition } from '@/features/ipd/utils/claimStatusConstants';
import { formatCurrency } from '@/shared/utils/formatCurrency';

export default function ClaimStatusActionModal({ actionType, submitting, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const rejecting = actionType === 'reject';
  const label = rejecting ? 'Reject claim' : 'Reopen claim';
  const close = () => {
    if (!submitting) onClose();
  };

  const submit = (event) => {
    event.preventDefault();
    if (submitting) return;
    const validationError = rejecting ? validateRejectTransition(reason) : null;
    if (validationError) {
      setError(validationError);
      return;
    }
    onConfirm(rejecting
      ? { claimStatus: CLAIM_STATUS.REJECTED, rejectionReason: reason.trim() }
      : { reopenClaim: true });
  };

  return (
    <Modal
      isOpen
      title={label}
      onClose={close}
      footer={(
        <>
          <Button variant="secondary" onClick={close} disabled={submitting}>Cancel</Button>
          <Button
            type="submit"
            form="ipd-claim-status-action-form"
            variant={rejecting ? 'danger' : 'primary'}
            loading={submitting}
          >
            {label}
          </Button>
        </>
      )}
    >
      <form id="ipd-claim-status-action-form" onSubmit={submit}>
        <p>
          {rejecting
            ? `Insurance Covered will become ${formatCurrency(0)}. The patient payable amount may increase.`
            : 'Reopen this claim so staff can enter a new approved amount.'}
        </p>
        {rejecting && (
          <div className="ipd-billing-claim__rejection-reason">
            <label htmlFor="ipd-claim-rejection-reason">Rejection reason</label>
            <textarea
              id="ipd-claim-rejection-reason"
              className="ipd-input"
              rows={3}
              aria-required="true"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'ipd-claim-reject-error' : undefined}
              disabled={submitting}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setError('');
              }}
            />
            {error && <p id="ipd-claim-reject-error" className="ipd-form-error" role="alert">{error}</p>}
          </div>
        )}
      </form>
    </Modal>
  );
}
