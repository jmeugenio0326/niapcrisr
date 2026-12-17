export const RPCPPE_FUNDS = [
  { key: "501-cob", label: "501 COB" },
  { key: "501-lfps", label: "501 LFPS" },
  { key: "158-carp", label: "158 CARP" },
  { key: "501-carp", label: "501 CARP" }
];

export const RPCPPE_PROCESS_KEY = "process";

export const RPCPPE_ACCOUNTS = [
  { accountCode: "201", newAccountCode: "1-06-01-010", description: "Land" },
  { accountCode: "202", newAccountCode: "1-06-02-010", description: "Land Improvement" },
  { accountCode: "211", newAccountCode: "1-06-04-010", description: "Buildings" },
  { accountCode: "221", newAccountCode: "1-06-05-020", description: "Office Equipment" },
  { accountCode: "222", newAccountCode: "1-06-07-010", description: "Furniture and Fixture" },
  { accountCode: "240", newAccountCode: "1-06-05-990", description: "Other Machinery and Equipment" },
  { accountCode: "223", newAccountCode: "1-06-05-030", description: "Information and Communication Technology Equipment" },
  { accountCode: "229", newAccountCode: "1-06-05-070", description: "Communication Equipment" },
  { accountCode: "230", newAccountCode: "1-06-05-080", description: "Construction and Heavy Equipment" },
  { accountCode: "231", newAccountCode: "1-06-05-090", description: "Firefighting Equipment" },
  { accountCode: "233", newAccountCode: "1-06-05-110", description: "Medical and Dental Equipment" },
  { accountCode: "234", newAccountCode: "1-06-05-100", description: "Military and Police Equipment" },
  { accountCode: "235", newAccountCode: "1-06-05-130", description: "Sports Equipment" },
  { accountCode: "236", newAccountCode: "1-06-05-140", description: "Technical and Scientific Equipment" },
  { accountCode: "241", newAccountCode: "1-06-06-010", description: "Motor Vehicles" },
  { accountCode: "250", newAccountCode: "1-06-98-990", description: "Other Property, Plant and Equipment" },
  { accountCode: "254", newAccountCode: "1-06-03-040", description: "Water Supply System (Irrig., Canals & Lat)" },
  { accountCode: "270", newAccountCode: "1-06-99-020", description: "Construction in Progress - Infrastructure Assets" },
  { accountCode: "", newAccountCode: "1-06-99-030", description: "Construction in Progress - Buildings" },
  { accountCode: "", newAccountCode: "1-04-02-090", description: "Property Held for Distribution" },
  { accountCode: "290", newAccountCode: "1-99-99-991", description: "Other Assets" }
];

export const RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND = {
  "501-cob": [
    "1-06-01-010",
    "1-06-04-010",
    "1-06-05-020",
    "1-06-07-010",
    "1-06-05-990",
    "1-06-05-030",
    "1-06-05-080",
    "1-06-05-130",
    "1-06-05-140",
    "1-06-06-010",
    "1-06-99-020",
    "1-06-03-040"
  ],
  "501-lfps": [
    "1-06-05-020",
    "1-06-07-010",
    "1-06-05-990",
    "1-06-05-030",
    "1-06-05-070",
    "1-06-05-080",
    "1-06-05-140",
    "1-06-06-010",
    "1-06-99-020",
    "1-06-03-040"
  ],
  "158-carp": ["1-06-03-040"],
  "501-carp": ["1-06-05-020", "1-06-05-030", "1-06-03-040"]
};

const RPCPPE_CATEGORY_LABELS_BY_FUND = {
  "501-cob": {
    "1-06-99-020": "Construction in Progress",
    "1-06-03-040": "Water Supply System"
  },
  "501-lfps": {
    "1-06-99-020": "Construction in Progress",
    "1-06-03-040": "Water Supply System"
  },
  "158-carp": {
    "1-06-03-040": "Water Supply System"
  },
  "501-carp": {
    "1-06-03-040": "Water Supply System"
  }
};

export const RPCPPE_CATEGORIES_STORAGE_KEY = "rpcppe-fund-category-choices";

export const RPCPPE_ARTICLES = [
  "Land",
  "Land Improvements",
  "Buildings & Structures",
  "Office Equipment",
  "Furniture and Fixtures",
  "Other Machinery and Equipment",
  "Information and Communication Technology Equipment",
  "Communication Equipment",
  "Construction & Heavy Equipment",
  "Firefighting Equipment",
  "Medical and Dental Equipment",
  "Military and Police Equipment",
  "Sports Equipment",
  "Technical and Scientific Equipment",
  "Motor Vehicles",
  "Other Property, Plant and Equipment",
  "Water Supply System",
  "Construction in Progress",
  "Property Held for Distribution",
  "Other"
];

export const RPCPPE_UNIT_MEASURES = ["Unit", "Set", "Lot", "Piece", "Meter", "Kilometer", "Other"];

function addOrReplaceXmlAttribute(tagMarkup, name, value) {
  const attributePattern = new RegExp(`\\b${name}="[^"]*"`);
  const attribute = `${name}="${value}"`;
  if (attributePattern.test(tagMarkup)) return tagMarkup.replace(attributePattern, attribute);
  const closeMarkup = tagMarkup.endsWith("/>") ? "/>" : ">";
  return `${tagMarkup.slice(0, -closeMarkup.length)} ${attribute}${closeMarkup}`;
}

function ensurePageSetupProperties(xml) {
  const sheetPropertiesMatch = xml.match(/<sheetPr\b[^>]*>[\s\S]*?<\/sheetPr>/);
  if (sheetPropertiesMatch) {
    const sheetProperties = sheetPropertiesMatch[0];
    const pageSetupProperties = '<pageSetUpPr fitToPage="1"/>';
    const updatedProperties = /<pageSetUpPr\b[^>]*\/>/.test(sheetProperties)
      ? sheetProperties.replace(/<pageSetUpPr\b[^>]*\/>/, pageSetupProperties)
      : sheetProperties.replace(/<\/sheetPr>/, `${pageSetupProperties}</sheetPr>`);
    return xml.replace(sheetProperties, updatedProperties);
  }

  const selfClosingProperties = xml.match(/<sheetPr\b[^>]*\/>/);
  if (selfClosingProperties) {
    const sheetProperties = selfClosingProperties[0].replace(/\/>$/, ">");
    return xml.replace(selfClosingProperties[0], `${sheetProperties}<pageSetUpPr fitToPage="1"/></sheetPr>`);
  }

  return xml.replace(/(<worksheet\b[^>]*>)/, '$1<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
}

function ensurePageBreakPreviewView(xml) {
  const sheetViewMarkup = '<sheetView view="pageBreakPreview" workbookViewId="0"/>';
  const selfClosingViews = xml.match(/<sheetViews\b[^>]*\/>/);
  if (selfClosingViews) {
    const sheetViews = selfClosingViews[0].replace(/\/>$/, ">");
    return xml.replace(selfClosingViews[0], `${sheetViews}${sheetViewMarkup}</sheetViews>`);
  }

  const viewsOpening = xml.match(/<sheetViews\b[^>]*>/);
  if (viewsOpening) {
    const sheetViewOpening = xml.match(/<sheetView\b[^>]*>/);
    if (sheetViewOpening) {
      return xml.replace(
        sheetViewOpening[0],
        addOrReplaceXmlAttribute(sheetViewOpening[0], "view", "pageBreakPreview")
      );
    }
    return xml.replace(viewsOpening[0], `${viewsOpening[0]}${sheetViewMarkup}`);
  }

  const dimension = xml.match(/<dimension\b[^>]*\/>/);
  const sheetViews = `<sheetViews>${sheetViewMarkup}</sheetViews>`;
  if (dimension) return xml.replace(dimension[0], `${dimension[0]}${sheetViews}`);

  const nextElement = xml.match(/<(?:sheetFormatPr|cols|sheetData)\b/);
  if (nextElement && nextElement.index !== undefined) {
    return `${xml.slice(0, nextElement.index)}${sheetViews}${xml.slice(nextElement.index)}`;
  }

  return xml.replace(/(<worksheet\b[^>]*>)/, `$1${sheetViews}`);
}

function insertManualRowBreaks(xml, rowBreaks = []) {
  const rowBreakIds = [...new Set(rowBreaks.filter((row) => Number.isInteger(row) && row > 0))]
    .sort((left, right) => left - right);
  if (!rowBreakIds.length) return xml;
  const breaks = rowBreakIds.map((row) => `<brk id="${row}" max="16383" man="1"/>`).join("");
  const markup = `<rowBreaks count="${rowBreakIds.length}" manualBreakCount="${rowBreakIds.length}">${breaks}</rowBreaks>`;
  const existingBreaks = xml.match(/<rowBreaks\b[^>]*>[\s\S]*?<\/rowBreaks>/);
  if (existingBreaks) return xml.replace(existingBreaks[0], markup);
  const drawingIndex = xml.search(/<drawing\b/);
  if (drawingIndex >= 0) return `${xml.slice(0, drawingIndex)}${markup}${xml.slice(drawingIndex)}`;
  return xml.replace("</worksheet>", `${markup}</worksheet>`);
}

export const RPCPPE_PAGE_BREAK_PREVIEW_FEATURE = {
  files: {
    transform: {
      "xl/worksheets/sheet{id}.xml": {
        transform(xml, sheetOptions = {}) {
          return insertManualRowBreaks(
            ensurePageBreakPreviewView(ensurePageSetupProperties(xml)),
            sheetOptions.rpcppePageBreaks
          );
        },
        transformElementAttributes(tagName, attributes) {
          if (tagName === "sheetView") {
            return { ...attributes, view: "pageBreakPreview" };
          }
          if (tagName === "pageSetup") {
            return { ...attributes, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 };
          }
          if (tagName === "pageMargins") {
            return { ...attributes, left: 0.39, right: 0.39, top: 0.39, bottom: 0.39, header: 0.2, footer: 0.2 };
          }
          return attributes;
        }
      }
    }
  }
};

export function matchesRpcppeRecord(record, search, field = "all") {
  const query = String(search ?? "").trim().toLowerCase();
  if (!query) return true;
  const fields = field === "all"
    ? ["article", "accountCode", "newAccountCode", "accountDescription", "description", "propertyNumber", "unitOfMeasure", "remarks"]
    : [field];
  return fields.some((key) => String(record[key] ?? "").toLowerCase().includes(query));
}

const summaryFundKeys = RPCPPE_FUNDS.map((fund) => fund.key);

function normalizeAccountDescription(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/s$/, "");
}

function normalizeRpcppeCategory(value) {
  if (!value || typeof value !== "object") return null;
  const description = String(value.description ?? "").trim();
  if (!description) return null;
  const code = String(value.newAccountCode ?? "").trim();
  const account = RPCPPE_ACCOUNTS.find((item) =>
    (code && item.newAccountCode === code)
    || normalizeAccountDescription(item.description) === normalizeAccountDescription(description)
  );
  return {
    accountCode: account?.accountCode || String(value.accountCode ?? "").trim(),
    newAccountCode: account?.newAccountCode || code,
    description: description || account?.description || "",
    custom: Boolean(value.custom)
  };
}

export function restoreRpcppeCustomCategories(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(RPCPPE_CATEGORIES_STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(RPCPPE_FUNDS.map(({ key }) => [
      key,
      (Array.isArray(saved[key]) ? saved[key] : [])
        .map((category) => normalizeRpcppeCategory({ ...category, custom: true }))
        .filter(Boolean)
    ]));
  } catch {
    return {};
  }
}

export function getRpcppeCategoriesForFund(fundKey, customCategoriesByFund = {}, records = []) {
  const choices = [];
  const seen = new Set();
  const addChoice = (category) => {
    const normalized = normalizeRpcppeCategory(category);
    if (!normalized) return;
    const key = normalized.newAccountCode || normalizeAccountDescription(normalized.description);
    if (seen.has(key)) return;
    seen.add(key);
    choices.push(normalized);
  };
  (RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND[fundKey] || []).forEach((code) => {
    const account = RPCPPE_ACCOUNTS.find((item) => item.newAccountCode === code);
    if (account) addChoice({
      ...account,
      description: RPCPPE_CATEGORY_LABELS_BY_FUND[fundKey]?.[code] || account.description
    });
  });
  (Array.isArray(customCategoriesByFund[fundKey]) ? customCategoriesByFund[fundKey] : [])
    .forEach((category) => addChoice({ ...category, custom: true }));

  records.forEach((record) => {
    const description = String(record.accountDescription ?? "").trim();
    if (!description || !record.printCategoryCustom) return;
    addChoice({
      accountCode: record.accountCode,
      newAccountCode: record.newAccountCode,
      description,
      custom: true
    });
  });
  return choices;
}

export function groupRpcppeRecordsByAccount(records, includeEmptyCategories = false, categoryChoices = RPCPPE_ACCOUNTS) {
  const groups = new Map();
  if (includeEmptyCategories) {
    categoryChoices.forEach((category) => {
      const key = category.newAccountCode || normalizeAccountDescription(category.description);
      groups.set(key, {
        code: category.newAccountCode,
        description: category.description,
        records: []
      });
    });
  }

  for (const record of records) {
    const code = String(record.newAccountCode ?? "").trim();
    const description = String(record.accountDescription ?? record.description ?? "").trim();
    const account = categoryChoices.find((item) =>
      (code && item.newAccountCode === code)
      || normalizeAccountDescription(item.description) === normalizeAccountDescription(description)
    );
    if (!account) continue;
    const key = account.newAccountCode || normalizeAccountDescription(account.description);
    if (!groups.has(key)) {
      groups.set(key, {
        code: account.newAccountCode,
        description: account.description,
        records: []
      });
    }
    groups.get(key).records.push(record);
  }

  const order = new Map(categoryChoices.map((category, index) => [
    category.newAccountCode || normalizeAccountDescription(category.description),
    index
  ]));
  return [...groups.entries()]
    .sort(([leftKey], [rightKey]) => order.get(leftKey) - order.get(rightKey))
    .map(([, group]) => group);
}

function numberCell(value, format = "#,##0.00", style = {}) {
  const parsedValue = Number(value);
  return { type: Number, value: Number.isFinite(parsedValue) ? parsedValue : 0, ...style, format };
}

function stringCell(value, style = {}) {
  return { type: String, value: String(value ?? ""), ...style };
}

function headingRow(value, columnSpan, style = {}) {
  return [
    stringCell(value, { fontWeight: "bold", align: "center", columnSpan, ...style }),
    ...Array(columnSpan - 1).fill(null)
  ];
}

function headerCells(values) {
  return values.map((value) => stringCell(value, {
    fontWeight: "bold",
    align: "center",
    wrap: true,
    backgroundColor: "#DCE8F5"
  }));
}

const RPCPPE_PRINT_FONT = "Times New Roman";
const RPCPPE_CURRENCY_FORMAT = "#,##0.00;-#,##0.00;-";
const RPCPPE_QUANTITY_FORMAT = "#,##0.##;-#,##0.##;0";
const RPCPPE_TABLE_BORDER = { borderColor: "#000000", borderStyle: "thin" };

function reportTextCell(value, style = {}) {
  return stringCell(value, {
    fontFamily: RPCPPE_PRINT_FONT,
    fontSize: 8,
    wrap: true,
    alignVertical: "center",
    ...style
  });
}

function reportTableCell(value, style = {}) {
  return reportTextCell(value, { ...RPCPPE_TABLE_BORDER, ...style });
}

function reportNumberCell(value, format = RPCPPE_CURRENCY_FORMAT, style = {}) {
  return numberCell(value, format, {
    fontFamily: RPCPPE_PRINT_FONT,
    fontSize: 8,
    wrap: true,
    alignVertical: "center",
    ...RPCPPE_TABLE_BORDER,
    ...style
  });
}

function reportHeaderCell(value, style = {}) {
  return reportTableCell(value, {
    fontWeight: "bold",
    align: "center",
    backgroundColor: "#DCE8F5",
    ...style
  });
}

function signatureRow(signatories, columnSpans, field, style = {}) {
  const cells = [];
  columnSpans.forEach((columnSpan, index) => {
    const signatory = signatories[index];
    cells.push(signatory ? reportTextCell(signatory[field], { columnSpan, ...style }) : null);
    cells.push(...Array(columnSpan - 1).fill(null));
  });
  return cells;
}

function reportFooterRow(columnCount) {
  return [reportTextCell("COA-EXT-Appendix73Rev00", {
    columnSpan: columnCount,
    fontSize: 8,
    height: 14,
    align: "left"
  }), ...Array(columnCount - 1).fill(null)];
}

export function getRpcppePeriodLabel(reportDate) {
  const date = new Date(`${reportDate}T00:00:00`);
  const validDate = Number.isFinite(date.getTime()) ? date : new Date();
  const month = validDate.toLocaleString("en-US", { month: "short" }).toLowerCase();
  return `Summary as of ${month}. ${validDate.getFullYear()}`;
}

export function formatRpcppeReportDate(reportDate) {
  const date = new Date(`${reportDate}T00:00:00`);
  const validDate = Number.isFinite(date.getTime()) ? date : new Date();
  return `${validDate.toLocaleString("en-US", { month: "long" })}, ${validDate.getFullYear()}`;
}

export function validateRpcppeRecord(record, sectionKey) {
  const requiredFields = sectionKey === RPCPPE_PROCESS_KEY
    ? ["article", "description", "propertyNumber", "unitOfMeasure"]
    : ["article", "accountDescription", "description", "propertyNumber", "unitOfMeasure"];
  if (requiredFields.some((field) => !String(record[field] ?? "").trim())) {
    return "Complete all required fields before saving.";
  }

  const unitValue = Number(String(record.unitValue ?? "").replace(/,/g, ""));
  if (!String(record.unitValue ?? "").trim() || !Number.isFinite(unitValue) || unitValue < 0) {
    return "Enter a valid non-negative unit value.";
  }

  for (const field of ["propertyCardQuantity", "physicalCountQuantity"]) {
    const value = String(record[field] ?? "").trim();
    if (value && (!Number.isFinite(Number(value)) || Number(value) < 0)) {
      return "Quantities must be valid non-negative numbers.";
    }
  }
  return "";
}

export function normalizeRpcppeRecord(record, sectionKey) {
  const unitValue = Number(String(record.unitValue ?? "").replace(/,/g, ""));
  const normalized = {
    article: String(record.article ?? "").trim(),
    description: String(record.description ?? "").trim(),
    propertyNumber: String(record.propertyNumber ?? "").trim(),
    unitOfMeasure: String(record.unitOfMeasure ?? "").trim(),
    unitValue,
    remarks: String(record.remarks ?? "").trim()
  };

  if (sectionKey === RPCPPE_PROCESS_KEY) return normalized;

  const propertyCardQuantity = String(record.propertyCardQuantity ?? "").trim();
  const physicalCountQuantity = String(record.physicalCountQuantity ?? "").trim();
  const hasBothQuantities = propertyCardQuantity !== "" && physicalCountQuantity !== "";
  const shortageOverageQuantity = hasBothQuantities
    ? Number(propertyCardQuantity) - Number(physicalCountQuantity)
    : "";
  return {
    ...normalized,
    accountCode: String(record.accountCode ?? "").trim(),
    newAccountCode: String(record.newAccountCode ?? "").trim(),
    accountDescription: String(record.accountDescription ?? "").trim(),
    printCategoryCustom: Boolean(record.printCategoryCustom),
    propertyCardQuantity: propertyCardQuantity ? Number(propertyCardQuantity) : "",
    physicalCountQuantity: physicalCountQuantity ? Number(physicalCountQuantity) : "",
    shortageOverageQuantity,
    shortageOverageValue: hasBothQuantities ? shortageOverageQuantity * unitValue : ""
  };
}

export function buildRpcppeSummaryRows(recordsBySection) {
  const rowsByCode = new Map();
  RPCPPE_ACCOUNTS.forEach((account) => {
    rowsByCode.set(account.newAccountCode.toLowerCase(), {
      ...account,
      ...Object.fromEntries(summaryFundKeys.map((key) => [key, 0])),
      grandTotal: 0
    });
  });

  for (const fund of RPCPPE_FUNDS) {
    for (const record of recordsBySection[fund.key] || []) {
      const newAccountCode = String(record.newAccountCode ?? "").trim();
      const accountCode = String(record.accountCode ?? "").trim();
      const description = String(record.accountDescription ?? "").trim() || String(record.description ?? "").trim();
      const matchedAccount = RPCPPE_ACCOUNTS.find((account) =>
        account.newAccountCode === newAccountCode
        || normalizeAccountDescription(account.description) === normalizeAccountDescription(description)
      );
      const rowKey = (matchedAccount?.newAccountCode || newAccountCode || `custom-${accountCode}-${description}`).toLowerCase();
      if (!rowsByCode.has(rowKey)) {
        rowsByCode.set(rowKey, {
          accountCode,
          newAccountCode,
          description,
          ...Object.fromEntries(summaryFundKeys.map((key) => [key, 0])),
          grandTotal: 0
        });
      }

      const row = rowsByCode.get(rowKey);
      if (!row.accountCode && accountCode) row.accountCode = accountCode;
      if (!row.description && description) row.description = description;
      const unitValue = Number(record.unitValue);
      if (Number.isFinite(unitValue)) row[fund.key] += unitValue;
    }
  }

  const rows = [...rowsByCode.values()].map((row) => ({
    ...row,
    grandTotal: summaryFundKeys.reduce((total, key) => total + row[key], 0)
  }));
  const total = {
    accountCode: "",
    newAccountCode: "",
    description: "TOTAL",
    ...Object.fromEntries(summaryFundKeys.map((key) => [key, 0])),
    grandTotal: 0
  };
  rows.forEach((row) => {
    summaryFundKeys.forEach((key) => { total[key] += row[key]; });
  });
  total.grandTotal = summaryFundKeys.reduce((sum, key) => sum + total[key], 0);
  return { rows, total };
}

function buildSummarySheet(reportDate, summary, signatories = []) {
  const columnCount = 8;
  const sourceLabels = {
    "501-cob": "501 COB",
    "501-lfps": "501-PROJECT",
    "158-carp": "CARP 158",
    "501-carp": "CARP 501"
  };
  const headerStyle = { height: 34 };
  const headerRows = [
    [
      reportHeaderCell("ACCOUNT CODE", { rowSpan: 2, ...headerStyle }),
      reportHeaderCell("NEW ACCOUNT CODE", { rowSpan: 2, ...headerStyle }),
      reportHeaderCell("DESCRIPTION", { rowSpan: 2, ...headerStyle }),
      ...RPCPPE_FUNDS.map((fund) => reportHeaderCell(sourceLabels[fund.key] || fund.label, headerStyle)),
      reportHeaderCell("GRAND TOTAL", { rowSpan: 2, ...headerStyle })
    ],
    [null, null, null, ...RPCPPE_FUNDS.map(() => reportHeaderCell("", { height: 14 })), null]
  ];
  const rows = summary.rows.map((row) => [
    reportTableCell(row.accountCode, { align: "center", height: 18 }),
    reportTableCell(row.newAccountCode, { align: "center", height: 18 }),
    reportTableCell(row.description, { align: "left", height: 18 }),
    ...RPCPPE_FUNDS.map((fund) => reportNumberCell(row[fund.key], RPCPPE_CURRENCY_FORMAT, { align: "right", height: 18 })),
    reportNumberCell(row.grandTotal, RPCPPE_CURRENCY_FORMAT, { align: "right", height: 18 })
  ]);
  const totalRow = [
    reportTableCell("", { height: 18 }),
    reportTableCell("TOTAL", { fontWeight: "bold", align: "center", height: 18 }),
    reportTableCell("", { height: 18 }),
    ...RPCPPE_FUNDS.map((fund) => reportNumberCell(summary.total[fund.key], RPCPPE_CURRENCY_FORMAT, { fontWeight: "bold", align: "right", height: 18 })),
    reportNumberCell(summary.total.grandTotal, RPCPPE_CURRENCY_FORMAT, { fontWeight: "bold", align: "right", height: 18 })
  ];
  const signatureRows = signatories.length ? [
    signatureRow(signatories, [3, 2, 3], "label", { align: "left", height: 18 }),
    Array.from({ length: columnCount }, () => reportTextCell("", { height: 20 })),
    signatureRow(signatories, [3, 2, 3], "name", {
      fontWeight: "bold",
      textDecoration: { underline: true },
      align: "center",
      height: 18
    }),
    signatureRow(signatories, [3, 2, 3], "title", { align: "center", height: 16 })
  ] : [];
  return [
    headingRow(`SUMMARY OF ANNUAL INVENTORY RPCPPE CY ${new Date(`${reportDate}T00:00:00`).getFullYear()}`, columnCount, {
      fontFamily: RPCPPE_PRINT_FONT,
      fontSize: 10,
      height: 20
    }),
    headingRow(`as of ${formatRpcppeReportDate(reportDate)}`, columnCount, {
      fontFamily: RPCPPE_PRINT_FONT,
      fontSize: 10,
      height: 18
    }),
    ...headerRows,
    ...rows,
    totalRow,
    ...signatureRows,
    reportFooterRow(columnCount)
  ];
}

function buildProcessSheet(reportDate, records) {
  const headers = ["Article", "Description", "Property Number", "Unit of Measure", "Unit Value", "Remarks"];
  const rows = records.map((record) => [
    stringCell(record.article),
    stringCell(record.description),
    stringCell(record.propertyNumber),
    stringCell(record.unitOfMeasure),
    numberCell(record.unitValue),
    stringCell(record.remarks)
  ]);
  return [
    headingRow("RPCPPE PROCESS NOTES", headers.length),
    headingRow(`As at ${formatRpcppeReportDate(reportDate)}`, headers.length),
    headerCells(headers),
    ...rows
  ];
}

function paginateRpcppeRecords(records, pageSize) {
  const pages = [];
  for (let index = 0; index < records.length; index += pageSize) {
    pages.push(records.slice(index, index + pageSize));
  }
  return pages.length ? pages : [[]];
}

function buildFundReportPage(reportDate, fund, group, records, accountable, signatories, {
  firstPage,
  finalGroup,
  finalPage
}) {
  const columnCount = 10;
  const rows = [];
  if (firstPage || fund.key !== "501-lfps") {
    const appendixRow = Array(columnCount).fill(null);
    appendixRow[columnCount - 1] = reportTextCell("Appendix 73", {
      align: "right",
      fontStyle: "italic",
      height: 12
    });
    rows.push(
      appendixRow,
      headingRow("REPORT ON THE PHYSICAL COUNT OF PROPERTY, PLANT AND EQUIPMENT", columnCount, {
        fontFamily: RPCPPE_PRINT_FONT,
        fontSize: 10,
        height: 18
      }),
      headingRow(group.code ? `${group.description} (${group.code})` : group.description, columnCount, {
        fontFamily: RPCPPE_PRINT_FONT,
        fontSize: 10,
        height: 18
      }),
      headingRow(`As at ${formatRpcppeReportDate(reportDate)}`, columnCount, {
        fontFamily: RPCPPE_PRINT_FONT,
        fontSize: 10,
        height: 18
      })
    );
  }

  if (firstPage) {
    rows.push([
      reportTextCell("Fund Cluster:", { fontWeight: "bold", height: 18 }),
      reportTextCell(fund.label, {
        fontWeight: "bold",
        align: "center",
        bottomBorderColor: "#000000",
        bottomBorderStyle: "thin",
        height: 18
      }),
      ...Array(columnCount - 2).fill(null)
    ]);
    const accountabilityLine = `For which ${accountable.name}, ${accountable.title}, NIA NVIMO is accountable, having assumed such accountability on ${accountable.date}`;
    rows.push([
      reportTextCell(accountabilityLine, { columnSpan: columnCount, align: "left", height: 20 }),
      ...Array(columnCount - 1).fill(null)
    ]);
  }

  if (firstPage) {
    rows.push(
      [
        reportHeaderCell("Article", { rowSpan: 2, height: 36 }),
        reportHeaderCell("Description", { rowSpan: 2, height: 36 }),
        reportHeaderCell("Property Number", { rowSpan: 2, height: 36 }),
        reportHeaderCell("Unit of Measure", { rowSpan: 2, height: 36 }),
        reportHeaderCell("Unit Value", { rowSpan: 2, height: 36 }),
        reportHeaderCell("Quantity per Property Card", { height: 36 }),
        reportHeaderCell("Quantity per Physical Count", { height: 36 }),
        reportHeaderCell("Shortage/Overage", { columnSpan: 2, height: 36 }),
        null,
        reportHeaderCell("Remarks", { rowSpan: 2, height: 36 })
      ],
      [
        null,
        null,
        null,
        null,
        null,
        reportHeaderCell("(Quantity)", { height: 18 }),
        reportHeaderCell("(Quantity)", { height: 18 }),
        reportHeaderCell("Quantity", { height: 18 }),
        reportHeaderCell("Value", { height: 18 }),
        null
      ]
    );
  }

  rows.push(...records.map((record) => [
    reportTableCell(record.article, { height: 20 }),
    reportTableCell(record.description, { height: 20 }),
    reportTableCell(record.propertyNumber, { align: "center", fontStyle: "italic", height: 20 }),
    reportTableCell(record.unitOfMeasure, { align: "center", height: 20 }),
    reportNumberCell(record.unitValue, RPCPPE_CURRENCY_FORMAT, { align: "right", height: 20 }),
    record.propertyCardQuantity === "" || record.propertyCardQuantity == null
      ? reportTableCell("", { align: "center", height: 20 })
      : reportNumberCell(record.propertyCardQuantity, RPCPPE_QUANTITY_FORMAT, { align: "center", height: 20 }),
    record.physicalCountQuantity === "" || record.physicalCountQuantity == null
      ? reportTableCell("", { align: "center", height: 20 })
      : reportNumberCell(record.physicalCountQuantity, RPCPPE_QUANTITY_FORMAT, { align: "center", height: 20 }),
    record.shortageOverageQuantity === "" || record.shortageOverageQuantity == null
      ? reportTableCell("", { align: "center", height: 20 })
      : reportNumberCell(record.shortageOverageQuantity, RPCPPE_QUANTITY_FORMAT, { align: "center", height: 20 }),
    record.shortageOverageValue === "" || record.shortageOverageValue == null
      ? reportTableCell("", { align: "right", height: 20 })
      : reportNumberCell(record.shortageOverageValue, RPCPPE_CURRENCY_FORMAT, { align: "right", height: 20 }),
    reportTableCell(record.remarks, { height: 20 })
  ]));

  const pageSize = fund.key === "501-lfps" ? 15 : 10;
  rows.push(...Array.from({ length: Math.max(0, pageSize - records.length) }, () =>
    Array.from({ length: columnCount }, () => reportTableCell("", { height: 18 }))
  ));

  if (finalPage) {
    const total = group.records.reduce((sum, record) => sum + (Number(record.unitValue) || 0), 0);
    const totalRow = Array.from({ length: columnCount }, () => reportTableCell("", { height: 20 }));
    totalRow[0] = reportTableCell("TOTAL", { fontWeight: "bold", height: 20 });
    totalRow[4] = reportNumberCell(total, RPCPPE_CURRENCY_FORMAT, { fontWeight: "bold", align: "right", height: 20 });
    rows.push(totalRow);
  }

  if (finalGroup && finalPage && signatories.length) {
    rows.push(
      signatureRow(signatories, [3, 2, 3, 2], "label", { align: "left", height: 18 }),
      Array.from({ length: columnCount }, () => reportTextCell("", { height: 20 })),
      signatureRow(signatories, [3, 2, 3, 2], "name", {
        fontWeight: "bold",
        textDecoration: { underline: true },
        align: "center",
        height: 18
      }),
      signatureRow(signatories, [3, 2, 3, 2], "title", { align: "center", height: 16 })
    );
  }

  rows.push(reportFooterRow(columnCount));
  return rows;
}

function buildFundReportSheet(reportDate, fund, groups, accountable, signatories) {
  const data = [];
  const pageBreaks = [];
  const pageSize = fund.key === "501-lfps" ? 15 : 10;
  groups.forEach((group, groupIndex) => {
    const pages = paginateRpcppeRecords(group.records, pageSize);
    pages.forEach((records, pageIndex) => {
      if (data.length) pageBreaks.push(data.length);
      data.push(...buildFundReportPage(reportDate, fund, group, records, accountable, signatories, {
        firstPage: pageIndex === 0,
        finalGroup: groupIndex === groups.length - 1,
        finalPage: pageIndex === pages.length - 1
      }));
    });
  });
  return { data, pageBreaks };
}

export function buildRpcppeWorkbookSheets(recordsBySection, reportDate, {
  printSettings,
  customCategoriesByFund = {}
} = {}) {
  const summary = buildRpcppeSummaryRows(recordsBySection);
  const summaryWidths = [10, 12, 43, 20, 20, 20, 20, 23].map((width) => ({ width }));
  const summarySignatories = printSettings?.summarySignatories || [];
  const accountable = printSettings?.accountable || { name: "", title: "", date: "" };
  const cobSignatories = printSettings?.cobSignatories || [];
  const fundSheets = RPCPPE_FUNDS.map((fund) => {
    const records = recordsBySection[fund.key] || [];
    const categoryChoices = getRpcppeCategoriesForFund(fund.key, customCategoriesByFund, records);
    const groups = groupRpcppeRecordsByAccount(records, true, categoryChoices);
    if (!groups.length) groups.push({ code: "", description: "Property, Plant and Equipment", records: [] });
    const { data, pageBreaks } = buildFundReportSheet(reportDate, fund, groups, accountable, cobSignatories);
    const fundWidths = fund.key === "501-lfps"
      ? [11, 22, 19, 8, 16, 10, 9, 6, 6, 16]
      : [11, 18, 19, 8, 12, 12, 9, 8, 8, 18];
    return {
      sheet: fund.label,
      data,
      rpcppePageBreaks: pageBreaks,
      columns: fundWidths.map((width) => ({ width })),
      orientation: "landscape",
      showGridLines: false
    };
  });
  return [
    {
      sheet: getRpcppePeriodLabel(reportDate),
      data: buildSummarySheet(reportDate, summary, summarySignatories),
      columns: summaryWidths,
      orientation: "landscape",
      showGridLines: false
    },
    ...fundSheets,
    {
      sheet: "process",
      data: buildProcessSheet(reportDate, recordsBySection[RPCPPE_PROCESS_KEY] || []),
      columns: [22, 48, 36, 18, 18, 42].map((width) => ({ width })),
      orientation: "landscape",
      showGridLines: false
    }
  ];
}
