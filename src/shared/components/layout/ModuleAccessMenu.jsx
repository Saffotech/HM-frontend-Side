import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, KeyRound } from 'lucide-react';
import { useAuth } from '@/shared/hooks/useAuth';
import {
  assignedModulesForUser,
  getModuleAccessUsers,
  HOSPITAL_MODULES,
  subscribeToModuleAccessChanges,
} from '@/features/admin/data/moduleAccessMockData';
import './ModuleAccessMenu.css';

export default function ModuleAccessMenu({ compact = false }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState(() => getModuleAccessUsers());
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listId = useId();
  const assignedModules = useMemo(() => assignedModulesForUser(user, users), [user, users]);

  useEffect(() => subscribeToModuleAccessChanges(() => setUsers(getModuleAccessUsers())), []);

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
        <span className="module-access-menu__count">{assignedModules.size}/{HOSPITAL_MODULES.length}</span>
        <ChevronDown size={14} className={open ? 'is-open' : ''} aria-hidden />
      </button>
      {open && (
        <section className="module-access-menu__panel" id={listId} aria-label="Hospital modules">
          <header className="module-access-menu__heading">
            <strong>Hospital modules</strong>
            <span>{assignedModules.size} with access</span>
          </header>
          <ul className="module-access-menu__list">
            {HOSPITAL_MODULES.map((moduleName) => {
              const hasAccess = assignedModules.has(moduleName);
              return (
                <li key={moduleName} className={hasAccess ? 'is-assigned' : ''}>
                  <span className="module-access-menu__dot" aria-hidden="true" />
                  <span>{moduleName}</span>
                  <span className="module-access-menu__status">{hasAccess ? 'Assigned' : 'No access'}</span>
                </li>
              );
            })}
          </ul>
          <p className="module-access-menu__demo">Demo access list · does not control navigation or permissions</p>
        </section>
      )}
    </div>
  );
}
