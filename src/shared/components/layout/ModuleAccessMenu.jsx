import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/shared/hooks/useAuth';
import { useMyModuleAccessQuery } from '@/shared/hooks/queries/useMyModuleAccessQuery';
import { activeDepartmentSaveError, activeModuleDepartment, assignedModuleDepartments } from '@/shared/api/moduleAccess';
import { useSetActiveModuleDepartment } from '@/shared/hooks/queries/useSetActiveModuleDepartment';
import { readActiveModuleDepartment, saveActiveModuleDepartment } from '@/shared/utils/activeModuleDepartment';
import { STAFF_MODULES } from '@/shared/modules/moduleAccess';
import { toast } from '@/shared/utils/toast';
import './ModuleAccessMenu.css';

export default function ModuleAccessMenu({ compact = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const setActiveDepartmentMutation = useSetActiveModuleDepartment();
  const userId = user?.user_id ?? user?.id;
  const [activeDepartments, setActiveDepartments] = useState(() => (
    Object.fromEntries(['doctor', 'lab'].map((key) => [key, readActiveModuleDepartment(userId, key)]))
  ));
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listId = useId();
  const allowedModules = Array.isArray(user?.allowed_modules)
    ? user.allowed_modules.filter((item) => STAFF_MODULES.some((module) => module.key === item?.key))
    : [];
  const hasDepartmentModule = allowedModules.some((item) => ['doctor', 'lab'].includes(item.key));
  const staffAccessQuery = useMyModuleAccessQuery({ enabled: open && hasDepartmentModule });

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

  const selectModule = async (module) => {
    const target = STAFF_MODULES.find((item) => item.key === module.key);
    if (!target || !allowedModules.some((item) => item.key === target.key) || setActiveDepartmentMutation.isPending) return;
    const assignments = assignedModuleDepartments(staffAccessQuery.data, target.key);
    const serverSelection = activeModuleDepartment(staffAccessQuery.data, target.key);
    const selectedDepartment = assignments.find((item) => String(item.id) === String(serverSelection?.id))
      ?? assignments.find((item) => String(item.id) === String(activeDepartments[target.key]?.id))
      ?? assignments[0]
      ?? null;
    if (selectedDepartment) {
      try {
        if (String(serverSelection?.id) !== String(selectedDepartment.id)) {
          await setActiveDepartmentMutation.mutateAsync({
            moduleKey: target.key,
            departmentId: selectedDepartment.id,
          });
        }
        saveActiveModuleDepartment(userId, target.key, selectedDepartment);
        setActiveDepartments((current) => ({ ...current, [target.key]: selectedDepartment }));
      } catch (error) {
        toast.error(activeDepartmentSaveError(error) || `Could not switch to ${selectedDepartment.name}.`);
        return;
      }
    }
    navigate(target.route, {
      state: {
        activeModule: target.key,
        ...(selectedDepartment ? { activeDepartment: selectedDepartment } : {}),
      },
    });
    setOpen(false);
  };

  const saveDepartmentSelection = async (module, department) => {
    const target = STAFF_MODULES.find((item) => item.key === module.key);
    if (!target || !['doctor', 'lab'].includes(target.key) || setActiveDepartmentMutation.isPending) return;
    const serverSelection = activeModuleDepartment(staffAccessQuery.data, target.key);
    try {
      if (String(serverSelection?.id) !== String(department.id)) {
        await setActiveDepartmentMutation.mutateAsync({
          moduleKey: target.key,
          departmentId: department.id,
        });
      }
      saveActiveModuleDepartment(userId, target.key, department);
      setActiveDepartments((current) => ({ ...current, [target.key]: department }));
      toast.success(`${department.name} selected for ${target.label || module.label}. Select the desk name to open it.`);
    } catch (error) {
      toast.error(activeDepartmentSaveError(error));
    }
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
          {hasDepartmentModule ? (
            <p className="module-access-menu__hint">Choose departments separately, then select a desk to open it.</p>
          ) : null}
          <ul className="module-access-menu__list">
            {allowedModules.map((item) => {
              const module = STAFF_MODULES.find((candidate) => candidate.key === item.key);
              const label = item.label || module?.label;
              const primary = item.source === 'primary';
              const departments = ['doctor', 'lab'].includes(item.key)
                ? assignedModuleDepartments(staffAccessQuery.data, item.key)
                : [];
              const serverSelection = activeModuleDepartment(staffAccessQuery.data, item.key);
              const activeDepartment = departments.find((department) => (
                String(department.id) === String(serverSelection?.id)
              )) ?? departments.find((department) => (
                String(department.id) === String(activeDepartments[item.key]?.id)
              )) ?? departments[0] ?? null;
              return (
                <li key={item.key} className="is-assigned">
                  <button
                    type="button"
                    aria-label={`Open ${label} desk`}
                    title={`Open ${label} desk`}
                    disabled={setActiveDepartmentMutation.isPending}
                    onClick={() => selectModule(item)}
                  >
                    <span className="module-access-menu__dot" aria-hidden="true" />
                    <span>{label}</span>
                    <span className="module-access-menu__status">{primary ? 'Primary desk' : 'Additional desk'}</span>
                    <ArrowRight className="module-access-menu__open-icon" size={14} aria-hidden="true" />
                  </button>
                  {['doctor', 'lab'].includes(item.key) ? (
                    <label className="module-access-menu__department-picker">
                      <span>{label} department</span>
                      {staffAccessQuery.isLoading ? <em>Loading…</em> : departments.length ? (
                        <select
                          aria-label={`Choose ${label} department`}
                          value={activeDepartment?.id ?? ''}
                          disabled={setActiveDepartmentMutation.isPending}
                          onChange={(event) => {
                            const department = departments.find((option) => String(option.id) === event.target.value);
                            if (department) saveDepartmentSelection(item, department);
                          }}
                        >
                          {departments.map((department) => (
                            <option key={department.id} value={department.id}>{department.name}</option>
                          ))}
                        </select>
                      ) : <em>Department not assigned</em>}
                    </label>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
