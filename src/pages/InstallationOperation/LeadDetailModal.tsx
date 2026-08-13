import { X } from 'lucide-react';
import type { InstallationLead } from './types';
import { QUEUE_STATUS_LABEL, QUEUE_STATUS_BADGE } from './types';

interface LeadDetailModalProps {
  open: boolean;
  lead: InstallationLead | null;
  onClose: () => void;
}

export function LeadDetailModal({ open, lead, onClose }: LeadDetailModalProps) {
  if (!open || !lead) return null;

  const slots = [1, 2, 3].map((i) => ({
    idx: i,
    id: (lead as any)[`slot${i}_id`] as string | null,
    date: (lead as any)[`slot${i}_date`] as string | null,
    start: (lead as any)[`slot${i}_start`] as string | null,
    end: (lead as any)[`slot${i}_end`] as string | null,
    spoken: (lead as any)[`slot${i}_spoken`] as string | null,
    within: (lead as any)[`slot${i}_within_sla`] as boolean,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              {lead.customer_name}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${
                  QUEUE_STATUS_BADGE[lead.queue_status]
                }`}
              >
                {QUEUE_STATUS_LABEL[lead.queue_status]}
              </span>
              {lead.sla_risk && (
                <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium border bg-amber-100 text-amber-800 border-amber-200">
                  SLA Riski
                </span>
              )}
              {lead.manual_operation_required && (
                <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium border bg-purple-100 text-purple-800 border-purple-200">
                  Manuel Operasyon
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
          <Card title="Musteri Bilgileri">
            <Row label="Ad Soyad" value={lead.customer_name} />
            <Row label="Telefon" value={lead.phone} />
            <Row label="Son 4 Hane" value={lead.phone_last4_raw} />
            <Row label="Son 4 Okunusu" value={lead.phone_last4_spoken} />
            <Row label="Uyelik Tipi" value={lead.membership_type} />
          </Card>

          <Card title="Basvuru Bilgileri">
            <Row label="Basvuru ID" value={lead.application_id} />
            <Row label="Basvuru Durumu" value={lead.application_status} />
            <Row label="E-Devlet Gerekli" value={lead.requires_edevlet ? 'Evet' : 'Hayir'} />
            <Row label="E-Devlet Nedeni" value={lead.edevlet_reason} />
          </Card>

          <Card title="Adres Bilgileri">
            <Row label="Il" value={lead.city} />
            <Row label="Ilce" value={lead.district} />
            <Row label="Mahalle" value={lead.neighborhood} />
            <Row label="Sokak/Cadde" value={lead.street} />
            <Row label="Bina No" value={lead.building_number_raw} />
            <Row label="Bina No Okunusu" value={lead.building_number_spoken} />
            <Row label="Daire No" value={lead.apartment_number_raw} />
            <Row label="Daire No Okunusu" value={lead.apartment_number_spoken} />
            <Row label="Tam Adres Okunusu" value={lead.full_address_spoken} full />
          </Card>

          <Card title="SLA">
            <Row label="SLA Gun" value={lead.sla_days != null ? String(lead.sla_days) : null} />
            <Row label="SLA Son Tarih" value={lead.sla_deadline_raw} />
            <Row label="SLA Son Tarih Okunusu" value={lead.sla_deadline_spoken} full />
          </Card>

          <Card title="Randevu Slotlari">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {slots.map((s) => (
                <div
                  key={s.idx}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-slate-50 dark:bg-slate-800/50"
                >
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Slot {s.idx}
                  </div>
                  {s.date ? (
                    <>
                      <div className="text-sm text-slate-800 dark:text-slate-200">
                        {s.date}
                        {s.start && s.end ? ` (${s.start}-${s.end})` : ''}
                      </div>
                      {s.spoken && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {s.spoken}
                        </div>
                      )}
                      <div
                        className={`inline-flex mt-2 px-2 py-0.5 rounded-full text-[11px] border ${
                          s.within
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-rose-100 text-rose-800 border-rose-200'
                        }`}
                      >
                        {s.within ? 'SLA icinde' : 'SLA disi'}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-400">Bos</div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card title="Gorusme Bilgileri">
            <Row label="Gorusme Sonucu" value={lead.call_result} />
            <Row label="Randevu Onaylandi" value={lead.appointment_confirmed ? 'Evet' : 'Hayir'} />
            <Row label="Secilen Slot ID" value={lead.selected_slot_id} />
            <Row label="Talep Edilen Tarih" value={lead.requested_date} />
            <Row label="Aramanin Notu" value={lead.callback_note} full />
            <Row label="Assigned Call ID" value={lead.assigned_call_id} />
            <Row label="Atanma Zamani" value={lead.assigned_at} />
            <Row label="Tamamlanma Zamani" value={lead.completed_at} />
            <Row label="Notlar" value={lead.notes} full />
          </Card>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="flex items-center gap-3 mb-3">
        <div className="h-5 w-1 rounded bg-blue-500" />
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
          {title}
        </h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">{children}</div>
    </div>
  );
}

function Row({
  label,
  value,
  full,
}: {
  label: string;
  value: string | null | undefined;
  full?: boolean;
}) {
  return (
    <div className={full ? 'md:col-span-2' : ''}>
      <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </div>
      <div className="text-sm text-slate-800 dark:text-slate-100 break-words">
        {value && String(value).length > 0 ? value : <span className="text-slate-400">-</span>}
      </div>
    </div>
  );
}
