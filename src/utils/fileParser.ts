import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  getTenantRedactionConfig,
  logRedactionAudit,
  redactPII,
  type PIIType,
} from './piiRedaction';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export interface ParsedFile {
  title: string;
  content: string;
  sourceType: string;
  sizeChars: number;
  redactionCounts?: Record<PIIType, number>;
  totalRedactions?: number;
}

export interface ParseOptions {
  tenantId?: string | null;
  userId?: string | null;
  context?: string;
}

export async function parseFile(
  file: File,
  options: ParseOptions = {}
): Promise<ParsedFile[]> {
  const name = file.name.toLowerCase();

  let parsed: ParsedFile[];
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    parsed = await parseExcel(file);
  } else if (name.endsWith('.docx')) {
    parsed = [await parseDocx(file)];
  } else if (name.endsWith('.pdf')) {
    parsed = [await parsePdf(file)];
  } else if (name.endsWith('.json')) {
    parsed = await parseJson(file);
  } else if (name.endsWith('.csv')) {
    parsed = await parseExcel(file);
  } else {
    parsed = [await parsePlainText(file)];
  }

  return applyRedactionIfEnabled(parsed, file, options);
}

async function applyRedactionIfEnabled(
  parsed: ParsedFile[],
  file: File,
  options: ParseOptions
): Promise<ParsedFile[]> {
  const tenantId = options.tenantId ?? null;
  if (!tenantId) return parsed;

  const config = await getTenantRedactionConfig(tenantId);
  if (!config.enabled) return parsed;

  const aggregate: Record<PIIType, number> = {
    email: 0,
    phone: 0,
    tckn: 0,
    iban: 0,
    credit_card: 0,
    ip: 0,
  };
  let totalChars = 0;

  const redacted = parsed.map((p) => {
    const result = redactPII(p.content, config.types ?? undefined);
    (Object.keys(aggregate) as PIIType[]).forEach((k) => {
      aggregate[k] += result.counts[k];
    });
    totalChars += p.sizeChars;
    return {
      ...p,
      content: result.redactedText,
      sizeChars: result.redactedText.length,
      redactionCounts: result.counts,
      totalRedactions: result.totalRedactions,
    };
  });

  const totalRedactions = Object.values(aggregate).reduce((a, b) => a + b, 0);
  if (totalRedactions > 0) {
    await logRedactionAudit({
      tenantId,
      userId: options.userId ?? null,
      fileName: file.name,
      fileType: file.type || 'unknown',
      fileSizeChars: totalChars,
      counts: aggregate,
      totalRedactions,
      context: options.context,
    });
  }

  return redacted;
}

async function parseExcel(file: File): Promise<ParsedFile[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const results: ParsedFile[] = [];
  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });
    if (!rows.length) continue;
    const lines: string[] = [];
    const headers = Object.keys(rows[0] as Record<string, unknown>);
    lines.push(headers.join(' | '));
    lines.push(headers.map(() => '---').join(' | '));
    for (const r of rows) {
      const row = r as Record<string, unknown>;
      lines.push(headers.map((h) => String(row[h] ?? '')).join(' | '));
    }
    const content = lines.join('\n');
    results.push({
      title: wb.SheetNames.length > 1 ? `${file.name} - ${sheetName}` : file.name,
      content,
      sourceType: 'excel',
      sizeChars: content.length,
    });
  }
  if (results.length === 0) {
    results.push({
      title: file.name,
      content: '',
      sourceType: 'excel',
      sizeChars: 0,
    });
  }
  return results;
}

async function parseDocx(file: File): Promise<ParsedFile> {
  const buf = await file.arrayBuffer();
  const { value } = await mammoth.extractRawText({ arrayBuffer: buf });
  return {
    title: file.name,
    content: value || '',
    sourceType: 'word',
    sizeChars: (value || '').length,
  };
}

async function parsePdf(file: File): Promise<ParsedFile> {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((it: any) => ('str' in it ? it.str : ''))
      .join(' ');
    parts.push(`--- Page ${i} ---\n${text}`);
  }
  const joined = parts.join('\n\n');
  return {
    title: file.name,
    content: joined,
    sourceType: 'pdf',
    sizeChars: joined.length,
  };
}

async function parseJson(file: File): Promise<ParsedFile[]> {
  const text = await file.text();
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed.map((item, i) => {
        const content = typeof item === 'string' ? item : JSON.stringify(item, null, 2);
        const t =
          typeof item === 'object' && item !== null
            ? ((item as Record<string, unknown>).title as string) ||
              ((item as Record<string, unknown>).name as string) ||
              ((item as Record<string, unknown>).campaign_name as string) ||
              `${file.name} #${i + 1}`
            : `${file.name} #${i + 1}`;
        return {
          title: t,
          content,
          sourceType: 'json',
          sizeChars: content.length,
        };
      });
    }
    const pretty = JSON.stringify(parsed, null, 2);
    return [
      { title: file.name, content: pretty, sourceType: 'json', sizeChars: pretty.length },
    ];
  } catch {
    return [{ title: file.name, content: text, sourceType: 'json', sizeChars: text.length }];
  }
}

async function parsePlainText(file: File): Promise<ParsedFile> {
  const text = await file.text();
  return {
    title: file.name,
    content: text,
    sourceType: 'text',
    sizeChars: text.length,
  };
}

export function parsedFilesAsCalls(
  files: ParsedFile[]
): Array<{ id: string; text: string; title: string }> {
  const calls: Array<{ id: string; text: string; title: string }> = [];
  files.forEach((f, fi) => {
    const rows = f.content.split('\n').filter((r) => r.trim().length > 0);
    if (f.sourceType === 'excel' && rows.length > 2) {
      const headers = rows[0].split(' | ');
      for (let i = 2; i < rows.length; i++) {
        const values = rows[i].split(' | ');
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => (obj[h] = values[idx] || ''));
        const text = Object.entries(obj)
          .map(([k, v]) => `${k}: ${v}`)
          .join('\n');
        calls.push({
          id: `${fi}-${i}`,
          title: `${f.title} - Row ${i - 1}`,
          text,
        });
      }
    } else {
      calls.push({ id: `${fi}`, title: f.title, text: f.content });
    }
  });
  return calls;
}
