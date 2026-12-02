import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { HeartPulse, House, IdCard, Layers, LayoutGrid, Mail, Menu, User, X } from 'lucide-react';
import { ROUTES } from '@/shared/constants';
import { BrandLogo, BrandName } from '@/shared/components/common';
import './Navbar.css';

function getLinks() {
  return [
    { to: ROUTES.HOME, label: 'Home', end: true, icon: House },
    { to: `${ROUTES.HOME}#features`, label: 'Features', icon: Layers },
    { to: `${ROUTES.HOME}#modules`, label: 'Modules', icon: LayoutGrid },
    { to: ROUTES.ABOUT, label: 'About Us', end: true, icon: User },
    { to: `${ROUTES.HOME}#testimonials`, label: 'Roles', paths: ['/roles'], icon: IdCard },
    { to: `${ROUTES.HOME}#contact`, label: 'Contact Us', icon: Mail },
  ];
}

/** Homepage sections, in page order. Roles is the testimonials block. */
const SECTION_IDS = ['home', 'features', 'modules', 'testimonials', 'contact'];

/** Section hashes that represent a nav item other than Home. */
const SECTION_HASHES = new Set(['features', 'modules', 'testimonials', 'contact']);

function sectionId(item) {
  if (item.to.includes('#')) return item.to.split('#')[1];
  if (item.to === ROUTES.HOME) return 'home';
  return '';
}

function useActiveSection(enabled) {
  const [active, setActive] = useState('home');

  useEffect(() => {
    if (!enabled) return undefined;

    let frame = 0;

    const update = () => {
      const marker = 88;
      let current = 'home';
      SECTION_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - marker <= 0) current = id;
      });
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      if (atBottom) current = SECTION_IDS[SECTION_IDS.length - 1];
      setActive((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [enabled]);

  return active;
}

function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

/**
 * One nav item is active, taken only from the React Router location so
 * refresh, direct URLs, and back/forward stay in sync.
 * `/#features` and `/features` both select Features (not Home).
 */
function isNavActive(item, location) {
  const pathname = normalizePath(location.pathname);
  const hash = (location.hash || '').replace(/^#/, '');

  if (item.to.includes('#')) {
    const [rawPath, hashId] = item.to.split('#');
    const targetPath = normalizePath(rawPath || ROUTES.HOME);
    const onSection = pathname === targetPath && hash === hashId;
    const onPath = pathname === `/${hashId}` || item.paths?.includes(pathname);
    return onSection || onPath;
  }

  if (pathname !== normalizePath(item.to)) return false;

  if (item.to === ROUTES.HOME) {
    return !SECTION_HASHES.has(hash);
  }

  return true;
}

function NavItem({ item, className, onClick, active }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isHash = item.to.includes('#');
  const itemClass = `${className}${active ? ` ${className}--active` : ''}`;
  const Icon = item.icon;
  const content = (
    <>
      <Icon className="landing-nav__icon" size={18} strokeWidth={1.75} aria-hidden />
      <span className="landing-nav__label">{item.label}</span>
    </>
  );

  if (isHash) {
    const [path, hash] = item.to.split('#');
    const targetPath = path || ROUTES.HOME;

    return (
      <a
        href={item.to}
        className={itemClass}
        aria-current={active ? 'true' : undefined}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          onClick?.();
          navigate({ pathname: targetPath, hash: `#${hash}` });
        }}
      >
        {content}
      </a>
    );
  }

  return (
    <Link
      to={item.to}
      className={itemClass}
      aria-current={active ? 'page' : undefined}
      onClick={() => {
        onClick?.();
        if (item.to === ROUTES.HOME) {
          window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
        }
      }}
    >
      {content}
    </Link>
  );
}

export default function Navbar() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const links = getLinks();
  const onHome = normalizePath(location.pathname) === ROUTES.HOME;
  const activeSection = useActiveSection(onHome);

  const linkIsActive = (item) => {
    if (onHome) return sectionId(item) === activeSection;
    return isNavActive(item, location);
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
            <NavItem
              key={l.label}
              item={l}
              className="landing-nav__link"
              active={linkIsActive(l)}
            />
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
          <Link
            to={`${ROUTES.LOGIN}?switch=1`}
            className="landing-btn landing-btn--outline landing-btn--sm landing-nav__staff"
          >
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
