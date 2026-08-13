import * as XLSX from "xlsx";

const EXPECTED_HEADERS = [
  "Soru_tipi",
  "SELLER_ID",
  "SELLER_NICKNAME",
  "buyer_id",
  "Email",
  "Product_ID",
  "PIMS_PRODUCT_TITLE",
  "CREATED_DATE",
  "CLOSED_DATE",
  "CEVAPLAMA_SURE_SAAT",
  "CONTENT",
  "ANSWER",
] as const;

export type SellerPayload = {
  record_index: number;
  source_row: number;
  Soru_tipi: string;
  SELLER_ID: string;
  SELLER_NICKNAME: string;
  buyer_id: string;
  Email: string;
  Product_ID: string;
  PIMS_PRODUCT_TITLE: string;
  CREATED_DATE: string;
  CLOSED_DATE: string;
  CEVAPLAMA_SURE_SAAT: string;
  CONTENT: string;
  ANSWER: string;
};

function normalizeHeader(value: unknown): string {
  return String(value ?? "").trim().toLocaleUpperCase("tr-TR");
}

/**
 * Hücre içindeki Enter/Alt+Enter karakterleri aynı CONTENT'in parçasıdır.
 * Bunları yeni Excel satırı olarak ayırmaz; tek boşluğa çevirir.
 *
 * DİKKAT: value || "" kullanmayın. Sayısal 0'ı kaybeder.
 */
export function normalizeCell(value: unknown): string {
  if (value === null || value === undefined) return "";

  return String(value)
    .replace(/\r\n|\r|\n|\t/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toDisplayValue(value: unknown): string {
  // 0 değerini korur.
  return value === null || value === undefined ? "" : String(value);
}

export function parseSellerWorkbook(
  arrayBuffer: ArrayBuffer
): SellerPayload[] {
  const workbook = XLSX.read(arrayBuffer, {
    type: "array",
    raw: true,
    cellDates: false,
    dense: true,
  });

  const sheetName =
    workbook.SheetNames.find(
      (name) => name.trim() === "Saatlik Seller Soru Cevap"
    ) ?? workbook.SheetNames[0];

  if (!sheetName) {
    throw new Error("Excel çalışma sayfası bulunamadı.");
  }

  const worksheet = workbook.Sheets[sheetName];

  /**
   * Başlık satırının konumu dosyadan dosyaya değişebilir (üstteki başlık ve
   * boş satır sayısı farklı olabilir). Bu yüzden ilk satırları tarayıp
   * zorunlu kolonları içeren gerçek başlık satırını otomatik buluyoruz.
   *
   * header: 1 kullanarak gerçek hücre satırlarını okuyoruz.
   * sheet_to_csv() ve split("\\n") KULLANILMAZ.
   */
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true,
  });

  const REQUIRED_FOR_DETECTION = ["SELLER_ID", "CONTENT", "ANSWER", "Soru_tipi"];
  const scanLimit = Math.min(matrix.length, 25);
  let headerRowIndex = -1;

  for (let r = 0; r < scanLimit; r++) {
    const candidate = new Set((matrix[r] ?? []).map(normalizeHeader));
    const matchCount = EXPECTED_HEADERS.filter((h) =>
      candidate.has(normalizeHeader(h))
    ).length;
    const hasCore = REQUIRED_FOR_DETECTION.every((h) =>
      candidate.has(normalizeHeader(h))
    );
    if (hasCore && matchCount >= EXPECTED_HEADERS.length - 2) {
      headerRowIndex = r;
      break;
    }
  }

  if (headerRowIndex === -1) {
    throw new Error(
      `Zorunlu kolon bulunamadı: ${EXPECTED_HEADERS.join(", ")}`
    );
  }

  const firstDataRowIndex = headerRowIndex + 1;
  const headerRow = matrix[headerRowIndex] ?? [];

  const columnIndex = new Map<string, number>();
  headerRow.forEach((header, index) => {
    columnIndex.set(normalizeHeader(header), index);
  });

  for (const expectedHeader of EXPECTED_HEADERS) {
    if (!columnIndex.has(normalizeHeader(expectedHeader))) {
      throw new Error(`Zorunlu kolon bulunamadı: ${expectedHeader}`);
    }
  }

  const readCell = (row: unknown[], header: string): unknown => {
    const index = columnIndex.get(normalizeHeader(header));
    return index === undefined ? null : row[index];
  };

  const payloads: SellerPayload[] = [];

  for (let matrixIndex = firstDataRowIndex; matrixIndex < matrix.length; matrixIndex++) {
    const row = matrix[matrixIndex] ?? [];

    const contentRaw = readCell(row, "CONTENT");
    const answerRaw = readCell(row, "ANSWER");
    const sellerIdRaw = readCell(row, "SELLER_ID");

    // Tamamen boş fiziksel satırı atla; 0 içeren satır boş sayılmaz.
    const rowHasData = row.some(
      (value) => value !== null && value !== undefined && String(value) !== ""
    );
    if (!rowHasData) continue;

    const payload: SellerPayload = {
      record_index: matrixIndex - firstDataRowIndex + 1,
      source_row: matrixIndex + 1,
      Soru_tipi: normalizeCell(readCell(row, "Soru_tipi")),
      SELLER_ID: normalizeCell(sellerIdRaw),
      SELLER_NICKNAME: normalizeCell(readCell(row, "SELLER_NICKNAME")),
      buyer_id: normalizeCell(readCell(row, "buyer_id")),
      Email: normalizeCell(readCell(row, "Email")),
      Product_ID: normalizeCell(readCell(row, "Product_ID")),
      PIMS_PRODUCT_TITLE: normalizeCell(readCell(row, "PIMS_PRODUCT_TITLE")),
      CREATED_DATE: normalizeCell(readCell(row, "CREATED_DATE")),
      CLOSED_DATE: normalizeCell(readCell(row, "CLOSED_DATE")),
      CEVAPLAMA_SURE_SAAT: normalizeCell(
        readCell(row, "CEVAPLAMA_SURE_SAAT")
      ),
      CONTENT: normalizeCell(contentRaw),
      ANSWER: normalizeCell(answerRaw),
    };

    payloads.push(payload);
  }

  runCriticalRegressionChecks(payloads);
  return payloads;
}

/**
 * LLM'e görüntü amaçlı hazırlanan metni değil, doğrudan JSON payload gönderin.
 */
export function buildLlmRequest(payload: SellerPayload): string {
  return JSON.stringify(payload);
}

/**
 * "Orijinal Girdi Verisi" kartı yalnızca görüntü amaçlıdır.
 * Bu metni tekrar parse ederek LLM girdisi üretmeyin.
 */
export function buildOriginalInputDisplay(payload: SellerPayload): string {
  return [
    `Soru_tipi: ${toDisplayValue(payload.Soru_tipi)}`,
    `SELLER_ID: ${toDisplayValue(payload.SELLER_ID)}`,
    `SELLER_NICKNAME: ${toDisplayValue(payload.SELLER_NICKNAME)}`,
    `buyer_id: ${toDisplayValue(payload.buyer_id)}`,
    `Email: ${toDisplayValue(payload.Email)}`,
    `Product_ID: ${toDisplayValue(payload.Product_ID)}`,
    `PIMS_PRODUCT_TITLE: ${toDisplayValue(payload.PIMS_PRODUCT_TITLE)}`,
    `CREATED_DATE: ${toDisplayValue(payload.CREATED_DATE)}`,
    `CLOSED_DATE: ${toDisplayValue(payload.CLOSED_DATE)}`,
    `CEVAPLAMA_SURE_SAAT: ${toDisplayValue(payload.CEVAPLAMA_SURE_SAAT)}`,
    `CONTENT: ${toDisplayValue(payload.CONTENT)}`,
    `ANSWER: ${toDisplayValue(payload.ANSWER)}`,
  ].join("\n");
}

/**
 * Model farklı/eksik metni analiz ettiyse sonucu UI'a yazma.
 */
export function validateLlmResponse(
  payload: SellerPayload,
  result: any
): void {
  const analyzedContent = normalizeCell(result?.ANALIZ_EDILEN_CONTENT);
  const analyzedAnswer = normalizeCell(result?.ANALIZ_EDILEN_ANSWER);

  if (Number(result?.record_index) !== payload.record_index) {
    throw new Error("LLM record_index eşleşmiyor.");
  }

  if (Number(result?.source_row) !== payload.source_row) {
    throw new Error("LLM source_row eşleşmiyor.");
  }

  if (analyzedContent !== payload.CONTENT) {
    throw new Error(
      "CONTENT eksik veya farklı analiz edildi. Sonuç UI'a kaydedilmedi."
    );
  }

  if (analyzedAnswer !== payload.ANSWER) {
    throw new Error(
      "ANSWER eksik veya farklı analiz edildi. Sonuç UI'a kaydedilmedi."
    );
  }
}

/**
 * Gerçek dosyadaki sorunlu kayıt için regresyon testi.
 * Bu kontrol başarısızsa problem promptta değil Excel parserındadır.
 */
export function runCriticalRegressionChecks(
  payloads: SellerPayload[]
): void {
  // Örnek dosyadaki bilinen kayıt varsa, hücre içi satır sonu ve 0
  // değerinin korunduğunu doğrula. Kayıt yoksa (gerçek üretim dosyaları)
  // sessizce geç; dosyayı bloklama.
  const criticalRow = payloads.find(
    (item) =>
      item.SELLER_ID === "2925811" &&
      item.CONTENT.startsWith(
        "Bana bununla ilgili acil dönüş yaparsanız sevinirim"
      )
  );

  if (!criticalRow) return;

  const requiredContinuation = "iade ve şikayet talepte bulunacagim";

  if (!criticalRow.CONTENT.includes(requiredContinuation)) {
    throw new Error(
      "CONTENT hücre içi satır sonunda kesiliyor. " +
      "sheet_to_csv(), split('\\n'), value.split('\\n')[0] veya tek satırlık regex kullanımını kaldırın."
    );
  }

  if (criticalRow.ANSWER !== "0") {
    throw new Error(
      "ANSWER içindeki 0 değeri kayboluyor. value || '' yerine value ?? '' kullanın."
    );
  }
}
