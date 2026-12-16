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

export const RPCPPE_PAGE_BREAK_PREVIEW_FEATURE = {
  files: {
    transform: {
      "xl/worksheets/sheet{id}.xml": {
        transform(xml) {
          return ensurePageBreakPreviewView(ensurePageSetupProperties(xml));
        },
        transformElementAttributes(tagName, attributes) {
          if (tagName === "sheetView") {
            return { ...attributes, view: "pageBreakPreview" };
          }
          if (tagName === "pageSetup") {
            return { ...attributes, orientation: "landscape", fitToWidth: 1, fitToHeight: 0 };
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

function numberCell(value, format = "#,##0.00") {
  const parsedValue = Number(value);
  return { type: Number, value: Number.isFinite(parsedValue) ? parsedValue : 0, format };
}

function stringCell(value, style = {}) {
  return { type: String, value: String(value ?? ""), ...style };
}

function headingRow(value, columnSpan) {
  return [
    stringCell(value, { fontWeight: "bold", align: "center", columnSpan }),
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

export function getRpcppePeriodLabel(reportDate) {
  const date = new Date(`${reportDate}T00:00:00`);
  const validDate = Number.isFinite(date.getTime()) ? date : new Date();
  const month = validDate.toLocaleString("en-US", { month: "short" }).toLowerCase();
  return `Summary as of ${month}. ${validDate.getFullYear()}`;
}

export function formatRpcppeReportDate(reportDate) {
  const date = new Date(`${reportDate}T00:00:00`);
  const validDate = Number.isFinite(date.getTime()) ? date : new Date();
  return validDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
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

function buildSummarySheet(reportDate, summary) {
  const headers = ["ACCOUNT CODE", "NEW ACCOUNT CODE", "DESCRIPTION", ...RPCPPE_FUNDS.map((fund) => fund.label), "GRAND TOTAL"];
  const rowData = summary.rows.map((row) => [
    stringCell(row.accountCode),
    stringCell(row.newAccountCode),
    stringCell(row.description),
    ...RPCPPE_FUNDS.map((fund) => numberCell(row[fund.key])),
    numberCell(row.grandTotal)
  ]);
  const totalRow = [
    stringCell(""),
    stringCell(""),
    stringCell("TOTAL", { fontWeight: "bold" }),
    ...RPCPPE_FUNDS.map((fund) => numberCell(summary.total[fund.key])),
    numberCell(summary.total.grandTotal)
  ];
  return [
    headingRow("SUMMARY OF ANNUAL INVENTORY RPCPPE", headers.length),
    headingRow(getRpcppePeriodLabel(reportDate), headers.length),
    headerCells(headers),
    ...rowData,
    totalRow
  ];
}

function buildFundSheet(reportDate, fund, records) {
  const headers = [
    "Article",
    "Account Code",
    "New Account Code",
    "Account Description",
    "Description",
    "Property Number",
    "Unit of Measure",
    "Unit Value",
    "Quantity per Property Card",
    "Quantity per Physical Count",
    "Shortage/Overage Quantity",
    "Shortage/Overage Value",
    "Remarks"
  ];
  const rows = records.map((record) => [
    record.article,
    record.accountCode,
    record.newAccountCode,
    record.accountDescription,
    record.description,
    record.propertyNumber,
    record.unitOfMeasure,
    record.unitValue,
    record.propertyCardQuantity,
    record.physicalCountQuantity,
    record.shortageOverageQuantity,
    record.shortageOverageValue,
    record.remarks
  ].map((value, index) => {
    if ([7, 11].includes(index)) return value === "" || value == null ? stringCell("") : numberCell(value);
    if ([8, 9, 10].includes(index)) return value === "" || value == null ? stringCell("") : numberCell(value, "#,##0.##");
    return stringCell(value);
  }));
  const total = records.reduce((sum, record) => sum + (Number(record.unitValue) || 0), 0);
  const totalVariance = records.reduce((sum, record) => sum + (Number(record.shortageOverageValue) || 0), 0);
  const totalRow = Array(headers.length).fill(null).map(() => stringCell(""));
  totalRow[0] = stringCell("TOTAL", { fontWeight: "bold" });
  totalRow[7] = numberCell(total);
  totalRow[11] = numberCell(totalVariance);
  return [
    headingRow("REPORT ON THE PHYSICAL COUNT OF PROPERTY, PLANT AND EQUIPMENT", headers.length),
    headingRow(`Fund Cluster: ${fund.label}`, headers.length),
    headingRow(`As at ${formatRpcppeReportDate(reportDate)}`, headers.length),
    headerCells(headers),
    ...rows,
    totalRow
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

function buildFundReportSheet(reportDate, fund, group, accountable, signatories, finalGroup) {
  const headers = [
    "Article",
    "Description",
    "Property Number",
    "Unit of Measure",
    "Unit Value",
    "Quantity per Property Card",
    "Quantity per Physical Count",
    "Shortage/Overage Quantity",
    "Shortage/Overage Value",
    "Remarks"
  ];
  const rows = group.records.map((record) => [
    stringCell(record.article),
    stringCell(record.description),
    stringCell(record.propertyNumber),
    stringCell(record.unitOfMeasure),
    numberCell(record.unitValue),
    record.propertyCardQuantity === "" || record.propertyCardQuantity == null ? stringCell("") : numberCell(record.propertyCardQuantity, "#,##0.##"),
    record.physicalCountQuantity === "" || record.physicalCountQuantity == null ? stringCell("") : numberCell(record.physicalCountQuantity, "#,##0.##"),
    record.shortageOverageQuantity === "" || record.shortageOverageQuantity == null ? stringCell("") : numberCell(record.shortageOverageQuantity, "#,##0.##"),
    record.shortageOverageValue === "" || record.shortageOverageValue == null ? stringCell("") : numberCell(record.shortageOverageValue),
    stringCell(record.remarks)
  ]);
  const pageSize = fund.key === "501-lfps" ? 15 : 10;
  const blankRows = Array.from({ length: Math.max(0, pageSize - rows.length) }, () =>
    Array.from({ length: headers.length }, () => stringCell(""))
  );
  const total = group.records.reduce((sum, record) => sum + (Number(record.unitValue) || 0), 0);
  const totalRow = Array(headers.length).fill(null).map(() => stringCell(""));
  totalRow[0] = stringCell("TOTAL", { fontWeight: "bold" });
  totalRow[4] = numberCell(total);
  const accountability = `For which ${accountable.name}, ${accountable.title}, NIA NVIMO is accountable, having assumed such accountability on ${accountable.date}`;
  const signerRow = (field, style = {}) => {
    const row = [];
    signatories.forEach((signatory, index) => {
      const columnSpan = [3, 2, 3, 2][index] || 1;
      row.push(stringCell(signatory[field], { ...style, columnSpan }));
      row.push(...Array(columnSpan - 1).fill(null));
    });
    return row;
  };
  const signatureRows = finalGroup && signatories.length ? [
    signerRow("label"),
    Array(headers.length).fill(null),
    signerRow("name", { fontWeight: "bold", align: "center" }),
    signerRow("title", { align: "center" })
  ] : [];
  return [
    headingRow("REPORT ON THE PHYSICAL COUNT OF PROPERTY, PLANT AND EQUIPMENT", headers.length),
    headingRow(group.code ? `${group.description} (${group.code})` : group.description, headers.length),
    headingRow(`As at ${formatRpcppeReportDate(reportDate)}`, headers.length),
    [stringCell("Fund Cluster:"), stringCell(fund.label), ...Array(headers.length - 2).fill(null)],
    [stringCell(accountability, { columnSpan: headers.length }), ...Array(headers.length - 1).fill(null)],
    headerCells(headers),
    ...rows,
    ...blankRows,
    totalRow,
    ...signatureRows
  ];
}

export function buildRpcppeWorkbookSheets(recordsBySection, reportDate, {
  includePrintReports = false,
  printSettings,
  customCategoriesByFund = {}
} = {}) {
  const summary = buildRpcppeSummaryRows(recordsBySection);
  const summaryWidths = [14, 22, 52, 16, 16, 16, 16, 18].map((width) => ({ width }));
  const fundWidths = [24, 14, 22, 44, 44, 36, 16, 18, 19, 19, 22, 22, 42].map((width) => ({ width }));
  const baseSheets = [
    {
      sheet: getRpcppePeriodLabel(reportDate),
      data: buildSummarySheet(reportDate, summary),
      columns: summaryWidths,
      orientation: "landscape",
      stickyRowsCount: 3
    },
    ...RPCPPE_FUNDS.map((fund) => ({
      sheet: fund.label,
      data: buildFundSheet(reportDate, fund, recordsBySection[fund.key] || []),
      columns: fundWidths,
      orientation: "landscape",
      stickyRowsCount: 4
    })),
    {
      sheet: "process",
      data: buildProcessSheet(reportDate, recordsBySection[RPCPPE_PROCESS_KEY] || []),
      columns: [22, 48, 36, 18, 18, 42].map((width) => ({ width })),
      orientation: "landscape",
      stickyRowsCount: 3
    }
  ];
  if (!includePrintReports) return baseSheets;

  const printReportSheets = RPCPPE_FUNDS.flatMap((fund) => {
    const records = recordsBySection[fund.key] || [];
    const categoryChoices = getRpcppeCategoriesForFund(fund.key, customCategoriesByFund, records);
    const groups = groupRpcppeRecordsByAccount(records, true, categoryChoices);
    const accountable = printSettings?.accountable || { name: "", title: "", date: "" };
    const signatories = printSettings?.cobSignatories || [];
    return groups.map((group, index) => ({
      sheet: `${fund.key === "501-cob" ? "COB" : fund.key === "501-lfps" ? "LFPS" : fund.key.toUpperCase()} ${group.code || index + 1}`.slice(0, 31),
      data: buildFundReportSheet(reportDate, fund, group, accountable, signatories, index === groups.length - 1),
      columns: [18, 42, 34, 14, 16, 19, 19, 22, 22, 36].map((width) => ({ width })),
      orientation: "landscape",
      stickyRowsCount: 6
    }));
  });
  return [...baseSheets, ...printReportSheets];
}
