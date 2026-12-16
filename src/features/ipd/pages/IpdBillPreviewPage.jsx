/**
 * Bill preview for an admission — daily charges, hospital totals, generate + pay.
 */

import IpdFinancialSummary from '@/features/ipd/components/IpdFinancialSummary';
import IpdBillingHistoryButton from '@/features/ipd/components/IpdBillingHistoryButton';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { AlertCircle, Printer } from 'lucide-react';
import { Button, QueryFeedback } from '@/shared/components/common';
import { IPD_COLLECT_PAYMENT_MODES, ROUTES } from '@/shared/constants';
import { toast } from '@/shared/utils/toast';
import {
  requiresTransactionReference,
  validatePaymentTransactionRef,
} from '@/shared/utils/validators';
import IpdPageHeader from '@/features/ipd/components/IpdPageHeader';
import IpdBillPrintSheet from '@/features/ipd/components/IpdBillPrintSheet';
import IpdDailyChargesCard from '@/features/ipd/components/IpdDailyChargesCard';
import IpdHospitalChargesCard from '@/features/ipd/components/IpdHospitalChargesCard';
import {
  calculateInsuranceChargeTotals,
  normalizeInsuranceChargeHeads,
  sortInsuranceChargeHeads,
} from '@/features/ipd/utils/insuranceChargeHeads';
import IpdStatusBadge from '@/features/ipd/components/IpdStatusBadge';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import IpdPermissionButton from '@/features/ipd/components/IpdPermissionButton';
import useIpdBackNavigation from '@/features/ipd/hooks/useIpdBackNavigation';
import { useIpdDisabledPaymentModesQuery } from '@/features/ipd/hooks/useIpdBedRateLookup';
import {
  useGenerateIpdBillMutation,
  useIpdAdmissionDetailQuery,
  useIpdBillInvoiceQuery,
  useIpdBillPreviewQuery,
  usePayIpdBillMutation,
} from '@/features/ipd/hooks/useIpdQuery';
import {
  useIpdSelfPayBillingBundleQuery,
  useSaveIpdSelfPayDailyBillingMutation,
  useSaveIpdSelfPayFinalBillingMutation,
  useIpdAdmissionInsuranceQuery,
} from '@/features/ipd/hooks/useIpdBillingQuery';
import { initChargeHeadsFromClaim } from '@/features/ipd/billing/ipdBillingMapper';
import { initDailyCharges } from '@/features/ipd/utils/insuranceDailyCharges';
import { buildIpdProvisionalInvoice } from '@/features/ipd/utils/ipdBillPrintModel';
import { resolveIpdBillPreviewPayment } from '@/features/ipd/utils/resolveIpdBillPreviewPayment';
import { IPD_PAYMENT_TYPE_INSURANCE_PAY_AND_CLAIM } from '@/features/ipd/utils/ipdPaymentTypes';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { resolveIpdDisplayTotals } from '@/features/ipd/utils/ipdBillTotals';

import '@/features/opd/billing/pages/ViewBillPage.css';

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

function disabledPaymentModeMessage(mode) {
  const key = String(mode || '').trim().toLowerCase();
  if (key === 'upi') return 'UPI Payment Restricted by administration.';
  if (key === 'card') return 'Card payment disabled by admin.';
  if (key === 'cash') return 'Cash payment disabled by admin.';
  return `${mode} payment disabled by admin.`;
}

function isPaymentModeRestriction(message) {
  return /payment disabled|payment restricted/i.test(String(message || ''));
}

export default function IpdBillPreviewPage() {
  const { admissionId } = useParams();
  const goBack = useIpdBackNavigation(ROUTES.IPD_BILLING);
  const { canGenerateBill, canPayBill } = useIpdPermissionSet();

  const detailQuery = useIpdAdmissionDetailQuery(admissionId);
  const billingQuery = useIpdSelfPayBillingBundleQuery({
    admissionId,
    enabled: Boolean(admissionId),
  });
  const generateMutation = useGenerateIpdBillMutation();
  const payMutation = usePayIpdBillMutation();

  const previewFromBundle = billingQuery.data?.preview ?? null;
  const previewFallbackQuery = useIpdBillPreviewQuery(admissionId, {
    enabled:
      Boolean(admissionId) &&
      billingQuery.isFetched &&
      !previewFromBundle,
  });
  const preview = previewFromBundle ?? previewFallbackQuery.data ?? null;

  const admission = detailQuery.data?.admission;
  const admissionIsActive = admission?.status === 'admitted';
  const doctorVisits = detailQuery.data?.doctor_visits ?? [];
  const admittedAt = admission?.admitted_at ?? null;

  const paymentType =
    admission?.payment_type ??
    detailQuery.data?.payment_type ??
    billingQuery.data?.paymentType ??
    null;
  const isPayAndClaim =
    paymentType === IPD_PAYMENT_TYPE_INSURANCE_PAY_AND_CLAIM ||
    paymentType === 'insurance_pay_and_claim';

  const admissionInsuranceQuery = useIpdAdmissionInsuranceQuery(admissionId, {
    enabled: Boolean(admissionId) && isPayAndClaim,
  });
  const saveFinalBillingMutation = useSaveIpdSelfPayFinalBillingMutation();
  const saveDailyBillingMutation = useSaveIpdSelfPayDailyBillingMutation();

  const bills = useMemo(() => detailQuery.data?.bills ?? [], [detailQuery.data?.bills]);

  const [charges, setCharges] = useState(() => initChargeHeadsFromClaim(null));
  const [dailyCharges, setDailyCharges] = useState([]);
  const [printSheetMounted, setPrintSheetMounted] = useState(false);

  // Sync from billing bundle (do not wipe while user edits).
  useEffect(() => {
    if (!admissionId) return;

    const bundle = billingQuery.data;
    if (!bundle) return;

    const heads = sortInsuranceChargeHeads(
      normalizeInsuranceChargeHeads(bundle.finalBilling?.chargeHeads ?? []),
    );
    setCharges((prev) => {
      if (calculateInsuranceChargeTotals(prev).displayGross > 0) return prev;
      return chargeHeadsMatch(prev, heads) ? prev : heads;
    });

    const daily = initDailyCharges({ dailyCharges: bundle.dailyCharges });
    setDailyCharges((prev) => (dailyChargesMatch(prev, daily) ? prev : daily));
  }, [admissionId, billingQuery.data, billingQuery.dataUpdatedAt]);

  const [payMode, setPayMode] = useState('Cash');
  const [payAmount, setPayAmount] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentSubmitError, setPaymentSubmitError] = useState('');
  const [lastBillResult, setLastBillResult] = useState(null);
  const { data: disabledPaymentModes = [] } = useIpdDisabledPaymentModesQuery();


  const paymentBusy = generateMutation.isPending || payMutation.isPending;

  // Official totals come from backend preview only (not local charge-head sums).
  const displayTotals = resolveIpdDisplayTotals(preview?.subtotal, preview);
  const gstPercent = displayTotals.gstPercent;
  const billingSubtotal = displayTotals.subtotal;
  const billingGst = displayTotals.gstAmount;
  const billingGrandTotal = displayTotals.grandTotal;

  const paymentView = useMemo(
    () => resolveIpdBillPreviewPayment({
      bills,
      lastBillResult,
      preview,
      grandTotal: billingGrandTotal
    }),
    [bills, lastBillResult, preview, billingGrandTotal]
  );

  const {
    openBill,
    printableBill,
    paymentStatusKey,
    paid: paidAmount,
    balance: balanceDue,
    isFullyPaid,
    canCollectPayment,
  } = paymentView;

  const invoiceQuery = useIpdBillInvoiceQuery(printableBill?.id, {
    enabled: Boolean(printableBill?.id),
  });

  const provisionalInvoice = useMemo(
    () => buildIpdProvisionalInvoice(preview, detailQuery.data),
    [preview, detailQuery.data],
  );

  const payClaimInsurance = admissionInsuranceQuery.data ?? null;

  const basePrintInvoice = printableBill?.id ? invoiceQuery.data : provisionalInvoice;
  const printInvoice = useMemo(() => {
    if (!basePrintInvoice || !payClaimInsurance) return basePrintInvoice;
    return {
      ...basePrintInvoice,
      payment_type: 'insurance_pay_and_claim',
      payment_type_label: 'Insurance - Pay & Claim',
      insurance: {
        company: payClaimInsurance.insurer || null,
        policy_no: payClaimInsurance.policyNo || null,
        member_id: payClaimInsurance.memberId || null,
      },
    };
  }, [basePrintInvoice, payClaimInsurance]);
  const printLoading = Boolean(printableBill?.id) && invoiceQuery.isLoading;

  const paymentStatusLabel =
    paymentStatusKey === 'paid'
      ? 'Paid'
      : paymentStatusKey === 'partial'
        ? 'Partial'
        : 'Unpaid';
  const paymentPanelTone =
    paymentStatusKey === 'paid' || paymentStatusKey === 'partial'
      ? paymentStatusKey
      : 'unpaid';
  const summaryPaid = formatCurrency(paidAmount, { empty: '—' });
  const summaryBalance = formatCurrency(balanceDue, { empty: '—' });
  const collectAmountCap = balanceDue;

  const parsedPayAmount = Math.floor(Number(payAmount));
  const hasValidPayAmount =
    Number.isFinite(parsedPayAmount)
    && parsedPayAmount > 0
    && collectAmountCap > 0.01;
  const paymentModeBlocked = disabledPaymentModes.includes(payMode);
  const paymentModeError = paymentModeBlocked
    ? disabledPaymentModeMessage(payMode)
    : paymentSubmitError;
  const collectDisabled =
    paymentBusy
    || !hasValidPayAmount
    || !preview
    || !canCollectPayment
    || isFullyPaid
    || !admissionIsActive;
  const canCollect =
    admissionIsActive && (openBill ? canPayBill : canPayBill && canGenerateBill);

  const previewItems = preview?.items ?? [];
  const billingContext = { admittedAt, doctorVisits };

  const refreshBilling = async () => {
    const tasks = [detailQuery.refetch(), billingQuery.refetch()];
    if (isPayAndClaim) {
      tasks.push(admissionInsuranceQuery.refetch());
    }
    await Promise.all(tasks);
  };

  const onPrint = useCallback(() => {
    if (printLoading) {
      toast.error('Loading invoice…');
      return;
    }
    if (!printInvoice) {
      toast.error('Nothing to print yet');
      return;
    }
    if (!printSheetMounted) {
      setPrintSheetMounted(true);
      window.setTimeout(() => window.print(), 100);
      return;
    }
    window.print();
  }, [printLoading, printInvoice, printSheetMounted]);

  const handleSaveCharges = (nextCharges) => {
    if (!admissionIsActive) return;
    const toSave = Array.isArray(nextCharges) ? nextCharges : charges;
    saveFinalBillingMutation.mutate(
      {
        admissionId,
        charges: toSave,
        previewItems,
        ...billingContext,
      },
      {
        onSuccess: (bundle) => {
          if (!bundle?.finalBilling) {
            toast.error('Unable to save charges');
            return;
          }
          toast.success('Hospital charges saved');
        },
        onError: () => toast.error('Unable to save charges'),
      },
    );
  };

  const handleSaveDailyCharges = (nextDailyCharges = dailyCharges) => {
    if (!admissionIsActive) return;
    const invalid = nextDailyCharges.find((row) => !String(row.item_name ?? '').trim());
    if (invalid) {
      toast.error('Every row needs an item name (medicine, treatment, etc.)');
      return;
    }
    saveDailyBillingMutation.mutate(
      {
        admissionId,
        dailyCharges: nextDailyCharges,
        previewItems,
        ...billingContext,
      },
      {
        onSuccess: (bundle) => {
          if (!bundle) {
            toast.error('Unable to save daily charges');
            return;
          }
          const savedDailyCharges = initDailyCharges({ dailyCharges: bundle.dailyCharges });
          setDailyCharges(savedDailyCharges);
          setCharges(
            sortInsuranceChargeHeads(
              normalizeInsuranceChargeHeads(bundle.finalBilling.chargeHeads),
            ),
          );
          const savedIds = new Set(savedDailyCharges.map((row) => String(row.id)));
          const missingManualCharge = nextDailyCharges.some(
            (row) => row.source === 'manual' && !savedIds.has(String(row.id)),
          );
          if (missingManualCharge) {
            toast.error('The server did not return the saved manual charge. Refresh and try again.');
            return;
          }
          toast.success('Daily charges saved · hospital totals updated');
        },
        onError: (error) => toast.error(error?.message || 'Unable to save daily charges'),
      },
    );
  };


  const onCollectPayment = async () => {
    if (!admissionIsActive) return;
    if (disabledPaymentModes.includes(payMode)) {
      setPaymentSubmitError(disabledPaymentModeMessage(payMode));
      return;
    }
    const amount = Math.floor(Number(payAmount));



    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Enter a valid payment amount');
      return;
    }

    if (amount > Math.floor(balanceDue)) {
      toast.error('Payment cannot exceed the outstanding amount');
      return;
    }



    if (amount > Math.floor(balanceDue)) {
      toast.error('Payment cannot exceed the outstanding balance');
      return;
    }

    const refError = validatePaymentTransactionRef(payMode, paymentRef, {
      paidAmount: amount,
      payLater: false,
    });

    if (refError) {
      toast.error(refError);
      return;
    }

    const paymentPayload = {
      payment_mode: payMode.toLowerCase(),
      ...(paymentRef.trim()
        ? { transaction_reference: paymentRef.trim() }
        : {}),
    };

    try {
      let bill;

      if (openBill?.id) {
        // Record payment against the existing bill.
        // Do not create another bill for the remaining amount.
        bill = await payMutation.mutateAsync({
          billId: openBill.id,
          payload: {
            amount,
            ...paymentPayload,
          },
        });
      } else {
        // Generate a bill only when no existing bill is available.
        bill = await generateMutation.mutateAsync({
          admission_id: Number(admissionId),
          pay_later: false,
          amount_received: amount,
          ...paymentPayload,
        });
      }

      // Immediately display the bill returned by the backend.
      setLastBillResult(bill);

      setPayAmount('');
      setPaymentRef('');

      toast.success('Payment recorded successfully');

      // Refresh data in the background; this is not a browser reload.
      await refreshBilling();
    } catch (err) {
      const message = err?.message || 'Payment failed';
      if (isPaymentModeRestriction(message)) {
        setPaymentSubmitError(message);
        return;
      }
      toast.error(message);
    }
  };

  const pageTitle = payClaimInsurance ? 'IPD Billing — Pay & Claim' : 'IPD Billing';
  const patientName = formatPersonName(admission?.patient_name || preview?.patient_name);
  const patientSubtitle = [patientName, admission?.admission_no || preview?.admission_no]
    .filter(Boolean)
    .join(' · ');

  const previewLoadError =
    billingQuery.isError
      ? billingQuery.error
      : !previewFromBundle && previewFallbackQuery.isError
        ? previewFallbackQuery.error
        : null;

  const previewLoading =
    !preview &&
    (billingQuery.isLoading ||
      (previewFallbackQuery.isFetching && !previewFallbackQuery.data));

  return (
    <div className="ipd-page ipd-ins-billing">
      <div className="no-print">
        <IpdPageHeader
          title={pageTitle}
          subtitle={patientSubtitle || undefined}
          actions={(
            <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <IpdBillingHistoryButton admissionId={admissionId} patientId={admission?.patient_id} />
              {admission?.id != null && (
                <Link
                  className="btn btn--secondary btn--sm ipd-action ipd-action--profile"
                  to={ROUTES.IPD_PATIENT_DETAIL.replace(':admissionId', String(admission.id))}
                >
                  Patient Profile
                </Link>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="ipd-action ipd-action--print"
                onClick={onPrint}
                disabled={printLoading || !printInvoice}
              >
                <Printer size={16} aria-hidden /> Print
              </Button>
              <Button type="button" variant="secondary" size="sm" className="ipd-action ipd-action--back" onClick={goBack}>
                Back
              </Button>
            </div>
          )}
        />

        {previewLoadError ? (
          <div className="ipd-card">
            <div className="ipd-card__body">
              <QueryFeedback
                isError
                error={previewLoadError}
                onRetry={() => {
                  billingQuery.refetch();
                  if (!previewFromBundle) {
                    previewFallbackQuery.refetch();
                  }
                }}
              />
            </div>
          </div>
        ) : null}

        {previewLoading ? (
          <div className="ipd-card">
            <div className="ipd-card__body">
              <QueryFeedback isLoading />
            </div>
          </div>
        ) : null}

        <IpdFinancialSummary summary={billingQuery.data?.financialSummary ?? detailQuery.data?.financial_summary} />
        <div className="ipd-ins-billing__top">
          <IpdHospitalChargesCard
            dailyCharges={dailyCharges}
            compactLayout
            charges={charges}
            onChargesChange={setCharges}
            onSave={handleSaveCharges}
            saving={saveFinalBillingMutation.isPending}
            readOnly={!admissionIsActive}
          />

          <div className="ipd-ins-billing__side">
            <div
              className={`ipd-card ipd-pay-panel ipd-pay-panel--${paymentPanelTone}`}
            >
              <div className="ipd-card__head ipd-pay-panel__head">
                <h2 className="ipd-card__title">Payment</h2>
                <IpdStatusBadge status={paymentStatusKey} label={paymentStatusLabel} />
              </div>
              <div className="ipd-card__body ipd-pay-panel__body">
                <div className="ipd-pay-panel__due">
                  <span className="ipd-pay-panel__due-label">Amount due</span>
                  <strong className="ipd-pay-panel__due-value">
                    {summaryBalance}
                  </strong>
                </div>

                <dl className="ipd-pay-panel__rows">
                  <div className="ipd-pay-panel__row">
                    <dt>Subtotal</dt>
                    <dd>{formatCurrency(billingSubtotal, { empty: '—' })}</dd>
                  </div>
                  <div className="ipd-pay-panel__row">
                    <dt>
                      {gstPercent > 0 ? `Tax (${gstPercent}%)` : 'Tax'}
                    </dt>
                    <dd>{formatCurrency(billingGst, { empty: '—' })}</dd>
                  </div>
                  <div className="ipd-pay-panel__row ipd-pay-panel__row--total">
                    <dt>Total</dt>
                    <dd>{formatCurrency(billingGrandTotal, { empty: '—' })}</dd>
                  </div>
                  <div className="ipd-pay-panel__row ipd-pay-panel__row--paid">
                    <dt>Paid</dt>
                    <dd>{summaryPaid}</dd>
                  </div>
                </dl>

                <div className="no-print">
                  {canCollectPayment && admissionIsActive ? (
                    <div className="ipd-pay-panel__collect">
                      <div className="ipd-pay-panel__fields">
                        <div className="ipd-toolbar__field">
                          <label className="ipd-toolbar__label" htmlFor="ipd-bill-mode">
                            Payment mode
                          </label>
                          <select
                            id="ipd-bill-mode"
                            className="ipd-select"
                            value={payMode}
                            onChange={(e) => {
                              setPayMode(e.target.value);
                              setPaymentSubmitError('');
                              if (!requiresTransactionReference(e.target.value)) {
                                setPaymentRef('');
                              }
                            }}
                            disabled={paymentBusy}
                          >
                            {IPD_COLLECT_PAYMENT_MODES.map((mode) => (
                              <option key={mode} value={mode}>
                                {mode}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="ipd-toolbar__field">
                          <label className="ipd-toolbar__label" htmlFor="ipd-bill-amount">
                            Amount
                          </label>
                          <input
                            id="ipd-bill-amount"
                            className="ipd-input ipd-pay-panel__amount"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={payAmount}
                            onChange={(e) =>
                              setPayAmount(e.target.value.replace(/\D/g, ''))
                            }
                            disabled={paymentBusy}
                            placeholder={String(
                              Math.max(0, Math.round(collectAmountCap)) || '',
                            )}
                            aria-label="Payment amount"
                          />
                        </div>
                        {requiresTransactionReference(payMode) ? (
                          <div className="ipd-toolbar__field ipd-pay-panel__field--full">
                            <label className="ipd-toolbar__label" htmlFor="ipd-bill-ref">
                              Transaction / reference no.
                            </label>
                            <input
                              id="ipd-bill-ref"
                              className="ipd-input"
                              type="text"
                              value={paymentRef}
                              onChange={(e) => setPaymentRef(e.target.value)}
                              disabled={paymentBusy}
                              placeholder="e.g. UPI ref or card auth code"
                            />
                          </div>
                        ) : null}
                        {paymentModeError ? (
                          <p className="ipd-pay-panel__error" role="alert">
                            <AlertCircle size={15} aria-hidden />
                            <span>{paymentModeError}</span>
                          </p>
                        ) : null}
                        {!admissionIsActive ? (
                          <p className="ipd-page__subtitle">
                            Billing is view-only unless the admission is active.
                          </p>
                        ) : null}
                      </div>

                      <IpdPermissionButton
                        allowed={canCollect}
                        type="button"
                        className="btn btn--primary ipd-pay-panel__cta"
                        disabled={collectDisabled}
                        onClick={onCollectPayment}
                      >
                        {paymentBusy ? 'Processing…' : 'Collect payment'}
                      </IpdPermissionButton>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        <IpdDailyChargesCard
          dailyCharges={dailyCharges}
          onDailyChargesChange={setDailyCharges}
          onSave={handleSaveDailyCharges}
          saving={saveDailyBillingMutation.isPending}
          readOnly={!admissionIsActive}
        />
      </div>

      {printSheetMounted && printInvoice ? (
        <IpdBillPrintSheet invoice={printInvoice} className="bill-print-zone--offscreen" />
      ) : null}
    </div>
  );
}
