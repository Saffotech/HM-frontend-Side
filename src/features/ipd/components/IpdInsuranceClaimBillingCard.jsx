/**
 * Insurance claim + patient pay panel — isolated state so typing patient pay
 * does not re-render hospital charges / daily charges on the billing page.
 */

import { memo, useEffect, useRef, useState } from 'react';
import { Badge, Button } from '@/shared/components/common';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { resolveAdmissionIdFromBillingContext } from '@/features/ipd/billing/ipdBillingMapper';
import {
  useAddIpdInsurancePaymentMutation,
  useSaveIpdInsuranceClaimMutation,
} from '@/features/ipd/hooks/useIpdBillingQuery';
import { useIpdBillPreviewQuery } from '@/features/ipd/hooks/useIpdQuery';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import { toast } from '@/shared/utils/toast';
import { resolveIpdDisplayTotals } from '@/features/ipd/utils/ipdBillTotals';
import { mapInsuranceClaim } from '@/features/ipd/utils/mapInsuranceApi';
import { CLAIM_STATUS, getClaimStatusLabel, normalizeClaimStatus, validateUpdateApprovedAmount } from '@/features/ipd/utils/claimStatusConstants';
import {
  confirmedInsuranceCover,
  insuranceOutstandingAmount,
  insuranceReceivedAmount,
} from '@/features/ipd/utils/insurancePaymentValidation';
import ClaimStatusActionModal from '@/features/ipd/components/ClaimStatusActionModal';
import AddInsurancePaymentModal from '@/features/ipd/components/AddInsurancePaymentModal';

function Fact({ label, value }) {
  return (
    <div className="ipd-claim-kv">
      <dt>{label}</dt>
      <dd>{value ?? '—'}</dd>
    </div>
  );
}

function money(n) {
  return moneyOrDash(n);
}

const PATIENT_PAY_MODES = ['Cash', 'Card', 'UPI'];

function numOrNull(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Display money: legitimate zero stays 0; missing stays —. */
function moneyOrDash(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  return formatCurrency(n, { empty: '—' });
}

/** Hospital GST rate from preview. Null when unavailable. */
function automaticGstPercent(previewPercent) {
  const n = Number(previewPercent);
  if (Number.isFinite(n) && n >= 0 && n <= 100) return n;
  return null;
}

function gstPercentLabel(gstPercent) {
  if (gstPercent == null) return 'GST';
  const n = Number(gstPercent) || 0;
  const shown = Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
  return `GST (${shown}%)`;
}

/** Authoritative patient outstanding for payment cap — never invent. */
function patientOutstandingCap(claim) {
  return numOrNull(claim?.patient_balance ?? claim?.patientBalance);
}

function IpdInsuranceClaimBillingCard({
  children,
  claim,
  savedClaim,
  actualBill,
  patientId,
  insuranceAdmit,
  onClaimSaved,
  readOnly = false,
}) {
  const saveClaimMutation = useSaveIpdInsuranceClaimMutation();
  const addInsurancePaymentMutation = useAddIpdInsurancePaymentMutation();
  const { canAdmit, canPayBill } = useIpdPermissionSet();
  const activeSavedClaim = savedClaim ?? claim;
  const claimStatus = normalizeClaimStatus(activeSavedClaim?.claim_status ?? activeSavedClaim?.claimStatus);
  const claimStatusLabel = getClaimStatusLabel(claimStatus);

  const [claimedInput, setClaimedInput] = useState(
    () =>
      claim?.claimed != null && claim.claimed !== '' ? String(claim.claimed) : '',
  );
  const [estimateInput, setEstimateInput] = useState(
    () =>
      claim?.estimateAmount != null && claim.estimateAmount !== ''
        ? String(claim.estimateAmount)
        : '',
  );
  const [approvedInput, setApprovedInput] = useState(() => {
    const approved = claim?.approved ?? claim?.approvedAmount;
    return approved != null && approved !== '' ? String(approved) : '';
  });
  const [patientPayInput, setPatientPayInput] = useState('');
  const [patientPayMode, setPatientPayMode] = useState('Cash');
  const [patientPayReference, setPatientPayReference] = useState('');
  const [claimEditing, setClaimEditing] = useState(false);
  const [claimAction, setClaimAction] = useState(null);
  const [insPayOpen, setInsPayOpen] = useState(false);
  const admissionId = resolveAdmissionIdFromBillingContext({
    claim,
    insuranceAdmit,
  });
  const previewQuery = useIpdBillPreviewQuery(admissionId);
  const gstPercent = automaticGstPercent(previewQuery.data?.gst_percent);
  const displayTotals = resolveIpdDisplayTotals(actualBill, previewQuery.data);
  const claimRef = useRef(claim);
  claimRef.current = claim;

  useEffect(() => {
    const current = claimRef.current;
    if (!current) return;
    setClaimedInput(
      current.claimed != null && current.claimed !== '' ? String(current.claimed) : '',
    );
    setEstimateInput(
      current.estimateAmount != null && current.estimateAmount !== ''
        ? String(current.estimateAmount)
        : '',
    );
    const approved = current.approved ?? current.approvedAmount;
    setApprovedInput(approved != null && approved !== '' ? String(approved) : '');
    setClaimEditing(false);
  }, [claim?.id]);

  const resetClaimEditFields = (current = activeSavedClaim ?? claimRef.current) => {
    setClaimedInput(
      current?.claimed != null && current.claimed !== '' ? String(current.claimed) : '',
    );
    setEstimateInput(
      current?.estimateAmount != null && current.estimateAmount !== ''
        ? String(current.estimateAmount)
        : '',
    );
    const approved = current?.approved ?? current?.approvedAmount;
    setApprovedInput(approved != null && approved !== '' ? String(approved) : '');
    setPatientPayInput('');
    setPatientPayMode('Cash');
    setPatientPayReference('');
    setClaimEditing(false);
  };

  const canChangeClaimStatus = canAdmit && !readOnly && Boolean(claim?.id);
  const canRejectClaim = canChangeClaimStatus && claimEditing && claimStatus === CLAIM_STATUS.PENDING;
  const canReopenClaim = canChangeClaimStatus && claimStatus === CLAIM_STATUS.REJECTED;

  const handleClaimAction = (patch) => {
    if (saveClaimMutation.isPending || !(patch.reopenClaim ? canReopenClaim : canRejectClaim)) return;

    saveClaimMutation.mutate({
      claimId: claim.id,
      patch,
      patientId,
      insuranceAdmit,
    }, {
      onSuccess: (bundle) => {
        if (!bundle?.claim) {
          toast.error('Unable to refresh the insurance claim');
          return;
        }
        onClaimSaved?.(bundle.claim);
        resetClaimEditFields(bundle.claim);
        setClaimAction(null);
        toast.success(patch.reopenClaim ? 'Insurance claim reopened' : 'Insurance claim rejected');
      },
    });
  };

  const handleSaveClaimAmounts = () => {
    const claimed = Number(claimedInput);
    const estimateAmount = String(estimateInput).trim()
      ? Number(estimateInput)
      : null;
    const approvedAmountValue = String(approvedInput).trim()
      ? Number(approvedInput)
      : 0;
    const addPay = String(patientPayInput).trim() ? Number(patientPayInput) : 0;
    const maxPatientPay = patientOutstandingCap(activeSavedClaim);
    const availableSi = numOrNull(
      activeSavedClaim?.available_si ?? activeSavedClaim?.availableSi,
    );

    if (Number.isNaN(claimed) || claimed < 0) {
      toast.error('Enter a valid claimed amount');
      return;
    }
    if (Number.isNaN(estimateAmount) || estimateAmount < 0) {
      toast.error('Enter a valid estimate amount');
      return;
    }
    const approvalError = validateUpdateApprovedAmount(claimed, approvedAmountValue);
    if (approvalError) {
      toast.error(approvalError);
      return;
    }
    if (availableSi != null && approvedAmountValue > availableSi + 0.009) {
      toast.error('Approved amount cannot exceed the available sum insured');
      return;
    }
    if (Number.isNaN(addPay) || addPay < 0) {
      toast.error('Enter a valid patient pay amount');
      return;
    }
    if (addPay > 0 && maxPatientPay == null) {
      toast.error('Patient outstanding is unavailable. Refresh billing and try again.');
      return;
    }
    if (addPay > 0 && addPay > maxPatientPay) {
      toast.error(`Patient pay cannot be more than ${money(maxPatientPay)}`);
      return;
    }
    const payMode = PATIENT_PAY_MODES.includes(patientPayMode) ? patientPayMode : 'Cash';
    const payReference = patientPayReference.trim();
    if (addPay > 0 && (payMode === 'Card' || payMode === 'UPI') && !payReference) {
      toast.error(
        payMode === 'UPI'
          ? 'Enter the UPI reference for this online payment'
          : 'Enter the card reference for this payment',
      );
      return;
    }

    const paidOn = new Date().toISOString().slice(0, 10);
    const patientPayment =
      addPay > 0
        ? {
            amount: addPay,
            paidAt: paidOn,
            paymentDate: paidOn,
            mode: payMode,
            paymentMode: payMode,
            reference: payReference,
          }
        : undefined;

    saveClaimMutation.mutate(
      {
        claimId: claim.id,
        patch: {
          ...(claimed !== numOrNull(activeSavedClaim?.claimed) && { claimed }),
          ...(estimateAmount !== numOrNull(activeSavedClaim?.estimateAmount) && { estimateAmount }),
          ...(claimStatus !== CLAIM_STATUS.REJECTED
            && approvedAmountValue !== numOrNull(activeSavedClaim?.approved ?? activeSavedClaim?.approvedAmount)
            && { approvedAmount: approvedAmountValue }),
        },
        patientPayment,
        patientId,
        insuranceAdmit,
      },
      {
        onSuccess: (bundle) => {
          if (!bundle?.claim) {
            toast.error('Unable to save claim amounts');
            return;
          }
          const nextApproved =
            bundle.claim.approved ?? bundle.claim.approvedAmount;
          setApprovedInput(
            nextApproved != null && nextApproved !== ''
              ? String(nextApproved)
              : String(approvedAmountValue),
          );
          onClaimSaved?.(bundle.claim);
          setPatientPayInput('');
          setPatientPayMode('Cash');
          setPatientPayReference('');
          setClaimEditing(false);
          const totalPaid = Number(bundle.claim.patientPaid) || 0;
          toast.success(
            addPay > 0 ? `Patient pay added · total ${money(totalPaid)}` : 'Insurance claim updated',
          );
        },
        onError: (err) => {
          toast.error(
            err?.message || (addPay > 0 ? 'Unable to save claim or patient payment' : 'Unable to save claim amounts'),
          );
        },
      },
    );
  };

  const applyMappedClaim = (raw) => {
    const mapped = mapInsuranceClaim(raw);
    onClaimSaved?.(mapped);
    return mapped;
  };

  const handleInsurancePaymentSave = async (payment) => {
    if (!claim?.id) return;
    const raw = await addInsurancePaymentMutation.mutateAsync({
      claimId: claim.id,
      patientId,
      admissionId,
      insuranceAdmit,
      payload: {
        amount: payment.amount,
        paidAt: payment.paymentDate,
        mode: payment.paymentMode,
        reference: payment.reference,
      },
    });
    applyMappedClaim(raw);
    setInsPayOpen(false);
    toast.success('Insurance payment recorded');
  };

  // Coverage / balances come only from backend-calculated claim fields.
  const insuranceCovered = confirmedInsuranceCover(activeSavedClaim ?? {});
  const insuranceCoveredDisplay = money(insuranceCovered);
  const patientPayable = numOrNull(
    activeSavedClaim?.patient_share ?? activeSavedClaim?.patientShare,
  );
  const gstAmount = displayTotals.gstAmount;
  const finalAmount = displayTotals.grandTotal;
  const insurancePaid = insuranceReceivedAmount(activeSavedClaim);
  const insuranceOutstanding = insuranceOutstandingAmount(activeSavedClaim ?? {});
  const alreadyPaid = numOrNull(
    activeSavedClaim?.patientPaidTotal
      ?? activeSavedClaim?.patient_paid_total
      ?? activeSavedClaim?.patientPaid,
  ) ?? 0;
  const outstandingAmount = patientOutstandingCap(activeSavedClaim);
  const isSaving =
    saveClaimMutation.isPending || addInsurancePaymentMutation.isPending;
  const insOutstandingCap = insuranceOutstanding;
  const insReceivedDisplay = insuranceReceivedAmount(activeSavedClaim) ?? insurancePaid;
  const canRecordInsurancePayment =
    !readOnly
    && canPayBill
    && claimStatus === CLAIM_STATUS.APPROVED
    && insOutstandingCap != null
    && insOutstandingCap > 0.009;

  return (
    <div className="ipd-ins-billing__top">
      <div className="ipd-billing-left">
        <dl className="ipd-billing-totals" aria-label="Billing summary">
          <div className="ipd-claim-kv ipd-billing-totals__final">
            <div className="ipd-billing-totals__final-main">
              <dt>Final amount (incl. GST)</dt>
              <dd>
                <span className="ipd-billing-totals__amount">{money(finalAmount)}</span>
              </dd>
            </div>
            <div className="ipd-billing-totals__gst">
              <span>{gstPercentLabel(gstPercent)}</span>
              <strong>{money(gstAmount)}</strong>
            </div>
          </div>
          <Fact label="Insurance covered" value={insuranceCoveredDisplay} />
          <Fact
            label="Insurance outstanding"
            value={money(numOrNull(activeSavedClaim?.insurance_outstanding ?? activeSavedClaim?.insuranceOutstanding))}
          />
          <Fact label="Patient outstanding" value={money(outstandingAmount)} />
        </dl>
        {children}
      </div>
      <div className="ipd-card ipd-billing-claim">
        <div className={`ipd-card__head${claimEditing ? '' : ' ipd-billing-claim__head--view'}`}>
          <div className="ipd-billing-claim__heading">
            <h2 className="ipd-card__title">Insurance claim</h2>
            {claimStatusLabel !== '—' && <Badge>{claimStatusLabel}</Badge>}
          </div>
          <div className="ipd-form-actions">
            {claimEditing && !readOnly ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => resetClaimEditFields()}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                {canRejectClaim && (
                  <Button
                    variant="outline"
                    className="ipd-billing-claim__reject"
                    size="sm"
                    disabled={isSaving}
                    onClick={() => setClaimAction('reject')}
                  >
                    Reject claim
                  </Button>
                )}
                <Button size="sm" onClick={handleSaveClaimAmounts} disabled={isSaving}>
                  {isSaving ? 'Saving…' : 'Save changes'}
                </Button>
              </>
            ) : !readOnly ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="ipd-action ipd-action--edit-insurance"
                onClick={() => setClaimEditing(true)}
              >
                Update
              </Button>
            ) : null}
            {canReopenClaim && !claimEditing && (
              <Button variant="outline" size="sm" disabled={isSaving} onClick={() => setClaimAction('reopen')}>
                Reopen claim
              </Button>
            )}
            {canRecordInsurancePayment ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isSaving}
                onClick={() => setInsPayOpen(true)}
              >
                Insurance payment
              </Button>
            ) : null}
          </div>
        </div>
        <div className="ipd-card__body">
          <dl className="ipd-claim-facts ipd-billing-inputs">
            <div className="ipd-claim-kv">
              <dt>
                <label htmlFor="ipd-bill-claim-amount">Policy Coverage Amount</label>
              </dt>
              <dd>
                <input
                  id="ipd-bill-claim-amount"
                  className="ipd-input"
                  value={claimedInput}
                  onChange={(e) =>
                    setClaimedInput(e.target.value.replace(/[^\d.]/g, ''))
                  }
                  placeholder="0"
                  inputMode="decimal"
                  disabled={!claimEditing || readOnly}
                />
              </dd>
            </div>
            <div className="ipd-claim-kv">
              <dt>
                <label htmlFor="ipd-bill-estimate-amount">Estimate Amount</label>
              </dt>
              <dd>
                <input
                  id="ipd-bill-estimate-amount"
                  className="ipd-input"
                  value={estimateInput}
                  onChange={(e) =>
                    setEstimateInput(e.target.value.replace(/[^\d.]/g, ''))
                  }
                  placeholder="0"
                  inputMode="decimal"
                  disabled={!claimEditing || readOnly}
                />
              </dd>
            </div>
            <div className="ipd-claim-kv">
              <dt>
                <label htmlFor="ipd-bill-approved-amount">Approved Claim Amount</label>
              </dt>
              <dd>
                <input
                  id="ipd-bill-approved-amount"
                  className="ipd-input"
                  value={approvedInput}
                  onChange={(e) =>
                    setApprovedInput(e.target.value.replace(/[^\d.]/g, ''))
                  }
                  placeholder="0"
                  inputMode="decimal"
                  disabled={!claimEditing || readOnly || claimStatus === CLAIM_STATUS.REJECTED}
                />
              </dd>
            </div>
            <div className="ipd-claim-kv">
              <dt>
                <label htmlFor="ipd-bill-insurance-received">Insurance Amount Received</label>
              </dt>
              <dd>
                <input
                  id="ipd-bill-insurance-received"
                  className="ipd-input ipd-billing-input--covered"
                  value={money(insurancePaid)}
                  readOnly
                />
              </dd>
            </div>
          </dl>
          {claimStatus === CLAIM_STATUS.REJECTED && activeSavedClaim?.rejectionReason && (
            <p><strong>Rejection reason</strong> {activeSavedClaim.rejectionReason}</p>
          )}
          <dl className="ipd-billing-breakdown">
            <Fact label="Hospital bill" value={money(actualBill)} />
            <Fact label={gstPercentLabel(gstPercent)} value={money(gstAmount)} />
            <Fact label="Final amount" value={money(finalAmount)} />
            <Fact
              label="Insurance Covered"
              value={
                <span className="ipd-claim-amt--ok">{insuranceCoveredDisplay}</span>
              }
            />
            <Fact label="Insurance Outstanding" value={money(insuranceOutstanding)} />
            <Fact label="Hospital Outstanding" value={money(numOrNull(activeSavedClaim?.hospital_outstanding ?? activeSavedClaim?.hospitalOutstanding))} />
          </dl>

          <p className="ipd-claim-section-label" style={{ marginTop: '0.85rem' }}>
            Patient Payable
          </p>
          <dl className="ipd-claim-facts ipd-billing-payable ipd-billing-payable__summary">
            <Fact
              label="Patient Payable"
              value={money(patientPayable)}
            />
            <Fact
              label="Paid so far"
              value={
                <span className="ipd-claim-amt--ok">{money(alreadyPaid)}</span>
              }
            />
            <Fact
              label="Outstanding"
              value={
                <span
                  className={
                    outstandingAmount > 0
                      ? 'ipd-claim-amt--due'
                      : 'ipd-claim-amt--ok'
                  }
                >
                  {money(outstandingAmount)}
                </span>
              }
            />
          </dl>
          {claimEditing ? (
            <dl className="ipd-claim-facts ipd-billing-payable ipd-billing-payable__pay">
              <div className="ipd-claim-kv">
                <dt>
                  <label htmlFor="ipd-bill-patient-pay">Add amount</label>
                </dt>
                <dd>
                  <input
                    id="ipd-bill-patient-pay"
                    className="ipd-input"
                    value={patientPayInput}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^\d.]/g, '');
                      if (raw === '') {
                        setPatientPayInput('');
                        return;
                      }
                      const maxPatientPay = patientOutstandingCap(activeSavedClaim);
                      const next = Number(raw);
                      setPatientPayInput(
                        maxPatientPay != null && !Number.isNaN(next) && next > maxPatientPay
                          ? String(maxPatientPay)
                          : raw,
                      );
                    }}
                    inputMode="decimal"
                  />
                </dd>
              </div>
              <div className="ipd-claim-kv">
                <dt>
                  <label htmlFor="ipd-bill-patient-pay-mode">Pay by</label>
                </dt>
                <dd>
                  <select
                    id="ipd-bill-patient-pay-mode"
                    className="ipd-input"
                    value={patientPayMode}
                    onChange={(e) => setPatientPayMode(e.target.value)}
                  >
                    {PATIENT_PAY_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode === 'UPI' ? 'UPI (online)' : mode === 'Card' ? 'Card' : 'Cash'}
                      </option>
                    ))}
                  </select>
                </dd>
              </div>
              {patientPayMode === 'Card' || patientPayMode === 'UPI' ? (
                <div className="ipd-claim-kv ipd-billing-payable__ref">
                  <dt>
                    <label htmlFor="ipd-bill-patient-pay-ref">
                      {patientPayMode === 'UPI' ? 'UPI reference' : 'Card reference'}
                    </label>
                  </dt>
                  <dd>
                    <input
                      id="ipd-bill-patient-pay-ref"
                      className="ipd-input"
                      value={patientPayReference}
                      onChange={(e) => setPatientPayReference(e.target.value)}
                      placeholder={patientPayMode === 'UPI' ? 'UPI transaction id' : 'Card transaction id'}
                    />
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </div>

      {claimAction && (
        <ClaimStatusActionModal
          actionType={claimAction}
          submitting={saveClaimMutation.isPending}
          onClose={() => setClaimAction(null)}
          onConfirm={handleClaimAction}
        />
      )}

      <AddInsurancePaymentModal
        open={insPayOpen}
        onClose={() => setInsPayOpen(false)}
        outstanding={insOutstandingCap}
        approvedAmount={
          numOrNull(
            activeSavedClaim?.approved ?? activeSavedClaim?.approvedAmount,
          ) ?? 0
        }
        receivedAmount={insReceivedDisplay ?? 0}
        insurancePayments={activeSavedClaim?.insurance_payments ?? activeSavedClaim?.insurancePayments ?? []}
        submitting={addInsurancePaymentMutation.isPending}
        onSave={handleInsurancePaymentSave}
      />
    </div>
  );
}

export default memo(IpdInsuranceClaimBillingCard);
