import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LogOut, UserRound } from "lucide-react";

/**
 * Profile control for platform shells. Opens under the trigger with the
 * portal's existing profile route and the caller's logout handler.
 */
export default function PortalProfileMenu({
  profilePath,
  onLogout,
  trigger,
  triggerClassName = "avatar-btn",
  menuLabel = "Account menu",
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="menu-anchor" ref={ref}>
      <button
        type="button"
        className={triggerClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={menuLabel}
        onClick={() => setOpen((value) => !value)}
      >
        {trigger}
      </button>
      {open ? (
        <div className="dropdown profile-account-menu" role="menu">
          <Link
            role="menuitem"
            className="dropdown-item"
            to={profilePath}
            onClick={() => setOpen(false)}
          >
            <UserRound size={15} aria-hidden="true" />
            Open Profile
          </Link>
          <button
            type="button"
            role="menuitem"
            className="dropdown-item dropdown-item--logout"
            onClick={() => {
              setOpen(false);
              onLogout?.();
            }}
          >
            <LogOut size={15} aria-hidden="true" />
            Logout
          </button>
        </div>
      ) : null}
    </div>
  );
}
