import { memo } from 'react';
import { formatAppointmentTimeDisplay } from '@/features/doctor/utils/doctorDates';
import { getDoctorDisplayStatus } from '@/features/doctor/utils/appointmentWorkflow';
import { appointmentToPatientSummary } from '@/shared/api/mappers/doctorPatientMapper';
import Skeleton from '@/shared/components/common/Skeleton';
import { TablePagination } from '@/shared/components/common';
import StatusPill from './StatusPill';
import AppointmentRowActions from './AppointmentRowActions';
import { formatPersonName } from '@/shared/utils/formatPersonName';

const TABLE_SKELETON_ROWS = 4;

function DashboardTableSkeleton({ showActions }) {
  return (
    <div className="table-wrap" aria-busy="true" aria-label="Loading appointments">
      <table
        className={`data-table doc-dashboard-table doc-table--stack doc-dashboard-table--loading${
          showActions ? ' doc-dashboard-table--with-actions' : ''
        }`}
      >
        <thead>
          <tr>
            <th scope="col">Patient ID</th>
            <th scope="col">Patient Name</th>
            <th scope="col">Time</th>
            <th scope="col">Appointment Status</th>
            {showActions ? (
              <th scope="col" className="doc-dashboard-table__th-actions">
                Actions
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: TABLE_SKELETON_ROWS }).map((_, index) => (
            <tr key={index} className="doc-dashboard-table__row doc-dashboard-table__row--skeleton">
              <td data-label="Patient ID"><Skeleton height={14} width="70%" /></td>
              <td data-label="Patient Name"><Skeleton height={14} width="85%" /></td>
              <td data-label="Time"><Skeleton height={14} width={56} /></td>
              <td data-label="Appointment Status"><Skeleton height={22} width={88} /></td>
              {showActions ? (
                <td data-label="Actions"><Skeleton height={30} width={72} /></td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DashboardAppointmentsTable({
  title = 'Patient Queue',
  emptyMessage = 'No patients scheduled for today.',
  headerActions,
  titleExtra = null,
  filteredAppointments,
  showActions = false,
  actionMode = 'waiting',
  isLoading = false,
  startingConsult,
  cancellingAppointment = false,
  onBeginConsultation,
  onCancelAppointment,
  onOpenPatient,
  onPrescribe,
  onOpenNotes,
  page = 1,
  pageSize = 10,
  total = 0,
  onPageChange,
}) {
  const showEmpty = !isLoading && filteredAppointments.length === 0;
  const columnCount = showActions ? 5 : 4;
  const showPagination = typeof onPageChange === 'function' && total > pageSize;

  return (
    <div className="doc-card doc-card__body--flush">
      <div className="doc-card__head doc-queue-card__head">
        <div className="doc-queue-card__title-group">
          <h3 className="doc-card__title">{title}</h3>
          {titleExtra}
        </div>
        {headerActions ? (
          <div className="doc-queue-card__actions">{headerActions}</div>
        ) : null}
      </div>
      {isLoading ? (
        <DashboardTableSkeleton showActions={showActions} />
      ) : (
        <>
          <div className="table-wrap">
            <table
              className={`data-table doc-dashboard-table doc-table--stack${
                showActions ? ' doc-dashboard-table--with-actions' : ''
              }`}
            >
              <thead>
                <tr>
                  <th scope="col">Patient ID</th>
                  <th scope="col">Patient Name</th>
                  <th scope="col">Time</th>
                  <th scope="col">Appointment Status</th>
                  {showActions ? (
                    <th scope="col" className="doc-dashboard-table__th-actions">
                      Actions
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {showEmpty ? (
                  <tr>
                    <td colSpan={columnCount} className="doc-dashboard-table__empty">
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((a) => {
                    const statusLabel = getDoctorDisplayStatus(a);
                    const patient = appointmentToPatientSummary(a);
                    return (
                      <tr
                        key={a.id}
                        className="doc-dashboard-table__row"
                        tabIndex={0}
                        role="button"
                        aria-label={`Open profile for ${formatPersonName(a.patientName)}`}
                        onClick={() => onOpenPatient?.(patient)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onOpenPatient?.(patient);
                          }
                        }}
                      >
                        <td className="doc-dashboard-table__patient-id" data-label="Patient ID">
                          {a.patientUid ?? a.patientId ?? '—'}
                        </td>
                        <td className="doc-dashboard-table__patient-name-cell" data-label="Patient Name">
                          {formatPersonName(a.patientName)}
                        </td>
                        <td className="doc-dashboard-table__time" data-label="Time">
                          <time dateTime={a.time}>{formatAppointmentTimeDisplay(a.time)}</time>
                        </td>
                        <td className="doc-dashboard-table__appt-status" data-label="Appointment Status">
                          <StatusPill status={statusLabel} />
                        </td>
                        {showActions ? (
                          <td
                            className="doc-dashboard-table__actions"
                            data-label="Actions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <AppointmentRowActions
                              appointment={a}
                              patient={patient}
                              mode={actionMode}
                              onConsult={onBeginConsultation}
                              onCancel={onCancelAppointment}
                              onEmr={() => onOpenPatient?.(patient)}
                              onPrescribe={onPrescribe}
                              onNotes={onOpenNotes}
                              disabled={startingConsult}
                              cancelDisabled={cancellingAppointment}
                            />
                          </td>
                        ) : null}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {showPagination ? (
            <div className="doc-dashboard-table__pagination">
              <TablePagination
                totalPages={Math.max(1, Math.ceil(total / pageSize))}
                page={page}
                pageSize={pageSize}
                totalItems={total}
                onPageChange={onPageChange}
                itemLabel="appointments"
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default memo(DashboardAppointmentsTable);
