import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { ROUTES } from '@/shared/constants';
import BrandLogo from '@/shared/components/common/BrandLogo';
import BrandName from '@/shared/components/common/BrandName';
import HospitalName from '@/shared/components/common/HospitalName';
import UserProfileMenu from '@/shared/components/common/UserProfileMenu';
import DoctorNotificationsBell from './DoctorNotificationsBell';
import DoctorEncounterModeToggle from './DoctorEncounterModeToggle';
import ModuleDepartmentSummary from '@/shared/components/layout/ModuleDepartmentSummary';
import ModuleAccessMenu from '@/shared/components/layout/ModuleAccessMenu';
import './DoctorShell.css';
import '../styles/doctor-mobile.css';

const DOCTOR_HEADER_TITLE = 'Doctor';

export default function DoctorShell({
  nav,
  active,
  onSelect,
  encounterMode,
  onEncounterModeChange,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const onProfilePage = location.pathname === ROUTES.DOCTOR_PROFILE;
  const showEncounterToggle = typeof onEncounterModeChange === 'function';
  const dashboardHref = encounterMode
    ? `${ROUTES.DOCTOR_DASHBOARD}?mode=${encounterMode}`
    : ROUTES.DOCTOR_DASHBOARD;

  return (
    <div className="doctor-shell">
      <div className="doctor-shell__mobile-bar no-print">
        <Link to={dashboardHref} className="doctor-shell__brand doctor-shell__mobile-brand">
          <BrandLogo size={28} />
          <BrandName className="doctor-shell__mobile-brand-text" />
        </Link>
        <p className="doctor-shell__mobile-title">{DOCTOR_HEADER_TITLE}</p>
        <div className="doctor-shell__mobile-actions">
          <ModuleAccessMenu compact />
          <DoctorNotificationsBell onViewAll={() => onSelect('notifications')} />
          <button type="button" className="doctor-shell__menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
        </div>
        {showEncounterToggle ? (
          <div className="doctor-shell__mobile-module-controls">
            <DoctorEncounterModeToggle
              className="doc-encounter-mode--compact"
              value={encounterMode}
              onChange={onEncounterModeChange}
            />
            <ModuleDepartmentSummary moduleKey="doctor" className="module-department-summary--navbar" />
          </div>
        ) : null}
      </div>

      {mobileOpen && (
        <div className="doctor-shell__overlay no-print" onClick={() => setMobileOpen(false)} role="presentation" />
      )}

      <aside className={`doctor-shell__sidebar no-print ${mobileOpen ? 'doctor-shell__sidebar--open' : ''}`}>
        <div className="doctor-shell__sidebar-head">
          <Link to={dashboardHref} className="doctor-shell__brand shell-brand">
            <BrandLogo size={32} />
            <span className="shell-brand-text">
              <BrandName className="brand-name--on-dark" />
              <HospitalName />
            </span>
          </Link>
          <button type="button" className="doctor-shell__close" onClick={() => setMobileOpen(false)} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <nav className="doctor-shell__nav">
          {nav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`doctor-shell__nav-btn ${active === item.id ? 'doctor-shell__nav-btn--active' : ''}`}
              onClick={() => {
                onSelect(item.id);
                setMobileOpen(false);
              }}
            >
              <span className="doctor-shell__nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="doctor-shell__sidebar-foot">
          <UserProfileMenu
            className="user-profile-menu--sidebar"
            profileHref={ROUTES.DOCTOR_PROFILE}
            logoutMenuOnly={onProfilePage}
          />
        </div>
      </aside>

      <div className="doctor-shell__main">
        <header className="doctor-shell__header no-print">
          <div className="doctor-shell__header-start">
            <h1 className="doctor-shell__header-title">{DOCTOR_HEADER_TITLE}</h1>
            {showEncounterToggle ? (
              <DoctorEncounterModeToggle
                value={encounterMode}
                onChange={onEncounterModeChange}
              />
            ) : null}
            {showEncounterToggle ? (
              <ModuleDepartmentSummary moduleKey="doctor" className="module-department-summary--navbar" />
            ) : null}
          </div>
          <div className="doctor-shell__header-actions">
            <ModuleAccessMenu />
            <DoctorNotificationsBell onViewAll={() => onSelect('notifications')} />
            <UserProfileMenu
              profileHref={ROUTES.DOCTOR_PROFILE}
              logoutMenuOnly={onProfilePage}
            />
          </div>
        </header>
        <div className={`doctor-shell__content${active === 'dashboard' ? ' doctor-shell__content--dashboard' : ''}`}>
          {children}
        </div>
      </div>
    </div>
  );
}
