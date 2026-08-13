import { supabase } from '../../lib/supabase';

export interface IyzicoResult {
  status?: string;
  errorMessage?: string;
  errorCode?: string;
  data?: Record<string, unknown> & { items?: unknown[]; pageCount?: number; referenceCode?: string };
  _debug?: Record<string, unknown>;
  _raw?: boolean;
  error?: string;
  [key: string]: unknown;
}

export async function callIyzico(action: string, params: Record<string, unknown> = {}): Promise<IyzicoResult> {
  const { data, error } = await supabase.functions.invoke('iyzico-subscription', {
    body: { action, ...params },
  });

  if (error) {
    return { _raw: true, error: error.message || 'Edge function error', context: JSON.stringify(error) };
  }

  if (!data) return { _raw: true, error: 'Bos yanit alindi' };
  return data as IyzicoResult;
}

export function extractItems(result: IyzicoResult): unknown[] {
  if (!result || result.status !== 'success') return [];
  const d = result.data;
  if (!d) return [];
  if (Array.isArray(d)) return d;
  if (Array.isArray(d.items)) return d.items;
  return [];
}

export function isSuccess(result: IyzicoResult): boolean {
  return result?.status === 'success';
}

export function getErrorMessage(result: IyzicoResult): string {
  return result?.errorMessage || result?.error || 'Bilinmeyen hata';
}

export function findRef(result: IyzicoResult, keys: string[]): string {
  if (!result || typeof result !== 'object') return '';
  for (const k of keys) {
    const v = (result as Record<string, unknown>)[k];
    if (v !== undefined && v !== null && v !== '') return String(v);
  }
  const d = result.data;
  if (d && typeof d === 'object') {
    for (const k of keys) {
      const v = (d as Record<string, unknown>)[k];
      if (v !== undefined && v !== null && v !== '') return String(v);
    }
  }
  return '';
}
