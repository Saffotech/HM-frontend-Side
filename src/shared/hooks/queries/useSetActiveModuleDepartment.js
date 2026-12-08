import { useMutation, useQueryClient } from '@tanstack/react-query';
import { setMyActiveModuleDepartment } from '@/shared/api/moduleAccess';
import { queryKeys } from '@/shared/api/queryKeys';
import { useQueryToken } from '@/shared/hooks/useQueryToken';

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
        refresh.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.doctor.appointments.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.doctor.queue.all }),
          queryClient.invalidateQueries({ queryKey: queryKeys.doctor.appointments.dashboardStats }),
          queryClient.invalidateQueries({ queryKey: queryKeys.doctor.labs }),
          queryClient.invalidateQueries({ queryKey: ['doctor', 'patients'] }),
          queryClient.invalidateQueries({ queryKey: ['doctor', 'ipd'] }),
        );
      }
      if (moduleKey === 'lab') {
        refresh.push(queryClient.invalidateQueries({ queryKey: queryKeys.lab.all }));
      }
      await Promise.all(refresh);
    },
  });
}
