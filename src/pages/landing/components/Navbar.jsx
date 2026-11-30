import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { HeartPulse, Menu, X } from 'lucide-react';
import { ROUTES } from '@/shared/constants';
import { BrandLogo, BrandName } from '@/shared/components/common';
import './Navbar.css';

function getLinks() {
  return [
    { to: ROUTES.HOME, label: 'Home', end: true },
    { to: `${ROUTES.HOME}#features`, label: 'Features' },
    { to: `${ROUTES.HOME}#modules`, label: 'Modules' },
    { to: ROUTES.ABOUT, label: 'About Us', end: true },
    { to: `${ROUTES.HOME}#testimonials`, label: 'Roles' },
    { to: `${ROUTES.HOME}#contact`, label: 'Contact Us' },
  ];
}

const SECTION_IDS = ['home', 'features', 'modules', 'testimonials', 'contact'];

function sectionId(item) {
  if (item.to.includes('#')) return item.to.split('#')[1];
  if (item.to === ROUTES.HOME) return 'home';
  return '';
}

function useActiveSection(enabled) {
  const [active, setActive] = useState('home');

  useEffect(() => {
    if (!enabled) return undefined;

    const update = () => {
      const marker = 88;
      let current = 'home';
      SECTION_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - marker <= 0) current = id;
      });
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      if (atBottom) current = SECTION_IDS[SECTION_IDS.length - 1];
      setActive(current);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('hashchange', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('hashchange', update);
    };
  }, [enabled]);

  return active;
}

function NavItem({ item, className, onClick, active }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isHash = item.to.includes('#');
  const itemClass = `${className}${active ? ` ${className}--active` : ''}`;

  if (isHash) {
    const [path, hash] = item.to.split('#');
    const targetPath = path || ROUTES.HOME;

    return (
      <a
        href={item.to}
        className={itemClass}
        aria-current={active ? 'true' : undefined}
        onClick={(e) => {
          e.preventDefault();
          onClick?.();
          if (location.pathname === targetPath) {
            const el = document.getElementById(hash);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              window.history.replaceState(null, '', `${targetPath}#${hash}`);
              return;
            }
          }
          navigate(`${targetPath}#${hash}`);
        }}
      >
        {item.label}
      </a>
    );
  }

  return (
    <Link
      to={item.to}
      className={itemClass}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      {item.label}
    </Link>
  );
}

export default function Navbar() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const links = getLinks();
  const onHome = location.pathname === ROUTES.HOME;
  const activeSection = useActiveSection(onHome);

  const linkIsActive = (item) => {
    if (item.to === ROUTES.ABOUT) return location.pathname === ROUTES.ABOUT;
    if (!onHome) return false;
    return sectionId(item) === activeSection;
  };

  return (
    <header className="landing-nav">
      <div className="landing-nav__inner landing-container">
        <Link to={ROUTES.HOME} className="landing-nav__brand">
          <BrandLogo size={32} className="landing-nav__logo-img" />
          <BrandName className="landing-nav__title" />
        </Link>

        <nav className="landing-nav__desktop" aria-label="Main">
          {links.map((l) => (
            <NavItem key={l.label} item={l} className="landing-nav__link" active={linkIsActive(l)} />
          ))}
        </nav>

        <div className="landing-nav__actions">
          <button
            type="button"
            className="landing-btn landing-btn--ghost landing-btn--sm landing-btn--disabled"
            disabled
            title="Patient login is temporarily unavailable"
            aria-disabled="true"
          >
            <HeartPulse size={16} aria-hidden /> Patient Login
          </button>
          <Link to={`${ROUTES.LOGIN}?switch=1`} className="landing-btn landing-btn--outline landing-btn--sm">
            Staff Login
          </Link>
        </div>

        <button
          type="button"
          className="landing-nav__menu-btn"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <div className="landing-nav__mobile">
          <div className="landing-nav__mobile-inner landing-container">
            {links.map((l) => (
              <NavItem
                key={l.label}
                item={l}
                className="landing-nav__mobile-link"
                active={linkIsActive(l)}
                onClick={() => setOpen(false)}
              />
            ))}
            <div className="landing-nav__mobile-btns">
              <button
                type="button"
                className="landing-btn landing-btn--outline landing-btn--disabled"
                disabled
                title="Patient login is temporarily unavailable"
                aria-disabled="true"
              >
                Patient
              </button>
              <Link to={`${ROUTES.LOGIN}?switch=1`} className="landing-btn landing-btn--outline" onClick={() => setOpen(false)}>
                Staff
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
