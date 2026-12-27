'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/axios';

export interface RegistrationStatus {
  open: boolean;
}

export interface RegisterInput {
  name: string;
  rtName: string;
  email: string;
  whatsapp?: string;
}

export interface PasswordLinkInfo {
  rtName: string;
  email: string;
  purpose: 'password' | 'email';
}

export function useRegistration() {
  return useQuery<RegistrationStatus>({
    queryKey: ['account', 'registration'],
    queryFn: async () => {
      const res = await api.get<{ ok: true; data: RegistrationStatus }>('/api/v1/auth/registration');
      if (res.data?.ok !== true || typeof res.data.data?.open !== 'boolean') {
        throw new Error('Status pendaftaran belum tersedia.');
      }
      return res.data.data;
    },
    retry: false,
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      const res = await api.post<{ ok: true; data: { message: string } }>('/api/v1/auth/register', input);
      return res.data.data;
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: async (input: { email: string }) => {
      const res = await api.post<{ ok: true; data: { message: string } }>('/api/v1/auth/forgot-password', input);
      return res.data.data;
    },
  });
}

export function usePasswordLink(token: string) {
  return useQuery<PasswordLinkInfo>({
    queryKey: ['account', 'password-link', token],
    queryFn: async () => {
      const res = await api.post<{ ok: true; data: PasswordLinkInfo }>('/api/v1/auth/password-link', { token });
      return res.data.data;
    },
    enabled: token.length > 0,
    retry: false,
  });
}

export function useSetPassword() {
  return useMutation({
    mutationFn: async (input: { token: string; password: string }) => {
      await api.post('/api/v1/auth/set-password', input);
    },
  });
}
