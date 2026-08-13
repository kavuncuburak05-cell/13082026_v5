import { useEffect, useMemo, useState } from 'react';
import { X, Wand2, Save, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import type { InstallationLead, LeadInsert, QueueStatus, RecordStatus } from './types';
import { CALL_RESULT_OPTIONS } from './types';
import {
  addDaysIso,
  buildingOrApartmentSpoken,
  dateSpokenTr,
  extractLast4FromPhone,
  fullAddressSpoken,
  normalizePhoneToE164Tr,
  phoneLast4Spoken,
  slotSpokenTr,
} from './turkishSpeech';

interface LeadFormModalProps {
  open: boolean;
  lead: InstallationLead | null;
  table: string;
  onClose: () => void;
  onSaved: () => void;
}

const emptyForm: LeadInsert = {
  customer_name: '',
  phone: '',
  phone_last4_raw: '',
  phone_last4_spoken: '',
  membership_type: '',
  application_id: '',
  application_status: 'Kurulum bekliyor',
  requires_edevlet: false,
  edevlet_reason: '',
  city: '',
  district: '',
  neighborhood: '',
  street: '',
  building_number_raw: '',
  building_number_spoken: '',
  apartment_number_raw: '',
  apartment_number_spoken: '',
  full_address_spoken: '',
  sla_days: 3,
  sla_deadline_raw: null,
  sla_deadline_spoken: '',
  slot1_id: '',
  slot1_date: null,
  slot1_start: '',
  slot1_end: '',
  slot1_spoken: '',
  slot1_within_sla: true,
  slot2_id: '',
  slot2_date: null,
  slot2_start: '',
  slot2_end: '',
  slot2_spoken: '',
  slot2_within_sla: true,
  slot3_id: '',
  slot3_date: null,
  slot3_start: '',
  slot3_end: '',
  slot3_spoken: '',
  slot3_within_sla: true,
  record_status: 'active',
  queue_status: 'pending',
  notes: '',
  appointment_confirmed: false,
  sla_risk: false,
  manual_operation_required: false,
};

export function LeadFormModal({ open, lead, table, onClose, onSaved }: LeadFormModalProps) {
  const { user, userProfile } = useAuth();
  const [form, setForm] = useState<LeadInsert>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (lead) {
      setForm({ ...lead });
    } else {
      setForm({ ...emptyForm });
    }
    setError(null);
  }, [open, lead]);

  const set = <K extends keyof LeadInsert>(key: K, value: LeadInsert[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const autoLast4 = () => {
    const last4 = extractLast4FromPhone(form.phone || '');
    set('phone_last4_raw', last4);
    set('phone_last4_spoken', phoneLast4Spoken(last4));
  };

  const autoLast4Spoken = () => {
    set('phone_last4_spoken', phoneLast4Spoken(form.phone_last4_raw || ''));
  };

  const autoBuilding = () =>
    set('building_number_spoken', buildingOrApartmentSpoken(form.building_number_raw || ''));

  const autoApartment = () =>
    set('apartment_number_spoken', buildingOrApartmentSpoken(form.apartment_number_raw || ''));

  const autoFullAddress = () =>
    set('full_address_spoken', fullAddressSpoken({
      city: form.city,
      district: form.district,
      neighborhood: form.neighborhood,
      street: form.street,
      buildingSpoken: form.building_number_spoken,
      apartmentSpoken: form.apartment_number_spoken,
    }));

  const autoSlaDeadline = () => {
    const base = new Date().toISOString().slice(0, 10);
    const iso = addDaysIso(base, form.sla_days ?? 3);
    set('sla_deadline_raw', iso);
    set('sla_deadline_spoken', dateSpokenTr(iso));
  };

  const autoSlaSpoken = () =>
    set('sla_deadline_spoken', dateSpokenTr(form.sla_deadline_raw || ''));

  const autoSlot = (i: 1 | 2 | 3) => {
    const date = form[`slot${i}_date` as keyof LeadInsert] as string | null;
    const start = form[`slot${i}_start` as keyof LeadInsert] as string | null;
    const end = form[`slot${i}_end` as keyof LeadInsert] as string | null;
    const spoken = slotSpokenTr(date, start, end);
    setForm((prev) => ({ ...prev, [`slot${i}_spoken`]: spoken }));
  };

  const validate = (): string | null => {
    if (!form.customer_name?.trim()) return 'Müşteri adı zorunludur.';
    if (!form.phone?.trim()) return 'Telefon zorunludur.';
    if (!form.phone_last4_raw?.trim()) return 'Telefon son 4 hane zorunludur.';
    if (!form.phone_last4_spoken?.trim()) return 'Telefon son 4 hane okunuşu zorunludur.';
    const hasAnySlot =
      (form.slot1_date && form.slot1_spoken) ||
      (form.slot2_date && form.slot2_spoken) ||
      (form.slot3_date && form.slot3_spoken);
    if (!hasAnySlot) return 'En az bir slot girilmelidir.';
    return null;
  };

  const handleSave = async () => {
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const tenantAware = table === 'installation_operation_leads';
      const payload: Record<string, unknown> = {
        ...form,
        phone: normalizePhoneToE164Tr(form.phone || ''),
      };
      delete payload.id;
      delete payload.created_at;
      delete payload.updated_at;
      if (tenantAware) {
        payload.tenant_id = userProfile?.tenant_id ?? form.tenant_id ?? null;
      } else {
        delete payload.tenant_id;
        delete payload.created_by;
      }
      if (!lead) {
        if (tenantAware) payload.created_by = user?.id ?? null;
        payload.queue_status = 'pending';
        payload.record_status = 'active';
        const { error: insertErr } = await supabase
          .from(table)
          .insert(payload);
        if (insertErr) throw insertErr;
      } else {
        const { error: updateErr } = await supabase
          .from(table)
          .update(payload)
          .eq('id', lead.id);
        if (updateErr) throw updateErr;
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt sırasında hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const sections = useMemo(
    () => [
      { id: 'customer', title: '1. Müşteri Bilgileri' },
      { id: 'application', title: '2. Başvuru Bilgileri' },
      { id: 'address', title: '3. Adres Bilgileri' },
      { id: 'sla', title: '4. SLA Bilgileri' },
      { id: 'slots', title: '5. Randevu Slotları' },
      { id: 'ops', title: '6. Operasyon Durumu' },
    ],
    []
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            {lead ? 'Kaydı Düzenle' : 'Yeni Kayıt Ekle'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-6">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 text-rose-800 px-4 py-3 text-sm">
              {error}
            </div>
          )}

          <SectionHeader title={sections[0].title} />
          <Grid>
            <Field label="Müşteri Adı" required>
              <Input value={form.customer_name} onChange={(v) => set('customer_name', v)} />
            </Field>
            <Field label="Telefon" required>
              <Input value={form.phone} onChange={(v) => set('phone', v)} placeholder="+90..." />
            </Field>
            <Field label="Telefon Son 4 Hane" required>
              <div className="flex gap-2">
                <Input value={form.phone_last4_raw ?? ''} onChange={(v) => set('phone_last4_raw', v)} />
                <AutoBtn onClick={autoLast4} title="Telefondan üret" />
              </div>
            </Field>
            <Field label="Telefon Son 4 Okunuşu" required>
              <div className="flex gap-2">
                <Input value={form.phone_last4_spoken ?? ''} onChange={(v) => set('phone_last4_spoken', v)} />
                <AutoBtn onClick={autoLast4Spoken} title="Okunuş üret" />
              </div>
            </Field>
            <Field label="Üyelik Tipi">
              <Input value={form.membership_type ?? ''} onChange={(v) => set('membership_type', v)} />
            </Field>
          </Grid>

          <SectionHeader title={sections[1].title} />
          <Grid>
            <Field label="Başvuru ID">
              <Input value={form.application_id ?? ''} onChange={(v) => set('application_id', v)} />
            </Field>
            <Field label="Başvuru Durumu">
              <Input value={form.application_status ?? ''} onChange={(v) => set('application_status', v)} />
            </Field>
            <Field label="E-Devlet Gerekli mi?">
              <Toggle checked={!!form.requires_edevlet} onChange={(v) => set('requires_edevlet', v)} />
            </Field>
            <Field label="E-Devlet Nedeni">
              <Input value={form.edevlet_reason ?? ''} onChange={(v) => set('edevlet_reason', v)} />
            </Field>
          </Grid>

          <SectionHeader title={sections[2].title} />
          <Grid>
            <Field label="İl">
              <Input value={form.city ?? ''} onChange={(v) => set('city', v)} />
            </Field>
            <Field label="İlçe">
              <Input value={form.district ?? ''} onChange={(v) => set('district', v)} />
            </Field>
            <Field label="Mahalle">
              <Input value={form.neighborhood ?? ''} onChange={(v) => set('neighborhood', v)} />
            </Field>
            <Field label="Sokak/Cadde">
              <Input value={form.street ?? ''} onChange={(v) => set('street', v)} />
            </Field>
            <Field label="Bina No">
              <Input value={form.building_number_raw ?? ''} onChange={(v) => set('building_number_raw', v)} />
            </Field>
            <Field label="Bina No Okunuşu">
              <div className="flex gap-2">
                <Input value={form.building_number_spoken ?? ''} onChange={(v) => set('building_number_spoken', v)} />
                <AutoBtn onClick={autoBuilding} title="Okunuş üret" />
              </div>
            </Field>
            <Field label="Daire No">
              <Input value={form.apartment_number_raw ?? ''} onChange={(v) => set('apartment_number_raw', v)} />
            </Field>
            <Field label="Daire No Okunuşu">
              <div className="flex gap-2">
                <Input value={form.apartment_number_spoken ?? ''} onChange={(v) => set('apartment_number_spoken', v)} />
                <AutoBtn onClick={autoApartment} title="Okunuş üret" />
              </div>
            </Field>
            <Field label="Tam Adres Okunuşu" full>
              <div className="flex gap-2">
                <Input value={form.full_address_spoken ?? ''} onChange={(v) => set('full_address_spoken', v)} />
                <AutoBtn onClick={autoFullAddress} title="Tam adres üret" />
              </div>
            </Field>
          </Grid>

          <SectionHeader title={sections[3].title} />
          <Grid>
            <Field label="SLA Gün">
              <Input
                type="number"
                value={String(form.sla_days ?? 3)}
                onChange={(v) => set('sla_days', v ? parseInt(v, 10) : 0)}
              />
            </Field>
            <Field label="SLA Son Tarih">
              <div className="flex gap-2">
                <Input type="date" value={form.sla_deadline_raw ?? ''} onChange={(v) => set('sla_deadline_raw', v)} />
                <AutoBtn onClick={autoSlaDeadline} title="Bugün + SLA gün" />
              </div>
            </Field>
            <Field label="SLA Son Tarih Okunuşu" full>
              <div className="flex gap-2">
                <Input value={form.sla_deadline_spoken ?? ''} onChange={(v) => set('sla_deadline_spoken', v)} />
                <AutoBtn onClick={autoSlaSpoken} title="Okunuş üret" />
              </div>
            </Field>
          </Grid>

          <SectionHeader title={sections[4].title} />
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/60 dark:bg-slate-900/40">
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">Slot {i}</div>
              <Grid>
                <Field label={`Slot ${i} ID`}>
                  <Input
                    value={(form as any)[`slot${i}_id`] ?? ''}
                    onChange={(v) => setForm((p) => ({ ...p, [`slot${i}_id`]: v }))}
                  />
                </Field>
                <Field label="Tarih">
                  <Input
                    type="date"
                    value={(form as any)[`slot${i}_date`] ?? ''}
                    onChange={(v) => setForm((p) => ({ ...p, [`slot${i}_date`]: v || null }))}
                  />
                </Field>
                <Field label="Başlangıç">
                  <Input
                    type="time"
                    value={(form as any)[`slot${i}_start`] ?? ''}
                    onChange={(v) => setForm((p) => ({ ...p, [`slot${i}_start`]: v }))}
                  />
                </Field>
                <Field label="Bitiş">
                  <Input
                    type="time"
                    value={(form as any)[`slot${i}_end`] ?? ''}
                    onChange={(v) => setForm((p) => ({ ...p, [`slot${i}_end`]: v }))}
                  />
                </Field>
                <Field label="Konuşulacak Metin" full>
                  <div className="flex gap-2">
                    <Input
                      value={(form as any)[`slot${i}_spoken`] ?? ''}
                      onChange={(v) => setForm((p) => ({ ...p, [`slot${i}_spoken`]: v }))}
                    />
                    <AutoBtn onClick={() => autoSlot(i as 1 | 2 | 3)} title="Slot metnini oluştur" />
                  </div>
                </Field>
                <Field label="SLA İçinde mi?">
                  <Toggle
                    checked={!!(form as any)[`slot${i}_within_sla`]}
                    onChange={(v) => setForm((p) => ({ ...p, [`slot${i}_within_sla`]: v }))}
                  />
                </Field>
              </Grid>
            </div>
          ))}

          <SectionHeader title={sections[5].title} />
          <Grid>
            <Field label="Kayıt Durumu">
              <Select
                value={form.record_status ?? 'active'}
                onChange={(v) => set('record_status', v as RecordStatus)}
                options={[
                  { value: 'active', label: 'Aktif' },
                  { value: 'inactive', label: 'Pasif' },
                ]}
              />
            </Field>
            <Field label="Kuyruk Durumu">
              <Select
                value={form.queue_status ?? 'pending'}
                onChange={(v) => set('queue_status', v as QueueStatus)}
                options={[
                  { value: 'pending', label: 'Aranmayı Bekliyor' },
                  { value: 'in_progress', label: 'Görüşmede' },
                  { value: 'completed', label: 'Tamamlandı' },
                  { value: 'skipped', label: 'Daha Sonra Aranacak' },
                  { value: 'failed', label: 'Ulaşılamadı' },
                  { value: 'cancelled', label: 'İptal Edildi' },
                ]}
              />
            </Field>
            {lead && (
              <>
                <Field label="Görüşme Sonucu">
                  <Select
                    value={form.call_result ?? ''}
                    onChange={(v) => set('call_result', v || null)}
                    options={[
                      { value: '', label: '—' },
                      ...CALL_RESULT_OPTIONS.map((o) => ({ value: o, label: o })),
                    ]}
                  />
                </Field>
                <Field label="Randevu Onaylandı">
                  <Toggle checked={!!form.appointment_confirmed} onChange={(v) => set('appointment_confirmed', v)} />
                </Field>
                <Field label="SLA Riski">
                  <Toggle checked={!!form.sla_risk} onChange={(v) => set('sla_risk', v)} />
                </Field>
                <Field label="Manuel Operasyon">
                  <Toggle
                    checked={!!form.manual_operation_required}
                    onChange={(v) => set('manual_operation_required', v)}
                  />
                </Field>
                <Field label="Daha Sonra Aranacak Notu" full>
                  <Input value={form.callback_note ?? ''} onChange={(v) => set('callback_note', v)} />
                </Field>
                <Field label="Talep Edilen Tarih" full>
                  <Input value={form.requested_date ?? ''} onChange={(v) => set('requested_date', v)} />
                </Field>
              </>
            )}
            <Field label="Notlar" full>
              <TextArea value={form.notes ?? ''} onChange={(v) => set('notes', v)} />
            </Field>
          </Grid>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Kaydet
          </button>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3 pt-2">
      <div className="h-6 w-1 rounded bg-blue-500" />
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
        {title}
      </h3>
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>;
}

function Field({
  label,
  required,
  full,
  children,
}: {
  label: string;
  required?: boolean;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={full ? 'md:col-span-2' : ''}>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function Input({
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
    />
  );
}

function TextArea({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={3}
      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
    />
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full transition ${
        checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
      } relative`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function AutoBtn({ onClick, title }: { onClick: () => void; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="shrink-0 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
    >
      <Wand2 className="w-4 h-4" />
    </button>
  );
}
