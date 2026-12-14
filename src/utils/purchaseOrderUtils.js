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
  const headerRowIndex = rows.findIndex((row) => {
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
    .filter((row) => row.some((cell) => String(cell ?? "").trim()))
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
  const required = [
    ["poNo", "PO NO."],
    ["date", "DATE"],
    ["dateReceived", "DATE RECEIVED"],
    ["prNo", "PR NO."],
    ["datePr", "DATE PR"],
    ["amount", "Amount"],
    ["supplier", "SUPPLIER"]
  ];
  const missing = required.filter(([field]) => !String(record[field] ?? "").trim()).map(([, label]) => label);
  if (missing.length) return `Required: ${missing.join(", ")}.`;
  const amount = Number(String(record.amount).replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount < 0) return "Amount must be a valid non-negative number.";
  return "";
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

function csvCell(value) {
  const text = String(value ?? "");
  const safeText = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export function exportPurchaseOrdersCsv(records) {
  const rows = [
    PURCHASE_ORDER_HEADERS,
    ...records.map((record) => [
      record.poNo,
      record.date,
      record.dateReceived,
      record.prNo,
      record.datePr,
      formatPurchaseOrderAmount(record.amount),
      record.supplier,
      record.address,
      record.tin
    ])
  ];
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}
