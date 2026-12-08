import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Users,
  FlaskConical,
  CalendarDays,
} from 'lucide-react';
import DoctorShell from '@/features/doctor/components/DoctorShell';
import ErrorBoundary from '@/shared/components/ErrorBoundary';
import PageSpinner from '@/shared/components/PageSpinner';
import { PATIENT_CATEGORY_FILTER } from '@/features/doctor/utils/patientListFilters';
import { parseDoctorEncounterMode } from '@/features/doctor/utils/encounterType';
import { parseDoctorSection, withDoctorSection } from '@/features/doctor/utils/doctorSection';
import {
  prefetchDoctorDashboard,
  prefetchDoctorSection,
  preloadDashboardSectionChunk,
} from '@/features/doctor/utils/doctorDashboardCache';
import { useDoctorSectionAccess } from '@/features/doctor/hooks/useDoctorPermission';
import { useQueryToken } from '@/shared/hooks/useQueryToken';
import { useAuth } from '@/shared/hooks/useAuth';
import { ROUTES } from '@/shared/constants';
import {
  activeModuleDepartment,
  activeModuleMode,
  assignedModuleDepartments,
} from '@/shared/api/moduleAccess';
import { useMyModuleAccessQuery } from '@/shared/hooks/queries/useMyModuleAccessQuery';
import { readActiveModuleDepartment } from '@/shared/utils/activeModuleDepartment';
import '../styles/doctor-ui.css';
import './DoctorDashboardPage.css';

const DashboardSection = lazy(() => import('@/features/doctor/components/DashboardSection'));
const PatientsEMRSection = lazy(() => import('@/features/doctor/components/PatientsEMRSection'));
const LabsSection = lazy(() => import('@/features/doctor/components/LabsSection'));
const ScheduleSection = lazy(() => import('@/features/doctor/components/ScheduleSection'));
const NotificationsSection = lazy(() => import('@/features/doctor/components/NotificationsSection'));

export default function DoctorDashboardPage() {
  const queryClient = useQueryClient();
  const token = useQueryToken();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const encounterMode = parseDoctorEncounterMode(searchParams.get('mode'));
  const active = parseDoctorSection(searchParams.get('section')) || 'dashboard';
  const [patientsCategoryFilter, setPatientsCategoryFilter] = useState(
    PATIENT_CATEGORY_FILTER.COMPLETED
  );
  const { user } = useAuth();
  const userId = user?.user_id ?? user?.id;
  const moduleAccessQuery = useMyModuleAccessQuery();
  const departmentReadOnly = activeModuleMode(moduleAccessQuery.data, 'doctor') === 'view';
  const doctorDepartments = assignedModuleDepartments(moduleAccessQuery.data, 'doctor');
  const serverDoctorDepartment = activeModuleDepartment(moduleAccessQuery.data, 'doctor');
  const savedDoctorDepartment = readActiveModuleDepartment(userId, 'doctor');
  const activeDoctorDepartment = doctorDepartments.find((department) => (
    String(department.id) === String(serverDoctorDepartment?.id)
  ))
    ?? doctorDepartments.find((department) => (
      String(department.id) === String(savedDoctorDepartment?.id)
    ))
    ?? doctorDepartments[0]
    ?? null;
  const activeDoctorDepartmentId = activeDoctorDepartment?.id ?? null;

  const showEncounterToggle = ['dashboard', 'patients', 'labs', 'schedule'].includes(active);

  const selectSection = useCallback((section) => {
    const nextSection = parseDoctorSection(section) || 'dashboard';
    setSearchParams((prev) => {
      const next = withDoctorSection(prev, nextSection);
      if (nextSection !== 'patients') next.delete('patient');
      return next;
    }, {
      replace: true,
      preventScrollReset: true,
    });
  }, [setSearchParams]);

  const handleEncounterModeChange = useCallback(
    (mode) => {
      const nextMode = parseDoctorEncounterMode(mode);
      // Keep the current sidebar section (e.g. Lab Tests) when switching OPD ↔ IPD.
      const next = withDoctorSection(searchParams, active);
      next.set('mode', nextMode);
      navigate(
        {
          pathname: ROUTES.DOCTOR_DASHBOARD,
          search: `?${next.toString()}`,
        },
        {
          replace: true,
          preventScrollReset: true,
        },
      );
    },
    [active, navigate, searchParams],
  );

  useEffect(() => {
    void preloadDashboardSectionChunk();
    if (token) {
      void prefetchDoctorDashboard(queryClient, token);
    }
  }, [queryClient, token]);

  useEffect(() => {
    if (!token) return;
    void prefetchDoctorSection(queryClient, token, { section: active, encounterMode });
  }, [queryClient, token, active, encounterMode]);

  // Doctor Phase 2 by Atharva — sidebar only main clinical sections (no notifications / profile)
  const sectionAccess = useDoctorSectionAccess();
  const nav = useMemo(() => {
    const items = [
      { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={22} /> },
    ];
    if (sectionAccess.patients) {
      items.push({ id: 'patients', label: 'Patients', icon: <Users size={22} /> });
    }
    if (sectionAccess.labs) {
      items.push({ id: 'labs', label: 'Lab Tests', icon: <FlaskConical size={22} /> });
    }
    if (sectionAccess.schedule) {
      items.push({ id: 'schedule', label: 'Calendar', icon: <CalendarDays size={22} /> });
    }
    return items;
  }, [sectionAccess.labs, sectionAccess.patients, sectionAccess.schedule]);
  const section = (
    (active === 'patients' && !sectionAccess.patients)
    || (active === 'labs' && !sectionAccess.labs)
    || (active === 'schedule' && !sectionAccess.schedule)
  ) ? 'dashboard' : active;

  const openPatientsWithFilter = (category) => {
    setPatientsCategoryFilter(category);
    selectSection('patients');
  };

  return (
    <DoctorShell
      title="Doctor"
      nav={nav}
      active={section}
      onSelect={selectSection}
      encounterMode={showEncounterToggle ? encounterMode : undefined}
      onEncounterModeChange={showEncounterToggle ? handleEncounterModeChange : undefined}
    >
      <Suspense fallback={<PageSpinner />}>
      <ErrorBoundary variant="route">
      {section === 'dashboard' && (
        <DashboardSection
          key={`dashboard-${encounterMode}`}
          encounterMode={encounterMode}
          departmentReadOnly={departmentReadOnly}
          activeDepartmentId={activeDoctorDepartmentId}
          onViewAllPatients={openPatientsWithFilter}
        />
      )}
      {section === 'patients' && (
        <PatientsEMRSection
          key={`${patientsCategoryFilter}-${encounterMode}`}
          initialCategoryFilter={patientsCategoryFilter}
          encounterMode={encounterMode}
          departmentReadOnly={departmentReadOnly}
          activeDepartmentId={activeDoctorDepartmentId}
        />
      )}
      {section === 'labs' && (
        <LabsSection
          key={`labs-${encounterMode}`}
          encounterMode={encounterMode}
          departmentReadOnly={departmentReadOnly}
          activeDepartmentId={activeDoctorDepartmentId}
        />
      )}
      {section === 'schedule' && (
        <ScheduleSection key={`schedule-${encounterMode}`} encounterMode={encounterMode} departmentReadOnly={departmentReadOnly} activeDepartmentId={activeDoctorDepartmentId} />
      )}
      {section === 'notifications' && (
        <NotificationsSection />
      )}
      </ErrorBoundary>
      </Suspense>
    </DoctorShell>
  );
}
