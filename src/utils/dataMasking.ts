import { supabase } from '../lib/supabase';

interface MaskingRule {
  id: string;
  pattern: string;
  pattern_type: 'regex' | 'keyword' | 'ai';
  replacement: string;
  is_active: boolean;
}

let cachedRules: MaskingRule[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 60000;

export async function fetchMaskingRules(tenantId: string): Promise<MaskingRule[]> {
  const now = Date.now();
  if (cachedRules && now - cacheTimestamp < CACHE_TTL) return cachedRules;

  const { data } = await supabase
    .from('tenant_masking_rules')
    .select('id, pattern, pattern_type, replacement, is_active')
    .eq('tenant_id', tenantId)
    .eq('is_active', true);

  cachedRules = data || [];
  cacheTimestamp = now;
  return cachedRules;
}

export function applyMaskingRules(text: string, rules: MaskingRule[]): string {
  if (!text || rules.length === 0) return text;

  let masked = text;
  for (const rule of rules) {
    if (rule.pattern_type === 'regex') {
      try {
        const regex = new RegExp(rule.pattern, 'gi');
        masked = masked.replace(regex, rule.replacement);
      } catch {
        // Skip invalid regex
      }
    } else if (rule.pattern_type === 'keyword') {
      const keywords = rule.pattern.split(',').map(k => k.trim()).filter(Boolean);
      for (const keyword of keywords) {
        const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'gi');
        masked = masked.replace(regex, rule.replacement);
      }
    }
  }
  return masked;
}

export function invalidateMaskingCache() {
  cachedRules = null;
  cacheTimestamp = 0;
}
