export const PURCHASE_ORDER_HEADERS = [
  "PO NO.",
  "DATE",
  "DATE RECEIVED",
  "PR NO.",
  "DATE PR",
  "Amount",
  "SUPPLIER",
  "ADDRESS",
  "TIN"
];

const fieldHeaders = {
  poNo: ["PONO", "PURCHASEORDERNO", "PURCHASEORDERNUMBER"],
  date: ["DATE", "PODATE"],
  dateReceived: ["DATERECEIVED", "DATERECIEVED", "RECEIVEDDATE"],
  prNo: ["PRNO", "PRNUMBER"],
  datePr: ["DATEPR", "PRDATE"],
  amount: ["AMOUNT"],
  supplier: ["SUPPLIER", "SUPPLIERNAME"],
  address: ["ADDRESS"],
  tin: ["TIN"]
};

const fields = Object.keys(fieldHeaders);

function normalizedHeader(value) {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function normalizePurchaseOrderDate(value) {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  const text = String(value ?? "").trim();
  if (!text) return "";
  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  const usMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (usMatch) return `${usMatch[3]}-${usMatch[1].padStart(2, "0")}-${usMatch[2].padStart(2, "0")}`;
  const serial = Number(text);
  if (Number.isFinite(serial) && serial >= 20000 && serial <= 100000) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000).toISOString().slice(0, 10);
  }
  return text;
}

export function normalizePurchaseOrderAmount(value) {
  const text = String(value ?? "").trim().replace(/,/g, "");
  if (!text) return "";
  const amount = Number(text);
  return Number.isFinite(amount) ? String(amount) : text;
}

export function parsePurchaseOrderSheetRows(rows) {
  if (!Array.isArray(rows)) throw new Error("The worksheet contains no readable rows.");
  const headerRowIndex = rows.findIndex((row) => {
    if (!Array.isArray(row)) return false;
    const headerValues = row.map(normalizedHeader);
    return fieldHeaders.poNo.some((alias) => headerValues.includes(alias))
      && fieldHeaders.supplier.some((alias) => headerValues.includes(alias));
  });
  if (headerRowIndex < 0) throw new Error("Could not find the PO NO. and SUPPLIER headers in this sheet.");

  const headers = rows[headerRowIndex].map(normalizedHeader);
  const columns = Object.fromEntries(fields.map((field) => [
    field,
    headers.findIndex((header) => fieldHeaders[field].includes(header))
  ]));
  const missingHeaders = fields.filter((field) => columns[field] < 0);
  if (missingHeaders.length) {
    const labels = missingHeaders.map((field) => PURCHASE_ORDER_HEADERS[fields.indexOf(field)]);
    throw new Error(`Missing columns: ${labels.join(", ")}.`);
  }

  return rows.slice(headerRowIndex + 1)
    .filter((row) => Array.isArray(row) && row.some((cell) => String(cell ?? "").trim()))
    .map((row) => {
      const read = (field) => row[columns[field]] ?? "";
      return {
        poNo: String(read("poNo")).trim(),
        date: normalizePurchaseOrderDate(read("date")),
        dateReceived: normalizePurchaseOrderDate(read("dateReceived")),
        prNo: String(read("prNo")).trim(),
        datePr: normalizePurchaseOrderDate(read("datePr")),
        amount: normalizePurchaseOrderAmount(read("amount")),
        supplier: String(read("supplier")).trim(),
        address: String(read("address")).trim(),
        tin: String(read("tin")).trim()
      };
    });
}

export function validatePurchaseOrder(record) {
  if (!String(record.amount ?? "").trim()) return "";
  const amount = Number(String(record.amount).replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount < 0) return "Amount must be a valid non-negative number.";
  return "";
}

export function sortPurchaseOrdersBySeries(records) {
  const getSeries = (record) => {
    const match = String(record.poNo ?? "").match(/(\d+)\s*$/);
    return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
  };
  return [...records].sort((left, right) => {
    const seriesDifference = getSeries(left) - getSeries(right);
    if (seriesDifference) return seriesDifference;
    const poNumberDifference = String(left.poNo ?? "").localeCompare(String(right.poNo ?? ""), undefined, { numeric: true, sensitivity: "base" });
    return poNumberDifference || String(left.id ?? "").localeCompare(String(right.id ?? ""));
  });
}

export function matchesPurchaseOrderNumberSearch(record, search) {
  const normalize = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const normalizedPoNumber = normalize(record.poNo);
  const searchTerms = String(search ?? "").toLowerCase().match(/[a-z0-9]+/g) || [];
  return Boolean(searchTerms.length) && searchTerms.every((term) => normalizedPoNumber.includes(normalize(term)));
}

export function makeSupplierDatabaseKey(supplier) {
  return encodeURIComponent(String(supplier ?? "").trim().replace(/\s+/g, " ").toLowerCase()).replace(/\./g, "%2E");
}

export function formatPurchaseOrderAmount(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const amount = Number(text.replace(/,/g, ""));
  return Number.isFinite(amount) ? amount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(value ?? "");
}

function hasPurchaseOrderHeaders(rows) {
  return rows.some((row) => {
    if (!Array.isArray(row)) return false;
    const headerValues = row.map(normalizedHeader);
    return fieldHeaders.poNo.some((alias) => headerValues.includes(alias))
      && fieldHeaders.supplier.some((alias) => headerValues.includes(alias));
  });
}

export function selectPurchaseOrderSheetRows(workbook) {
  if (!Array.isArray(workbook)) throw new Error("The spreadsheet does not contain readable worksheets.");
  if (!workbook.length || Array.isArray(workbook[0])) return workbook;

  const worksheets = workbook.map((sheet) => sheet?.data).filter(Array.isArray);
  if (!worksheets.length) throw new Error("The spreadsheet does not contain readable worksheets.");
  return worksheets.find(hasPurchaseOrderHeaders) || worksheets[0];
}

function purchaseOrderValues(record) {
  return [
    record.poNo,
    record.date,
    record.dateReceived,
    record.prNo,
    record.datePr,
    record.amount,
    record.supplier,
    record.address,
    record.tin
  ];
}

export function buildPurchaseOrderSpreadsheetData(records) {
  const headerRow = PURCHASE_ORDER_HEADERS.map((value) => ({
    type: String,
    value,
    fontWeight: "bold"
  }));
  const dataRows = records.map((record) => purchaseOrderValues(record).map((value, index) => {
    if (index === 5 && String(value ?? "").trim()) {
      const amount = Number(String(value).replace(/,/g, ""));
      if (Number.isFinite(amount)) return { type: Number, value: amount, format: "#,##0.00" };
    }
    return { type: String, value: String(value ?? "") };
  }));
  return [headerRow, ...dataRows];
}

export function getPurchaseOrderColumnWidths(records) {
  return PURCHASE_ORDER_HEADERS.map((header, index) => {
    const longestValue = records.reduce((longest, record) => {
      const value = purchaseOrderValues(record)[index];
      return Math.max(longest, String(value ?? "").length);
    }, header.length);
    return { width: Math.min(60, Math.max(12, longestValue + 2)) };
  });
}
