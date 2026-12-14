/**
 * Insurance IPD billing — charge breakdown with add/remove.
 */

import IpdBillingHistoryButton from '@/features/ipd/components/IpdBillingHistoryButton';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { Button, EmptyState, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import IpdInsuranceBillPrintSheet from '@/features/ipd/components/IpdInsuranceBillPrintSheet';
import IpdInsuranceClaimBillingCard from '@/features/ipd/components/IpdInsuranceClaimBillingCard';
import IpdHospitalChargesCard from '@/features/ipd/components/IpdHospitalChargesCard';
import {
  calculateInsuranceChargeTotals,
  normalizeInsuranceChargeHeads,
  sortInsuranceChargeHeads,
} from '@/features/ipd/utils/insuranceChargeHeads';
import IpdDailyChargesCard from '@/features/ipd/components/IpdDailyChargesCard';
import useIpdBackNavigation from '@/features/ipd/hooks/useIpdBackNavigation';
import {
  useAddIpdInsurancePaymentMutation,
  useIpdInsuranceBillingBundleQuery,
  useSaveIpdDailyBillingMutation,
  useSaveIpdFinalBillingMutation,
} from '@/features/ipd/hooks/useIpdBillingQuery';
import { useIpdAdmissionDetailQuery } from '@/features/ipd/hooks/useIpdQuery';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import IpdPermissionButton from '@/features/ipd/components/IpdPermissionButton';
import AddInsurancePaymentModal from '@/features/ipd/components/AddInsurancePaymentModal';
import { getIpdInsuranceClaim } from '@/features/ipd/api/insurance';
import { useQueryToken } from '@/shared/hooks/useQueryToken';
import {
  insuranceOutstandingAmount,
  insuranceReceivedAmount,
  insurancePaymentWasRecorded,
} from '@/features/ipd/utils/insurancePaymentValidation';
import { mapInsuranceClaim } from '@/features/ipd/utils/mapInsuranceApi';
import { initChargeHeadsFromClaim } from '@/features/ipd/billing/ipdBillingMapper';
import { buildInsuranceIpdBillPrintModel } from '@/features/ipd/utils/buildInsuranceIpdBillPrintModel';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { initDailyCharges } from '@/features/ipd/utils/insuranceDailyCharges';
import { toast } from '@/shared/utils/toast';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import '../styles/insuranceBilling.css';

function Fact({ label, value }) {
  return (
    <div className="ipd-claim-kv">
      <dt>{label}</dt>
      <dd>{value ?? '—'}</dd>
    </div>
  );
}

function money(n) {
  return formatCurrency(n, { empty: '—' });
}

function initCharges(claim) {
  return initChargeHeadsFromClaim(claim);
}

function chargeHeadsMatch(prev, next) {
  if (prev === next) return true;
  if (!Array.isArray(prev) || !Array.isArray(next) || prev.length !== next.length) {
    return false;
  }
  return prev.every((row, i) => {
    const n = next[i];
    return (
      row.id === n.id &&
      String(row.amount) === String(n.amount) &&
      row.label === n.label
    );
  });
}

function dailyChargesMatch(prev, next) {
  if (prev === next) return true;
  if (!Array.isArray(prev) || !Array.isArray(next) || prev.length !== next.length) {
    return false;
  }
  return prev.every((row, i) => {
    const n = next[i];
    return (
      row.id === n.id &&
      String(row.amount) === String(n.amount) &&
      String(row.quantity) === String(n.quantity) &&
      row.item_name === n.item_name &&
      row.head === n.head &&
      row.charge_date === n.charge_date
    );
  });
}

function claimsMatchForSync(prev, next) {
  if (prev === next) return true;
  if (!prev || !next || prev.id !== next.id) return false;
  return (
    prev.patientPaid === next.patientPaid &&
    prev.claimed === next.claimed &&
    prev.estimateAmount === next.estimateAmount &&
    prev.insurancePaid === next.insurancePaid &&
    (prev.insurancePayments?.length ?? 0) === (next.insurancePayments?.length ?? 0)
  );
}

const IpdInsuranceLinkedCard = memo(function IpdInsuranceLinkedCard({ claim }) {
  return (
    <div className="ipd-card">
      <div className="ipd-card__head">
        <h2 className="ipd-card__title">Insurance Linked To This Admission</h2>
        <span className="ipd-ins-chip ipd-ins-chip--active">{claim.policyStatus}</span>
      </div>
      <div className="ipd-card__body">
        <dl className="ipd-claim-ins-grid">
          <Fact label="Insurance Company" value={claim.insurer} />
          <Fact label="Policy Number" value={claim.policyNo} />
          <Fact label="Policy Holder" value={formatPersonName(claim.policyHolder)} />
          <Fact label="Relationship" value={claim.relationship} />
          <Fact label="Claimed Amount" value={money(claim.claimed)} />
          <Fact label="Estimate Amount" value={money(claim.estimateAmount)} />
        </dl>
      </div>
    </div>
  );
});

export default function IpdInsuranceBillingPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const insuranceAdmit = location.state?.insuranceAdmit;
  const goBack = useIpdBackNavigation(
    `${ROUTES.IPD_BILLING}?paymentType=insurance_cashless`,
  );

  const bundleQuery = useIpdInsuranceBillingBundleQuery({
    patientId,
    insuranceAdmit,
  });
  const saveFinalBillingMutation = useSaveIpdFinalBillingMutation();
  const saveDailyBillingMutation = useSaveIpdDailyBillingMutation();
  const addInsurancePaymentMutation = useAddIpdInsurancePaymentMutation();
  const { canPayBill } = useIpdPermissionSet();
  const token = useQueryToken();
  const [insurancePayOpen, setInsurancePayOpen] = useState(false);
  const insurancePayLockRef = useRef(false);

  const patient = bundleQuery.data?.patient;
  const claim = bundleQuery.data?.claim;
  const admissionId =
    bundleQuery.data?.admissionId ??
    claim?.admissionId ??
    insuranceAdmit?.admission?.id;
  const admissionQuery = useIpdAdmissionDetailQuery(admissionId);
  const admissionIsActive = admissionQuery.data?.admission?.status === 'admitted';

  const [charges, setCharges] = useState(() => initCharges(claim));
  const [savedClaim, setSavedClaim] = useState(claim);
  const [dailyCharges, setDailyCharges] = useState(() => initDailyCharges(claim));
  const [printSheetMounted, setPrintSheetMounted] = useState(false);
  const claimRef = useRef(claim);
  claimRef.current = claim;

  useEffect(() => {
    const current = claimRef.current;
    if (!current) return;
    setCharges(initCharges(current));
    setSavedClaim(current);
    setDailyCharges(initDailyCharges(current));
  }, [claim?.id]);

  // Fill hospital charges from the server once. Later saves must not replace
  // the bill already on screen.
  useEffect(() => {
    const heads = bundleQuery.data?.finalBilling?.chargeHeads;
    if (Array.isArray(heads) && heads.length) {
      setCharges((prev) => {
        const currentGross = calculateInsuranceChargeTotals(prev).displayGross;
        if (currentGross > 0) return prev;
        return chargeHeadsMatch(prev, heads) ? prev : heads;
      });
    }
    const daily = bundleQuery.data?.dailyCharges;
    if (Array.isArray(daily)) {
      setDailyCharges((prev) => (dailyChargesMatch(prev, daily) ? prev : daily));
    }
    const bundleClaim = bundleQuery.data?.claim;
    if (bundleClaim) {
      setSavedClaim((prev) =>
        claimsMatchForSync(prev, bundleClaim) ? prev : bundleClaim,
      );
    }
  }, [
    bundleQuery.data?.claim,
    bundleQuery.data?.dailyCharges,
    bundleQuery.data?.finalBilling?.chargeHeads,
    bundleQuery.dataUpdatedAt,
  ]);

  const totals = useMemo(
    () => calculateInsuranceChargeTotals(charges),
    [charges],
  );

  const actualBill = Number(totals.displayGross) || 0;
  const activeClaim = savedClaim ?? claim;
  const insuranceApproved = Number(activeClaim?.approved ?? 0) || 0;
  const insuranceReceived = insuranceReceivedAmount(activeClaim);
  const insuranceOutstanding = insuranceOutstandingAmount(activeClaim);
  const insurancePayments = activeClaim?.insurancePayments ?? activeClaim?.insurance_payments ?? [];

  const printModel = useMemo(() => {
    const activeClaim = savedClaim ?? claim;
    if (!patient || !activeClaim) return null;
    return buildInsuranceIpdBillPrintModel({
      claim: activeClaim,
      patient,
      charges,
      grossBill: totals.displayGross,
      useInsurance: true,
    });
  }, [claim, savedClaim, patient, charges, totals.displayGross]);

  const onPrint = useCallback(() => {
    if (!printModel) return;
    if (!printSheetMounted) {
      setPrintSheetMounted(true);
      window.setTimeout(() => window.print(), 100);
      return;
    }
    window.print();
  }, [printModel, printSheetMounted]);

  const handleChargesChange = useCallback((next) => {
    setCharges(next);
  }, []);

  const handleDailyChargesChange = useCallback((next) => {
    setDailyCharges(next);
  }, []);

  const handleClaimSaved = useCallback((updatedClaim) => {
    setSavedClaim(updatedClaim);
  }, []);

  const handleSaveCharges = useCallback((nextCharges) => {
    if (!claim || !admissionIsActive) return;
    const toSave = Array.isArray(nextCharges) ? nextCharges : charges;
    saveFinalBillingMutation.mutate(
      {
        claimId: claim.id,
        charges: toSave,
        patientId,
        insuranceAdmit,
      },
      {
        onSuccess: (bundle) => {
          if (!bundle?.claim) {
            toast.error('Unable to save charges');
            return;
          }
          setSavedClaim(bundle.claim);
          toast.success('Hospital charges saved');
        },
        onError: () => toast.error('Unable to save charges'),
      },
    );
  }, [
    claim,
    admissionIsActive,
    charges,
    patientId,
    insuranceAdmit,
    saveFinalBillingMutation,
  ]);

  const handleSaveDailyCharges = useCallback((nextDailyCharges = dailyCharges) => {
    if (!claim || !admissionIsActive) return;
    const invalid = nextDailyCharges.find((row) => !String(row.item_name ?? '').trim());
    if (invalid) {
      toast.error('Every row needs an item name (medicine, treatment, etc.)');
      return;
    }
    saveDailyBillingMutation.mutate(
      {
        claimId: claim.id,
        dailyCharges: nextDailyCharges,
        patientId,
        insuranceAdmit,
      },
      {
        onSuccess: (bundle) => {
          if (!bundle?.claim) {
            toast.error('Unable to save daily charges');
            return;
          }
          setSavedClaim(bundle.claim);
          setDailyCharges(initDailyCharges(bundle.claim));
          if (Array.isArray(bundle.finalBilling?.chargeHeads)) {
            setCharges(
              sortInsuranceChargeHeads(
                normalizeInsuranceChargeHeads(bundle.finalBilling.chargeHeads),
              ),
            );
          }
          toast.success('Daily charges saved');
        },
        onError: () => toast.error('Unable to save daily charges'),
      },
    );
  }, [
    claim,
    admissionIsActive,
    dailyCharges,
    patientId,
    insuranceAdmit,
    saveDailyBillingMutation,
  ]);

  const handleSaveInsurancePayment = async (payment) => {
    if (!claim?.id) {
      throw new Error('Insurance claim is not available');
    }
    if (insurancePayLockRef.current || addInsurancePaymentMutation.isPending) return;
    insurancePayLockRef.current = true;
    const beforePayments = insurancePayments;
    try {
      const result = await addInsurancePaymentMutation.mutateAsync({
        claimId: claim.id,
        patientId,
        admissionId,
        payload: {
          amount: payment.amount,
          paidAt: payment.paymentDate,
          mode: payment.paymentMode,
          reference: payment.reference || null,
          notes: payment.remarks || null,
        },
      });
      const mapped = result ? mapInsuranceClaim(result) : null;
      if (mapped) setSavedClaim(mapped);
      toast.success('Insurance payment saved');
      setInsurancePayOpen(false);
      await bundleQuery.refetch();
    } catch (err) {
      const uncertain = !err?.status || err.status >= 500;
      if (uncertain && token) {
        try {
          const refreshed = mapInsuranceClaim(await getIpdInsuranceClaim(claim.id, token));
          const afterPayments = refreshed.insurancePayments ?? refreshed.insurance_payments ?? [];
          if (insurancePaymentWasRecorded(beforePayments, afterPayments, payment.amount)) {
            setSavedClaim(refreshed);
            toast.success('Insurance payment saved');
            setInsurancePayOpen(false);
            await bundleQuery.refetch();
            return;
          }
        } catch {
          // Keep the original payment error if the confirmation lookup also fails.
        }
      }
      throw err;
    } finally {
      insurancePayLockRef.current = false;
    }
  };

  if (bundleQuery.isLoading) {
    return (
      <div className="ipd-page">
        <QueryFeedback isLoading />
      </div>
    );
  }

  if (bundleQuery.isError) {
    return (
      <div className="ipd-page">
        <QueryFeedback
          isError
          error={bundleQuery.error}
          onRetry={bundleQuery.refetch}
        />
      </div>
    );
  }

  if (!patient || !claim) {
    return (
      <div className="ipd-page">
        <EmptyState
          title="Billing not found"
          actionLabel="Back to bills"
          onAction={goBack}
        />
      </div>
    );
  }

  return (
    <div className="ipd-page ipd-ins-billing">
      <div className="no-print">
        <div className="ipd-ins-patient__header">
          <div>
            <h1 className="ipd-page__title">IPD Billing — {claim.ipdId}</h1>
            {!admissionIsActive ? (
              <p className="ipd-page__subtitle">
                Billing is view-only unless the admission is active.
              </p>
            ) : null}
          </div>
          <div className="ipd-form-actions">
            <IpdBillingHistoryButton admissionId={admissionId} patientId={patient.id} />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="ipd-action ipd-action--profile"
              onClick={() =>
                navigate(
                  ROUTES.IPD_INSURANCE_PATIENT.replace(':patientId', patient.id),
                  { state: location.state },
                )
              }
            >
              Patient Profile
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ipd-action ipd-action--print"
              onClick={onPrint}
            >
              <Printer size={16} aria-hidden /> Print
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="ipd-action ipd-action--back"
              onClick={goBack}
            >
              Back
            </Button>
          </div>
        </div>

        <IpdInsuranceClaimBillingCard
          claim={claim}
          savedClaim={savedClaim}
          actualBill={actualBill}
          patientId={patientId}
          insuranceAdmit={insuranceAdmit}
          onClaimSaved={handleClaimSaved}
          readOnly={!admissionIsActive}
        >
          <div className="ipd-billing-charge-column">
            <IpdHospitalChargesCard
              compactLayout
              charges={charges}
              onChargesChange={handleChargesChange}
              onSave={handleSaveCharges}
              saving={saveFinalBillingMutation.isPending}
              readOnly={!admissionIsActive}
            />
          </div>
        </IpdInsuranceClaimBillingCard>

        <IpdDailyChargesCard
          dailyCharges={dailyCharges}
          onDailyChargesChange={handleDailyChargesChange}
          onSave={handleSaveDailyCharges}
          saving={saveDailyBillingMutation.isPending}
          readOnly={!admissionIsActive}
        />

        <div className="ipd-card">
          <div className="ipd-card__head">
            <h2 className="ipd-card__title">Insurance settlement</h2>
            <IpdPermissionButton
              allowed={canPayBill}
              deniedMessage="You do not have permission to record insurance payment"
              type="button"
              className="btn btn--sm btn--primary"
              disabled={addInsurancePaymentMutation.isPending || insuranceOutstanding <= 0.009}
              onClick={() => setInsurancePayOpen(true)}
            >
              Add Insurance Payment
            </IpdPermissionButton>
          </div>
          <div className="ipd-card__body">
            <dl className="ipd-claim-ins-grid">
              <Fact label="Approved amount" value={money(insuranceApproved)} />
              <Fact label="Received from insurer" value={money(insuranceReceived)} />
              <Fact label="Insurance outstanding" value={money(insuranceOutstanding)} />
            </dl>
            {insurancePayments.length > 0 ? (
              <div className="ipd-table-wrap" style={{ marginTop: '0.85rem' }}>
                <table className="ipd-table ipd-table--stack">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Mode</th>
                      <th>Reference</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {insurancePayments.map((row, index) => (
                      <tr key={row.id || `${row.paid_at || row.paidAt || 'pay'}-${index}`}>
                        <td data-label="Date">{row.paid_at || row.paidAt || row.paymentDate || '—'}</td>
                        <td data-label="Mode">{row.mode || row.paymentMode || '—'}</td>
                        <td data-label="Reference">{row.reference || '—'}</td>
                        <td data-label="Amount">{money(row.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="ipd-page__subtitle" style={{ marginTop: '0.75rem' }}>
                No insurer payments recorded yet. Approval does not mean payment has been received.
              </p>
            )}
          </div>
        </div>

        <IpdInsuranceLinkedCard claim={claim} />

        <button
          type="button"
          onClick={goBack}
          className="btn btn--secondary btn--sm"
          style={{ alignSelf: 'flex-start' }}
        >
          Back to bills
        </button>
      </div>

      <AddInsurancePaymentModal
        open={insurancePayOpen}
        onClose={() => setInsurancePayOpen(false)}
        outstanding={insuranceOutstanding}
        approvedAmount={insuranceApproved}
        receivedAmount={insuranceReceived}
        submitting={addInsurancePaymentMutation.isPending}
        onSave={handleSaveInsurancePayment}
      />

      {printSheetMounted && printModel ? (
        <IpdInsuranceBillPrintSheet
          model={printModel}
          className="bill-print-zone--offscreen"
        />
      ) : null}
    </div>
  );
}
