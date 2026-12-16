import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Home,
  Users,
  Calendar,
  CreditCard,
  Menu,
  X,
  History,
  Tag,
} from 'lucide-react';
import { ROUTES } from '@/shared/constants';
import { ACTIONS, canAccessAction } from '@/hooks/permissions';
import { useAuth } from '@/shared/hooks/useAuth';
import OpdNotificationsBell from '@/features/opd/components/OpdNotificationsBell';
import BrandLogo from './BrandLogo';
import BrandName from './BrandName';
import HospitalName from './HospitalName';
import UserProfileMenu from './UserProfileMenu';
import ModuleAccessMenu from '@/shared/components/layout/ModuleAccessMenu';
import './Layout.css';
import '@/features/opd/styles/opd-mobile.css';

const NAV_LINKS = [
  { href: ROUTES.DASHBOARD, label: 'Dashboard', icon: Home, permission: ACTIONS.VIEW_OPD_DASHBOARD },
  { href: ROUTES.BILLING, label: 'Billing', icon: CreditCard, permission: ACTIONS.VIEW_BILLING },
  { href: ROUTES.APPOINTMENTS, label: 'Appointments', icon: Calendar, permission: ACTIONS.MANAGE_APPOINTMENTS },
  { href: ROUTES.PATIENTS, label: 'Patient Management', icon: Users, permission: ACTIONS.MANAGE_PATIENTS },
  { href: ROUTES.PRICING, label: 'Pricing', icon: Tag, permission: ACTIONS.VIEW_PRICING },
  { href: ROUTES.PAYMENT_HISTORY, label: 'Payment History', icon: History, permission: ACTIONS.VIEW_PAYMENT_HISTORY },
];

/** Top shell title stays "OPD"; page names live in each screen header. */
const HEADER_TITLE = 'OPD';

export default function Layout({ children, layoutClassName = '' }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const onProfilePage = pathname === ROUTES.OPD_PROFILE;

  const navLinks = useMemo(
    () => NAV_LINKS.filter((link) => canAccessAction(user, link.permission)),
    [user]
  );

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className={layoutClassName ? `layout ${layoutClassName}` : 'layout'}>
      <div className="layout-mobile-bar no-print">
        <Link to={ROUTES.APP_ENTRY} className="layout-brand layout-mobile-bar__brand">
          <BrandLogo size={28} />
          <BrandName className="layout-mobile-bar__brand-text" />
        </Link>
        <h1 className="layout-mobile-bar__title">{HEADER_TITLE}</h1>
        <div className="layout-mobile-bar__actions">
          <ModuleAccessMenu compact />
          {layoutClassName === 'opd-layout' && (
            <Link to={ROUTES.OPD_NOTIFICATIONS} className="layout-menu-btn" aria-label="Notifications">
              <Bell size={20} aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            className="layout-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={24} />
          </button>
        </div>
      </div>

      {sidebarOpen && (
        <div
          className="layout-overlay no-print"
          onClick={() => setSidebarOpen(false)}
          role="presentation"
        />
      )}

      <aside className={`layout-sidebar no-print ${sidebarOpen ? 'layout-sidebar--open' : ''}`}>
        <div className="layout-sidebar__head">
          <Link to={ROUTES.APP_ENTRY} className="layout-brand shell-brand">
            <BrandLogo size={32} />
            <span className="shell-brand-text">
              <BrandName />
              <HospitalName />
            </span>
          </Link>
          <button
            type="button"
            className="layout-sidebar__close"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="layout-nav">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active =
              pathname === link.href ||
              (link.href !== ROUTES.DASHBOARD &&
                link.href !== ROUTES.BILLING_OPD_NEW &&
                pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                to={link.href}
                className={`layout-nav__link ${active ? 'layout-nav__link--active' : ''}`}
              >
                <Icon size={22} />
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="layout-sidebar__user">
          <UserProfileMenu
            className="user-profile-menu--sidebar"
            profileHref={ROUTES.OPD_PROFILE}
            logoutMenuOnly={onProfilePage}
          />
        </div>
      </aside>

      <div className="layout-main">
        <header className="layout-header no-print">
          <h1 className="layout-header__title">{HEADER_TITLE}</h1>
          <div className="layout-header__actions">
            <span className="layout-header__date">{today}</span>
            <ModuleAccessMenu />
            <OpdNotificationsBell
              onViewAll={() => navigate(ROUTES.OPD_NOTIFICATIONS)}
            />
            <UserProfileMenu
              profileHref={ROUTES.OPD_PROFILE}
              logoutMenuOnly={onProfilePage}
            />
          </div>
        </header>

        <main className="layout-content">{children}</main>
      </div>
    </div>
  );
}
