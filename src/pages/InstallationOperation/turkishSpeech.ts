const ONES = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
const MONTHS_TR = [
  'ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran',
  'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık',
];

function twoDigitTr(n: number): string {
  if (n < 0 || n > 99) return String(n);
  if (n < 10) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  if (o === 0) return TENS[t];
  return `${TENS[t]} ${ONES[o]}`;
}

function underThousandTr(n: number): string {
  if (n < 100) return twoDigitTr(n);
  const h = Math.floor(n / 100);
  const rest = n % 100;
  let prefix: string;
  if (h === 1) prefix = 'yüz';
  else prefix = `${ONES[h]} yüz`;
  return rest === 0 ? prefix : `${prefix} ${twoDigitTr(rest)}`;
}

function underMillionTr(n: number): string {
  if (n < 1000) return underThousandTr(n);
  const th = Math.floor(n / 1000);
  const rest = n % 1000;
  const thPart = th === 1 ? 'bin' : `${underThousandTr(th)} bin`;
  return rest === 0 ? thPart : `${thPart} ${underThousandTr(rest)}`;
}

export function numberToTurkishWords(n: number): string {
  if (!Number.isFinite(n)) return '';
  if (n === 0) return 'sıfır';
  if (n < 0) return `eksi ${numberToTurkishWords(Math.abs(n))}`;
  if (n < 1_000_000) return underMillionTr(n);
  const m = Math.floor(n / 1_000_000);
  const rest = n % 1_000_000;
  const mPart = m === 1 ? 'bir milyon' : `${underThousandTr(m)} milyon`;
  return rest === 0 ? mPart : `${mPart} ${underMillionTr(rest)}`;
}

export function phoneLast4Spoken(last4: string): string {
  const digits = (last4 || '').replace(/\D/g, '').slice(-4).padStart(0, '0');
  if (digits.length !== 4) return '';
  const first = parseInt(digits.slice(0, 2), 10);
  const second = parseInt(digits.slice(2, 4), 10);
  return `${twoDigitTr(first)} ${twoDigitTr(second)}`;
}

export function extractLast4FromPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.slice(-4);
}

export function normalizePhoneToE164Tr(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('90') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `+90${digits.slice(1)}`;
  if (digits.length === 10) return `+90${digits}`;
  if (phone.trim().startsWith('+')) return phone.trim();
  return digits;
}

export function buildingOrApartmentSpoken(value: string): string {
  const digits = (value || '').replace(/\D/g, '');
  if (!digits) return '';
  const n = parseInt(digits, 10);
  if (Number.isNaN(n)) return '';
  return underThousandTr(n);
}

export function fullAddressSpoken(parts: {
  city?: string | null;
  district?: string | null;
  neighborhood?: string | null;
  street?: string | null;
  buildingSpoken?: string | null;
  apartmentSpoken?: string | null;
}): string {
  const segments: string[] = [];
  if (parts.city) segments.push(parts.city);
  if (parts.district) segments.push(parts.district);
  if (parts.neighborhood) {
    const nb = parts.neighborhood.toLowerCase().includes('mahalle')
      ? parts.neighborhood
      : `${parts.neighborhood} Mahallesi`;
    segments.push(nb);
  }
  if (parts.street) segments.push(parts.street);
  if (parts.buildingSpoken) segments.push(`bina numarası ${parts.buildingSpoken}`);
  if (parts.apartmentSpoken) segments.push(`daire numarası ${parts.apartmentSpoken}`);
  return segments.filter(Boolean).join(', ');
}

export function dateSpokenTr(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const day = parseInt(m[3], 10);
  if (month < 1 || month > 12) return '';
  const dayPart = twoDigitTr(day);
  const monthPart = MONTHS_TR[month - 1];
  const yearPart = numberToTurkishWords(year);
  return `${dayPart} ${monthPart} ${yearPart}`;
}

function hourSpokenTr(time: string): string {
  const m = time.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const hPart = twoDigitTr(h);
  if (min === 0) return hPart;
  return `${hPart} ${twoDigitTr(min)}`;
}

export function slotSpokenTr(date: string | null | undefined, start: string | null | undefined, end: string | null | undefined): string {
  const datePart = dateSpokenTr(date || '');
  if (!datePart) return '';
  if (start && end) {
    return `${datePart}, ${hourSpokenTr(start)} ile ${hourSpokenTr(end)} arası`;
  }
  if (start) return `${datePart}, saat ${hourSpokenTr(start)}`;
  return datePart;
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function parseBoolLoose(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (value == null) return false;
  const s = String(value).trim().toLowerCase();
  return ['true', 'evet', 'yes', '1', 'e', 'y'].includes(s);
}
