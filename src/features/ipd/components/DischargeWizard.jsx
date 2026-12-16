/**
 * Multi-step discharge wizard — live preview, pay, and discharge APIs.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Button, ConfirmDialog, EmptyState, QueryFeedback } from '@/shared/components/common';
import { IPD_COLLECT_PAYMENT_MODES, ROUTES } from '@/shared/constants';
import { queryKeys } from '@/shared/api/queryKeys';
import { toast } from '@/shared/utils/toast';
import { getIpdPatientDetail } from '@/features/ipd/api/patients';
import { IPD_DISCHARGE_STEPS } from '@/features/ipd/utils/constants';
import { cn } from '@/features/ipd/utils/cn';
import ChargeTable from '@/features/ipd/components/ChargeTable';
import BillSummary from '@/features/ipd/components/BillSummary';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import IpdPermissionButton from '@/features/ipd/components/IpdPermissionButton';
import {
  useCompleteIpdDischargeMutation,
  useGenerateIpdBillMutation,
  useIpdAdmissionDetailQuery,
  useIpdBillPreviewQuery,
  usePayIpdBillMutation,
} from '@/features/ipd/hooks/useIpdQuery';
import { formatIpdDateTime } from '@/features/ipd/utils/ipdFormat';
import { resolveIpdBillPreviewPayment, findOpenUnpaidBill } from '@/features/ipd/utils/resolveIpdBillPreviewPayment';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { useQueryToken } from '@/shared/hooks/useQueryToken';
import { useIpdAdmissionInsuranceQuery } from '@/features/ipd/hooks/useIpdBillingQuery';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import {
  insuranceOutstandingFromClaim,
  patientOutstandingAmount,
  unbilledChargeAmount,
} from '@/features/ipd/utils/ipdDischargeFinancials';

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Claim-API patient_balance is remaining patient outstanding (insurance_split).
 * Prefer financial_summary.patient_outstanding when available at the call site.
 * History insurance DTO patient_balance is contribution — do not use that here.
 */
function insurancePatientSettlement(claim) {
  if (!claim || claim.patient_balance == null) return null;
  return {
    paid: roundMoney(claim.patient_paid_total ?? claim.patient_paid),
    balance: roundMoney(claim.patient_balance),
  };
}

export default function DischargeWizard({ admissionId }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const token = useQueryToken();
  const { canDischarge, canPayBill, canGenerateBill } = useIpdPermissionSet();
  const [stepIndex, setStepIndex] = useState(0);

const [payMode, setPayMode] = useState('Cash');
const [payAmount, setPayAmount] = useState('');
const [referenceNumber, setReferenceNumber] = useState('');
const [notes, setNotes] = useState('');
const [paymentReady, setPaymentReady] = useState(false);
const [paymentCollected, setPaymentCollected] = useState(false);
const [confirmOpen, setConfirmOpen] = useState(false);
const dischargeLockRef = useRef(false);

  const detailQuery = useIpdAdmissionDetailQuery(admissionId);
  const previewQuery = useIpdBillPreviewQuery(admissionId);
  const admissionInsuranceQuery = useIpdAdmissionInsuranceQuery(admissionId);
  const generateMutation = useGenerateIpdBillMutation();
  const payMutation = usePayIpdBillMutation();
  const dischargeMutation = useCompleteIpdDischargeMutation();

  const admission = detailQuery.data?.admission;
  const preview = previewQuery.data;
  const bills = useMemo(() => detailQuery.data?.bills ?? [], [detailQuery.data?.bills]);
  const paymentView = useMemo(
    () =>
      resolveIpdBillPreviewPayment({
        bills,
        preview,
      }),
    [bills, preview],
  );
  const openBill = paymentView.openBill;
  const insuranceSettlement = insurancePatientSettlement(admissionInsuranceQuery.data);
  const position = detailQuery.data?.financial_summary;
  const summaryPaid = position?.patient_paid ?? (insuranceSettlement ? insuranceSettlement.paid : paymentView.paid);
  const summaryBalance = Number(position?.patient_outstanding ?? insuranceSettlement?.balance ?? paymentView.balance);
  const exactAmount = Number(summaryBalance ?? 0);
  const patientDue = patientOutstandingAmount({
    insurancePatientBalance: insuranceSettlement ? insuranceSettlement.balance : null,
    billBalance: paymentView.balance,
    financialSummary: position,
  });
  const insuranceDue = insuranceOutstandingFromClaim(admissionInsuranceQuery.data);
  const unbilledAmount = Number(
    position?.total_unbilled ??
      unbilledChargeAmount(preview?.grand_total, bills, position) ??
      0,
  );
  const canCollectPayment = insuranceSettlement
    ? summaryBalance > 0.01
    : paymentView.canCollectPayment;
  const savingDischarge =
    dischargeMutation.isPending ||
    payMutation.isPending ||
    generateMutation.isPending;

  useEffect(() => {
    if (exactAmount == null || Number.isNaN(Number(exactAmount))) return;
    setPayAmount(String(Number(exactAmount)));
  }, [exactAmount, openBill?.id, stepIndex]);

  const step = IPD_DISCHARGE_STEPS[stepIndex];
  const goNext = () => setStepIndex((i) => Math.min(i + 1, IPD_DISCHARGE_STEPS.length - 1));
  const goBack = () => setStepIndex((i) => Math.max(i - 1, 0));

  const ensureBill = async (billList = bills) => {
    const existing = findOpenUnpaidBill(billList) ?? openBill;
    if (existing) return existing;

    if (!canGenerateBill) {
      throw new Error('No open bill and you cannot generate one');
    }
    if (!canCollectPayment || exactAmount <= 0.01) {
      throw new Error('No due balance to bill');
    }
    return generateMutation.mutateAsync({
      admission_id: Number(admissionId),
      pay_later: true,
    });
  };

  /** Payment step only locks details — no money is saved until Confirm discharge. */
  const onPaymentContinue = () => {
    const amount = Number(exactAmount ?? payAmount ?? 0);
    if (amount > 0.01 && !canPayBill) {
      toast.error('You do not have permission to collect payment');
      return;
    }
    if (!(amount >= 0) || Number.isNaN(amount)) {
      toast.error('Invalid payment amount');
      return;
    }
    if (
      amount > 0.01
      && (payMode === 'Card' || payMode === 'UPI')
      && !referenceNumber.trim()
    ) {
      toast.error(
        payMode === 'UPI'
          ? 'Enter the UPI reference (UTR) for this payment'
          : 'Enter the card reference (RRN or approval code) for this payment',
      );
      return;
    }
    setPaymentReady(true);
    goNext();
  };

  const onConfirmDischarge = async () => {
    if (dischargeLockRef.current || savingDischarge) return;
    if (!canDischarge) {
      toast.error('You do not have permission to complete discharge');
      return;
    }
    dischargeLockRef.current = true;
    try {
      const freshDetail = await queryClient.fetchQuery({
        queryKey: queryKeys.ipd.admission(admissionId),
        queryFn: () => getIpdPatientDetail(admissionId, token),
      });
      const freshBills = freshDetail?.bills ?? bills;
      const freshPaymentView = resolveIpdBillPreviewPayment({
        bills: freshBills,
        preview,
      });
      if (freshDetail?.financial_summary?.discharge_clearance_status === 'awaiting_approval') {
        toast.error('Reconcile pending insurance approval before discharge');
        return;
      }
      const amount = Number(
        freshDetail?.financial_summary?.patient_outstanding
          ?? (insuranceSettlement ? insuranceSettlement.balance : freshPaymentView.balance)
          ?? exactAmount
          ?? payAmount
          ?? 0,
      );
      const needsPayment = amount > 0.01;

      if (needsPayment) {
        if (!paymentReady) {
          toast.error('Complete the payment step before confirming discharge');
          dischargeLockRef.current = false;
          return;
        }
        const bill = await ensureBill(freshBills);
        const due = Number(bill.balance_due ?? amount);
        const collect = insuranceSettlement ? Math.min(due, amount) : due;
        if (collect > 0.01) {
          await payMutation.mutateAsync({
            billId: bill.id,
            payload: {
              amount: collect,
              payment_mode: payMode.toLowerCase(),
              ...(referenceNumber.trim()
                ? { transaction_reference: referenceNumber.trim() }
                : {}),
            },
          });
          setPaymentCollected(true);
        }
      }

      const result = await dischargeMutation.mutateAsync({
        admissionId,
        payload: {
          force: false,
          notes: notes.trim() || null,
        },
      });
      toast.success(result?.message || 'Patient discharged');
      setConfirmOpen(false);
      navigate(ROUTES.IPD_PATIENTS);
    } catch (err) {
      toast.error(err?.message || 'Discharge failed');
    } finally {
      dischargeLockRef.current = false;
    }
  };

  if (!admissionId) {
    return (
      <EmptyState
        title="Select an admission to discharge"
        description="Open Discharge from the IPD patient list with an admission ID."
      />
    );
  }

  if (detailQuery.isError) {
    return <QueryFeedback isError error={detailQuery.error} onRetry={detailQuery.refetch} />;
  }

  const stayFields = admission
    ? [
      { label: 'Patient', value: formatPersonName(admission.patient_name) || '—', tone: 'teal' },
      {
        label: 'Patient ID',
        value: admission.patient_uid || '—',
        tone: 'slate',
      },
      {
        label: 'Ward / Bed',
        value: `${admission.ward_name || '—'} / ${admission.bed_number || '—'}`,
        tone: 'green',
      },
      { label: 'Doctor', value: formatPersonName(admission.doctor_name) || '—', tone: 'violet' },
      {
        label: 'Admitted',
        value: formatIpdDateTime(admission.admitted_at),
        tone: 'blue',
      },
      {
        label: 'Length of stay',
        value:
          admission.length_of_stay_days != null
            ? `${admission.length_of_stay_days} day(s)`
            : '—',
        tone: 'amber',
      },
      {
        label: 'Diagnosis',
        value: admission.diagnosis || '—',
        tone: 'rose',
        wide: true,
      },
    ]
    : [];

  return (
    <div className="ipd-discharge-wizard">
      <nav className="ipd-dw-steps" aria-label="Discharge steps">
        {IPD_DISCHARGE_STEPS.map((s, index) => {
          const visited = index < stepIndex;
          const paymentSettled = exactAmount <= 0.01 || paymentCollected;
          const done =
            visited &&
            (s.id !== 'payment' || paymentSettled);
          const active = index === stepIndex;
          return (
            <div
              key={s.id}
              className={cn(
                'ipd-dw-step',
                active && 'ipd-dw-step--active',
                done && 'ipd-dw-step--done',
                visited && s.id === 'payment' && !paymentSettled && 'ipd-dw-step--pending-pay',
              )}
            >
              {index > 0 ? <span className="ipd-dw-step__rail" aria-hidden /> : null}
              <div className="ipd-dw-step__node">
                <span className="ipd-dw-step__num" aria-hidden>
                  {done ? '✓' : index + 1}
                </span>
                <span className="ipd-dw-step__label">{s.label}</span>
              </div>
            </div>
          );
        })}
      </nav>

      <section className="ipd-dw-panel">
        <header className="ipd-dw-panel__head">
          <div className="ipd-dw-panel__head-text">
            <p className="ipd-dw-panel__eyebrow">
              Step {stepIndex + 1} of {IPD_DISCHARGE_STEPS.length}
            </p>
            <h2 className="ipd-dw-panel__title">{step.label}</h2>
          </div>
          <div className="ipd-dw-patient-chip">
            <span className="ipd-dw-patient-chip__no">
              {admission?.admission_no || `Admission #${admissionId}`}
            </span>
            {formatPersonName(admission?.patient_name) ? (
              <span className="ipd-dw-patient-chip__name">{formatPersonName(admission.patient_name)}</span>
            ) : null}
          </div>
        </header>

        <div className="ipd-dw-panel__body">
          {detailQuery.isLoading || previewQuery.isLoading ? (
            <div className="ipd-dw-skeleton">
              <div className="ipd-skeleton" />
              <div className="ipd-skeleton" />
              <div className="ipd-skeleton" />
            </div>
          ) : null}

          {step.id === 'review_stay' && admission ? (
            <div className="ipd-dw-grid">
              {stayFields.map((field) => (
                <div
                  key={field.label}
                  className={cn(
                    'ipd-dw-field',
                    field.tone && `ipd-dw-field--${field.tone}`,
                    field.wide && 'ipd-dw-field--wide',
                  )}
                >
                  <dt>{field.label}</dt>
                  <dd>{field.value}</dd>
                </div>
              ))}
            </div>
          ) : null}

          {step.id === 'review_charges' ? (
            <div className="ipd-dw-charges">
              {patientDue > 0.01 ? (
                <p className="ipd-dw-pay__hint" role="status">
                  Patient outstanding: {formatCurrency(patientDue, { empty: '—' })}
                </p>
              ) : null}
              {insuranceDue > 0.01 ? (
                <p className="ipd-dw-pay__hint" role="status">
                  Insurance outstanding: {formatCurrency(insuranceDue, { empty: '—' })}. Insurer settlement can remain pending after discharge.
                </p>
              ) : null}
              {unbilledAmount > 0.01 ? (
                <p className="ipd-dw-pay__hint" role="status">
                  Unbilled services: {formatCurrency(unbilledAmount, { empty: '—' })} of current charges are not yet on a generated bill.
                </p>
              ) : null}
              <ChargeTable
                rows={preview?.items ?? []}
                compact
                emptyTitle="No charges yet"
                emptyDescription="Bed and visit charges will appear here."
              />
              <BillSummary
                subtotal={formatCurrency(preview?.subtotal, { empty: '—' })}
                tax={formatCurrency(preview?.gst_amount, { empty: '—' })}
                taxPercent={preview?.gst_percent}
                total={formatCurrency(preview?.grand_total, { empty: '—' })}
                paid={formatCurrency(summaryPaid, { empty: '—' })}
                balance={formatCurrency(summaryBalance, { empty: '—' })}
              />
            </div>
          ) : null}

          {step.id === 'payment' ? (
            <div className="ipd-dw-pay">
              <div className="ipd-dw-pay__summary">
                <span className="ipd-dw-pay__summary-label">Patient outstanding</span>
                <strong className="ipd-dw-pay__summary-value">
                  {formatCurrency(patientDue, { empty: '—' })}
                </strong>
                {insuranceDue > 0.01 ? (
                  <p className="ipd-dw-pay__hint">
                    Insurance outstanding: {formatCurrency(insuranceDue, { empty: '—' })}
                  </p>
                ) : null}
                <p className="ipd-dw-pay__hint">
                  Review the exact amount and payment mode. Money is saved only when you
                  confirm discharge on the next step.
                </p>
              </div>
              <div className="ipd-dw-pay__form">
                <div className="ipd-toolbar__field">
                  <label className="ipd-toolbar__label" htmlFor="ipd-dis-pay-mode">
                    Payment mode
                  </label>
                  <select
                    id="ipd-dis-pay-mode"
                    className="ipd-select"
                    value={payMode}
                    onChange={(e) => {
                      setPayMode(e.target.value);
                      setPaymentReady(false);
                    }}
                  >
                    {IPD_COLLECT_PAYMENT_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ipd-toolbar__field">
                  <label className="ipd-toolbar__label" htmlFor="ipd-dis-pay-amount">
                    Amount (exact)
                  </label>

                  {(payMode === 'Card' || payMode === 'UPI') && (
                    <>
                      <div className="ipd-toolbar__field">
                        <label
                          className="ipd-toolbar__label"
                          htmlFor="ipd-dis-reference-number"
                        >
                          Reference Number
                        </label>

                        <input
                          id="ipd-dis-reference-number"
                          className="ipd-input"
                          type="text"
                          value={referenceNumber}
                          onChange={(e) => {
                            setReferenceNumber(e.target.value);
                            setPaymentReady(false);
                          }}
                          placeholder="Enter reference number"
                        />
                      </div>
                    </>
                  )}





                  <input
                    id="ipd-dis-pay-amount"
                    className="ipd-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      exactAmount != null && !Number.isNaN(Number(exactAmount))
                        ? String(Number(exactAmount))
                        : payAmount
                    }
                    readOnly
                    aria-readonly="true"
                  />
                </div>
              </div>
              <div className="ipd-dw-pay__actions">
                <IpdPermissionButton
                  allowed={canPayBill || !(Number(exactAmount) > 0.01)}
                  type="button"
                  className="btn btn--primary"
                  onClick={onPaymentContinue}
                >
                  Continue
                </IpdPermissionButton>
              </div>
            </div>
          ) : null}

          {step.id === 'confirmation' ? (
            <div className="ipd-dw-confirm">
              <div className="ipd-dw-confirm__banner">
                <h3 className="ipd-dw-confirm__title">Ready to confirm discharge</h3>
                <p className="ipd-dw-confirm__text">
                  This will record payment
                  {Number(exactAmount) > 0.01 ? (
                    <>
                      {' '}
                      of <strong>{formatCurrency(exactAmount, { empty: '—' })}</strong> via{' '}
                      <strong>{payMode}</strong>,{' '}
                    </>
                  ) : (
                    ' '
                  )}
                  free the bed, and close the admission for{' '}
                  <strong>{formatPersonName(admission?.patient_name) || 'this patient'}</strong>.
                </p>
              </div>
              <div className="ipd-toolbar__field">
                <label className="ipd-toolbar__label" htmlFor="ipd-dis-notes">
                  Discharge notes
                </label>
                <textarea
                  id="ipd-dis-notes"
                  className="ipd-textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional discharge notes"
                  rows={4}
                />
              </div>
            </div>
          ) : null}
        </div>

        <footer className="ipd-dw-panel__footer">
          <Button
            type="button"
            variant="secondary"
            onClick={goBack}
            disabled={stepIndex === 0 || savingDischarge}
          >
            Back
          </Button>
          {stepIndex < IPD_DISCHARGE_STEPS.length - 1 && step.id !== 'payment' ? (
            <Button type="button" onClick={goNext} disabled={savingDischarge}>
              Continue
            </Button>
          ) : null}
          {step.id === 'confirmation' ? (
            <IpdPermissionButton
              allowed={canDischarge}
              deniedMessage="You do not have permission to complete discharge"
              type="button"
              className="btn btn--primary"
              disabled={savingDischarge}
              onClick={() => setConfirmOpen(true)}
            >
              {savingDischarge ? 'Saving…' : 'Confirm discharge'}
            </IpdPermissionButton>
          ) : null}
        </footer>
      </section>
      <ConfirmDialog
        isOpen={confirmOpen}
        title="Confirm discharge"
        message={`Discharge ${formatPersonName(admission?.patient_name) || 'this patient'} now? This closes the admission and frees the bed.`}
        confirmLabel="Discharge"
        onCancel={() => {
          if (!savingDischarge) setConfirmOpen(false);
        }}
        onConfirm={onConfirmDischarge}
      />
    </div>
  );
}
