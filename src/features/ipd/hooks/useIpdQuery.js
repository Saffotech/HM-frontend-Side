/**
 * IPD React Query hooks — wire pages to live `/ipd/*` APIs.
 * Isolated to IPD; does not touch OPD/Doctor/Nurse query keys except shared patients.
 */

import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api/queryKeys';
import { useQueryToken } from '@/shared/hooks/useQueryToken';
import { mutationOnError } from '@/shared/utils/mutationErrors';
import { syncAuthProfileAvatar } from '@/shared/utils/syncAuthProfileAvatar';
import { mergeBedTypes } from '@/shared/utils/bedTypeOverlay';
import {
  getIpdDashboardStats,
  getIpdPatients,
  getIpdPatientDetail,
  registerIpdPatient,
  getIpdDepartments,
  getIpdDoctorsByDepartment,
  createIpdAdmission,
  updateIpdAdmission,
  addIpdCareTeamDoctor,
  removeIpdCareTeamDoctor,
  getIpdBeds,
  getIpdWardStats,
  transferIpdBed,
  getIpdRunningBills,
  getIpdBillPreview,
  generateIpdBill,
  getIpdBillInvoice,
  getIpdPaymentHistory,
  getIpdPatientBillingHistory,
  payIpdBill,
  completeIpdDischarge,
  getIpdProfile,
  updateIpdProfile,
  uploadIpdProfileImage,
  deleteIpdProfileImage,
} from '@/features/ipd/api';
import { IPD_PAGE_SIZE } from '@/features/ipd/utils/constants';
import { invalidateDoctorIpdAdmissions } from '@/features/doctor/utils/doctorDashboardCache';
import { bumpDoctorIpdCache } from '@/shared/utils/doctorIpdSync';

function invalidateIpdDashboard(queryClient) {
  queryClient.invalidateQueries({ queryKey: queryKeys.ipd.dashboard });
}

function invalidateIpdPatientLists(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'patients'] });
}

function invalidateIpdBedViews(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'beds'] });
  queryClient.invalidateQueries({ queryKey: queryKeys.ipd.wards });
}

function invalidateIpdRunningBills(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'billing', 'running'] });
}

function invalidateIpdPaymentHistory(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'payments'] });
}

function invalidateIpdBillingHistory(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'billing', 'history'] });
}

function invalidateIpdAdmissionDetails(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'admission'] });
}

function invalidateIpdInsurancePatientLists(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'insurance', 'patients'] });
}

function invalidateIpdInsuranceBills(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['ipd', 'insurance', 'bills'] });
}

function notifyDoctorIpdChange(queryClient) {
  invalidateDoctorIpdAdmissions(queryClient);
  bumpDoctorIpdCache();
}

async function fetchIpdProfile(token) {
  const profile = await getIpdProfile(token);
  const data = { profile };
  syncAuthProfileAvatar(data);
  return data;
}

export function useIpdDashboardQuery() {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.ipd.dashboard,
    queryFn: () => getIpdDashboardStats(token),
    staleTime: 30_000,
  });
}

export function useIpdPatientsQuery(filters = {}, options = {}) {
  const token = useQueryToken();
  const { enabled = true } = options;
  const params = {
    search: filters.search?.trim() || undefined,
    status: filters.status || undefined,
    ward: filters.ward || undefined,
    doctor_id: filters.doctorId || undefined,
    admission_date: filters.admissionDate || undefined,
    page: filters.page ?? 1,
    limit: filters.limit ?? IPD_PAGE_SIZE,
  };

  return useQuery({
    queryKey: queryKeys.ipd.patients(params),
    queryFn: () => getIpdPatients(params, token),
    enabled: enabled && Boolean(token),
    placeholderData: keepPreviousData,
    staleTime: 20_000,
  });
}

export function useIpdAdmissionDetailQuery(admissionId) {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.ipd.admission(admissionId),
    queryFn: () => getIpdPatientDetail(admissionId, token),
    enabled: Boolean(admissionId),
  });
}

export function useIpdBedsQuery(filters = {}, options = {}) {
  const token = useQueryToken();
  const { enabled = true } = options;
  const params = {
    ward: filters.ward || undefined,
    status: filters.status || undefined,
    bed_type: filters.bed_type || undefined,
    search: filters.search?.trim() || undefined,
  };
  return useQuery({
    queryKey: queryKeys.ipd.beds(params),
    queryFn: () => getIpdBeds(params, token),
    enabled: enabled && Boolean(token),
    staleTime: 15_000,
    select: (data) => ({
      ...data,
      beds: mergeBedTypes(data?.beds ?? []),
    }),
  });
}

export function useIpdWardStatsQuery(options = {}) {
  const { enabled = true } = options;
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.ipd.wards,
    queryFn: () => getIpdWardStats(token),
    staleTime: 20_000,
    enabled,
  });
}

export function useIpdRunningBillsQuery(filters = {}) {
  const token = useQueryToken();
  const params = {
    page: filters.page ?? 1,
    limit: filters.limit ?? IPD_PAGE_SIZE,
  };
  return useQuery({
    queryKey: queryKeys.ipd.runningBills(params),
    queryFn: () => getIpdRunningBills(params, token),
    placeholderData: keepPreviousData,
  });
}

export function useIpdBillPreviewQuery(admissionId, options = {}) {
  const token = useQueryToken();
  const { enabled = true } = options;
  return useQuery({
    queryKey: queryKeys.ipd.billPreview(admissionId),
    queryFn: () => getIpdBillPreview(admissionId, token),
    enabled: enabled !== false && Boolean(admissionId),
  });
}

export function useIpdBillInvoiceQuery(billId, options = {}) {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.ipd.billInvoice(billId),
    queryFn: () => getIpdBillInvoice(billId, token),
    enabled: options.enabled !== false && Boolean(billId),
  });
}

export function useIpdPaymentHistoryQuery(filters = {}) {
  const token = useQueryToken();
  const params = {
    admission_id: filters.admissionId || undefined,
    search: filters.search?.trim() || undefined,
    payment_mode:
      filters.modeFilter && filters.modeFilter !== 'all'
        ? String(filters.modeFilter).toLowerCase()
        : undefined,
    page: filters.page ?? 1,
    limit: filters.limit ?? IPD_PAGE_SIZE,
  };
  return useQuery({
    queryKey: queryKeys.ipd.paymentHistory(params),
    queryFn: () => getIpdPaymentHistory(params, token),
    enabled: filters.enabled !== false,
    placeholderData: filters.admissionId ? undefined : keepPreviousData,
  });
}

export function useIpdPatientBillingHistoryQuery(patientId, filters = {}, options = {}) {
  const token = useQueryToken();
  const { enabled = true } = options;
  const params = {
    admission_id: filters.admissionId || undefined,
    record_type: filters.recordType || undefined,
    search: filters.search?.trim() || undefined,
    from_date: filters.fromDate || undefined,
    to_date: filters.toDate || undefined,
    status: filters.status || undefined,
    page: filters.page ?? 1,
    limit: filters.limit ?? IPD_PAGE_SIZE,
  };

  return useQuery({
    queryKey: queryKeys.ipd.billingHistory(patientId, params),
    queryFn: () => getIpdPatientBillingHistory(patientId, params, token),
    enabled: enabled && Boolean(token) && Boolean(patientId),
    placeholderData: (previousData, previousQuery) => {
      if (!previousData || !previousQuery) return undefined;
      const previousPatientId = previousQuery.queryKey?.[3];
      const previousAdmissionId = previousQuery.queryKey?.[4]?.admission_id ?? '';
      if (
        String(previousPatientId) === String(patientId) &&
        String(previousAdmissionId) === String(params.admission_id ?? '')
      ) {
        return previousData;
      }
      return undefined;
    },
  });
}

export function useIpdProfileQuery(options = {}) {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.ipd.profile,
    queryFn: () => fetchIpdProfile(token),
    enabled: options.enabled !== false && Boolean(token),
  });
}

export function useIpdDepartmentsQuery() {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.ipd.departments,
    queryFn: () => getIpdDepartments(token),
    staleTime: 5 * 60_000,
  });
}

export function useIpdDoctorsByDepartmentQuery(departmentId) {
  const token = useQueryToken();
  return useQuery({
    queryKey: queryKeys.ipd.doctors(departmentId),
    queryFn: () => getIpdDoctorsByDepartment(departmentId, token),
    enabled: Boolean(departmentId),
    staleTime: 5 * 60_000,
  });
}

export function useRegisterIpdPatientMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => registerIpdPatient(payload, token),
    onSuccess: () => {
      // Shared Patient Master — invalidate hospital-wide patient search caches.
      queryClient.invalidateQueries({ queryKey: queryKeys.patients.all });
    },
    onError: mutationOnError,
  });
}

export function useCreateIpdAdmissionMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => createIpdAdmission(payload, token),
    onSuccess: () => {
      invalidateIpdDashboard(queryClient);
      invalidateIpdPatientLists(queryClient);
      invalidateIpdBedViews(queryClient);
      invalidateIpdRunningBills(queryClient);
      invalidateIpdInsurancePatientLists(queryClient);
      notifyDoctorIpdChange(queryClient);
    },
    onError: mutationOnError,
  });
}

export function useUpdateIpdAdmissionMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ admissionId, payload }) =>
      updateIpdAdmission(admissionId, payload, token),
    onSuccess: (_data, variables) => {
      invalidateIpdDashboard(queryClient);
      invalidateIpdPatientLists(queryClient);
      invalidateIpdRunningBills(queryClient);
      notifyDoctorIpdChange(queryClient);
      if (variables?.admissionId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.admission(variables.admissionId),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.billPreview(variables.admissionId),
        });
      }
    },
    onError: mutationOnError,
  });
}

function invalidateAfterCareTeamChange(queryClient, admissionId) {
  notifyDoctorIpdChange(queryClient);
  if (admissionId) {
    queryClient.invalidateQueries({
      queryKey: queryKeys.ipd.admission(admissionId),
    });
  }
}

function patchAdmissionDetail(queryClient, admissionId, updater) {
  if (!admissionId) return;
  queryClient.setQueryData(queryKeys.ipd.admission(admissionId), (current) => {
    if (!current) return current;
    return updater(current);
  });
}

export function useAddIpdCareTeamDoctorMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ admissionId, payload }) =>
      addIpdCareTeamDoctor(admissionId, payload, token),
    onSuccess: (data, variables) => {
      const doctorId = data?.doctor_id ?? variables?.payload?.doctor_id;
      patchAdmissionDetail(queryClient, variables?.admissionId, (current) => {
        const team = Array.isArray(current.care_team) ? current.care_team : [];
        if (
          team.some((member) => String(member?.doctor_id) === String(doctorId))
        ) {
          return current;
        }
        return {
          ...current,
          care_team: [
            ...team,
            data?.doctor_id
              ? data
              : {
                  doctor_id: doctorId,
                  department_id: variables?.payload?.department_id,
                  role: 'associated',
                },
          ],
        };
      });
      invalidateAfterCareTeamChange(queryClient, variables?.admissionId);
    },
    onError: mutationOnError,
  });
}

export function useRemoveIpdCareTeamDoctorMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ admissionId, doctorId }) =>
      removeIpdCareTeamDoctor(admissionId, doctorId, token),
    onSuccess: (_data, variables) => {
      patchAdmissionDetail(queryClient, variables?.admissionId, (current) => ({
        ...current,
        care_team: (current.care_team ?? []).filter(
          (member) => String(member?.doctor_id) !== String(variables?.doctorId),
        ),
      }));
      invalidateAfterCareTeamChange(queryClient, variables?.admissionId);
    },
    onError: mutationOnError,
  });
}

export function useTransferIpdBedMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => transferIpdBed(payload, token),
    onSuccess: (_data, variables) => {
      invalidateIpdDashboard(queryClient);
      invalidateIpdPatientLists(queryClient);
      invalidateIpdBedViews(queryClient);
      notifyDoctorIpdChange(queryClient);
      if (variables?.admission_id) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.admission(variables.admission_id),
        });
      }
    },
    onError: mutationOnError,
  });
}

export function useGenerateIpdBillMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => generateIpdBill(payload, token),
    onSuccess: (_data, variables) => {
      invalidateIpdRunningBills(queryClient);
      invalidateIpdBillingHistory(queryClient);
      if (variables?.admission_id) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.billPreview(variables.admission_id),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.admission(variables.admission_id),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.billingAdmission(variables.admission_id),
        });
      }
    },
    onError: mutationOnError,
  });
}

export function usePayIpdBillMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ billId, payload }) => payIpdBill(billId, payload, token),
    onSuccess: (_data, variables) => {
      invalidateIpdDashboard(queryClient);
      invalidateIpdRunningBills(queryClient);
      invalidateIpdPaymentHistory(queryClient);
      invalidateIpdBillingHistory(queryClient);
      invalidateIpdAdmissionDetails(queryClient);
      if (variables?.billId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.billInvoice(variables.billId),
        });
      }
      notifyDoctorIpdChange(queryClient);
    },
    onError: mutationOnError,
  });
}

export function useCompleteIpdDischargeMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ admissionId, payload }) =>
      completeIpdDischarge(admissionId, payload ?? {}, token),
    onSuccess: (_data, variables) => {
      invalidateIpdDashboard(queryClient);
      invalidateIpdPatientLists(queryClient);
      invalidateIpdBedViews(queryClient);
      invalidateIpdRunningBills(queryClient);
      invalidateIpdInsurancePatientLists(queryClient);
      invalidateIpdInsuranceBills(queryClient);
      notifyDoctorIpdChange(queryClient);
      if (variables?.admissionId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.admission(variables.admissionId),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.ipd.billPreview(variables.admissionId),
        });
      }
    },
    onError: mutationOnError,
  });
}

export function useUpdateIpdProfileMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      await updateIpdProfile(payload, token);
      return fetchIpdProfile(token);
    },
    onSuccess: (data) => {
      syncAuthProfileAvatar(data);
      queryClient.setQueryData(queryKeys.ipd.profile, data);
    },
    onError: mutationOnError,
  });
}

export function useUploadIpdProfileImageMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file) => {
      await uploadIpdProfileImage(file, token);
      return fetchIpdProfile(token);
    },
    onSuccess: (data) => {
      syncAuthProfileAvatar(data);
      queryClient.setQueryData(queryKeys.ipd.profile, data);
    },
    onError: mutationOnError,
  });
}

export function useDeleteIpdProfileImageMutation() {
  const token = useQueryToken();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await deleteIpdProfileImage(token);
      return fetchIpdProfile(token);
    },
    onSuccess: (data) => {
      syncAuthProfileAvatar(data);
      queryClient.setQueryData(queryKeys.ipd.profile, data);
    },
    onError: mutationOnError,
  });
}
