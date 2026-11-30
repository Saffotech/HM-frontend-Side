import { useState, useRef, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ChevronDown, UserRound } from 'lucide-react';
import { useAuthStore } from '@/shared/store/useAuthStore';
import { ROUTES } from '@/shared/constants';
import { resolveMediaUrl } from '@/shared/utils/resolveMediaUrl';
import { getRoleLabel, toTitleCase } from '@/shared/utils/roleUtils';
import useLogoutConfirmation from '@/shared/hooks/useLogoutConfirmation';
import Avatar from './Avatar';
import './UserProfileMenu.css';

/**
 * Header and sidebar account control for hospital shells.
 * The trigger always opens Open Profile and Logout. Profile navigation and
 * logout keep the caller's existing route and session cleanup.
 * `logoutMenuOnly` is still accepted from existing shells and ignored.
 */
export default function UserProfileMenu({
  compact = false,
  className = '',
  profileHref = null,
}) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const logoutConfirmation = useLogoutConfirmation(() => {
    logout();
    navigate(ROUTES.LOGIN);
  });

  const displayName = toTitleCase(user?.full_name) || user?.email || 'User';
  const email = user?.email || '';
  const avatarSrc = useMemo(
    () => resolveMediaUrl(user?.profile_image_url),
    [user?.profile_image_url]
  );
  // The chip identifies the module the user is signed in as; the person's own
  // name and email stay in the dropdown.
  const roleLabel = getRoleLabel(user);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`user-profile-menu ${className}`} ref={ref}>
      <button
        type="button"
        className={`user-profile-menu__trigger ${compact ? 'user-profile-menu__trigger--compact' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={displayName}
        aria-label={`Account menu for ${displayName}`}
      >
        <Avatar
          name={displayName}
          src={avatarSrc}
          size={compact ? 32 : 36}
          className="avatar--primary"
        />
        {!compact && (
          <>
            <span className="user-profile-menu__name">{roleLabel}</span>
            <ChevronDown
              size={16}
              className={`user-profile-menu__chev ${open ? 'user-profile-menu__chev--open' : ''}`}
            />
          </>
        )}
      </button>

      {open && (
        <div className="user-profile-menu__dropdown" role="menu">
          <div className="user-profile-menu__info">
            <div className="user-profile-menu__info-top">
              <Avatar
                name={displayName}
                src={avatarSrc}
                size={44}
                className="avatar--primary user-profile-menu__info-avatar"
              />
              <div className="user-profile-menu__info-text">
                <p className="user-profile-menu__info-name">{displayName}</p>
                {email ? <p className="user-profile-menu__info-email">{email}</p> : null}
              </div>
            </div>
            <span className="user-profile-menu__info-role">{roleLabel}</span>
          </div>
          <div className="user-profile-menu__footer">
            {profileHref ? (
              <Link
                to={profileHref}
                className="user-profile-menu__action"
                role="menuitem"
                onClick={() => setOpen(false)}
              >
                <UserRound size={16} aria-hidden />
                Open Profile
              </Link>
            ) : null}
            <button
              type="button"
              className="user-profile-menu__logout"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                logoutConfirmation.requestLogout();
              }}
            >
              <LogOut size={16} aria-hidden />
              Logout
            </button>
          </div>
        </div>
      )}
      {logoutConfirmation.dialog}
    </div>
  );
}
