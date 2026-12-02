import { useEffect, useMemo, useState } from 'react';
import { Stethoscope } from 'lucide-react';
import { TablePagination } from '@/shared/components/common';
import { useDoctorPatientVisitsForPatientQuery } from '@/features/doctor/hooks/useDoctorPatientQuery';
import { useDoctorPermission, DOCTOR_PERMISSIONS } from '@/features/doctor/hooks/useDoctorPermission';
import { formatPersonName } from '@/shared/utils/formatPersonName';

const VISITS_PAGE_SIZE = 5;

function formatVisitTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

function visitDepartment(visit) {
  return (
    visit?.department_name
    || visit?.department
    || visit?.specialization
    || '—'
  );
}

/**
 * Nurse-recorded doctor visits on the patient history profile.
 * Pass IPD `admissions` so visits across the stay are loaded (API is day-scoped).
 */
export default function DoctorPatientVisitsPanel({
  patientId,
  patientUid,
  admissions = null,
  className = '',
}) {
  const canView = useDoctorPermission(DOCTOR_PERMISSIONS.patientVisitsView);
  const { data, isPending, isError } = useDoctorPatientVisitsForPatientQuery(
    patientId,
    patientUid,
    { enabled: canView, admissions },
  );
  const [page, setPage] = useState(1);

  const visits = useMemo(() => data?.visits ?? [], [data?.visits]);
  const visitedCount = useMemo(
    () => visits.filter((visit) => !visit.is_voided).length,
    [visits],
  );

  useEffect(() => {
    setPage(1);
  }, [visits.length, patientId, patientUid]);

  const pageCount = Math.max(1, Math.ceil(visits.length / VISITS_PAGE_SIZE) || 1);
  const safePage = Math.min(page, pageCount);
  const pagedVisits = useMemo(
    () => visits.slice((safePage - 1) * VISITS_PAGE_SIZE, safePage * VISITS_PAGE_SIZE),
    [visits, safePage],
  );

  if (!canView) return null;
  const panelClass = ['doc-card', 'doc-profile-panel', 'doc-profile-panel--visits', className]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={panelClass}>
      <div className="doc-profile-panel__head">
        <h3 className="doc-profile-panel__title">
          <Stethoscope size={16} aria-hidden />
          Doctor Visits
          {visitedCount > 0 ? (
            <span className="doc-profile-panel__count">{visitedCount}</span>
          ) : null}
        </h3>
      </div>

      {isPending ? (
        <p className="text-muted doc-profile-empty">Loading doctor visits...</p>
      ) : isError ? (
        <p className="text-muted doc-profile-empty">Could not load doctor visits.</p>
      ) : visits.length === 0 ? (
        <p className="text-muted doc-profile-empty">No doctor visits recorded for this patient.</p>
      ) : (
        <div className="doc-profile-panel__body">
          <div className="table-wrap doc-profile-visits-table-wrap">
            <table className="data-table doc-profile-visits-table doc-table--stack">
              <thead>
                <tr>
                  <th scope="col">Visited at</th>
                  <th scope="col">Doctor</th>
                  <th scope="col">Department</th>
                  <th scope="col">Visit #</th>
                  <th scope="col">Status / cancellation reason</th>
                  <th scope="col">Recorded by</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>
              <tbody>
                {pagedVisits.map((visit) => (
                  <tr key={visit.id}>
                    <td data-label="Visited at">{formatVisitTime(visit.visited_at)}</td>
                    <td data-label="Doctor">{formatPersonName(visit.doctor_name) || '—'}</td>
                    <td data-label="Department">{visitDepartment(visit)}</td>
                    <td data-label="Visit #">{visit.visit_number ?? '—'}</td>
                    <td data-label="Status / cancellation reason">
                      {visit.is_voided ? (
                        <div className="doc-profile-visits-table__cancellation">
                          <strong>Cancelled</strong>
                          <span>{visit.void_reason || 'No cancellation reason recorded.'}</span>
                          {formatPersonName(visit.voided_by_name) ? <span>Cancelled by {formatPersonName(visit.voided_by_name)}</span> : null}
                        </div>
                      ) : (
                        'Recorded'
                      )}
                    </td>
                    <td data-label="Recorded by">{formatPersonName(visit.recorded_by_name) || '—'}</td>
                    <td className="doc-profile-visits-table__notes" data-label="Notes">{visit.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visits.length > VISITS_PAGE_SIZE ? (
            <div className="doc-profile-visits-table__pagination">
              <TablePagination
                totalPages={pageCount}
                page={safePage}
                pageSize={VISITS_PAGE_SIZE}
                totalItems={visits.length}
                onPageChange={setPage}
                itemLabel="doctor visits"
              />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
