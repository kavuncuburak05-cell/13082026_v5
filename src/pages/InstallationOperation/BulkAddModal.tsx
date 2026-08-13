import { useState } from 'react';
import { X, Upload, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { BULK_COLUMNS, REQUIRED_BULK_FIELDS } from './types';
import type { LeadInsert } from './types';
import {
  buildingOrApartmentSpoken,
  dateSpokenTr,
  extractLast4FromPhone,
  fullAddressSpoken,
  normalizePhoneToE164Tr,
  parseBoolLoose,
  phoneLast4Spoken,
  slotSpokenTr,
} from './turkishSpeech';

interface BulkAddModalProps {
  open: boolean;
  table: string;
  onClose: () => void;
  onSaved: () => void;
}

interface RowError {
  row: number;
  message: string;
}

const BOOL_FIELDS = new Set([
  'requires_edevlet',
  'slot1_within_sla',
  'slot2_within_sla',
  'slot3_within_sla',
]);

const NUMBER_FIELDS = new Set(['sla_days']);

function detectDelimiter(header: string): ',' | ';' | '\t' {
  if (header.includes('\t')) return '\t';
  if (header.includes(';')) return ';';
  return ',';
}

function splitLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

export function BulkAddModal({ open, table, onClose, onSaved }: BulkAddModalProps) {
  const { user, userProfile } = useAuth();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<RowError[]>([]);
  const [successCount, setSuccessCount] = useState<number | null>(null);

  const handleImport = async () => {
    setBusy(true);
    setErrors([]);
    setSuccessCount(null);
    try {
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        setErrors([{ row: 0, message: 'En az bir baslik ve bir veri satiri gerekli.' }]);
        return;
      }
      const delim = detectDelimiter(lines[0]);
      const header = splitLine(lines[0], delim).map((h) => h.trim());
      const unknownCols = header.filter((h) => !(BULK_COLUMNS as readonly string[]).includes(h));
      if (unknownCols.length > 0) {
        setErrors([{ row: 0, message: `Taninmayan sutun(lar): ${unknownCols.join(', ')}` }]);
        return;
      }
      const missingRequired = REQUIRED_BULK_FIELDS.filter((f) => !header.includes(f));
      if (missingRequired.length > 0) {
        setErrors([{ row: 0, message: `Zorunlu sutun eksik: ${missingRequired.join(', ')}` }]);
        return;
      }

      const rowErrors: RowError[] = [];
      const inserts: LeadInsert[] = [];

      for (let i = 1; i < lines.length; i++) {
        const raw = splitLine(lines[i], delim);
        if (raw.length !== header.length) {
          rowErrors.push({
            row: i,
            message: `Sutun sayisi uyusmuyor (${raw.length}/${header.length}).`,
          });
          continue;
        }
        const rec: Record<string, unknown> = {};
        for (let j = 0; j < header.length; j++) {
          const key = header[j];
          const value = raw[j] ?? '';
          if (BOOL_FIELDS.has(key)) {
            rec[key] = parseBoolLoose(value);
          } else if (NUMBER_FIELDS.has(key)) {
            rec[key] = value ? parseInt(value, 10) : null;
          } else {
            rec[key] = value === '' ? null : value;
          }
        }
        if (!rec.customer_name || !rec.phone) {
          rowErrors.push({ row: i, message: 'customer_name ve phone zorunludur.' });
          continue;
        }

        const phone = normalizePhoneToE164Tr(String(rec.phone));
        const last4 = rec.phone_last4_raw
          ? String(rec.phone_last4_raw)
          : extractLast4FromPhone(phone);
        const last4Spoken = rec.phone_last4_spoken
          ? String(rec.phone_last4_spoken)
          : phoneLast4Spoken(last4);

        const buildingSpoken = rec.building_number_spoken
          ? String(rec.building_number_spoken)
          : rec.building_number_raw
          ? buildingOrApartmentSpoken(String(rec.building_number_raw))
          : null;
        const apartmentSpoken = rec.apartment_number_spoken
          ? String(rec.apartment_number_spoken)
          : rec.apartment_number_raw
          ? buildingOrApartmentSpoken(String(rec.apartment_number_raw))
          : null;
        const fullAddress = rec.full_address_spoken
          ? String(rec.full_address_spoken)
          : fullAddressSpoken({
              city: rec.city as string | null,
              district: rec.district as string | null,
              neighborhood: rec.neighborhood as string | null,
              street: rec.street as string | null,
              buildingSpoken,
              apartmentSpoken,
            });

        for (const idx of [1, 2, 3]) {
          const dateKey = `slot${idx}_date`;
          const spokenKey = `slot${idx}_spoken`;
          if (rec[dateKey] && !rec[spokenKey]) {
            rec[spokenKey] = slotSpokenTr(
              rec[dateKey] as string,
              rec[`slot${idx}_start`] as string | null,
              rec[`slot${idx}_end`] as string | null
            );
          }
        }

        const slaDeadlineSpoken =
          rec.sla_deadline_spoken ||
          (rec.sla_deadline_raw ? dateSpokenTr(rec.sla_deadline_raw as string) : null);

        const insert: LeadInsert = {
          ...(rec as Partial<LeadInsert>),
          customer_name: String(rec.customer_name),
          phone,
          phone_last4_raw: last4 || null,
          phone_last4_spoken: last4Spoken || null,
          building_number_spoken: buildingSpoken,
          apartment_number_spoken: apartmentSpoken,
          full_address_spoken: fullAddress || null,
          sla_deadline_spoken: slaDeadlineSpoken || null,
          tenant_id: userProfile?.tenant_id ?? null,
          created_by: user?.id ?? null,
          queue_status: 'pending',
          record_status: 'active',
        };
        inserts.push(insert);
      }

      if (rowErrors.length > 0 && inserts.length === 0) {
        setErrors(rowErrors);
        return;
      }

      if (inserts.length > 0) {
        const { error } = await supabase.from(table).insert(inserts);
        if (error) {
          setErrors([...rowErrors, { row: -1, message: error.message }]);
          return;
        }
      }

      setSuccessCount(inserts.length);
      setErrors(rowErrors);
      if (rowErrors.length === 0) {
        setText('');
        onSaved();
      }
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Toplu Kayit Ekle</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-4">
          <div className="rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-4 text-sm text-blue-900 dark:text-blue-200">
            <div className="font-medium mb-2">Kullanim</div>
            <ul className="list-disc pl-5 space-y-1">
              <li>Ilk satir baslik satiri olmalidir. Virgul, noktali virgul veya TAB ile ayrilir.</li>
              <li>
                Zorunlu sutunlar: <code className="font-mono">customer_name</code>,{' '}
                <code className="font-mono">phone</code>
              </li>
              <li>Bos birakilan okunuslar (adres, slot, sla, telefon) otomatik uretilir.</li>
              <li>Bool alanlar: true/false, evet/hayir, 1/0.</li>
              <li>Kayitlar yaratildiklari sirayla kuyruga alinir (created_at ASC).</li>
            </ul>
          </div>

          <details className="text-xs text-slate-600 dark:text-slate-400">
            <summary className="cursor-pointer font-medium">Tum desteklenen sutunlar</summary>
            <div className="mt-2 font-mono break-words">{BULK_COLUMNS.join(', ')}</div>
          </details>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={14}
            placeholder="customer_name,phone,city,district,neighborhood,street,building_number_raw,apartment_number_raw,sla_days,slot1_date,slot1_start,slot1_end"
            className="w-full font-mono text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          {successCount != null && successCount > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 px-4 py-3 text-sm">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <div>{successCount} kayit basariyla eklendi.</div>
            </div>
          )}

          {errors.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 text-rose-800 px-4 py-3 text-sm">
              <div className="flex items-center gap-2 font-medium mb-2">
                <AlertCircle className="w-4 h-4" />
                Hatalar
              </div>
              <ul className="list-disc pl-5 space-y-1 max-h-40 overflow-auto">
                {errors.map((e, i) => (
                  <li key={i}>
                    {e.row > 0 ? `Satir ${e.row}: ` : ''}
                    {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Vazgec
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={busy || !text.trim()}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Ice Aktar
          </button>
        </div>
      </div>
    </div>
  );
}
