import { AlertTriangle } from 'lucide-react';
import { Label, SearchableSelect } from '@/shared/components/common';
import OpdBillBillingContextPanel from '@/features/opd/billing/components/OpdBillBillingContextPanel';
import OpdBillExistingBillAlert from '@/features/opd/billing/components/OpdBillExistingBillAlert';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';
import { formatPersonName } from '@/shared/utils/formatPersonName';

export default function OpdBillPatientSection({
  patientOptions,
  patientId,
  onPatientChange,
  onPatientSearchChange,
  patientSearchSynced = false,
  fieldErrors,
  selectedPatient,
  service,
  hasBillAppointment,
  patientApptsFetched,
  billingContext,
  duplicateBills,
  onOpenBill,
  onOpenOutstanding,
}) {
  const phone = selectedPatient?.phone;
  const outstanding = Number(billingContext?.outstanding ?? 0);
  const hasOutstandingDues = outstanding > 0.01;

  const showExistingWarning =
    Boolean(billingContext?.openTodayCount) ||
    Boolean(billingContext?.appointmentHasBill) ||
    (duplicateBills?.length ?? 0) > 0;

  return (
    <section className="opd-bill-section opd-bill-section--patient">
      <div className="opd-bill-section__heading">
        <span className="opd-bill-section__number">01</span>
        <h2>Patient &amp; appointment</h2>
      </div>
      <div className="opd-bill-section__body">
        <div className="opd-bill-patient-layout">
          <div className="opd-bill-patient-layout__controls">
            <div className="field-block">
              <Label>Select Patient *</Label>
              <SearchableSelect
                options={patientOptions}
                value={patientId}
                onChange={onPatientChange}
                onSearchChange={onPatientSearchChange}
                serverFiltered={patientSearchSynced}
                placeholder="Search by Name, Phone, or Patient ID..."
                className="max-w-lg"
                clearOnEmptyBlur
                error={fieldErrors.patientId}
              />
              {fieldErrors.amount && (
                <span className="field__error">{fieldErrors.amount}</span>
              )}
            </div>
          </div>

          <div className="opd-bill-patient-layout__summary">
            {selectedPatient ? (
              <>
                <div className="opd-bill-selected-patient">
                  <div className="opd-bill-selected-patient__avatar">
                    {(selectedPatient.name || '?').charAt(0)}
                  </div>
                  <div className="opd-bill-selected-patient__details">
                    <div>
                      <span>Selected patient</span>
                      <strong>{selectedPatient.name}</strong>
                    </div>
                    <div>
                      <span>Patient ID</span>
                      <strong>{selectedPatient.id}</strong>
                    </div>
                    {phone ? (
                      <div>
                        <span>Phone number</span>
                        <strong>{phone}</strong>
                      </div>
                    ) : null}
                    {service?.doctorName ? (
                      <div>
                        <span>Doctor</span>
                        <strong>{formatPersonName(service.doctorName)}</strong>
                      </div>
                    ) : null}
                  </div>
                </div>

              </>
            ) : null}
          </div>

          {selectedPatient ? (
            <OpdBillBillingContextPanel
              billingContext={billingContext}
              onOpenOutstanding={onOpenOutstanding}
              onOpenBill={onOpenBill}
            />
          ) : null}

          {selectedPatient && (hasOutstandingDues || showExistingWarning || (patientApptsFetched && !hasBillAppointment)) ? (
            <div className="opd-bill-patient-layout__notices">
              {hasOutstandingDues ? (
                <div className="opd-alert opd-alert--warn" role="alert">
                  <AlertTriangle size={16} aria-hidden />
                  <span>
                    Bill generation is blocked until the outstanding balance of{' '}
                    {formatOpdBillCurrency(outstanding)} is cleared. Use Outstanding Balance to
                    collect payment on unpaid bills.
                  </span>
                </div>
              ) : null}
              {showExistingWarning ? (
                <OpdBillExistingBillAlert
                  billingContext={billingContext}
                  duplicateBills={duplicateBills}
                  onOpenBill={onOpenBill}
                />
              ) : null}
              {patientApptsFetched && !hasBillAppointment ? (
                <div className="opd-alert opd-alert--warn opd-bill-appointment-warning" role="alert">
                  <AlertTriangle size={16} aria-hidden />
                  <span>No appointment for this patient</span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {selectedPatient && (
          <>
            {!patientApptsFetched ? (
              <p className="opd-bill__service-hint text-muted">Loading appointment details…</p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
