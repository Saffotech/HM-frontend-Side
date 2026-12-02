import { CalendarDays, Clock, FileText, Stethoscope, UserRound } from 'lucide-react';
import {
  useDepartmentsQuery,
  useDoctorsByDepartmentQuery,
} from '@/shared/hooks/queries/useOpdReferenceQuery';
import { useDoctorSlotsQuery } from '@/shared/hooks/queries/useAppointmentQuery';
import { BLOOD_GROUPS, GENDERS, ROUTES } from '@/shared/constants';
import {
  Button,
  Input,
  Label,
  Select,
  Textarea,
  MoneyAmount,
  TimeSlotGrid,
} from '@/shared/components/common';
import { formatAadhaarInput } from '@/shared/utils/validators';
import { normalizeEmailInput } from '@/shared/utils/credentials';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { formatAppointmentDisplay, todayIso } from '@/features/opd/utils/registerPatientUtils';
import { useRegisterPatientFlow } from '@/features/opd/hooks/useRegisterPatientFlow';
import RegisterPatientStepIndicator from '@/features/opd/components/register/RegisterPatientStepIndicator';
import RegisterPatientBillModal from '@/features/opd/components/register/RegisterPatientBillModal';
import RegisterPatientSuccessModal from '@/features/opd/components/register/RegisterPatientSuccessModal';
import RegisterPhoneField from '@/features/opd/components/register/RegisterPhoneField';
import './RegisterPatientPage.css';

export default function RegisterPatientPage() {
  const flow = useRegisterPatientFlow();
  const {
    form,
    errors,
    set,
    stage,
    setStage,
    billPreview,
    paymentAmount,
    setPaymentAmount,
    paymentMode,
    paymentRef,
    paymentRefError,
    setPaymentRef,
    setPaymentRefError,
    appointmentDateStr,
    setAppointmentDateStr,
    appointmentTime,
    setAppointmentTime,
    successData,
    existingPatient,
    setExistingPatient,
    revisitConfirmed,
    setRevisitConfirmed,
    isRevisitPatient,
    isSaving,
    billedRegistrationFee,
    billedTotal,
    handlePhoneBlur,
    resetAppointmentSlot,
    handleDoctorChange,
    getOnSubmit,
    confirmPayment,
    handlePaymentModeChange,
    navigate,
  } = flow;

  const { data: departments = [] } = useDepartmentsQuery();
  const { data: doctors = [] } = useDoctorsByDepartmentQuery(form.deptId);
  const selectedDoctor = doctors.find((d) => String(d.id) === String(form.doctorId));
  const selectedDept = departments.find((d) => String(d.id) === String(form.deptId));

  const {
    data: apiSlots = [],
    isLoading: slotsLoading,
    isError: slotsError,
  } = useDoctorSlotsQuery({
    doctorId: form.doctorId,
    departmentId: form.deptId,
    date: appointmentDateStr,
    enabled: Boolean(appointmentDateStr && form.doctorId && form.deptId),
  });

  const feeTotal = selectedDoctor ? billedTotal : 0;

  const appointmentDateObj = appointmentDateStr
    ? new Date(`${appointmentDateStr}T12:00:00`)
    : null;

  return (
    <div className="register-patient register-patient-page page-container">
        <header className="register-page__header">
          <div className="register-page__intro">
            <h2 className="page-title">Register New Patient</h2>
          </div>
          <RegisterPatientStepIndicator stage={stage} />
        </header>

        <div className="card register-page__card">
          <form onSubmit={getOnSubmit(selectedDoctor)} className="register-form">
            <section className="register-section" aria-labelledby="register-patient-heading">
              <header className="register-section__head">
                <span className="register-section__icon" aria-hidden>
                  <UserRound size={15} />
                </span>
                <h3 id="register-patient-heading" className="register-section__title">Patient details</h3>
              </header>
              <div className="register-section__body">
                <div className="form-grid">
                  <Input
                    id="register-name"
                    label="Full Name *"
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                    error={errors.name}
                    placeholder="Patient name"
                    autoComplete="name"
                    required
                  />
                  <Select
                    id="register-gender"
                    label="Gender *"
                    value={form.gender}
                    onChange={(v) => set('gender', v)}
                    error={errors.gender}
                    placeholder="Select gender"
                    required
                    options={GENDERS.map((g) => ({ value: g, label: g }))}
                  />
                  <RegisterPhoneField
                    id="register-phone"
                    phoneCode={form.phoneCode}
                    phone={form.phone}
                    onPhoneCodeChange={(code) => set('phoneCode', code)}
                    onPhoneChange={(value) => {
                      set('phone', value);
                      if (existingPatient) setExistingPatient(null);
                      if (revisitConfirmed) setRevisitConfirmed(false);
                    }}
                    onBlur={handlePhoneBlur}
                    error={errors.phone}
                  />
                  <Input
                    id="register-dob"
                    type="date"
                    label="Date of Birth *"
                    value={form.dob}
                    onChange={(e) => set('dob', e.target.value)}
                    max={todayIso()}
                    error={errors.dob}
                    required
                  />
                  <Input
                    id="register-email"
                    type="email"
                    label={isRevisitPatient ? 'Email' : 'Email *'}
                    value={form.email}
                    onChange={(e) => set('email', normalizeEmailInput(e.target.value))}
                    placeholder="Enter Your Email"
                    autoComplete="email"
                    error={errors.email}
                    required={!isRevisitPatient}
                  />
                  <Select
                    id="register-blood"
                    label="Blood Group"
                    value={form.bloodGroup}
                    onChange={(v) => set('bloodGroup', v)}
                    placeholder="Optional"
                    options={[
                      { value: '', label: 'None' },
                      ...BLOOD_GROUPS.map((b) => ({ value: b, label: b })),
                    ]}
                  />
                  <Input
                    id="register-aadhaar"
                    label="Aadhaar *"
                    value={form.aadhaar}
                    onChange={(e) => set('aadhaar', formatAadhaarInput(e.target.value))}
                    placeholder="XXXX-XXXX-XXXX"
                    error={errors.aadhaar}
                    required
                  />
                  <Input
                    id="register-state"
                    label="State"
                    value={form.state}
                    onChange={(e) => set('state', e.target.value)}
                    placeholder="State"
                    autoComplete="address-level1"
                  />
                  <Textarea
                    className="form-grid--full"
                    label="Address"
                    value={form.address}
                    onChange={(e) => set('address', e.target.value)}
                    placeholder="Street, area, city"
                    rows={2}
                  />
                </div>
                {existingPatient?.found && existingPatient?.patient && !revisitConfirmed && (
                  <div className="register-revisit-hint">
                    <p>
                      A patient with this phone is on file:{' '}
                      <strong>{formatPersonName(existingPatient.patient.name)}</strong> ({existingPatient.patient.id}).
                      Duplicate detection uses Aadhaar — you can still register a new patient with a
                      different Aadhaar.
                    </p>
                    <Button type="button" variant="outline" size="sm" onClick={() => setRevisitConfirmed(true)}>
                      Record as revisit for this patient
                    </Button>
                  </div>
                )}
                {isRevisitPatient && existingPatient?.patient && (
                  <p className="register-revisit-hint register-revisit-hint--active">
                    Revisit for <strong>{formatPersonName(existingPatient.patient.name)}</strong> (
                    {existingPatient.patient.id}) — registration fee waived.{' '}
                    <button
                      type="button"
                      className="register-revisit-hint__cancel"
                      onClick={() => setRevisitConfirmed(false)}
                    >
                      Cancel revisit
                    </button>
                  </p>
                )}
              </div>
            </section>

            <section className="register-section" aria-labelledby="register-visit-heading">
              <header className="register-section__head">
                <span className="register-section__icon" aria-hidden>
                  <Stethoscope size={15} />
                </span>
                <div>
                  <h3 id="register-visit-heading" className="register-section__title">Department & doctor</h3>
                  <p className="register-section__hint">The visit is booked when registration is completed.</p>
                </div>
              </header>
              <div className="register-section__body">
                <div className="form-grid">
                  <Select
                    id="register-dept"
                    label="Department *"
                    value={form.deptId}
                    onChange={(v) => {
                      set('deptId', v);
                      set('doctorId', '');
                      resetAppointmentSlot();
                    }}
                    error={errors.deptId}
                    placeholder="Select department"
                    required
                    options={departments.map((d) => ({ value: d.id, label: d.name }))}
                  />
                  <Select
                    id="register-doctor"
                    label="Doctor *"
                    value={form.doctorId}
                    onChange={handleDoctorChange}
                    disabled={!form.deptId}
                    error={errors.doctorId}
                    placeholder={form.deptId ? 'Select doctor' : 'Choose a department first'}
                    required
                    options={doctors.map((d) => ({
                      value: d.id,
                      label: `Dr. ${formatPersonName(d.name)} — ${formatCurrency(d.fee)}`,
                    }))}
                  />
                </div>

                {selectedDoctor && (
                  <div className="register-booking">
                    <div className="fee-box fee-box--compact">
                      <p className="fee-box__line">
                        Registration: {formatCurrency(billedRegistrationFee)} + Consultation:{' '}
                        {formatCurrency(selectedDoctor.fee)}
                      </p>
                      <p className="fee-box__total">
                        Total: <MoneyAmount amount={feeTotal} strong />
                      </p>
                    </div>

                    <section className="register-appointment" aria-labelledby="register-appointment-title">
                      <div className="register-appointment__header">
                        <CalendarDays size={18} className="register-appointment__icon" aria-hidden />
                        <div className="register-appointment__header-text">
                          <h3 id="register-appointment-title">Appointment with Dr. {selectedDoctor.name}</h3>
                        </div>
                      </div>

                      <div className="register-appointment__controls">
                        <Input
                          id="register-appointment-date"
                          type="date"
                          label="Appointment Date *"
                          value={appointmentDateStr}
                          onChange={(e) => {
                            setAppointmentDateStr(e.target.value);
                            setAppointmentTime('');
                          }}
                          min={todayIso()}
                          error={errors.appointmentDate}
                          className="register-appointment__date"
                        />
                        {appointmentTime && (
                          <p className="register-appointment__selected">
                            <Clock size={14} aria-hidden />
                            Selected: <strong>{appointmentTime}</strong>
                          </p>
                        )}
                      </div>

                      {appointmentDateStr && (
                        <div
                          id="register-appointment-slots"
                          className="register-appointment__slots"
                          data-field="appointmentTime"
                        >
                          <div className="register-appointment__slots-head">
                            <Label>Available Time Slots *</Label>
                            <span className="register-appointment__date-label text-muted">
                              {formatAppointmentDisplay(appointmentDateStr)}
                            </span>
                          </div>
                          <TimeSlotGrid
                            date={appointmentDateObj}
                            doctorId={form.doctorId}
                            departmentId={form.deptId}
                            selectedTime={appointmentTime}
                            onSelectTime={setAppointmentTime}
                            apiSlots={apiSlots}
                            useApiSlots
                            slotsLoading={slotsLoading}
                            slotsError={slotsError}
                          />
                          {errors.appointmentTime ? (
                            <p className="field__error" role="alert">
                              {errors.appointmentTime}
                            </p>
                          ) : null}
                        </div>
                      )}
                    </section>
                  </div>
                )}
              </div>
            </section>

            <footer className="register-form__footer">
              <p className="register-form__footer-note">Fields marked * are required. Payment is collected on the next step.</p>
              <Button
                type="submit"
                disabled={isSaving}
                className="register-form__submit"
                size="lg"
              >
                <FileText size={18} /> {isSaving ? 'Saving...' : 'Generate Bill'}
              </Button>
            </footer>
          </form>
        </div>

        <RegisterPatientBillModal
          isOpen={stage === 'bill'}
          billPreview={billPreview}
          paymentAmount={paymentAmount}
          paymentMode={paymentMode}
          paymentRef={paymentRef}
          paymentRefError={paymentRefError}
          isSaving={isSaving}
          onClose={() => setStage('form')}
          onPaymentAmountChange={setPaymentAmount}
          onPaymentModeChange={handlePaymentModeChange}
          onPaymentRefChange={(value) => {
            setPaymentRef(value);
            if (paymentRefError) setPaymentRefError('');
          }}
          onConfirm={() => confirmPayment(selectedDoctor, selectedDept)}
        />

        <RegisterPatientSuccessModal
          isOpen={stage === 'success'}
          successData={successData}
          onClose={() => navigate(ROUTES.PATIENTS)}
        />
      </div>
  );
}
