import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import {
  usePatientsQuery,
  usePatientQuery,
  usePatientProfileQuery,
} from '@/shared/hooks/queries/usePatientQuery';
import { useBillsQuery, useCreateBillMutation } from '@/shared/hooks/queries/useBillingQuery';
import { usePatientAppointmentsQuery } from '@/shared/hooks/queries/useAppointmentQuery';
import { useDepartmentsQuery, useDoctorsByDepartmentQuery } from '@/shared/hooks/queries/useOpdReferenceQuery';
import {
  asPatientList,
  asBillList,
  asAppointmentList,
} from '@/shared/hooks/queries/listDataUtils';
import { Button, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import { calcBillTotals, generateBillId } from '@/shared/utils/billHelpers';
import {
  createOpdBillRecord,
  pickAppointmentForBillPrefill,
  resolveServiceFromAppointment,
} from '@/features/opd/billing/utils/opdBilling';
import {
  resolveTodayBills,
  buildBillingContextSummary,
  findLikelyDuplicateBills,
} from '@/features/opd/billing/utils/opdBillContextUtils';
import { toast } from '@/shared/utils/toast';
import { formatOpdBillCurrency } from '@/features/opd/billing/utils/opdBillCurrency';
import { validatePaymentTransactionRef } from '@/shared/utils/validators';
import {
  createEmptyBillLineRow,
  insertBillLineAtTop,
  isConsultationBillLine,
  syncConsultationBillLines,
} from '@/features/opd/billing/utils/opdBillFormUtils';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { useOpdPricingControls, useOpdPaymentControls, resolveConsultationFee as resolveConsultFee } from '@/features/opd/hooks/useOpdBillingSettingsQuery';
import OpdBillPatientSection from '@/features/opd/billing/components/OpdBillPatientSection';
import OpdBillItemsTable from '@/features/opd/billing/components/OpdBillItemsTable';
import OpdBillItemsStepFooter from '@/features/opd/billing/components/OpdBillItemsStepFooter';
import OpdBillItemsRecap from '@/features/opd/billing/components/OpdBillItemsRecap';
import OpdBillPaymentFooter from '@/features/opd/billing/components/OpdBillPaymentFooter';
import OpdBillSuccessModal from '@/features/opd/billing/components/OpdBillSuccessModal';
import OpdBillConfirmDialog from '@/features/opd/billing/components/OpdBillConfirmDialog';
import './OpdBillPage.css';
import { formatPersonName } from '@/shared/utils/formatPersonName';

const PATIENT_PAGE_SIZE = 50;

function isConsultationLine(name) {
  return isConsultationBillLine(name);
}

function isRegistrationLine(name) {
  const n = String(name || '')
    .trim()
    .toLowerCase();
  return n === 'registration fee' || n === 'registration';
}

export default function OpdBillPage() {
  const [patientSearch, setPatientSearch] = useState('');
  const debouncedPatientSearch = useDebouncedValue(patientSearch.trim(), 300);
  const patientSearchSynced = patientSearch.trim() === debouncedPatientSearch;

  const { data: patientsData, isLoading: lp, isError: ep, error: errP } = usePatientsQuery({
    fetchAll: false,
    search: debouncedPatientSearch || undefined,
    page: 1,
    limit: PATIENT_PAGE_SIZE,
    forBillSearch: true,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    keepPreviousData: true,
  });
  const patients = useMemo(() => asPatientList(patientsData), [patientsData]);
  const createBill = useCreateBillMutation();
  const {
    pricing,
    gstPercent,
    taxRate,
    allowManualPriceEntry,
    billItems: serviceCatalog,
    isLoading: serviceCatalogLoading,
    isError: serviceCatalogError,
    consultationEnabled,
  } = useOpdPricingControls();
  const { enabledPaymentModes } = useOpdPaymentControls();
  const isLoading = lp;
  const isError = ep;
  const error = errP;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [patientId, setPatientId] = useState('');
  const [deptId, setDeptId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [items, setItems] = useState([createEmptyBillLineRow()]);
  const [mode, setMode] = useState('Cash');
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [payLater, setPayLater] = useState(false);
  const [successBill, setSuccessBill] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [focusItemId, setFocusItemId] = useState(null);
  const itemsScrollRef = useRef(null);
  const prevItemsCountRef = useRef(1);
  const prefillDoneForPatientRef = useRef(null);
  const previousResolvedConsultRef = useRef(null);
  const [billAppointment, setBillAppointment] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [billStep, setBillStep] = useState('items');
  const pendingBillRef = useRef(null);

  const { data: departments = [] } = useDepartmentsQuery();
  const { data: doctors = [] } = useDoctorsByDepartmentQuery(deptId);
  const { data: patientDetail } = usePatientQuery(patientId);
  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === patientId) ?? patientDetail ?? null,
    [patients, patientId, patientDetail],
  );

  const patientProfileQuery = usePatientProfileQuery(selectedPatient?.dbId);
  const patientProfile = patientProfileQuery.data;
  const profilePatient = patientProfile?.patient;
  const displayPatient = useMemo(() => {
    if (!selectedPatient) return null;
    return {
      ...selectedPatient,
      age: selectedPatient.age ?? profilePatient?.age,
      gender: selectedPatient.gender ?? profilePatient?.gender,
      dob: selectedPatient.dob ?? profilePatient?.dob,
      phone: selectedPatient.phone ?? profilePatient?.phone,
      bloodGroup: selectedPatient.bloodGroup ?? profilePatient?.bloodGroup,
    };
  }, [selectedPatient, profilePatient]);

  const { data: patientApptsData, isFetched: patientApptsFetched } =
    usePatientAppointmentsQuery({
      patientUid: selectedPatient?.id,
      patientDbId: selectedPatient?.dbId,
      page: 1,
      limit: 20,
      forBillSearch: true,
      enabled: Boolean(selectedPatient?.dbId || selectedPatient?.id),
    });
  const patientAppointments = asAppointmentList(patientApptsData);
  const appointmentDbId = Number(billAppointment?.dbId);
  const hasBillAppointment =
    Number.isSafeInteger(appointmentDbId) && appointmentDbId > 0;
  const outstandingBalance = Number(patientProfile?.summary?.outstanding ?? 0);
  const hasOutstandingDues = outstandingBalance > 0.01;
  const admissionStatusReady =
    patientProfileQuery.isSuccess &&
    !patientProfileQuery.isFetching &&
    typeof patientProfile?.hasActiveIpdAdmission === 'boolean';
  const hasActiveIpdAdmission =
    patientProfile?.hasActiveIpdAdmission === true;
  const admissionStatusUnavailable = Boolean(selectedPatient) && (
    !selectedPatient.dbId ||
    patientProfileQuery.isError ||
    (patientProfileQuery.isSuccess &&
      typeof patientProfile?.hasActiveIpdAdmission !== 'boolean')
  );
  const admissionStatusLoading =
    Boolean(selectedPatient?.dbId) &&
    patientProfileQuery.isFetching &&
    !patientProfileQuery.isError &&
    !admissionStatusReady;
  const billGenerationBlocked =
    !hasBillAppointment ||
    !admissionStatusReady ||
    hasActiveIpdAdmission ||
    hasOutstandingDues;

  // Keep lightweight today bills fetch; profile covers outstanding + recent history.
  const { data: todayBillsData } = useBillsQuery({
    fetchAll: false,
    search: selectedPatient?.id || undefined,
    today_only: true,
    page: 1,
    limit: 20,
    enabled: Boolean(patientId && selectedPatient?.id),
  });
  const todayBillsRaw = asBillList(todayBillsData);
  const { subtotal, tax, grandTotal } = calcBillTotals(items, taxRate);

  const todayBills = useMemo(
    () =>
      resolveTodayBills({
        todayBills: todayBillsRaw,
        profileVisits: patientProfile?.visits ?? [],
        patientUid: selectedPatient?.id,
      }),
    [todayBillsRaw, patientProfile?.visits, selectedPatient?.id],
  );

  const service = useMemo(() => {
    if (!displayPatient) return null;
    const billingContext =
      billAppointment ?? (deptId || doctorId ? { deptId, doctorId } : null);
    return resolveServiceFromAppointment(billingContext, displayPatient, {
      departments,
      doctors,
    });
  }, [displayPatient, billAppointment, deptId, doctorId, departments, doctors]);

  const billingContext = useMemo(() => {
    if (!selectedPatient) return null;
    return buildBillingContextSummary({
      outstanding: patientProfile?.summary?.outstanding ?? 0,
      todayBills,
      recentVisits: patientProfile?.visits ?? [],
      appointment: billAppointment,
    });
  }, [selectedPatient, patientProfile, todayBills, billAppointment]);

  const duplicateBills = useMemo(
    () =>
      findLikelyDuplicateBills({
        todayBills,
        appointment: billAppointment,
        doctorId,
        doctorName: formatPersonName(service?.doctorName) ?? formatPersonName(billAppointment?.doctorName),
        deptId,
        deptName: service?.deptName ?? billAppointment?.deptName,
      }),
    [todayBills, billAppointment, doctorId, deptId, service],
  );

  const patientOptions = useMemo(() => {
    const opts = [
      { value: '', label: 'Choose patient' },
      ...patients.map((p) => ({
        value: p.id,
        label: p.name,
        sublabel: p.phone,
        badge: p.id,
      })),
    ];
    // Only keep a preselected patient in the dropdown after confirming an eligible appointment.
    if (
      displayPatient?.id &&
      patientApptsFetched &&
      hasBillAppointment &&
      !opts.some((o) => String(o.value) === String(displayPatient.id))
    ) {
      opts.splice(1, 0, {
        value: displayPatient.id,
        label: displayPatient.name,
        sublabel: displayPatient.phone,
        badge: displayPatient.id,
      });
    }
    return opts;
  }, [patients, displayPatient, patientApptsFetched, hasBillAppointment]);

  const handlePatientSearchChange = useCallback((term) => {
    setPatientSearch((prev) => (prev === term ? prev : term));
  }, []);

  useEffect(() => {
    const pid = searchParams.get('patientId');
    if (pid) setPatientId(pid);
  }, [searchParams]);

  useEffect(() => {
    setDeptId('');
    setDoctorId('');
    prefillDoneForPatientRef.current = null;
    setBillAppointment(null);
    setConfirmOpen(false);
    setBillStep('items');
    pendingBillRef.current = null;
  }, [patientId]);

  useEffect(() => {
    if (!patientId) {
      setDeptId('');
      setDoctorId('');
      setBillAppointment(null);
      prefillDoneForPatientRef.current = null;
      return;
    }
    if (prefillDoneForPatientRef.current === patientId) return;
    if (!patientApptsFetched) return;

    const best = pickAppointmentForBillPrefill(patientAppointments);
    setBillAppointment(best);
    if (best?.deptId) setDeptId(String(best.deptId));
    if (best?.doctorId) setDoctorId(String(best.doctorId));
    prefillDoneForPatientRef.current = patientId;
  }, [patientId, patientApptsFetched, patientAppointments]);

  useEffect(() => {
    if (items.length > prevItemsCountRef.current && itemsScrollRef.current) {
      itemsScrollRef.current.scrollTop = itemsScrollRef.current.scrollHeight;
    }
    prevItemsCountRef.current = items.length;
  }, [items.length]);

  useEffect(() => {
    if (!payLater) setAmountReceived(String(grandTotal || ''));
  }, [grandTotal, payLater]);

  // Keep Consultation line in sync with Admin pricing (doctor → dept → hospital).
  useEffect(() => {
    if (!consultationEnabled || !doctorId) {
      previousResolvedConsultRef.current = null;
      return;
    }
    const resolvedFee = resolveConsultFee(pricing, {
      doctorId,
      departmentId: deptId,
    });
    setItems((current) =>
      syncConsultationBillLines(current, {
        consultationEnabled,
        resolvedFee,
        allowManualPriceEntry,
        previousResolvedFee: previousResolvedConsultRef.current,
      }),
    );
    previousResolvedConsultRef.current = resolvedFee;
  }, [allowManualPriceEntry, consultationEnabled, deptId, doctorId, pricing]);

  const handlePatientChange = useCallback((id) => {
    setPatientId(id);
    setPatientSearch('');
    setDeptId('');
    setDoctorId('');
    prefillDoneForPatientRef.current = null;
    setBillAppointment(null);
    setItems([createEmptyBillLineRow()]);
    setFocusItemId(null);
    setBillStep('items');
    if (fieldErrors.patientId) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.patientId;
        return next;
      });
    }
  }, [fieldErrors.patientId]);

  const handleOpenBill = useCallback(
    (billIdOrPath) => {
      if (!billIdOrPath) {
        navigate(ROUTES.BILLING);
        return;
      }
      if (String(billIdOrPath).startsWith('/')) {
        navigate(billIdOrPath);
        return;
      }
      navigate(ROUTES.BILLING_VIEW.replace(':id', encodeURIComponent(String(billIdOrPath))));
    },
    [navigate],
  );

  const handleOpenOutstanding = useCallback(() => {
    const pid = selectedPatient?.id;
    if (pid) {
      navigate(`${ROUTES.BILLING}?patientId=${encodeURIComponent(pid)}`);
      return;
    }
    navigate(ROUTES.BILLING);
  }, [navigate, selectedPatient?.id]);

  const addItem = () => {
    const newItem = createEmptyBillLineRow();
    setItems((current) => insertBillLineAtTop(current, newItem));
    setFocusItemId(newItem.id);
  };
  const handleItemDescriptionFocused = useCallback((id) => {
    setFocusItemId((current) => current === id ? null : current);
  }, []);
  const removeItem = (id) => setItems((current) => (
    current.length > 1 ? current.filter((item) => item.id !== id) : current
  ));
  const updateItem = (id, field, value) => {
    let nextValue = value;
    if (field === 'qty') {
      const quantity = Number(value);
      nextValue = Math.max(1, Math.trunc(Number.isFinite(quantity) ? quantity : 1));
    } else if (field === 'unitPrice') {
      if (!allowManualPriceEntry) return;
      const price = Number(value);
      nextValue = Number.isFinite(price) ? Math.max(0, price) : 0;
    }

    setItems((current) => current.map((item) => {
      if (item.id !== id) return item;
      const nextItem = {
        ...item,
        [field]: nextValue,
        ...(field === 'name' ? { fromCatalog: false } : {}),
      };
      if (field === 'name' && consultationEnabled && isConsultationLine(nextValue)) {
        const resolvedFee = resolveConsultFee(pricing, {
          doctorId,
          departmentId: deptId,
        });
        if (!allowManualPriceEntry || !(Number(nextItem.unitPrice) > 0)) {
          nextItem.unitPrice = resolvedFee;
        }
      }
      return nextItem;
    }));
  };
  const selectCatalogService = (id, serviceItem) => {
    const price = Number(serviceItem?.price);
    if (!serviceItem?.name || !Number.isFinite(price) || price < 0) return;
    setItems((current) => current.map((item) => (
      item.id === id
        ? { ...item, name: serviceItem.name, unitPrice: price, fromCatalog: true }
        : item
    )));
  };

  const validateItemsStep = () => {
    const nextErrors = {};
    if (!patientId) nextErrors.patientId = 'Patient is required';
    if (!grandTotal || grandTotal <= 0) nextErrors.amount = 'Amount must be greater than 0';
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return false;

    if (!patientApptsFetched) {
      toast.error('Loading appointment details. Please wait.');
      return false;
    }
    if (!hasBillAppointment) {
      toast.error('An OPD appointment or visit is required before generating an OPD bill.');
      return false;
    }
    if (!admissionStatusReady) {
      toast.error("Could not verify the patient's IPD admission status. Please retry patient details.");
      return false;
    }
    if (hasActiveIpdAdmission) {
      toast.error('OPD billing is not allowed because this patient currently has an active IPD admission.');
      return false;
    }
    if (hasOutstandingDues) {
      toast.error(
        `Clear outstanding balance of ${formatOpdBillCurrency(outstandingBalance)} before generating a new bill.`
      );
      return false;
    }
    if (!deptId || !doctorId) {
      toast.error('Select department and doctor to continue.');
      return false;
    }
    if (items.some((i) => !i.name || i.unitPrice <= 0)) {
      toast.error('Complete all item fields');
      return false;
    }
    return true;
  };

  const handleContinueToPayment = () => {
    if (!validateItemsStep()) return;
    setBillStep('payment');
  };

  const buildValidatedBill = () => {
    if (!validateItemsStep()) return null;

    const received = payLater ? 0 : Number(amountReceived);
    if (isNaN(received) || received < 0 || received > grandTotal) {
      toast.error(`Amount received must be between 0 and ${formatOpdBillCurrency(grandTotal)}`);
      return null;
    }
    const refError = validatePaymentTransactionRef(mode, paymentRef, {
      paidAmount: received,
      payLater,
    });
    if (refError) {
      setFieldErrors((prev) => ({ ...prev, paymentRef: refError }));
      toast.error(refError);
      return null;
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.paymentRef;
      return next;
    });

    const resolvedConsult = consultationEnabled
      ? resolveConsultFee(pricing, {
        doctorId,
        departmentId: deptId,
      })
      : 0;
    let registrationFee = 0;
    let consultationFee = resolvedConsult;
    const extraItems = [];

    for (const row of items) {
      if (isRegistrationLine(row.name)) {
        registrationFee = Number(row.unitPrice) || 0;
        continue;
      }
      if (isConsultationLine(row.name)) {
        if (consultationEnabled) {
          consultationFee = allowManualPriceEntry
            ? Number(row.unitPrice) || resolvedConsult
            : resolvedConsult;
        }
        continue;
      }
      extraItems.push(row);
    }

    const newBillId = generateBillId(0);
    const trimmedRef = paymentRef.trim();
    const newBill = createOpdBillRecord({
      billId: newBillId,
      patient: displayPatient ?? selectedPatient,
      items: extraItems,
      grandTotal,
      amountReceived: received,
      paymentMode: mode,
      appointment: billAppointment,
      visitType: 'Walk-in',
      paymentRef: trimmedRef || undefined,
      notes: '',
      registrationFee,
      consultationFee,
      gstPercent,
    });
    newBill.paymentRef = trimmedRef || undefined;
    newBill.payLater = payLater;
    newBill.deptId = deptId;
    newBill.doctorId = doctorId;
    newBill.doctorName = formatPersonName(service?.doctorName);
    newBill.deptName = service?.deptName;
    return { newBill, newBillId };
  };

  const submitBill = (newBill, newBillId) => {
    createBill.mutate(newBill, {
      onSuccess: (saved) => {
        setConfirmOpen(false);
        pendingBillRef.current = null;
        const billId = saved?.id ?? newBillId;
        setSuccessBill({
          id: billId,
          patientName: selectedPatient?.name || 'Patient',
          grandTotal,
          paid: newBill.paid,
          balance: newBill.balance,
          status: newBill.status,
          paymentMode: newBill.paymentMode,
        });
        toast.success(
          newBill.status === 'Paid'
            ? 'Bill generated and paid'
            : newBill.status === 'Partial'
              ? 'Bill saved — partial payment recorded'
              : 'Bill saved — payment pending'
        );
      },
      onError: (err) => {
        const detail = String(err?.detail ?? err?.message ?? '');
        if (/outstanding/i.test(detail)) {
          patientProfileQuery.refetch();
          setConfirmOpen(false);
        }
      },
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const built = buildValidatedBill();
    if (!built) return;
    pendingBillRef.current = built;
    setConfirmOpen(true);
  };

  const handleConfirmGenerate = () => {
    const pending = pendingBillRef.current;
    if (!pending) {
      setConfirmOpen(false);
      return;
    }
    if (!validateItemsStep()) {
      setConfirmOpen(false);
      pendingBillRef.current = null;
      return;
    }
    submitBill(pending.newBill, pending.newBillId);
  };

  const serviceReady = Boolean(deptId && doctorId);
  const itemsStepDisabled =
    !patientId ||
    !serviceReady ||
    (Boolean(selectedPatient) && !patientApptsFetched) ||
    billGenerationBlocked ||
    !grandTotal ||
    grandTotal <= 0;

  const confirmSummary = {
    patientName: displayPatient?.name ?? selectedPatient?.name,
    uhid: displayPatient?.id ?? selectedPatient?.id,
    doctorName: formatPersonName(service?.doctorName),
    deptName: service?.deptName,
    appointmentLabel:
      billAppointment?.date && billAppointment?.time
        ? `${billAppointment.date} at ${billAppointment.time}`
        : billAppointment?.date || null,
    grandTotal,
    outstanding: billingContext?.outstanding ?? 0,
    todayBillCount: billingContext?.todayCount ?? 0,
  };

  const handleSuccessClose = () => {
    setSuccessBill(null);
    navigate(ROUTES.BILLING);
  };

  return (
    <QueryFeedback isLoading={isLoading} isError={isError} error={error}>
      <div className="opd-bill page-container">
        <div className="opd-bill__toolbar">
          <Button variant="outline" size="sm" type="button" onClick={() => navigate(ROUTES.BILLING)}>
            <ArrowLeft size={16} /> Back
          </Button>
        </div>
        <div className="card card__body opd-bill__card">
          <form onSubmit={handleSubmit} className="opd-form">
            <OpdBillPatientSection
              patientOptions={patientOptions}
              patientId={patientId}
              onPatientChange={handlePatientChange}
              onPatientSearchChange={handlePatientSearchChange}
              patientSearchSynced={patientSearchSynced}
              fieldErrors={fieldErrors}
              selectedPatient={displayPatient}
              service={service}
              hasBillAppointment={hasBillAppointment}
              patientApptsFetched={patientApptsFetched}
              billingContext={billingContext}
              duplicateBills={duplicateBills}
              onOpenBill={handleOpenBill}
              onOpenOutstanding={handleOpenOutstanding}
            />
            {hasActiveIpdAdmission ? (
              <div className="opd-alert opd-alert--warn" role="alert">
                OPD billing is not allowed because this patient currently has an active IPD admission.
              </div>
            ) : null}
            {admissionStatusLoading ? (
              <div className="opd-alert opd-alert--warn" role="status">
                Checking the patient&apos;s IPD admission status. Bill generation is disabled until this check completes.
              </div>
            ) : null}
            {admissionStatusUnavailable ? (
              <div className="opd-alert opd-alert--warn" role="alert">
                Could not verify the patient&apos;s IPD admission status. Retry patient details before generating a bill.
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => patientProfileQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            ) : null}

            {billStep === 'items' ? (
              <>
                <section className="opd-bill-section opd-bill-section--services">
                  <div className="opd-bill-section__heading">
                    <span className="opd-bill-section__number">02</span>
                    <h2>Services &amp; charges</h2>
                    <Button
                      type="button"
                      size="sm"
                      className="opd-bill-add-service"
                      onClick={addItem}
                    >
                      <Plus size={16} aria-hidden /> Add Service
                    </Button>
                  </div>
                  <div className="opd-bill-section__body opd-bill-section__body--services">
                    <OpdBillItemsTable
                      items={items}
                      itemsScrollRef={itemsScrollRef}
                      services={serviceCatalog}
                      servicesLoading={serviceCatalogLoading}
                      servicesError={serviceCatalogError}
                      focusRowId={focusItemId}
                      onFocusHandled={handleItemDescriptionFocused}
                      onUpdateItem={updateItem}
                      onRemoveItem={removeItem}
                      onSelectService={selectCatalogService}
                      allowManualPriceEntry={allowManualPriceEntry}
                    />
                  </div>
                </section>
                <OpdBillItemsStepFooter
                  subtotal={subtotal}
                  tax={tax}
                  grandTotal={grandTotal}
                  gstPercent={gstPercent}
                  onContinue={handleContinueToPayment}
                  disabled={itemsStepDisabled}
                />
              </>
            ) : (
              <div className="opd-bill-payment-layout">
                <OpdBillItemsRecap
                  items={items}
                  subtotal={subtotal}
                  tax={tax}
                  grandTotal={grandTotal}
                  gstPercent={gstPercent}
                  onBack={() => setBillStep('items')}
                />
                <OpdBillPaymentFooter
                  mode={mode}
                  setMode={setMode}
                  setPaymentRef={setPaymentRef}
                  payLater={payLater}
                  setPayLater={setPayLater}
                  amountReceived={amountReceived}
                  setAmountReceived={setAmountReceived}
                  paymentRef={paymentRef}
                  fieldErrors={fieldErrors}
                  grandTotal={grandTotal}
                  createBillPending={createBill.isPending}
                  patientId={patientId}
                  serviceReady={serviceReady}
                  selectedPatient={selectedPatient}
                  patientApptsFetched={patientApptsFetched}
                  billGenerationBlocked={billGenerationBlocked}
                  enabledPaymentModes={enabledPaymentModes}
                />
              </div>
            )}
          </form>
        </div>

        <OpdBillConfirmDialog
          open={confirmOpen}
          onClose={() => {
            setConfirmOpen(false);
            pendingBillRef.current = null;
          }}
          onConfirm={handleConfirmGenerate}
          confirming={createBill.isPending}
          billGenerationBlocked={billGenerationBlocked}
          summary={confirmSummary}
        />

        <OpdBillSuccessModal
          successBill={successBill}
          onClose={handleSuccessClose}
        />
      </div>
    </QueryFeedback>
  );
}
