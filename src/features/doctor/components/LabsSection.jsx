import { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Beaker, Eye, Scan, X } from 'lucide-react';
import {
  useDoctorLabTestsQuery,
  useUpdateLabTestMutation,
  useCancelLabTestMutation,
} from '@/features/doctor/hooks/useDoctorLabQuery';
import {
  DOCTOR_LAB_FILTERS,
  countDoctorLabFilters,
  filterDoctorLabTests,
  inferTestCategory,
} from '@/shared/utils/doctorLabView';
import { useDoctorPatientVisitsQuery } from '@/features/doctor/hooks/useDoctorPatientQuery';
import {
  LAB_DEPARTMENTS,
  LAB_PRIORITIES,
  inferLabCategory,
} from '@/features/doctor/constants';
import { useLabRoutingDepartmentsQuery } from '@/shared/hooks/queries/useOpdReferenceQuery';
import {
  departmentCode,
  inferLabDeptCodeFromOrder,
  labDepartmentLabel,
  resolveLabDepartmentId,
} from '@/shared/utils/labDepartments';
import PatientHistoryProfile from './PatientHistoryProfile';
import LabTestNameField from './LabTestNameField';
import { resolveDoctorPatient } from '@/features/doctor/utils/patientHistory';
import {
  DOCTOR_ENCOUNTER_MODE,
  labOrderMatchesEncounterMode,
} from '@/features/doctor/utils/encounterType';
import { Button, Input, Label, Select, Modal, TablePagination } from '@/shared/components/common';
import { toast } from '@/shared/utils/toast';
import StatusPill from './StatusPill';
import DoctorLabReportModal from './DoctorLabReportModal';
import '../styles/doctor-ui.css';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { matchesDoctorDepartment } from '@/features/doctor/utils/departmentScope';

const LABS_PAGE_SIZE = 10;

function CategoryCell({ category, testName, departmentName }) {
  const label = inferTestCategory(testName, category, departmentName);
  const isRad = label === 'Radiology';
  const Icon = isRad ? Scan : Beaker;
  return (
    <span className="doc-labs-category">
      <Icon size={14} aria-hidden />
      {label}
    </span>
  );
}

function LabEditModal({ test, open, onClose, onSave, saving }) {
  const labRoutingQuery = useLabRoutingDepartmentsQuery({ enabled: open });
  const labRoutingDepts = labRoutingQuery.data ?? [];
  const [deptCode, setDeptCode] = useState('');
  const [testName, setTestName] = useState(test?.testName ?? '');
  const [labTestId, setLabTestId] = useState(test?.labTestId ?? null);
  const [otherTest, setOtherTest] = useState(false);
  const [priority, setPriority] = useState(test?.priority ?? 'Normal');
  const [clinicalNotes, setClinicalNotes] = useState(test?.clinicalNotes ?? '');

  useEffect(() => {
    if (!open || !test) return;
    setDeptCode(inferLabDeptCodeFromOrder(test, labRoutingQuery.data ?? []));
    setTestName(test.testName);
    setLabTestId(test.labTestId ?? null);
    setOtherTest(false);
    setPriority(test.priority);
    setClinicalNotes(test.clinicalNotes);
  }, [open, test, labRoutingQuery.data]);

  if (!test) return null;

  const handleSave = () => {
    if (!deptCode) {
      toast.error('Please select Laboratory or Radiology');
      return;
    }
    if (!String(testName ?? '').trim() && labTestId == null) {
      toast.error('Please select or enter a test');
      return;
    }
    const departmentId = resolveLabDepartmentId(labRoutingDepts, deptCode);
    onSave({
      labTestId: labTestId ?? undefined,
      testName: String(testName).trim(),
      category: inferLabCategory(testName, deptCode),
      departmentId: departmentId ?? undefined,
      priority,
      clinicalNotes,
    });
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Edit lab order"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={saving} onClick={handleSave}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </>
      }
    >
      <Select
        label="Lab Department *"
        value={deptCode}
        onChange={(code) => {
          setDeptCode(code);
          setTestName('');
          setLabTestId(null);
          setOtherTest(false);
        }}
        placeholder={labRoutingQuery.isLoading ? 'Loading…' : 'Select department'}
        options={
          labRoutingDepts.length
            ? labRoutingDepts.map((d) => ({
                value: departmentCode(d),
                label: d.name || labDepartmentLabel(d),
              }))
            : LAB_DEPARTMENTS.map((d) => ({ value: d.code, label: d.label }))
        }
      />
      <LabTestNameField
        label="Test name"
        deptCode={deptCode}
        departmentId={resolveLabDepartmentId(labRoutingDepts, deptCode)}
        testName={testName}
        labTestId={labTestId}
        otherTest={otherTest}
        onChange={({ testName: nextName, otherTest: nextOther, labTestId: nextId }) => {
          setTestName(nextName);
          setOtherTest(nextOther);
          setLabTestId(nextId ?? null);
        }}
      />
      <Select
        label="Priority"
        value={priority}
        onChange={setPriority}
        options={LAB_PRIORITIES.map((p) => ({ value: p, label: p }))}
      />
      <Label>Clinical notes</Label>
      <Input value={clinicalNotes} onChange={(e) => setClinicalNotes(e.target.value)} />
    </Modal>
  );
}

function LabTestsList({
  tests,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  onRowClick,
  onEdit,
  onCancel,
  onViewReport,
  readOnly = false,
}) {
  const [page, setPage] = useState(1);

  const searched = useMemo(() => {
    const q = String(search ?? '').trim().toLowerCase();
    if (!q) return tests;
    return tests.filter((t) => {
      const name = String(formatPersonName(t.patientName) ?? '').toLowerCase();
      const id = String(t.patientId ?? '').toLowerCase();
      return name.includes(q) || id.includes(q);
    });
  }, [tests, search]);

  const counts = useMemo(() => countDoctorLabFilters(searched), [searched]);
  const filtered = useMemo(
    () => filterDoctorLabTests(searched, filter),
    [searched, filter]
  );

  useEffect(() => {
    setPage(1);
  }, [filter, search, tests]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / LABS_PAGE_SIZE) || 1);
  const safePage = Math.min(page, pageCount);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * LABS_PAGE_SIZE, safePage * LABS_PAGE_SIZE),
    [filtered, safePage],
  );

  const hasSearch = Boolean(String(search ?? '').trim());

  return (
    <>
      <header className="doc-labs-toolbar">
        <h2>Lab Tests</h2>
        <div className="doc-labs-search">
          <div
            className={`doc-labs-search__wrap${hasSearch ? ' doc-labs-search__wrap--has-clear' : ''}`}
          >
            <Input
              className="doc-labs-search__field"
              placeholder="Search Patient by Name or ID…"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search patient"
            />
            {hasSearch ? (
              <button
                type="button"
                className="doc-labs-search__clear"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
              >
                <X size={14} aria-hidden />
              </button>
            ) : null}
          </div>
        </div>
        <div className="doc-labs-filters" role="tablist" aria-label="Filter lab tests">
          {DOCTOR_LAB_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`doc-labs-filter${filter === f.id ? ' doc-labs-filter--active' : ''}`}
              onClick={() => onFilterChange(f.id)}
            >
              {f.label} ({counts[f.id] ?? 0})
            </button>
          ))}
        </div>
      </header>

      <div className="doc-card doc-card__body--flush">
        <div className="table-wrap">
          <table className="data-table doc-labs-table doc-table--stack">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Test</th>
                <th>Category</th>
                <th>Ordered</th>
                <th>Status</th>
                <th className="doc-labs-table__actions-head">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-muted" style={{ textAlign: 'center', padding: '2rem' }}>
                    {String(search ?? '').trim()
                      ? 'No lab tests match this patient search.'
                      : 'No lab tests in this category.'}
                  </td>
                </tr>
              ) : (
                paged.map((t) => (
                  <tr
                    key={t.id}
                    className="doc-labs-row"
                    tabIndex={0}
                    role="button"
                    aria-label={`View profile for ${formatPersonName(t.patientName)}`}
                    onClick={() => onRowClick(t)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRowClick(t);
                      }
                    }}
                  >
                    <td data-label="Patient">
                      <div className="doc-labs-patient">
                        <strong>{formatPersonName(t.patientName)}</strong>
                        <span className="doc-labs-patient-id">{t.patientId}</span>
                      </div>
                    </td>
                    <td data-label="Test">{t.testName}</td>
                    <td data-label="Category">
                      <CategoryCell
                        category={t.category}
                        testName={t.testName}
                        departmentName={t.departmentName}
                      />
                    </td>
                    <td data-label="Ordered">{t.orderedDisplay}</td>
                    <td data-label="Status">
                      <StatusPill status={t.doctorStatus} />
                    </td>
                    <td
                      className="doc-labs-table__actions"
                      data-label="Action"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="doc-labs-table__actions-inner">
                        {!readOnly && (t.canUpdate || t.canCancel) && (
                          <div className="doc-labs-table__actions-btns">
                            {t.canUpdate && (
                              <Button size="sm" variant="outline" className="doc-labs-edit-btn" onClick={() => onEdit(t)}>
                                Edit
                              </Button>
                            )}
                            {t.canCancel && (
                              <Button size="sm" variant="outline" className="doc-labs-cancel-btn" onClick={() => onCancel(t)}>
                                Cancel
                              </Button>
                            )}
                          </div>
                        )}
                        {t.reportAvailable && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="doc-labs-view-btn"
                            onClick={() => onViewReport?.(t)}
                          >
                            <Eye size={14} aria-hidden />
                            View report
                          </Button>
                        )}
                        {!t.reportAvailable && !t.canCancel && !t.canUpdate && (
                          <span className="doc-labs-awaiting">Awaiting lab</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > LABS_PAGE_SIZE ? (
          <div className="doc-labs-pagination">
            <TablePagination
              totalPages={pageCount}
              page={safePage}
              pageSize={LABS_PAGE_SIZE}
              totalItems={filtered.length}
              onPageChange={setPage}
              itemLabel="lab tests"
            />
          </div>
        ) : null}
      </div>
    </>
  );
}

export default function LabsSection({
  encounterMode = DOCTOR_ENCOUNTER_MODE.OPD,
  departmentReadOnly = false,
  activeDepartmentId = null,
  requestedReport = null,
  onReportRequestHandled,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const labOrderId = searchParams.get('labOrder');
  const {
    data: tests = [],
    isLoading,
    isFetching,
  } = useDoctorLabTestsQuery();
  const updateLab = useUpdateLabTestMutation();
  const cancelLab = useCancelLabTestMutation();
  const { data: patientVisitsData } = useDoctorPatientVisitsQuery({
    // GET /api/patients caps page_size at 100; larger values return 422.
    limit: 100,
    encounter_type: encounterMode,
  });
  const patientVisits = useMemo(
    () => (patientVisitsData?.visits ?? []).filter((visit) => (
      matchesDoctorDepartment(visit, activeDepartmentId)
    )),
    [patientVisitsData?.visits, activeDepartmentId],
  );
  const departmentAppointmentIds = useMemo(
    () => new Set(patientVisits
      .map((visit) => visit.appointmentDbId)
      .filter((id) => id != null)
      .map(String)),
    [patientVisits],
  );
  const departmentPatientIds = useMemo(
    () => new Set(patientVisits
      .map((visit) => visit.patientId)
      .filter((id) => id != null)
      .map(Number)),
    [patientVisits],
  );
  const patientSourceByDbId = useMemo(() => {
    const map = new Map();
    for (const row of patientVisits) {
      if (row.patientId == null) continue;
      // Prefer IPD when any visit marks the patient as IPD (avoid OPD overwrite).
      const next = String(row.registrationSource ?? row.encounterType ?? 'OPD').toUpperCase();
      const prev = map.get(Number(row.patientId));
      if (prev === 'IPD') continue;
      map.set(Number(row.patientId), next === 'IPD' ? 'IPD' : 'OPD');
    }
    return map;
  }, [patientVisits]);
  const modeFilteredTests = useMemo(
    () => tests
      .filter((test) => labOrderMatchesEncounterMode(test, encounterMode, patientSourceByDbId))
      .filter((test) => {
        if (activeDepartmentId == null) return false;
        if (test.appointmentId != null && departmentAppointmentIds.has(String(test.appointmentId))) {
          return true;
        }
        // The lab-order list has the patient and appointment IDs, but no Doctor
        // department ID. Some history responses omit the matching appointment
        // key, so use the already department-scoped patient list as the fallback.
        return departmentPatientIds.has(Number(test.patientDbId));
      }),
    [tests, encounterMode, patientSourceByDbId, activeDepartmentId, departmentAppointmentIds, departmentPatientIds],
  );
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [profilePatient, setProfilePatient] = useState(null);
  const [editTest, setEditTest] = useState(null);
  const [reportTest, setReportTest] = useState(null);

  const activeReportRequest = useMemo(() => {
    if (requestedReport?.reference_id != null) return requestedReport;
    if (!labOrderId) return null;
    return { reference_id: labOrderId, title: 'Lab report', message: '' };
  }, [requestedReport, labOrderId]);

  const closeReport = () => {
    setReportTest(null);
    onReportRequestHandled?.();
    setSearchParams((prev) => {
      if (!prev.get('labOrder')) return prev;
      const next = new URLSearchParams(prev);
      next.delete('labOrder');
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    if (activeReportRequest?.reference_id == null || isLoading || isFetching) return;

    const requestedId = String(activeReportRequest.reference_id).trim();
    const requestedTest = tests.find((test) => String(test.id) === requestedId);
    if (requestedTest) {
      setReportTest((current) => (
        current && String(current.id) === requestedId ? current : requestedTest
      ));
      return;
    }
    const message = String(activeReportRequest.message ?? activeReportRequest.body ?? '');
    const [testName, patientName] = message.split(/\s+[—–]\s+/, 2);
    setReportTest((current) => (
      current && String(current.id) === requestedId
        ? current
        : {
          id: activeReportRequest.reference_id,
          testName: testName || activeReportRequest.title || 'Lab report',
          patientName: patientName || undefined,
          status: 'Completed',
          apiStatus: 'completed',
          doctorStatus: 'Completed',
          reportAvailable: true,
        }
    ));
  }, [
    activeReportRequest,
    isLoading,
    isFetching,
    tests,
  ]);

  const handleCancel = async (test) => {
    if (departmentReadOnly) return;
    if (!window.confirm(`Cancel lab order "${test.testName}"?`)) return;
    try {
      await cancelLab.mutateAsync(test.id);
      toast.success('Lab order cancelled');
    } catch (err) {
      toast.error(err?.message ?? 'Failed to cancel');
    }
  };

  const handleSaveEdit = async (payload) => {
    if (!editTest || departmentReadOnly) return;
    try {
      await updateLab.mutateAsync({ testId: editTest.id, payload });
      toast.success('Lab order updated');
      setEditTest(null);
    } catch (err) {
      toast.error(err?.message ?? 'Failed to update');
    }
  };

  if (profilePatient) {
    return (
      <PatientHistoryProfile
        patient={profilePatient}
        onBack={() => setProfilePatient(null)}
        backLabel="Back to Lab Tests"
        encounterMode={encounterMode}
        departmentReadOnly={departmentReadOnly}
      />
    );
  }

  return (
    <div className="doc-page">
      {isLoading && <p className="text-muted">Loading lab tests…</p>}
      <LabTestsList
        tests={modeFilteredTests}
        filter={filter}
        onFilterChange={setFilter}
        search={search}
        onSearchChange={setSearch}
        onRowClick={(t) =>
          setProfilePatient(resolveDoctorPatient(patientVisits, t.patientId, formatPersonName(t.patientName)))
        }
        onEdit={setEditTest}
        onCancel={handleCancel}
        onViewReport={setReportTest}
        readOnly={departmentReadOnly}
      />
      {!departmentReadOnly ? <LabEditModal
        test={editTest}
        open={!!editTest}
        onClose={() => setEditTest(null)}
        onSave={handleSaveEdit}
        saving={updateLab.isPending}
      /> : null}
      <DoctorLabReportModal
        test={reportTest}
        open={reportTest != null}
        onClose={closeReport}
      />
    </div>
  );
}
