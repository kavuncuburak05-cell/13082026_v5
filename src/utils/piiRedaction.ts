import { supabase } from '../lib/supabase';

export type PIIType = 'email' | 'phone' | 'tckn' | 'iban' | 'credit_card' | 'ip';

export interface PIIDetector {
  type: PIIType;
  regex: RegExp;
  validate?: (match: string) => boolean;
  mask: (match: string) => string;
}

export interface RedactionResult {
  redactedText: string;
  counts: Record<PIIType, number>;
  totalRedactions: number;
}

const emptyCounts = (): Record<PIIType, number> => ({
  email: 0,
  phone: 0,
  tckn: 0,
  iban: 0,
  credit_card: 0,
  ip: 0,
});

function isValidTCKN(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11) return false;
  if (digits[0] === '0') return false;
  const nums = digits.split('').map(Number);
  const oddSum = nums[0] + nums[2] + nums[4] + nums[6] + nums[8];
  const evenSum = nums[1] + nums[3] + nums[5] + nums[7];
  const tenth = (oddSum * 7 - evenSum) % 10;
  if (tenth < 0 || tenth !== nums[9]) return false;
  const totalFirstTen = nums.slice(0, 10).reduce((a, b) => a + b, 0);
  return totalFirstTen % 10 === nums[10];
}

function luhnCheck(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits[i], 10);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

const DETECTORS: PIIDetector[] = [
  {
    type: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    mask: () => '[REDACTED_EMAIL]',
  },
  {
    type: 'iban',
    regex: /\bTR\d{2}[ ]?(?:\d{4}[ ]?){5}\d{2}\b/gi,
    mask: () => '[REDACTED_IBAN]',
  },
  {
    type: 'credit_card',
    regex: /\b(?:\d[ -]?){13,19}\b/g,
    validate: luhnCheck,
    mask: () => '[REDACTED_CARD]',
  },
  {
    type: 'tckn',
    regex: /\b[1-9]\d{10}\b/g,
    validate: isValidTCKN,
    mask: () => '[REDACTED_TCKN]',
  },
  {
    type: 'phone',
    regex: /(?:\+90|0)?[ ]?\(?5\d{2}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}\b/g,
    mask: () => '[REDACTED_PHONE]',
  },
  {
    type: 'ip',
    regex: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d?\d)\b/g,
    mask: () => '[REDACTED_IP]',
  },
];

export function redactPII(
  text: string,
  enabledTypes?: PIIType[]
): RedactionResult {
  if (!text) {
    return { redactedText: text, counts: emptyCounts(), totalRedactions: 0 };
  }
  const counts = emptyCounts();
  const enabled = enabledTypes && enabledTypes.length > 0 ? new Set(enabledTypes) : null;
  let redacted = text;

  for (const det of DETECTORS) {
    if (enabled && !enabled.has(det.type)) continue;
    redacted = redacted.replace(det.regex, (match) => {
      if (det.validate && !det.validate(match)) return match;
      counts[det.type]++;
      return det.mask(match);
    });
  }

  const totalRedactions = Object.values(counts).reduce((a, b) => a + b, 0);
  return { redactedText: redacted, counts, totalRedactions };
}

interface TenantRedactionConfig {
  enabled: boolean;
  types: PIIType[] | null;
}

let cachedConfig: { tenantId: string; config: TenantRedactionConfig; ts: number } | null = null;
const CACHE_TTL = 60000;

export async function getTenantRedactionConfig(
  tenantId: string
): Promise<TenantRedactionConfig> {
  const now = Date.now();
  if (cachedConfig && cachedConfig.tenantId === tenantId && now - cachedConfig.ts < CACHE_TTL) {
    return cachedConfig.config;
  }

  const { data } = await supabase
    .from('tenants')
    .select('enable_pii_redaction, pii_redaction_types')
    .eq('id', tenantId)
    .maybeSingle();

  const config: TenantRedactionConfig = {
    enabled: !!data?.enable_pii_redaction,
    types: (data?.pii_redaction_types as PIIType[] | null) ?? null,
  };
  cachedConfig = { tenantId, config, ts: now };
  return config;
}

export function invalidateRedactionCache() {
  cachedConfig = null;
}

export interface RedactionAuditPayload {
  tenantId: string;
  userId: string | null;
  fileName: string;
  fileType: string;
  fileSizeChars: number;
  counts: Record<PIIType, number>;
  totalRedactions: number;
  context?: string;
}

export async function logRedactionAudit(payload: RedactionAuditPayload): Promise<void> {
  if (payload.totalRedactions === 0) return;
  try {
    await supabase.from('pii_redaction_audit').insert({
      tenant_id: payload.tenantId,
      user_id: payload.userId,
      file_name: payload.fileName,
      file_type: payload.fileType,
      file_size_chars: payload.fileSizeChars,
      redaction_summary: payload.counts,
      total_redactions: payload.totalRedactions,
      context: payload.context ?? null,
    });
  } catch (err) {
    console.error('PII audit log failed (non-blocking):', err);
  }
}
