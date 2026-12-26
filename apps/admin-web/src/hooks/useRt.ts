'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/axios';

export interface RtProfile {
  id: string;
  name: string;
  username: string;
}

export function useRt(enabled = true) {
  return useQuery<RtProfile>({
    queryKey: ['rt'],
    enabled,
    queryFn: async () => {
      const res = await api.get<{ ok: true; data: RtProfile }>('/api/v1/rt');
      return res.data.data;
    },
  });
}

export function useRenameRt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const res = await api.put<{ ok: true; data: RtProfile }>('/api/v1/rt', { name });
      return res.data.data;
    },
    onSuccess: (rt) => {
      qc.setQueryData<RtProfile>(['rt'], rt);
      void qc.invalidateQueries({ queryKey: ['rt'] });
    },
  });
}

export function useRequestEmailChange() {
  return useMutation({
    mutationFn: async (input: { newEmail: string; password: string }) => {
      const res = await api.post<{ ok: true; data: { message: string } }>('/api/v1/account/email', input);
      return res.data.data;
    },
  });
}
