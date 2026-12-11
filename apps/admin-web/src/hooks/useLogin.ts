'use client';

import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/axios';
import { AuthUser } from '@/context/useAuthStore';

export function useLogin() {
  return useMutation({
    mutationFn: async (input: { username: string; password: string }) => {
      const response = await api.post<{ ok: true; data: { token: string; user: AuthUser } }>('/api/v1/auth/login', input);
      return response.data.data;
    },
  });
}
