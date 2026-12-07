import {
  Banknote,
  BriefcaseBusiness,
  ClipboardList,
  FlaskConical,
  Shield,
  Stethoscope,
  UserCog,
  Users,
  Pill,
  HeartPulse,
  UserRound,
} from 'lucide-react';
import ManagerRoleBadge from '@/features/manager/components/ManagerRoleBadge';

const ROLE_ICONS = {
  super_admin: Shield,
  admin: UserCog,
  receptionist: ClipboardList,
  opd_billing: Banknote,
  doctor: Stethoscope,
  ipd: Users,
  nurse: HeartPulse,
  lab_technician: FlaskConical,
  pharmacist: Pill,
  manager: BriefcaseBusiness,
  patient: UserRound,
};

const ROLE_TONE_CLASS = {
  super_admin: 'admin-panel-role-card--super',
  admin: 'admin-panel-role-card--admin',
  receptionist: 'admin-panel-role-card--receptionist',
  opd_billing: 'admin-panel-role-card--billing',
  doctor: 'admin-panel-role-card--doctor',
  ipd: 'admin-panel-role-card--ipd',
  nurse: 'admin-panel-role-card--nurse',
  lab_technician: 'admin-panel-role-card--lab',
  pharmacist: 'admin-panel-role-card--pharmacist',
};

const ROLE_DESCRIPTIONS = {
  admin: 'Manages hospital staff, departments, roles, desk access, settings and audit activity.',
  receptionist: 'Monitors daily appointment queues, doctor queues, queue history and visit pricing.',
  opd_billing: 'Registers patients, schedules appointments, and manages outpatient billing and payments.',
  billing: 'Registers patients, schedules appointments, and manages outpatient billing and payments.',
  doctor: 'Conducts consultations, reviews histories, records notes, and creates prescriptions and lab orders.',
  ipd: 'Manages admissions, beds, insurance claims, inpatient billing and discharge.',
  nurse: 'Monitors inpatients, records vitals and notes, administers medicines, and coordinates care.',
  lab_technician: 'Reviews pending tests and uploads diagnostic results to the report archive.',
  pharmacist: 'Reviews prescriptions, dispenses medicines, and tracks dispensing history.',
  manager: 'Oversees staff, departments, nurse rosters, bed allocation and operational reports.',
  patient: 'Provides a patient account sign-in and registration entry point.',
};

/* Legacy identifier preserved: SuperAdminRoleCard. Active name: AdminRoleCard. */
export default function AdminRoleCard({ role, staffCount = 0 }) {
  const Icon = ROLE_ICONS[role.name] || Shield;
  const toneClass = ROLE_TONE_CLASS[role.name] || 'admin-panel-role-card--neutral';
  const description = ROLE_DESCRIPTIONS[role.name] || role.description?.trim() || 'Access is configured by the hospital for this role.';

  return (
    <article className={`admin-panel-role-card ${toneClass}`}>
      <div className="admin-panel-role-card__head">
        <div className="admin-panel-role-card__icon-wrap" aria-hidden>
          <Icon size={22} />
        </div>
        <div className="admin-panel-role-card__title-wrap">
          <ManagerRoleBadge roleName={role.name} />
        </div>
      </div>

      <p className="admin-panel-role-card__desc">
        {description}
      </p>

      <div className="admin-panel-role-card__meta">
        <div className="admin-panel-role-card__stat">
          <Users size={17} aria-hidden />
          <span>
            <strong>{staffCount}</strong>
            {' '}
            staff assigned
          </span>
        </div>
      </div>
    </article>
  );
}
