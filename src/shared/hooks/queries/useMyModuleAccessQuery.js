import { useQuery } from '@tanstack/react-query';
import { getMyModuleAccess } from '@/shared/api/moduleAccess';
import { useQueryToken } from '@/shared/hooks/useQueryToken';

export function useMyModuleAccessQuery({ enabled = true } = {}) {
  const token = useQueryToken();
  return useQuery({
    queryKey: ['module-access', 'me', token],
    queryFn: getMyModuleAccess,
    enabled: Boolean(token) && enabled,
    staleTime: 60_000,
  });
}
