import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { patientsApi } from '@/shared/api/services';
import { queryKeys } from '@/shared/api/queryKeys';
import { useQueryToken } from '@/shared/hooks/useQueryToken';
import { mutationOnError } from '@/shared/utils/mutationErrors';

const DEFAULT_PAGE_SIZE = 20;

function normalizePatientListSearch(search) {
  const trimmed = search?.trim();
  return trimmed || undefined;
}

export function usePatientsQuery(options = {}) {
  const {
    fetchAll = true,
    search,
    page,
    limit = DEFAULT_PAGE_SIZE,
    forBillSearch = false,
    enabled = true,
    staleTime,
    refetchOnWindowFocus,
    keepPreviousData: keepPrevious = false,
  } = options;
  const token = useQueryToken();
  const normalizedSearch = normalizePatientListSearch(search);
  const filters = {
    fetchAll,
    search: normalizedSearch,
    page,
    limit,
    forBillSearch: Boolean(forBillSearch),
  };

  return useQuery({
    queryKey: queryKeys.patients.list(filters),
    enabled,
    staleTime,
    refetchOnWindowFocus,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
    queryFn: async () => {
      const request = {
        search: normalizedSearch,
        for_bill_search: forBillSearch ? true : undefined,
      };
      if (fetchAll) {
        return patientsApi.listPatientsAll(token, request);
      }
      return patientsApi.listPatientsPage(token, {
        ...request,
        page,
        limit,
      });
    },
  });
}

export function usePatientQuery(id) {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.patients.detail(id),
    queryFn: () => patientsApi.getPatient(id, token),
    enabled: Boolean(id),
  });
}

export function usePatientProfileQuery(patientDbId) {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.patients.profile(patientDbId),
    queryFn: () => patientsApi.getPatientProfileById(patientDbId, token),
    enabled: patientDbId != null && !Number.isNaN(Number(patientDbId)),
  });
}

export function useAddPatientMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patient) => patientsApi.addPatient(patient, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.patients.all });
      queryClient.invalidateQueries({ queryKey: ['patients', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['patients', 'profile'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.opd.dashboard });
      queryClient.invalidateQueries({ queryKey: queryKeys.bills.all });
      queryClient.invalidateQueries({ queryKey: ['bills', 'list'] });
      // Refresh OPD Dashboard "Today's Appointments" + Appointments list after register.
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.today });
      queryClient.invalidateQueries({ queryKey: ['appointments', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['appointments', 'slots'] });
    },
    onError: mutationOnError,
  });
}

export function useAddOpdVisitMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patient) => patientsApi.addOpdVisit(patient, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.patients.all });
      queryClient.invalidateQueries({ queryKey: ['patients', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['patients', 'profile'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.opd.dashboard });
      queryClient.invalidateQueries({ queryKey: queryKeys.bills.all });
      queryClient.invalidateQueries({ queryKey: ['bills', 'list'] });
      // Same path as register (existing patient revisit) — keep Today's Appointments in sync.
      queryClient.invalidateQueries({ queryKey: queryKeys.appointments.today });
      queryClient.invalidateQueries({ queryKey: ['appointments', 'list'] });
      queryClient.invalidateQueries({ queryKey: ['appointments', 'slots'] });
    },
    onError: mutationOnError,
  });
}

export function useUpdatePatientMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => patientsApi.patchPatient(id, data, token),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.patients.all });
      queryClient.invalidateQueries({ queryKey: ['patients', 'list'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.patients.detail(id) });
    },
    onError: mutationOnError,
  });
}

export function useDeletePatientMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => patientsApi.removePatient(id, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.patients.all });
      queryClient.invalidateQueries({ queryKey: ['patients', 'list'] });
    },
    onError: mutationOnError,
  });
}

export { DEFAULT_PAGE_SIZE as PATIENTS_PAGE_SIZE };
