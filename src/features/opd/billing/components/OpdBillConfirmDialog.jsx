import { Modal, Button } from '@/shared/components/common';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';
import { formatPersonName } from '@/shared/utils/formatPersonName';

/**
 * Confirm Generate Bill — does not change submission payload or API logic.
 */
export default function OpdBillConfirmDialog({
  open,
  onClose,
  onConfirm,
  confirming,
  billGenerationBlocked = false,
  summary,
}) {
  if (!summary) return null;

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Confirm Generate Bill"
      size="md"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={confirming}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={confirming || billGenerationBlocked}
          >
            {confirming ? 'Saving...' : 'Confirm'}
          </Button>
        </>
      }
    >
      <dl className="opd-bill-confirm">
        {formatPersonName(summary.patientName) ? (
          <div className="opd-bill-confirm__row">
            <dt>Patient</dt>
            <dd>{formatPersonName(summary.patientName)}</dd>
          </div>
        ) : null}
        {summary.uhid ? (
          <div className="opd-bill-confirm__row">
            <dt>Patient ID</dt>
            <dd>{summary.uhid}</dd>
          </div>
        ) : null}
        {formatPersonName(summary.doctorName) ? (
          <div className="opd-bill-confirm__row">
            <dt>Doctor</dt>
            <dd>{formatPersonName(summary.doctorName)}</dd>
          </div>
        ) : null}
        {summary.deptName ? (
          <div className="opd-bill-confirm__row">
            <dt>Department</dt>
            <dd>{summary.deptName}</dd>
          </div>
        ) : null}
        {summary.appointmentLabel ? (
          <div className="opd-bill-confirm__row">
            <dt>Appointment</dt>
            <dd>{summary.appointmentLabel}</dd>
          </div>
        ) : null}
        <div className="opd-bill-confirm__row">
          <dt>Bill amount</dt>
          <dd>
            <strong>{formatOpdBillCurrency(summary.grandTotal)}</strong>
          </dd>
        </div>
        {Number(summary.outstanding) > 0.01 ? (
          <div className="opd-bill-confirm__row">
            <dt>Outstanding</dt>
            <dd>{formatOpdBillCurrency(summary.outstanding)}</dd>
          </div>
        ) : null}
        {summary.todayBillCount > 0 ? (
          <div className="opd-bill-confirm__row">
            <dt>Today&apos;s existing bills</dt>
            <dd>{summary.todayBillCount}</dd>
          </div>
        ) : null}
      </dl>
    </Modal>
  );
}
