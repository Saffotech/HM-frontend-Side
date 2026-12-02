import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BedDouble,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock3,
  Mail,
  Pencil,
  UserRound,
  Users,
} from 'lucide-react';
import ManagerLayout from '@/features/manager/components/ManagerLayout';
import ManagerBackBar from '@/features/manager/components/ManagerBackBar';
import ManagerAllocationStatusBadge from '@/features/manager/components/ManagerAllocationStatusBadge';
import { useAdminBedAllocationPermissions } from '@/features/manager/hooks/useManagerBedAllocationPermissions';
import {
  useAdminBedAllocationDetailQuery,
  useAdminBedAllocationsQuery,
} from '@/shared/hooks/queries/useAdminQuery';
import { Button, QueryFeedback } from '@/shared/components/common';
import { ROUTES } from '@/shared/constants';
import {
  formatAllocationDate,
  formatShiftWithTime,
  groupAllocationListItems,
  normalizeShiftName,
} from '@/shared/api/mappers/adminBedAllocationMapper';
import '@/features/manager/styles/nurseBedAllocation.css';
import { formatPersonName } from '@/shared/utils/formatPersonName';

function formatRecordedAt(value) {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function sameRecordedMoment(left, right) {
  if (!left || !right) return true;
  const a = new Date(left).getTime();
  const b = new Date(right).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return String(left) === String(right);
  return Math.abs(a - b) < 60_000;
}

function assignmentWindow(rows) {
  const fromDates = rows.map((row) => row.shiftDate).filter(Boolean).map(String).sort();
  const untilDates = rows.map((row) => row.assignedUntil).filter(Boolean).map(String).sort();
  return {
    from: fromDates[0] || '',
    until: untilDates.length ? untilDates[untilDates.length - 1] : '',
  };
}

export default function NurseBedAllocationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canView, canUpdate } = useAdminBedAllocationPermissions();
  const [bedsExpanded, setBedsExpanded] = useState(false);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminBedAllocationDetailQuery(id, { enabled: canView && Boolean(id) });
  const primary = data?.data;

  const siblingFilters = useMemo(() => {
    if (!primary?.nurseId) return null;
    return {
      nurse_id: Number(primary.nurseId),
      is_active: primary.isActive,
      page: 1,
      page_size: 100,
    };
  }, [primary?.nurseId, primary?.isActive]);

  const {
    data: siblingsData,
    isLoading: siblingsLoading,
    isError: siblingsError,
    error: siblingsErr,
    refetch: refetchSiblings,
  } = useAdminBedAllocationsQuery(siblingFilters ?? {}, {
    enabled: canView && Boolean(siblingFilters),
  });

  const siblingRows = useMemo(() => {
    if (!primary) return [];
    const siblings = siblingsData?.items ?? [];
    const sameNurse = siblings.filter(
      (row) =>
        Number(row.nurseId) === Number(primary.nurseId) &&
        Boolean(row.isActive) === Boolean(primary.isActive) &&
        normalizeShiftName(row.shiftName) === normalizeShiftName(primary.shiftName),
    );
    const pool = sameNurse.length ? sameNurse : [primary];
    return pool
      .slice()
      .sort((a, b) => {
        const wardCmp = String(a.wardName ?? '').localeCompare(String(b.wardName ?? ''));
        if (wardCmp !== 0) return wardCmp;
        return String(a.bedNumber ?? '').localeCompare(String(b.bedNumber ?? ''), undefined, {
          numeric: true,
        });
      });
  }, [primary, siblingsData?.items]);

  const group = useMemo(() => {
    if (!primary) return null;
    const grouped = groupAllocationListItems(siblingRows.length ? siblingRows : [primary]);
    return grouped[0] ?? {
      ...primary,
      idLabel: String(primary.id),
      allocationIds: [primary.id],
      allocatedBedsLabel: primary.allocatedBedsLabel,
      totalBeds: 1,
    };
  }, [primary, siblingRows]);

  const period = useMemo(() => assignmentWindow(siblingRows), [siblingRows]);
  const loading = isLoading || (Boolean(primary) && siblingsLoading);
  const pageError = isError ? error : siblingsError ? siblingsErr : null;
  const retry = () => {
    refetch();
    refetchSiblings();
  };

  if (!canView) {
    return (
      <ManagerLayout pageTitle="Allocation Details">
        <div className="admin-card nba-denied">
          <h2>Access denied</h2>
          <p className="nba-muted">You do not have permission to view bed allocations.</p>
        </div>
      </ManagerLayout>
    );
  }

  return (
    <ManagerLayout pageTitle="Allocation Details">
      <div className="admin-page nba-page nba-detail-page">
        <ManagerBackBar
          onBack={() => navigate(ROUTES.MANAGER_BED_ALLOCATION)}
          label="Back to allocations"
        />

        <QueryFeedback
          isLoading={loading}
          isError={Boolean(pageError)}
          error={pageError}
          onRetry={retry}
        >
          {!group ? (
            <div className="admin-card nba-denied">
              <h2>Allocation not found</h2>
            </div>
          ) : (
            <>
              <section className="nba-detail-hero">
                <div className="nba-detail-hero__main">
                  <div className="nba-detail-hero__topline">
                    <span className="nba-detail-hero__id">
                      Allocation #{group.idLabel ?? group.id}
                    </span>
                    <ManagerAllocationStatusBadge isActive={group.isActive} />
                  </div>
                  <h1 className="nba-detail-hero__title">{formatPersonName(group.nurseName)}</h1>
                  <div className="nba-detail-hero__meta">
                    <span className="nba-detail-pill">
                      <CalendarDays size={14} aria-hidden />
                      {formatAllocationDate(period.from || group.shiftDate)}
                      {' – '}
                      {period.until ? formatAllocationDate(period.until) : 'Ongoing'}
                    </span>
                    <span className="nba-detail-pill">
                      <Clock3 size={14} aria-hidden />
                      {formatShiftWithTime(group.shiftName, group.shiftStart, group.shiftEnd)}
                    </span>
                    <span className="nba-detail-pill">
                      <Mail size={14} aria-hidden />
                      {group.nurseEmail || 'No email'}
                    </span>
                  </div>
                </div>

                <div className="nba-detail-hero__side">
                  <button
                    type="button"
                    className="nba-detail-stat nba-detail-stat--toggle"
                    aria-expanded={bedsExpanded}
                    aria-controls="allocation-bed-list"
                    onClick={() => setBedsExpanded((expanded) => !expanded)}
                  >
                    <span className="nba-detail-stat__label">Total beds</span>
                    <strong className="nba-detail-stat__value">{group.totalBeds}</strong>
                    <span className="nba-detail-stat__hint">
                      {bedsExpanded ? 'Hide beds' : 'Click to view beds'}
                    </span>
                    {bedsExpanded ? (
                      <ChevronUp className="nba-detail-stat__toggle-icon" size={16} aria-hidden />
                    ) : (
                      <ChevronDown className="nba-detail-stat__toggle-icon" size={16} aria-hidden />
                    )}
                  </button>
                  {canUpdate ? (
                    <Button
                      className="nba-detail-hero__edit"
                      onClick={() =>
                        navigate(
                          ROUTES.MANAGER_BED_ALLOCATION_EDIT.replace(':id', String(group.id)),
                        )
                      }
                    >
                      <Pencil size={16} aria-hidden />
                      Edit allocation
                    </Button>
                  ) : null}
                </div>
              </section>

              <div className="nba-detail-layout">
                <section
                  id="allocation-bed-list"
                  className="nba-detail-panel"
                  hidden={!bedsExpanded}
                >
                  <header className="nba-detail-panel__header">
                    <BedDouble size={18} aria-hidden />
                    <div>
                      <h2>Allocated beds</h2>
                      <p>{siblingRows.length} bed{siblingRows.length === 1 ? '' : 's'} on this assignment</p>
                    </div>
                  </header>
                  <div className="nba-detail-beds">
                    {siblingRows.map((bed) => (
                      <article key={bed.id} className="nba-detail-bed-card">
                        <div className="nba-detail-bed-card__top">
                          <strong>{bed.bedNumber || '—'}</strong>
                          <span className="nba-detail-bed-card__id">#{bed.id}</span>
                        </div>
                        <p className="nba-detail-bed-card__ward">{bed.wardName || '—'}</p>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="nba-detail-panel">
                  <header className="nba-detail-panel__header">
                    <UserRound size={18} aria-hidden />
                    <div>
                      <h2>Assignment details</h2>
                      <p>Who is responsible and when it was set</p>
                    </div>
                  </header>
                  <dl className="nba-detail-facts">
                    <div className="nba-detail-fact">
                      <dt>Nurse</dt>
                      <dd>{formatPersonName(group.nurseName)}</dd>
                    </div>
                    <div className="nba-detail-fact">
                      <dt>Email</dt>
                      <dd>{group.nurseEmail || '—'}</dd>
                    </div>
                    <div className="nba-detail-fact">
                      <dt>
                        <Clock3 size={13} aria-hidden /> Nurse shift
                      </dt>
                      <dd>
                        {[
                          group.shiftName,
                          group.shiftStart && group.shiftEnd
                            ? `${String(group.shiftStart).slice(0, 5)}–${String(group.shiftEnd).slice(0, 5)}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </dd>
                    </div>
                    <div className="nba-detail-fact">
                      <dt>Assigned from</dt>
                      <dd>{formatAllocationDate(period.from || group.shiftDate)}</dd>
                    </div>
                    <div className="nba-detail-fact">
                      <dt>Assigned till</dt>
                      <dd>{period.until ? formatAllocationDate(period.until) : 'Ongoing'}</dd>
                    </div>
                    <div className="nba-detail-fact">
                      <dt>Status</dt>
                      <dd>
                        <ManagerAllocationStatusBadge isActive={group.isActive} />
                      </dd>
                    </div>
                    <div className="nba-detail-fact">
                      <dt>
                        <Users size={13} aria-hidden /> Assigned by
                      </dt>
                      <dd>{formatPersonName(group.assignedByName) || '—'}</dd>
                    </div>
                    <div className="nba-detail-fact">
                      <dt>
                        {sameRecordedMoment(group.createdAt, group.updatedAt) ? 'Recorded' : 'Last updated'}
                      </dt>
                      <dd>
                        {formatRecordedAt(
                          sameRecordedMoment(group.createdAt, group.updatedAt)
                            ? group.createdAt
                            : group.updatedAt,
                        ) || formatAllocationDate(group.shiftDate)}
                      </dd>
                    </div>
                  </dl>
                  {group.notes ? (
                    <div className="nba-detail-notes">
                      <h3>Notes</h3>
                      <p>{group.notes}</p>
                    </div>
                  ) : null}
                </section>
              </div>
            </>
          )}
        </QueryFeedback>
      </div>
    </ManagerLayout>
  );
}
