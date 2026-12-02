/**
 * Assign bed modal — admits patient onto an available bed (POST /ipd/admissions).
 */

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Button } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { usePatientsQuery } from '@/shared/hooks/queries/usePatientQuery';
import { asPatientList } from '@/shared/hooks/queries/listDataUtils';
import { toast } from '@/shared/utils/toast';
import {
  useCreateIpdAdmissionMutation,
  useIpdBedsQuery,
  useIpdDepartmentsQuery,
  useIpdDoctorsByDepartmentQuery,
} from '@/features/ipd/hooks/useIpdQuery';
import { useIpdWardOptions } from '@/features/ipd/hooks/useIpdWardOptions';
import { useIpdBedRateLookup } from '@/features/ipd/hooks/useIpdBedRateLookup';
import { toIsoAdmissionDate } from '@/features/ipd/utils/ipdFormat';
import { formatCurrency } from '@/shared/utils/formatCurrency';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import {
  BED_TYPE_OPTIONS,
  filterBedsByType,
} from '@/shared/utils/bedTypeOverlay';

const INITIAL = {
  patientSearch: '',
  patientDbId: '',
  ward: '',
  bedType: 'single',
  bedId: '',
  departmentId: '',
  doctorId: '',
  admissionDate: new Date().toISOString().slice(0, 10),
};

export default function BedAssignModal({
  open,
  onClose,
  initialWard = '',
  initialBedId = '',
}) {
  const navigate = useNavigate();
  const [values, setValues] = useState(INITIAL);
  const [error, setError] = useState('');
  const admitMutation = useCreateIpdAdmissionMutation();

  useEffect(() => {
    if (!open) return;
    setValues((prev) => ({
      ...prev,
      ward: initialWard || '',
      bedId: initialBedId ? String(initialBedId) : '',
    }));
    setError('');
  }, [open, initialWard, initialBedId]);

  const debouncedSearch = useDebouncedValue(values.patientSearch, 300);
  const patientsQuery = usePatientsQuery({
    fetchAll: false,
    search: debouncedSearch,
    page: 1,
    limit: 8,
    enabled: open && debouncedSearch.trim().length >= 2,
  });
  const patientOptions = asPatientList(patientsQuery.data);

  const bedsQuery = useIpdBedsQuery({
    ward: values.ward || undefined,
    status: 'available',
    bed_type: values.bedType || undefined,
  });
  const availableBeds = useMemo(() => {
    const beds = (bedsQuery.data?.beds ?? []).filter(
      (bed) => bed.status === 'available',
    );
    return filterBedsByType(beds, values.bedType);
  }, [bedsQuery.data, values.bedType]);
  const { wardOptions, isLoading: wardsLoading } = useIpdWardOptions();
  const { getRate } = useIpdBedRateLookup();
  const departmentsQuery = useIpdDepartmentsQuery();
  const doctorsQuery = useIpdDoctorsByDepartmentQuery(values.departmentId || null);

  const reset = () => {
    setValues(INITIAL);
    setError('');
  };

  const handleClose = () => {
    reset();
    onClose?.();
  };

  const showPatientSuggestions =
    !values.patientDbId && debouncedSearch.trim().length >= 2;

  const selectPatient = (patient) => {
    setValues((prev) => ({
      ...prev,
      patientDbId: String(patient.dbId ?? ''),
      patientSearch: patient.name || prev.patientSearch,
    }));
    setError('');
  };

  const set = (key, value) => {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'ward' || key === 'bedType') next.bedId = '';
      if (key === 'patientSearch') next.patientDbId = '';
      if (key === 'departmentId') next.doctorId = '';
      return next;
    });
    setError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!values.patientDbId) {
      setError('Select a patient');
      return;
    }
    if (!values.bedId) {
      setError('Select an available bed');
      return;
    }

    try {
      const created = await admitMutation.mutateAsync({
        patient_id: Number(values.patientDbId),
        bed_id: Number(values.bedId),
        department_id: values.departmentId ? Number(values.departmentId) : null,
        doctor_id: values.doctorId ? Number(values.doctorId) : null,
        admission_date: toIsoAdmissionDate(values.admissionDate),
      });
      toast.success('Bed assigned and patient admitted');
      handleClose();
      navigate(
        ROUTES.IPD_PATIENT_DETAIL.replace(':admissionId', String(created.id))
      );
    } catch (err) {
      setError(err?.message || 'Could not assign bed');
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={handleClose}
      title="Assign Bed"
      footer={
        <div className="ipd-form-actions">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="ipd-assign-form"
            disabled={admitMutation.isPending}
          >
            {admitMutation.isPending ? 'Assigning…' : 'Confirm Assignment'}
          </Button>
        </div>
      }
    >
      <form id="ipd-assign-form" className="ipd-modal-form" onSubmit={onSubmit}>
        <p className="ipd-page__subtitle">
          Select a registered patient and an available bed to create an IPD admission.
        </p>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-assign-patient">
            Patient
          </label>
          <input
            id="ipd-assign-patient"
            className="ipd-input"
            placeholder="Search Patient by ID or Name"
            value={values.patientSearch}
            onChange={(e) => set('patientSearch', e.target.value)}
            autoComplete="off"
          />
          {showPatientSuggestions ? (
            patientsQuery.isLoading ? (
              <p className="ipd-assign-suggest__empty">Searching…</p>
            ) : patientOptions.length === 0 ? (
              <p className="ipd-assign-suggest__empty">No patients found</p>
            ) : (
              <ul className="ipd-assign-suggest" role="listbox" aria-label="Patient suggestions">
                {patientOptions.map((patient) => (
                  <li key={patient.dbId ?? patient.id}>
                    <button
                      type="button"
                      className="ipd-assign-suggest__item"
                      role="option"
                      onClick={() => selectPatient(patient)}
                    >
                      {formatPersonName(patient.name) || '—'}
                      {patient.id ? ` (${patient.id})` : ''}
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-assign-ward">
            Ward
          </label>
          <select
            id="ipd-assign-ward"
            className="ipd-select"
            value={values.ward}
            onChange={(e) => set('ward', e.target.value)}
            disabled={wardsLoading}
          >
            <option value="">
              {wardsLoading
                ? 'Loading wards…'
                : wardOptions.length === 0
                  ? 'No wards in inventory'
                  : 'Select ward…'}
            </option>
            {wardOptions.map((w) => {
              const rate = getRate(w);
              return (
                <option key={w} value={w}>
                  {rate != null ? `${w} · ${formatCurrency(rate, { empty: '—' })}/day` : w}
                </option>
              );
            })}
          </select>
        </div>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-assign-bed-type">
            Bed type
          </label>
          <select
            id="ipd-assign-bed-type"
            className="ipd-select"
            value={values.bedType}
            onChange={(e) => set('bedType', e.target.value)}
            disabled={!values.ward}
          >
            {BED_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-assign-bed">
            Bed
          </label>
          <select
            id="ipd-assign-bed"
            className="ipd-select"
            value={values.bedId}
            onChange={(e) => set('bedId', e.target.value)}
            disabled={!values.ward || bedsQuery.isLoading}
          >
            <option value="">
              {!values.ward
                ? 'Select ward first…'
                : bedsQuery.isLoading
                  ? 'Loading beds…'
                  : availableBeds.length === 0
                    ? `No available ${values.bedType} beds`
                    : 'Select bed…'}
            </option>
            {availableBeds.map((bed) => {
              const rate = getRate(bed);
              return (
                <option key={bed.id} value={bed.id}>
                  {rate != null
                    ? `${bed.bed_number} · ${formatCurrency(rate, { empty: '—' })}/day`
                    : bed.bed_number}
                </option>
              );
            })}
          </select>
        </div>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-assign-dept">
            Department
          </label>
          <select
            id="ipd-assign-dept"
            className="ipd-select"
            value={values.departmentId}
            onChange={(e) => set('departmentId', e.target.value)}
          >
            <option value="">
              {departmentsQuery.isLoading ? 'Loading…' : 'Optional…'}
            </option>
            {(departmentsQuery.data ?? []).map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
        </div>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-assign-doctor">
            Doctor
          </label>
          <select
            id="ipd-assign-doctor"
            className="ipd-select"
            value={values.doctorId}
            onChange={(e) => set('doctorId', e.target.value)}
            disabled={!values.departmentId || doctorsQuery.isLoading}
          >
            <option value="">
              {!values.departmentId
                ? 'Select Department First…'
                : doctorsQuery.isLoading
                  ? 'Loading doctors…'
                  : (doctorsQuery.data ?? []).length === 0
                    ? 'No doctors in department'
                    : 'Optional…'}
            </option>
            {(doctorsQuery.data ?? []).map((doc) => (
              <option key={doc.id} value={doc.id}>
                {formatPersonName(doc.name)}
              </option>
            ))}
          </select>
        </div>
        <div className="ipd-toolbar__field">
          <label className="ipd-toolbar__label" htmlFor="ipd-assign-date">
            Admission date
          </label>
          <input
            id="ipd-assign-date"
            type="date"
            className="ipd-input"
            value={values.admissionDate}
            onChange={(e) => set('admissionDate', e.target.value)}
          />
        </div>
        {error ? (
          <p className="ipd-field-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
