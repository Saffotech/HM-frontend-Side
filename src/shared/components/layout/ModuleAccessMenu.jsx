import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/shared/hooks/useAuth';
import { STAFF_MODULES } from '@/shared/modules/moduleAccess';
import './ModuleAccessMenu.css';

export default function ModuleAccessMenu({ compact = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listId = useId();
  const allowedModules = Array.isArray(user?.allowed_modules)
    ? user.allowed_modules.filter((item) => STAFF_MODULES.some((module) => module.key === item?.key))
    : [];

  useEffect(() => {
    if (!open) return undefined;
    const handlePointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (allowedModules.length === 0) return null;

  const selectModule = (module) => {
    const target = STAFF_MODULES.find((item) => item.key === module.key);
    if (!target || !allowedModules.some((item) => item.key === target.key)) return;
    navigate(target.route, { state: { activeModule: target.key } });
    setOpen(false);
  };

  return (
    <div className={`module-access-menu${compact ? ' module-access-menu--compact' : ''}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="module-access-menu__trigger"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        <KeyRound size={16} aria-hidden />
        <span>Modules</span>
        <span className="module-access-menu__count">{allowedModules.length}</span>
        <ChevronDown size={14} className={open ? 'is-open' : ''} aria-hidden />
      </button>
      {open && (
        <section className="module-access-menu__panel" id={listId} aria-label="Your assigned modules">
          <header className="module-access-menu__heading">
            <strong>Your desks</strong>
            <span>{allowedModules.length} available</span>
          </header>
          <ul className="module-access-menu__list">
            {allowedModules.map((item) => {
              const module = STAFF_MODULES.find((candidate) => candidate.key === item.key);
              const label = item.label || module?.label;
              const primary = item.source === 'primary';
              return (
                <li key={item.key} className="is-assigned">
                  <button type="button" onClick={() => selectModule(item)}>
                    <span className="module-access-menu__dot" aria-hidden="true" />
                    <span>{label}</span>
                    <span className="module-access-menu__status">{primary ? 'Primary desk' : 'Additional desk'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
