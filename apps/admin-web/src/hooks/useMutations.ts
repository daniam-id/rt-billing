'use client';

import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { api, getErrorMessage } from '@/lib/axios';
import type { BillRecord } from './useBilling';

type RecordUpdate = Pick<BillRecord, 'id' | 'paymentStat' | 'paidAt' | 'totalAmount' | 'initialMeter' | 'finalMeter'>;

export function useInitializePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (period: string) => {
      const res = await api.post<{ ok: true; data: { periodMonth: string; created: number } }>(
        '/api/v1/billing/initialize',
        { period }
      );
      return res.data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useResetPeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (period: string) => {
      const res = await api.delete<{ ok: true; data: { periodMonth: string; deleted: number } }>(
        `/api/v1/billing/reset/${period}`
      );
      return res.data.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function usePaymentState(id: string) {
  const attempts = useMutationState({
    filters: { mutationKey: ['billing', 'payment', id], exact: true },
    select: (mutation) => ({
      status: mutation.state.status,
      error: mutation.state.error,
      checking: mutation.options.meta?.operation === 'check',
    }),
  });
  return attempts[attempts.length - 1];
}

export function useMarkPaid(id: string, onPaid?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['billing', 'payment', id],
    meta: { operation: 'pay' },
    gcTime: Infinity,
    mutationFn: async (id: string) => {
      const res = await api.put<{ ok: true; data: RecordUpdate }>(
        `/api/v1/billing/pay/${id}`
      );
      return res.data.data;
    },
    onSuccess: (record) => {
      qc.setQueriesData<BillRecord[]>({ queryKey: ['billing', 'records'] }, (rows) =>
        rows?.map((row) => row.id === record.id ? { ...row, ...record } : row));
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['billing', 'records'] });
      void qc.invalidateQueries({ queryKey: ['billing', 'events'] });
      // Here, not in mutate(): a filtered row unmounts as soon as its bill turns Paid.
      onPaid?.();
    },
  });
}

export function useVoidPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const res = await api.post<{ ok: true; data: RecordUpdate }>(`/api/v1/billing/void/${id}`, { reason });
      return res.data.data;
    },
    onSuccess: (record) => {
      qc.setQueriesData<BillRecord[]>({ queryKey: ['billing', 'records'] }, (rows) =>
        rows?.map((row) => row.id === record.id ? { ...row, ...record } : row));
    },
    // After a lost response the refreshed list shows whether the payment was voided.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useCompletePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (period: string) => {
      const res = await api.post<{ ok: true; data: { periodMonth: string; created: number; households: number } }>('/api/v1/billing/complete', { period });
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useCheckPayment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['billing', 'payment', id],
    meta: { operation: 'check' },
    gcTime: Infinity,
    mutationFn: async ({ id, period }: { id: string; period: string }) => {
      const response = await api.get<{ ok: true; data: BillRecord[] }>('/api/v1/billing/records', { params: { period } });
      qc.setQueryData(['billing', 'records', period], response.data.data);
      const record = response.data.data.find((row) => row.id === id);
      if (!record) throw new Error('Transaksi tidak ditemukan pada periode ini. Muat ulang daftar.');
      return record;
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['dashboard'] }); },
  });
}

export function useUpdateMeter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, initialMeter, finalMeter, notes }: { id: string; initialMeter: number; finalMeter: number; notes?: string }) => {
      const res = await api.put<{ ok: true; data: RecordUpdate }>(`/api/v1/billing/meter/${id}`, {
        initialMeter,
        finalMeter,
        notes,
      });
      return res.data.data;
    },
    onSuccess: (record) => {
      qc.setQueriesData<BillRecord[]>({ queryKey: ['billing', 'records'] }, (rows) =>
        rows?.map((row) => row.id === record.id ? { ...row, ...record } : row));
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['billing', 'records'] });
    },
  });
}

export { getErrorMessage };
