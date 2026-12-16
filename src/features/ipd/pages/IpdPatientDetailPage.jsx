/**
 * IPD Patient Detail — admission overview (`/ipd/admissions/{id}`).
 */

import IpdBillingHistoryButton from '@/features/ipd/components/IpdBillingHistoryButton';
import { useMemo } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { Button, EmptyState, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import './IpdPatientDetailPage.css';
import IpdStatusBadge from '@/features/ipd/components/IpdStatusBadge';
import AdmissionCareTeamEditor from '@/features/ipd/components/AdmissionCareTeamEditor';
import useIpdBackNavigation from '@/features/ipd/hooks/useIpdBackNavigation';
import { useIpdAdmissionDetailQuery } from '@/features/ipd/hooks/useIpdQuery';
import { useIpdAdmissionInsuranceQuery } from '@/features/ipd/hooks/useIpdBillingQuery';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import { formatIpdDateTime } from '@/features/ipd/utils/ipdFormat';
import { resolveIpdBillPreviewPayment } from '@/features/ipd/utils/resolveIpdBillPreviewPayment';
import { resolveIpdBillingPath } from '@/features/ipd/utils/ipdPaymentTypes';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { formatPersonName } from '@/shared/utils/formatPersonName';

function Field({ label, children, wide = false }) {
  return (
    <div className={`ipd-pd-field${wide ? ' ipd-pd-field--wide' : ''}`}>
      <dt>{label}</dt>
      <dd>{children ?? '—'}</dd>
    </div>
  );
}

function displayDateTime(raw) {
  const formatted = formatIpdDateTime(raw);
  return formatted.replace(/,\s*0(\d:)/, ', $1').replace(/^0(\d )/, '$1');
}

export default function IpdPatientDetailPage() {
  const { admissionId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = useIpdBackNavigation(ROUTES.IPD_PATIENTS);
  const { canAdmit } = useIpdPermissionSet();
  const { data, isLoading, isError, error, refetch } =
    useIpdAdmissionDetailQuery(admissionId);
  const admissionInsuranceQuery = useIpdAdmissionInsuranceQuery(admissionId);

  const payClaimInsurance =
    admissionInsuranceQuery.data ??
    location.state?.payAndClaimInsurance ??
    null;

  const admission = data?.admission;
  const visits = data?.doctor_visits ?? [];
  const bills = useMemo(() => data?.bills ?? [], [data?.bills]);
  const running = data?.running_bill;
  const patientName = formatPersonName(admission?.patient_name);
  const initials = patientName?.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '—';
  const admittedAt = displayDateTime(admission?.admitted_at);
  const dischargedAt = admission?.discharged_at
    ? displayDateTime(admission.discharged_at)
    : admission?.status === 'admitted' ? 'Still admitted' : '—';
  const admitted = admission?.status === 'admitted';

  const goToBilling = () => {
    const path = resolveIpdBillingPath(admission ?? { id: admissionId });
    if (path) navigate(path);
  };

  const paymentView = useMemo(
    () =>
      resolveIpdBillPreviewPayment({
        bills,
        preview: running,
      }),
    [bills, running],
  );
  const paymentStatusLabel =
    paymentView.paymentStatusKey === 'paid'
      ? 'Paid'
      : paymentView.paymentStatusKey === 'partial'
        ? 'Partially paid'
        : 'Unpaid';
  const paymentStatusKey =
    paymentStatusLabel === 'Paid'
      ? 'paid'
      : paymentStatusLabel === 'Partially paid'
        ? 'partial'
        : 'unpaid';
  const balanceDue = paymentView.balance;
  const money = (amount, minimumFractionDigits = 0) =>
    formatCurrency(amount, { empty: '—', minimumFractionDigits });
  const billActionLabel =
    !admitted || !paymentView.canCollectPayment
      ? 'View bill'
      : 'Collect / Open bill';
  const doctorLine = [
    formatPersonName(admission?.doctor_name),
    admission?.department_name,
  ].filter(Boolean).join(', ');

  return (
    <div className="ipd-page ipd-page--compact ipd-detail-layout">
      <h1 className="ipd-detail-layout__page-label">Patient profile</h1>
      <header className="ipd-card ipd-detail-layout__header">
        <div className="ipd-detail-layout__identity">
          <span className="ipd-detail-layout__avatar" aria-hidden="true">{initials}</span>
          <div>
            <div className="ipd-detail-layout__name">
              <h2>{patientName || 'Patient Details'}</h2>
              {admission && <IpdStatusBadge status={admission.status} />}
            </div>
            {admission && <>
              <div className="ipd-detail-layout__meta">
                <span>Patient {admission.patient_uid || '—'}</span>
                <span>Admission {admission.admission_no || '—'}</span>
                {doctorLine ? <span>{doctorLine}</span> : null}
              </div>
            </>}
          </div>
        </div>
          <div className="ipd-form-actions">
            <IpdBillingHistoryButton
              admissionId={admission?.id}
              patientId={admission?.patient_id}
              label="Billing Summary"
              showIcon={false}
            />
            {admitted ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="ipd-action ipd-action--profile"
                  onClick={goToBilling}
                >
                  Running Bill
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    navigate(
                      ROUTES.IPD_DISCHARGE_ADMISSION.replace(
                        ':admissionId',
                        String(admissionId)
                      )
                    )
                  }
                >
                  Discharge
                </Button>
              </>
            ) : null}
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
      </header>

      {isError ? (
        <div className="ipd-card">
          <div className="ipd-card__body">
            <QueryFeedback isError error={error} onRetry={refetch} />
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="ipd-card">
          <div className="ipd-card__body" style={{ display: 'grid', gap: '0.4rem' }}>
            <div className="ipd-skeleton" />
            <div className="ipd-skeleton" />
            <div className="ipd-skeleton" />
          </div>
        </div>
      ) : !admission ? (
        <EmptyState
          title="Admission not found"
          description="This admission may have been removed or you may not have access."
        />
      ) : (
        <div className="ipd-pd-stack">
          <div className="ipd-detail-layout__columns">
            <div className="ipd-card">
              <div className="ipd-card__head ipd-pd-head">
                <div className="ipd-pd-head__left">
                  <h2 className="ipd-card__title">Admission details</h2>
                </div>
              </div>
              <div className="ipd-card__body ipd-pd-body">
                <dl className="ipd-detail-layout__facts">
                  <Field label="Admission No.">{admission.admission_no}</Field>
                  <Field label="Patient ID">{admission.patient_uid}</Field>
                  <Field label="Ward / Bed">
                    {admission.ward_name || '—'} / {admission.bed_number || '—'}
                  </Field>
                  <Field label="Admitted">
                    {admittedAt}
                  </Field>
                  <Field label="Discharged">
                    {dischargedAt}
                  </Field>
                  <Field label="Length of stay">
                    {admission.length_of_stay_days != null
                      ? `${admission.length_of_stay_days} day(s)`
                      : '—'}
                  </Field>
                </dl>

              </div>
              <footer className="ipd-detail-layout__billing">
                <span className={`ipd-detail-layout__pay-status ipd-detail-layout__pay-status--${paymentStatusKey}`}>
                  {paymentStatusLabel}
                </span>
                <span className="ipd-detail-layout__balance">
                  Balance <strong>{money(balanceDue, 2)}</strong>
                </span>
                <button type="button" className="ipd-detail-layout__bill-link" onClick={goToBilling}>
                  {billActionLabel}
                </button>
              </footer>
            </div>

            <section className="ipd-card">
              <div className="ipd-card__head ipd-pd-head"><h2 className="ipd-card__title">Care team</h2></div>
              <div className="ipd-card__body ipd-pd-body">
                <AdmissionCareTeamEditor
                  admission={admission}
                  visits={visits}
                  careTeam={data?.care_team ?? []}
                  canEdit={canAdmit && admitted}
                  compact
                  associatedRoleLabel="Secondary"
                />
              </div>
            </section>
          </div>
            <div className="ipd-card">
              <div className="ipd-card__head">
                <h2 className="ipd-card__title">Doctor visits</h2>
                <span className="ipd-detail-layout__visit-count">
                  {visits.length} {visits.length === 1 ? 'visit' : 'visits'}
                </span>
              </div>
              {visits.length === 0 ? (
                <div className="ipd-card__body">
                  <p className="ipd-pd-muted">No doctor visits recorded.</p>
                </div>
              ) : (
                <div className="ipd-table-wrap">
                  <table className="ipd-table ipd-table--dense ipd-table--stack">
                    <thead>
                      <tr>
                        <th>Doctor</th>
                        <th>Visited</th>
                        <th>Charge</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visits.map((visit) => (
                        <tr key={visit.id}>
                          <td data-label="Doctor">{formatPersonName(visit.doctor_name) || '—'}</td>
                          <td data-label="Visited">{displayDateTime(visit.visited_at)}</td>
                          <td data-label="Charge" className="ipd-detail-layout__charge">
                            {money(visit.charge)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          {bills.length > 0 && (
            <details className="ipd-card ipd-detail-layout__invoices">
              <summary>Generated bills</summary>
              <div className="ipd-pd-bill-list">
                {bills.map((bill) => {
                  const methodRaw = String(bill.payment_mode || '').trim();
                  const methodLabel = methodRaw
                    ? methodRaw.charAt(0).toUpperCase() + methodRaw.slice(1).toLowerCase()
                    : '—';
                  return (
                  <Link
                    key={bill.id}
                    to={ROUTES.IPD_BILL_VIEW.replace(
                      ':billId',
                      String(bill.id)
                    )}
                    className="ipd-pd-bill-row"
                  >
                    <div className="ipd-pd-bill-row__main">
                      <span className="ipd-pd-bill-row__no">
                        {bill.bill_number}
                      </span>
                      <IpdStatusBadge status={bill.payment_status} />
                    </div>
                    <div className="ipd-pd-bill-row__amounts">
                      <span>
                        <em>Total</em> {formatCurrency(bill.grand_total, { empty: '—' })}
                      </span>
                      <span>
                        <em>Paid</em> {formatCurrency(bill.paid_amount, { empty: '—' })}
                      </span>
                      <span>
                        <em>Due</em> {formatCurrency(bill.balance_due, { empty: '—' })}
                      </span>
                      <span>
                        <em>Method</em> {methodLabel}
                      </span>
                    </div>
                  </Link>
                  );
                })}
              </div>
            </details>
          )}

          {payClaimInsurance ? (
            <div className="ipd-card">
              <div className="ipd-card__head">
                <h2 className="ipd-card__title">Insurance</h2>
                <div className="ipd-form-actions">
                  <span className="ipd-ins-chip ipd-ins-chip--coverage">
                    {payClaimInsurance.coverage}
                  </span>
                </div>
              </div>
              <div className="ipd-card__body">
                <dl className="ipd-claim-ins-grid">
                  <Field label="Insurance Company">{payClaimInsurance.insurer}</Field>
                  <Field label="Policy Number">{payClaimInsurance.policyNo}</Field>
                  <Field label="Policy Holder">{formatPersonName(payClaimInsurance.policyHolder)}</Field>
                  <Field label="Relationship">{payClaimInsurance.relationship}</Field>
                  <Field label="Policy Coverage Amount">
                    {formatCurrency(payClaimInsurance.claimedAmount, { empty: '—' })}
                  </Field>
                  <Field label="Estimated Claim Amount">
                    {formatCurrency(payClaimInsurance.estimateAmount, { empty: '—' })}
                  </Field>
                </dl>
                <p className="ipd-page__subtitle" style={{ marginTop: '0.75rem' }}>
                  Billing and payments use the standard self-pay flow. Insurance
                  details are stored on this profile for reimbursement reference.
                </p>
              </div>
            </div>
          ) : null}

        </div>
      )}

    </div>
  );
}
