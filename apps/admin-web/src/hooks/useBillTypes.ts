'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/axios';

export interface BillType {
  id: string;
  name: string;
  chargeType: 'Flat' | 'Variable';
  ratePerUnit: string;
  unit: string | null;
  isActive: boolean;
}

export function useBillTypes() {
  return useQuery({
    queryKey: ['bill-types'],
    queryFn: async () => {
      const res = await api.get<{ ok: true; data: BillType[] }>('/api/v1/bill-types');
      return res.data.data;
    },
  });
}

export function useUpdateBillType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: { id: string; ratePerUnit: number; isActive: boolean }) => {
      const res = await api.put<{ ok: true; data: BillType }>(`/api/v1/bill-types/${id}`, input);
      return res.data.data;
    },
    onSuccess: (saved) => {
      qc.setQueryData<BillType[]>(['bill-types'], (types) => types?.map((type) => type.id === saved.id ? saved : type));
      void qc.invalidateQueries({ queryKey: ['bill-types'] });
    },
  });
}
