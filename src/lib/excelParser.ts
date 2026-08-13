import * as XLSX from "xlsx";

export type ExcelRow = {
  record_index: number;
  source_row: number;
  CONTENT: string;
  ANSWER: string;
  extraColumns: Record<string, string>;
};

function normalizeHeader(value: unknown): string {
  return String(value ?? "").trim().toLocaleUpperCase("tr-TR");
}

export function normalizeCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/\r\n|\r|\n|\t/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const REQUIRED_HEADERS = ["CONTENT", "ANSWER"];

export function parseExcelWorkbook(arrayBuffer: ArrayBuffer): {
  rows: ExcelRow[];
  headers: string[];
} {
  const workbook = XLSX.read(arrayBuffer, {
    type: "array",
    raw: true,
    cellDates: false,
    dense: true,
  });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("Excel dosyasında sayfa bulunamadı.");

  const worksheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true,
  });

  const scanLimit = Math.min(matrix.length, 25);
  let headerRowIndex = -1;

  for (let r = 0; r < scanLimit; r++) {
    const candidate = new Set((matrix[r] ?? []).map(normalizeHeader));
    const hasRequired = REQUIRED_HEADERS.every(h => candidate.has(h));
    if (hasRequired) {
      headerRowIndex = r;
      break;
    }
  }

  if (headerRowIndex === -1) {
    throw new Error("Excel dosyasında CONTENT ve ANSWER kolonları bulunamadı.");
  }

  const headerRow = matrix[headerRowIndex] ?? [];
  const columnIndex = new Map<string, number>();
  const headerNames: string[] = [];

  headerRow.forEach((header, index) => {
    const norm = normalizeHeader(header);
    if (norm) {
      columnIndex.set(norm, index);
      headerNames.push(String(header ?? "").trim());
    }
  });

  const readCell = (row: unknown[], header: string): unknown => {
    const index = columnIndex.get(normalizeHeader(header));
    return index === undefined ? null : row[index];
  };

  const firstDataRowIndex = headerRowIndex + 1;
  const rows: ExcelRow[] = [];
  const extraHeaderNames = headerNames.filter(
    h => !REQUIRED_HEADERS.includes(normalizeHeader(h))
  );

  for (let i = firstDataRowIndex; i < matrix.length; i++) {
    const row = matrix[i] ?? [];
    const rowHasData = row.some(v => v !== null && v !== undefined && String(v) !== "");
    if (!rowHasData) continue;

    const extraColumns: Record<string, string> = {};
    for (const h of extraHeaderNames) {
      extraColumns[h] = normalizeCell(readCell(row, h));
    }

    rows.push({
      record_index: rows.length + 1,
      source_row: i + 1,
      CONTENT: normalizeCell(readCell(row, "CONTENT")),
      ANSWER: normalizeCell(readCell(row, "ANSWER")),
      extraColumns,
    });
  }

  return { rows, headers: headerNames };
}
