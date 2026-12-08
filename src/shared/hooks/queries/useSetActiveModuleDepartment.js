import { useMutation, useQueryClient } from '@tanstack/react-query';
import { setMyActiveModuleDepartment } from '@/shared/api/moduleAccess';
import { queryKeys } from '@/shared/api/queryKeys';
import { useQueryToken } from '@/shared/hooks/useQueryToken';
import { DOCTOR_ENCOUNTER_MODE } from '@/features/doctor/utils/encounterType';
import { prefetchDoctorSection } from '@/features/doctor/utils/doctorDashboardCache';

export function useSetActiveModuleDepartment() {
  const queryClient = useQueryClient();
  const token = useQueryToken();
  return useMutation({
    mutationFn: ({ moduleKey, departmentId }) => setMyActiveModuleDepartment(moduleKey, departmentId),
    onSuccess: async (response, { moduleKey }) => {
      if (response && token) {
        queryClient.setQueryData(['module-access', 'me', token], response);
      }
      const refresh = [
        queryClient.invalidateQueries({ queryKey: ['module-access', 'me'] }),
      ];
      if (moduleKey === 'doctor') {
        const departmentViews = [
          queryClient.resetQueries({
            queryKey: queryKeys.doctor.appointments.all,
            refetchType: 'all',
          }),
          queryClient.resetQueries({
            queryKey: queryKeys.doctor.queue.all,
            refetchType: 'all',
          }),
          queryClient.resetQueries({
            queryKey: queryKeys.doctor.appointments.dashboardStats,
            refetchType: 'all',
          }),
          queryClient.resetQueries({
            queryKey: queryKeys.doctor.labs,
            refetchType: 'all',
          }),
          queryClient.resetQueries({
            queryKey: queryKeys.doctor.patients.visits,
            refetchType: 'all',
          }),
          queryClient.resetQueries({
            queryKey: ['doctor', 'ipd'],
            refetchType: 'all',
          }),
        ];
        await Promise.all(departmentViews);

        // Warm every Doctor section with the same signed-in token so a switch
        // cannot leave a previously visited department's rows visible on return.
        await Promise.all([
          prefetchDoctorSection(queryClient, token, {
            section: 'dashboard',
            encounterMode: DOCTOR_ENCOUNTER_MODE.OPD,
          }),
          prefetchDoctorSection(queryClient, token, {
            section: 'patients',
            encounterMode: DOCTOR_ENCOUNTER_MODE.OPD,
          }),
          prefetchDoctorSection(queryClient, token, {
            section: 'labs',
            encounterMode: DOCTOR_ENCOUNTER_MODE.OPD,
          }),
          prefetchDoctorSection(queryClient, token, {
            section: 'schedule',
            encounterMode: DOCTOR_ENCOUNTER_MODE.OPD,
          }),
        ]);
      }
      if (moduleKey === 'lab') {
        refresh.push(queryClient.invalidateQueries({ queryKey: queryKeys.lab.all }));
      }
      await Promise.all(refresh);
    },
  });
}
