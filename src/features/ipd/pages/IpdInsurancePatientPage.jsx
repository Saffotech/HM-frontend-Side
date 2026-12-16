import { confirmedInsuranceCover } from '@/features/ipd/utils/insurancePaymentValidation';
import { getClaimStatusLabel } from '@/features/ipd/utils/claimStatusConstants';
/**
 * Insurance patient profile — same layout as the self-pay admission profile.
 * Insurance policy, claim, and payment data stay on this page.
 */

import IpdBillingHistoryButton from '@/features/ipd/components/IpdBillingHistoryButton';
import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useLocation, useNavigate, useParams, Link } from 'react-router-dom';
import { Button, EmptyState, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { toast } from '@/shared/utils/toast';
import AdmissionCareTeamEditor from '@/features/ipd/components/AdmissionCareTeamEditor';
import EditInsuranceModal from '@/features/ipd/components/EditInsuranceModal';
import IpdStatusBadge from '@/features/ipd/components/IpdStatusBadge';
import useIpdBackNavigation from '@/features/ipd/hooks/useIpdBackNavigation';
import {
  useIpdInsurancePatientQuery,
  useUpdateIpdInsurancePatientMutation,
} from '@/features/ipd/hooks/useIpdBillingQuery';
import { useIpdAdmissionDetailQuery } from '@/features/ipd/hooks/useIpdQuery';
import { useIpdPermissionSet } from '@/features/ipd/hooks/useIpdPermission';
import { formatIpdDateTime } from '@/features/ipd/utils/ipdFormat';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { mapInsuranceClaim } from '@/features/ipd/utils/mapInsuranceApi';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import './IpdPatientDetailPage.css';
import './IpdInsurancePatientPage.css';

function Field({ label, children, wide = false }) {
  return (
    <div className={`ipd-pd-field${wide ? ' ipd-pd-field--wide' : ''}`}>
      <dt>{label}</dt>
      <dd>{children ?? '—'}</dd>
    </div>
  );
}

function pickAdmissionId(...sources) {
  for (const source of sources) {
    const value = source?.admission_id ?? source?.admissionId ?? null;
    if (value != null && String(value).trim() !== '') return value;
  }
  return null;
}

function displayDateTime(raw) {
  if (raw == null || raw === '' || raw === '—') return '—';
  const formatted = formatIpdDateTime(raw);
  return formatted.replace(/,\s*0(\d:)/, ', $1').replace(/^0(\d )/, '$1');
}

export default function IpdInsurancePatientPage() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const goBack = useIpdBackNavigation(
    `${ROUTES.IPD_PATIENTS}?paymentType=insurance_cashless`,
  );
  const { canAdmit } = useIpdPermissionSet();

  const patientQuery = useIpdInsurancePatientQuery(patientId);
  const updatePatientMutation = useUpdateIpdInsurancePatientMutation();
  const navAdmit = location.state?.insuranceAdmit;

  const admissionId =
    pickAdmissionId(
      patientQuery.data?.patient,
      patientQuery.data?.claim,
      navAdmit?.patient,
      navAdmit?.claim,
    ) ?? navAdmit?.admission?.id ?? null;
  const admissionQuery = useIpdAdmissionDetailQuery(admissionId);

  const { patient, claim: seedClaim } = useMemo(() => {
    if (patientQuery.data?.patient && patientQuery.data?.claim) {
      const rawPatient = patientQuery.data.patient;
      return {
        patient: {
          id: rawPatient.id ?? rawPatient.uhid,
          patientId: rawPatient.patient_id ?? rawPatient.patientId ?? null,
          patientName:
            formatPersonName(rawPatient.patientName) ??
            formatPersonName(rawPatient.patient_name),
          ageGender: rawPatient.ageGender ?? rawPatient.age_gender,
          phone: rawPatient.phone,
          uhid: rawPatient.uhid,
          coverage: rawPatient.coverage,
          registeredOn: rawPatient.registeredOn ?? rawPatient.registered_on,
          availableSi: rawPatient.availableSi ?? rawPatient.available_si,
          policyStatus: rawPatient.policyStatus ?? rawPatient.policy_status,
          insurer: rawPatient.insurer,
          policyNo: rawPatient.policyNo ?? rawPatient.policy_no,
        },
        claim: mapInsuranceClaim(patientQuery.data.claim),
      };
    }
    if (navAdmit?.patient && navAdmit?.claim) {
      return { patient: navAdmit.patient, claim: mapInsuranceClaim(navAdmit.claim) };
    }
    return { patient: null, claim: null };
  }, [patientQuery.data, navAdmit]);

  const [editOpen, setEditOpen] = useState(false);
  const [insurance, setInsurance] = useState(null);

  const claim = useMemo(() => {
    if (!seedClaim) return null;
    return { ...seedClaim, ...(insurance ?? {}) };
  }, [seedClaim, insurance]);

  const liveAdmission = admissionQuery.data?.admission ?? null;
  const visits = admissionQuery.data?.doctor_visits ?? [];
  const careTeam = admissionQuery.data?.care_team ?? [];
  const bills = useMemo(() => admissionQuery.data?.bills ?? [], [admissionQuery.data?.bills]);
  const fallbackAdmission =
    !liveAdmission && claim
      ? {
          id: admissionId,
          admission_no: claim.ipdId,
          patient_uid: patient?.uhid,
          ward_name: null,
          bed_number: null,
          doctor_name: claim.doctor,
          department_name: '—',
          status: null,
        }
      : null;
  const admission = liveAdmission ?? fallbackAdmission;
  const admitted = liveAdmission?.status === 'admitted';
  const wardBed = liveAdmission
    ? `${liveAdmission.ward_name || '—'} / ${liveAdmission.bed_number || '—'}`
    : claim?.wardRoom || '—';

  const goToBilling = () => {
    if (!patient?.id) return;
    navigate(
      ROUTES.IPD_INSURANCE_BILLING.replace(':patientId', patient.id) +
        (admissionId ? '?admissionId=' + encodeURIComponent(admissionId) : ''),
      { state: location.state },
    );
  };

  if (patientQuery.isLoading) {
    return (
      <div className="ipd-page ipd-page--compact ipd-detail-layout">
        <h1 className="ipd-detail-layout__page-label">Patient profile</h1>
        <QueryFeedback isLoading />
      </div>
    );
  }

  if (patientQuery.isError) {
    return (
      <div className="ipd-page ipd-page--compact ipd-detail-layout">
        <h1 className="ipd-detail-layout__page-label">Patient profile</h1>
        <QueryFeedback
          isError
          error={patientQuery.error}
          onRetry={patientQuery.refetch}
        />
      </div>
    );
  }

  if (!patient || !claim) {
    return (
      <div className="ipd-page ipd-page--compact ipd-detail-layout">
        <h1 className="ipd-detail-layout__page-label">Patient profile</h1>
        <EmptyState
          title="Patient not found"
          description="This insurance patient record is not available."
          actionLabel="Back to patients"
          onAction={goBack}
        />
      </div>
    );
  }

  const patientName = formatPersonName(patient.patientName) || 'Patient Details';
  const initials =
    patientName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '—';
  const admittedAt = liveAdmission?.admitted_at
    ? displayDateTime(liveAdmission.admitted_at)
    : displayDateTime(claim.admissionDate);
  const dischargedAt = liveAdmission?.discharged_at
    ? displayDateTime(liveAdmission.discharged_at)
    : liveAdmission?.status === 'admitted'
      ? 'Still admitted'
      : displayDateTime(claim.dischargeDate);
  const money = (amount, minimumFractionDigits = 0) =>
    formatCurrency(amount, { empty: '—', minimumFractionDigits });

  const balanceDue = claim.patientBalance ?? claim.patient_balance ?? null;
  const hospitalOutstanding = claim.hospitalOutstanding ?? claim.hospital_outstanding;
  const patientPaid = Number(
    claim.patientPaidTotal ?? claim.patient_paid_total ?? claim.patientPaid ?? 0,
  );
  const insurancePaid = Number(claim.insurancePaid ?? claim.insurance_paid ?? 0);
  const hasPayment = patientPaid > 0.01 || insurancePaid > 0.01;
  const paymentStatusLabel = hospitalOutstanding == null
    ? '—'
    : Number(hospitalOutstanding) <= 0.01 && hasPayment
      ? 'Paid'
      : hasPayment ? 'Partially paid' : 'Unpaid';
  const paymentStatusKey =
    paymentStatusLabel === 'Paid'
      ? 'paid'
      : paymentStatusLabel === 'Partially paid'
        ? 'partial'
        : 'unpaid';
  const billActionLabel =
    admitted && Number(balanceDue) > 0.01 ? 'Collect / Open bill' : 'View bill';
  const historyPatientId =
    patient.patientId ??
    patientQuery.data?.patient?.patient_id ??
    liveAdmission?.patient_id ??
    patient.id;
  const policyStatus = claim.policyStatus || patient.policyStatus || '—';

  return (
    <div className="ipd-page ipd-page--compact ipd-detail-layout ipd-ins-patient">
      <h1 className="ipd-detail-layout__page-label">Patient profile</h1>
      <header className="ipd-card ipd-detail-layout__header">
        <div className="ipd-detail-layout__identity">
          <span className="ipd-detail-layout__avatar" aria-hidden="true">{initials}</span>
          <div>
            <div className="ipd-detail-layout__name">
              <h2>{patientName}</h2>
              {liveAdmission?.status ? <IpdStatusBadge status={liveAdmission.status} /> : null}
              <span className="ipd-ins-chip ipd-ins-chip--coverage">{patient.coverage || claim.coverage}</span>
            </div>
          </div>
        </div>
        <div className="ipd-form-actions">
          <IpdBillingHistoryButton
            admissionId={admissionId}
            patientId={historyPatientId}
            label="Billing Summary"
            showIcon={false}
          />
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
            variant="secondary"
            size="sm"
            className="ipd-action ipd-action--edit-insurance"
            onClick={() => setEditOpen(true)}
          >
            Edit Insurance
          </Button>
          {admitted && admissionId ? (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                navigate(
                  ROUTES.IPD_DISCHARGE_ADMISSION.replace(':admissionId', String(admissionId)),
                )
              }
            >
              Discharge
            </Button>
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

      <div className="ipd-pd-stack">
        <div className="ipd-detail-layout__columns">
          <div className="ipd-card">
            <div className="ipd-card__head ipd-pd-head">
              <h2 className="ipd-card__title">Admission details</h2>
            </div>
            <div className="ipd-card__body ipd-pd-body">
              <dl className="ipd-detail-layout__facts">
                <Field label="Admission No.">{liveAdmission?.admission_no || claim.ipdId}</Field>
                <Field label="Patient ID">{liveAdmission?.patient_uid || patient.uhid}</Field>
                <Field label="Age / Gender">{patient.ageGender || claim.ageGender}</Field>
                <Field label="Phone">{patient.phone}</Field>
                <Field label="Doctor">{formatPersonName(liveAdmission?.doctor_name || claim.doctor)}</Field>
                <Field label="Department">{liveAdmission?.department_name || '—'}</Field>
                <Field label="Ward / Bed">{wardBed}</Field>
                <Field label="Admitted">{admittedAt}</Field>
                <Field label="Discharged">{dischargedAt}</Field>
                <Field label="Length of stay">
                  {liveAdmission?.length_of_stay_days != null
                    ? `${liveAdmission.length_of_stay_days} day(s)`
                    : '—'}
                </Field>
                <Field label="Registered on">{patient.registeredOn || claim.createdLabel}</Field>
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
            <div className="ipd-card__head ipd-pd-head">
              <h2 className="ipd-card__title">Care team</h2>
            </div>
            <div className="ipd-card__body ipd-pd-body">
              {admissionQuery.isLoading ? (
                <div className="ipd-pl-skeletons">
                  <div className="ipd-skeleton" />
                  <div className="ipd-skeleton" />
                </div>
              ) : admissionQuery.isError ? (
                <p className="ipd-pd-muted">
                  Admission detail could not be loaded. Care team add/remove needs a live admission.
                </p>
              ) : (
                <AdmissionCareTeamEditor
                  admission={admission}
                  visits={visits}
                  careTeam={careTeam}
                  canEdit={canAdmit && admitted}
                  compact
                  associatedRoleLabel="Secondary"
                />
              )}
            </div>
          </section>
        </div>

        <details className="ipd-card ipd-insurance-details">
          <summary className="ipd-card__head ipd-pd-head">
            <h2 className="ipd-card__title ipd-pd-head__left">
              Insurance details
              <span className="ipd-ins-chip ipd-ins-chip--active">{policyStatus}</span>
            </h2>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <div className="ipd-card__body ipd-pd-body">
            <dl className="ipd-detail-layout__facts ipd-detail-layout__facts--split">
              <Field label="Coverage">{patient.coverage || claim.coverage}</Field>
              <Field label="Policy status">{policyStatus}</Field>
              <Field label="Insurance Company">{claim.insurer || patient.insurer}</Field>
              <Field label="Policy Number">{claim.policyNo || patient.policyNo}</Field>
              <Field label="Policy Holder">{formatPersonName(claim.policyHolder)}</Field>
              <Field label="Relationship">{claim.relationship}</Field>
              <Field label="Policy Coverage Amount">{money(claim.claimed, 2)}</Field>
              <Field label="Estimated Claim Amount">{money(claim.estimateAmount, 2)}</Field>
              <Field label="Approved Amount">{money(claim.approved, 2)}</Field>
              <Field label="Claim status">
                {getClaimStatusLabel(claim.claimStatus ?? claim.claim_status)}
              </Field>
              <Field label="Insurance Covered">{money(confirmedInsuranceCover(claim), 2)}</Field>
              <Field label="Patient Payable">{money(claim.patientShare ?? claim.patient_share, 2)}</Field>
              <Field label="Claim type">{claim.claim_type || claim.coverage_type || claim.coverage}</Field>
            </dl>
          </div>
        </details>

        <div className="ipd-card">
          <div className="ipd-card__head">
            <h2 className="ipd-card__title">Doctor visits</h2>
            <span className="ipd-detail-layout__visit-count">
              {visits.length} {visits.length === 1 ? 'visit' : 'visits'}
            </span>
          </div>
          {admissionQuery.isLoading ? (
            <div className="ipd-card__body">
              <div className="ipd-skeleton" />
            </div>
          ) : visits.length === 0 ? (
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
                    to={ROUTES.IPD_BILL_VIEW.replace(':billId', String(bill.id))}
                    className="ipd-pd-bill-row"
                  >
                    <div className="ipd-pd-bill-row__main">
                      <span className="ipd-pd-bill-row__no">{bill.bill_number}</span>
                      <IpdStatusBadge status={bill.payment_status} />
                    </div>
                    <div className="ipd-pd-bill-row__amounts">
                      <span>
                        <em>Total</em> {money(bill.grand_total)}
                      </span>
                      <span>
                        <em>Paid</em> {money(bill.paid_amount)}
                      </span>
                      <span>
                        <em>Due</em> {money(bill.balance_due)}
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
      </div>

      <EditInsuranceModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initial={claim}
        onSave={async (next) => {
          try {
            await updatePatientMutation.mutateAsync({
              patientId,
              payload: next,
            });
            setInsurance((prev) => ({ ...(prev ?? {}), ...next }));
            toast.success('Insurance details updated');
          } catch {
            // mutationOnError already toasts
          }
        }}
      />
    </div>
  );
}
