'use client';

import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/context/useAuthStore';
import { demoAdapter } from './demoAdapter';
import { queryClient } from './queryClient';

const baseURL = process.env.NEXT_PUBLIC_API_URL ?? (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : undefined);
export const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

if (isDemo && typeof window !== 'undefined') {
  // eslint-disable-next-line no-console
  console.info('%c[Demo Mode] API calls are intercepted and served from localStorage.', 'color:#2563EB;font-weight:bold');
}

export const api = axios.create({
  baseURL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
  adapter: isDemo ? demoAdapter : undefined,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.set?.('Authorization', `Bearer ${token}`);
    // Fallback for environments where set isn't available.
    (config.headers as Record<string, string>).Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface ApiErrorBody {
  ok: false;
  error: string;
  details?: unknown;
}

api.interceptors.response.use(
  (r) => r,
  (err: AxiosError<ApiErrorBody>) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().clear();
      queryClient.clear();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

function firstDetailMessage(details: unknown): string | undefined {
  if (!details || typeof details !== 'object') return undefined;
  for (const value of Object.values(details as Record<string, unknown>)) {
    if (typeof value === 'string' && value.length > 0) return value;
    const nested = Array.isArray(value)
      ? value.map((item) =>
          typeof item === 'string' && item.length > 0 ? item : firstDetailMessage(item)
        ).find(Boolean)
      : firstDetailMessage(value);
    if (nested) return nested;
  }
  return undefined;
}

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const data = err.response?.data;
    if (!data) return 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.';
    const message = firstDetailMessage(data.details) ?? data.error ?? err.message;
    // Callers append a next step, so the message must end as a sentence.
    return /[.!?…]$/.test(message) ? message : `${message}.`;
  }
  if (err instanceof Error) return err.message;
  return 'Terjadi kesalahan. Coba lagi.';
}
