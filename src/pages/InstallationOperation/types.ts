export type QueueStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'skipped'
  | 'failed'
  | 'cancelled';

export type RecordStatus = 'active' | 'inactive';

export type CallResult =
  | 'Ulaşıldı – Randevu Planlandı'
  | 'Ulaşıldı – Daha Sonra Aranacak'
  | 'Ulaşıldı – Reddedildi'
  | 'Ulaşılamadı'
  | null;

export const QUEUE_STATUS_LABEL: Record<QueueStatus, string> = {
  pending: 'Aranmayı Bekliyor',
  in_progress: 'Görüşmede',
  completed: 'Tamamlandı',
  skipped: 'Daha Sonra Aranacak',
  failed: 'Ulaşılamadı',
  cancelled: 'İptal Edildi',
};

export const QUEUE_STATUS_BADGE: Record<QueueStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  skipped: 'bg-orange-100 text-orange-800 border-orange-200',
  failed: 'bg-rose-100 text-rose-800 border-rose-200',
  cancelled: 'bg-slate-200 text-slate-700 border-slate-300',
};

export const CALL_RESULT_OPTIONS: NonNullable<CallResult>[] = [
  'Ulaşıldı – Randevu Planlandı',
  'Ulaşıldı – Daha Sonra Aranacak',
  'Ulaşıldı – Reddedildi',
  'Ulaşılamadı',
];

export interface InstallationLead {
  id: string;
  tenant_id: string | null;
  created_by: string | null;

  customer_name: string;
  phone: string;
  phone_last4_raw: string | null;
  phone_last4_spoken: string | null;
  membership_type: string | null;

  application_id: string | null;
  application_status: string | null;
  requires_edevlet: boolean;
  edevlet_reason: string | null;

  city: string | null;
  district: string | null;
  neighborhood: string | null;
  street: string | null;
  building_number_raw: string | null;
  building_number_spoken: string | null;
  apartment_number_raw: string | null;
  apartment_number_spoken: string | null;
  full_address_spoken: string | null;

  sla_days: number | null;
  sla_deadline_raw: string | null;
  sla_deadline_spoken: string | null;

  slot1_id: string | null;
  slot1_date: string | null;
  slot1_start: string | null;
  slot1_end: string | null;
  slot1_spoken: string | null;
  slot1_within_sla: boolean;

  slot2_id: string | null;
  slot2_date: string | null;
  slot2_start: string | null;
  slot2_end: string | null;
  slot2_spoken: string | null;
  slot2_within_sla: boolean;

  slot3_id: string | null;
  slot3_date: string | null;
  slot3_start: string | null;
  slot3_end: string | null;
  slot3_spoken: string | null;
  slot3_within_sla: boolean;

  record_status: RecordStatus;
  queue_status: QueueStatus;
  assigned_call_id: string | null;
  assigned_at: string | null;
  completed_at: string | null;

  call_result: string | null;
  appointment_confirmed: boolean;
  selected_slot_id: string | null;
  callback_note: string | null;
  requested_date: string | null;
  sla_risk: boolean;
  manual_operation_required: boolean;
  notes: string | null;

  created_at: string;
  updated_at: string;
}

export type LeadInsert = Partial<InstallationLead> & {
  customer_name: string;
  phone: string;
};

export const BULK_COLUMNS = [
  'customer_name', 'phone', 'phone_last4_raw', 'phone_last4_spoken', 'membership_type',
  'application_id', 'application_status', 'requires_edevlet', 'edevlet_reason',
  'city', 'district', 'neighborhood', 'street',
  'building_number_raw', 'building_number_spoken',
  'apartment_number_raw', 'apartment_number_spoken', 'full_address_spoken',
  'sla_days', 'sla_deadline_raw', 'sla_deadline_spoken',
  'slot1_id', 'slot1_date', 'slot1_start', 'slot1_end', 'slot1_spoken', 'slot1_within_sla',
  'slot2_id', 'slot2_date', 'slot2_start', 'slot2_end', 'slot2_spoken', 'slot2_within_sla',
  'slot3_id', 'slot3_date', 'slot3_start', 'slot3_end', 'slot3_spoken', 'slot3_within_sla',
] as const;

export const REQUIRED_BULK_FIELDS: (typeof BULK_COLUMNS)[number][] = [
  'customer_name', 'phone',
];

export type LeadSource = 'kablonet' | 'teknofix';

export const LEAD_SOURCES: { id: LeadSource; label: string; table: string; description: string }[] = [
  {
    id: 'kablonet',
    label: 'Kablonet',
    table: 'installation_operation_leads',
    description: 'Türksat Kablonet kurulum randevuları',
  },
  {
    id: 'teknofix',
    label: 'TeknoFix',
    table: 'teknofix_saha_leads',
    description: 'TeknoFix saha randevuları',
  },
];

export function tableForSource(source: LeadSource): string {
  return LEAD_SOURCES.find((s) => s.id === source)?.table ?? LEAD_SOURCES[0].table;
}

export function isValidSource(v: string | null | undefined): v is LeadSource {
  return v === 'kablonet' || v === 'teknofix';
}
