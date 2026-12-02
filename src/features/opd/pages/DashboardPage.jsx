import { Link } from 'react-router-dom';
import { UserPlus, CalendarPlus, Receipt, Clock } from 'lucide-react';
import { useOpdDashboardQuery } from '@/shared/hooks/queries/useOpdDashboardQuery';
import { enrichAppointmentsWithApiPayment, prepareOpdDashboardAppointments } from '@/shared/utils/appointmentPaymentUtils';
import { Avatar, StatusBadge, QueryFeedback } from '@/shared/components/common';
import TodayOverviewCard from '@/features/opd/today-overview/components/TodayOverviewCard';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { formatPersonName } from '@/shared/utils/formatPersonName';
import { ROUTES } from '@/shared/constants';
import './DashboardPage.css';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard, isLoading, isError, error } = useOpdDashboardQuery();

  const todaysAppts = prepareOpdDashboardAppointments(
    enrichAppointmentsWithApiPayment(dashboard?.todayAppointments ?? []),
  );
  const paidCount = todaysAppts.filter((a) => a.payment?.isPaid).length;
  const unpaidCount = todaysAppts.length - paidCount;
  const recentPatients = dashboard?.recentPatients ?? [];

  const employeeName = formatPersonName(user?.full_name) || user?.email || 'there';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const stats = {
    patients: dashboard?.patientsTotal ?? 0,
    appointmentsToday: dashboard?.appointmentsToday ?? 0,
    pendingBills: dashboard?.pendingBills ?? 0,
  };

  if (isLoading) {
    return <QueryFeedback isLoading />;
  }

  if (isError) {
    return <QueryFeedback isError error={error} />;
  }

  return (
    <div className="dashboard stagger-reveal">
        <section className="dashboard-banner">
          <div>
            <h2 className="dashboard-banner__title">{greeting}, {employeeName}</h2>
            <p className="dashboard-banner__date">{today}</p>
          </div>
          <div className="dashboard-banner__chips">
            <span className="chip">
              <span className="chip__dot chip__dot--blue" />
              {stats.patients} Patients
            </span>
            <span className="chip">
              <span className="chip__dot chip__dot--purple" />
              {stats.appointmentsToday} Appointments Today
            </span>
            <span className="chip">
              <span className="chip__dot chip__dot--amber" />
              {stats.pendingBills} Pending Bills
            </span>
          </div>
        </section>

        <div className="dashboard-grid">
          <div className="quick-actions">
            <QuickAction
              color="orange"
              icon={Receipt}
              title="Billing"
              desc="OPD visit bills & payments"
              href={ROUTES.BILLING}
              label="Open Billing"
            />
            <QuickAction
              color="blue"
              icon={UserPlus}
              title="Register Patient"
              desc="New patient + OPD visit bill"
              href={ROUTES.PATIENTS_REGISTER}
              label="Register"
            />
            <QuickAction
              color="teal"
              icon={CalendarPlus}
              title="Book Appointment"
              desc="Schedule a future appointment"
              href={ROUTES.APPOINTMENTS_BOOK}
              label="Book"
            />
            <TodayOverviewCard />
          </div>

          <div className="dashboard-panels">
            <div className="card dashboard-panels__appointments">
              <div className="card__header">
                <div className="dashboard-appt-title">
                  <h3>Today&apos;s Appointments</h3>
                  <div className="dashboard-appt-counts" aria-label="Payment summary">
                    <span className="dashboard-appt-count dashboard-appt-count--paid">
                      Paid {paidCount}
                    </span>
                    <span className="dashboard-appt-count dashboard-appt-count--unpaid">
                      Unpaid {unpaidCount}
                    </span>
                  </div>
                </div>
                <Link to={ROUTES.APPOINTMENTS}>View All</Link>
              </div>
              <div className="table-wrap dashboard-table-wrap">
                <table className="data-table data-table--animated dashboard-appointments-table data-table--stack">
                  <thead>
                    <tr>
                      <th className="col-optional">#</th>
                      <th>Patient</th>
                      <th className="col-optional">Doctor</th>
                      <th>Time</th>
                      <th>Status</th>
                      <th>Payment Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {todaysAppts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="dashboard-empty-row">
                          No appointments scheduled for today.
                        </td>
                      </tr>
                    ) : (
                      todaysAppts.slice(0, 8).map((appt, i) => {
                        const paymentLabel =
                          appt.payment?.label
                          ?? (String(appt.paymentStatus ?? '').toLowerCase() === 'paid'
                            ? 'Paid'
                            : String(appt.paymentStatus ?? '').toLowerCase() === 'partial'
                              ? 'Partial'
                              : 'Unpaid');
                        return (
                        <tr key={appt.id}>
                          <td className="text-muted-num col-optional" data-label="#">{i + 1}</td>
                          <td data-label="Patient">
                            <div className="dashboard-patient-cell">
                              <Avatar name={formatPersonName(appt.patientName) ?? 'Patient'} size={32} />
                              <div>
                                <div>{formatPersonName(appt.patientName)}</div>
                                {appt.patientUid && (
                                  <div className="text-muted dashboard-patient-cell__id">
                                    {appt.patientUid}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="text-teal col-optional" data-label="Doctor">{formatPersonName(appt.doctorName)}</td>
                          <td data-label="Time">
                            <span className="time-pill">
                              <Clock size={12} />
                              {appt.time ?? '—'}
                            </span>
                          </td>
                          <td data-label="Status">
                            <StatusBadge status={appt.displayStatus ?? appt.status} />
                          </td>
                          <td data-label="Payment Status">
                            <StatusBadge status={paymentLabel} />
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="card__footer">
                <Link to={ROUTES.APPOINTMENTS}>
                  View all scheduled appointments
                </Link>
              </div>
            </div>

            <div className="card dashboard-panels__recent">
              <div className="card__header">
                <h3>Recent Patients</h3>
                <Link to={ROUTES.PATIENTS}>See All</Link>
              </div>
              <div className="recent-patients">
                {recentPatients.length === 0 ? (
                  <p className="text-muted dashboard-empty-row">No patients registered yet.</p>
                ) : (
                  recentPatients.map((p) => {
                    const reg = p.registeredDate ?? '—';
                    const dateParts = String(reg).split(' ');
                    const dateLabel =
                      dateParts.length >= 2
                        ? `${dateParts[0]} ${dateParts[1]}`
                        : dateParts[0] ?? '—';
                    return (
                      <Link key={p.id} to={`/patients/${p.id}/profile`} className="recent-patient">
                        <Avatar name={formatPersonName(p.name) || 'Patient'} size={40} />
                        <div className="recent-patient__info">
                          <div className="recent-patient__name">
                            <strong>{formatPersonName(p.name)}</strong>
                            {p.registrationSource && (
                              <span className={`recent-patient__source recent-patient__source--${p.registrationSource.toLowerCase()}`}>
                                {p.registrationSource}
                              </span>
                            )}
                          </div>
                          <span>{p.phone}</span>
                        </div>
                        <div className="recent-patient__meta">
                          <span className="recent-patient__id">{p.id}</span>
                          <span className="recent-patient__date">{dateLabel}</span>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
  );
}

function QuickAction({ color, icon: Icon, title, desc, href, label }) {
  return (
    <div className={`quick-action quick-action--${color} ui-interactive`}>
      <div className="quick-action__bar" />
      <div className="quick-action__body">
        <div className="quick-action__icon">
          <Icon size={22} />
        </div>
        <h3>{title}</h3>
        <p>{desc}</p>
        <Link to={href} className="quick-action__btn">
          {label}
        </Link>
      </div>
    </div>
  );
}
