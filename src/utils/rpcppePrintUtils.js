import {
  getRpcppeCategoriesForFund,
  groupRpcppeRecordsByAccount,
  RPCPPE_FUNDS
} from "./rpcppeUtils";

export const RPCPPE_PRINT_SETTINGS_KEY = "rpcppe-print-settings";

export const DEFAULT_RPCPPE_PRINT_SETTINGS = {
  summarySignatories: [
    { label: "Prepared by:", name: "NOEL M. LIBAN", title: "Property Officer B" },
    { label: "Corrected/Checked by:", name: "CEFERINO M. FLORENTIN, IV", title: "OIC, Administrative & Finance Section" },
    { label: "Submitted by:", name: "FELIPA S. SUMER", title: "Division Manager A" }
  ],
  cobSignatories: [
    { label: "Prepared by:", name: "NOEL M. LIBAN", title: "Property Officer B" },
    { label: "Certified Correct by:", name: "CEFERINO M. FLORENTIN, IV", title: "OIC, Administrative & Finance Section" },
    { label: "Approved by:", name: "FELIPA S. SUMER", title: "Division Manager A" },
    { label: "Witnessed by:", name: "ADELO JOEL D. ORATA", title: "Audit Team Leader" }
  ],
  accountable: {
    name: "FELIPA S. SUMER",
    title: "Division Manager A",
    date: "September 21, 2022"
  }
};

function normalizeSignatories(value, defaults) {
  if (!Array.isArray(value)) return defaults;
  return defaults.map((signatory, index) => {
    const saved = value[index];
    return {
      label: signatory.label,
      name: typeof saved?.name === "string" ? saved.name : signatory.name,
      title: typeof saved?.title === "string" ? saved.title : signatory.title
    };
  });
}

export function restoreRpcppePrintSettings(storage = localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(RPCPPE_PRINT_SETTINGS_KEY) || "null");
    if (!saved || typeof saved !== "object") return DEFAULT_RPCPPE_PRINT_SETTINGS;
    return {
      summarySignatories: normalizeSignatories(saved.summarySignatories, DEFAULT_RPCPPE_PRINT_SETTINGS.summarySignatories),
      cobSignatories: normalizeSignatories(saved.cobSignatories, DEFAULT_RPCPPE_PRINT_SETTINGS.cobSignatories),
      accountable: {
        name: typeof saved.accountable?.name === "string" ? saved.accountable.name : DEFAULT_RPCPPE_PRINT_SETTINGS.accountable.name,
        title: typeof saved.accountable?.title === "string" ? saved.accountable.title : DEFAULT_RPCPPE_PRINT_SETTINGS.accountable.title,
        date: typeof saved.accountable?.date === "string" ? saved.accountable.date : DEFAULT_RPCPPE_PRINT_SETTINGS.accountable.date
      }
    };
  } catch {
    return DEFAULT_RPCPPE_PRINT_SETTINGS;
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function formatCurrency(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount !== 0
    ? amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "-";
}

function formatDate(reportDate) {
  const date = new Date(`${reportDate}T00:00:00`);
  const validDate = Number.isFinite(date.getTime()) ? date : new Date();
  return validDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function renderSignatories(signatories, className = "") {
  return `<div class="signatories ${className}">${signatories.map((signatory) => `
    <div class="signatory">
      <div class="signatory-label">${escapeHtml(signatory.label)}</div>
      <div class="signatory-name">${escapeHtml(signatory.name)}</div>
      <div class="signatory-title">${escapeHtml(signatory.title)}</div>
    </div>`).join("")}</div>`;
}

function renderSummaryPage(summary, reportDate, settings) {
  const sourceLabels = {
    "501-cob": "501 COB",
    "501-lfps": "501-PROJECT",
    "158-carp": "CARP 158",
    "501-carp": "CARP 501"
  };
  const year = new Date(`${reportDate}T00:00:00`).getFullYear();
  const rows = summary.rows.map((row) => `<tr>
    <td class="center">${escapeHtml(row.accountCode)}</td>
    <td class="center">${escapeHtml(row.newAccountCode)}</td>
    <td>${escapeHtml(row.description)}</td>
    ${RPCPPE_FUNDS.map((fund) => `<td class="number">${formatCurrency(row[fund.key])}</td>`).join("")}
    <td class="number">${formatCurrency(row.grandTotal)}</td>
  </tr>`).join("");
  const totals = `<tr class="total-row">
    <td></td><th class="center">TOTAL</th><td></td>
    ${RPCPPE_FUNDS.map((fund) => `<th class="number">${formatCurrency(summary.total[fund.key])}</th>`).join("")}
    <th class="number">${formatCurrency(summary.total.grandTotal)}</th>
  </tr>`;
  return `<section class="print-page summary-page">
    <header class="summary-title">
      <strong>SUMMARY OF ANNUAL INVENTORY RPCPPE CY ${year}</strong>
      <strong>as of ${escapeHtml(formatDate(reportDate))}</strong>
    </header>
    <table class="summary-table">
      <colgroup><col class="account-code"><col class="new-account"><col class="description">
        ${RPCPPE_FUNDS.map(() => '<col class="fund-value">').join("")}<col class="grand-total"></colgroup>
      <thead><tr>
        <th rowspan="2">ACCOUNT<br>CODE</th><th rowspan="2">NEW<br>ACCOUNT<br>CODE</th><th rowspan="2">DESCRIPTION</th>
        ${RPCPPE_FUNDS.map((fund) => `<th>${escapeHtml(sourceLabels[fund.key] || fund.label)}</th>`).join("")}
        <th rowspan="2">GRAND TOTAL</th>
      </tr><tr>${RPCPPE_FUNDS.map(() => "<th></th>").join("")}</tr></thead>
      <tbody>${rows}${totals}</tbody>
    </table>
    ${renderSignatories(settings.summarySignatories, "summary-signatories")}
    <footer>COA-EXT-Appendix73Rev00</footer>
  </section>`;
}

function renderCobTableRows(records) {
  return records.map((record) => `<tr>
    <td>${escapeHtml(record.article)}</td>
    <td>${escapeHtml(record.description)}</td>
    <td class="property-number">${escapeHtml(record.propertyNumber)}</td>
    <td class="center">${escapeHtml(record.unitOfMeasure)}</td>
    <td class="number">${formatCurrency(record.unitValue)}</td>
    <td class="center">${escapeHtml(record.propertyCardQuantity ?? "")}</td>
    <td class="center">${escapeHtml(record.physicalCountQuantity ?? "")}</td>
    <td class="center">${escapeHtml(record.shortageOverageQuantity ?? "")}</td>
    <td class="number">${formatCurrency(record.shortageOverageValue)}</td>
    <td>${escapeHtml(record.remarks)}</td>
  </tr>`).join("");
}

function renderCobTableHeader() {
  return `<thead><tr>
    <th rowspan="2">Article</th><th rowspan="2">Description</th><th rowspan="2">Property Number</th>
    <th rowspan="2">Unit of<br>Measure</th><th rowspan="2">Unit Value</th>
    <th>Quantity per Property<br>Card</th><th>Quantity per Physical<br>Count</th>
    <th colspan="2">Shortage/Overage</th><th rowspan="2">Remarks</th>
  </tr><tr><th>(Quantity)</th><th>(Quantity)</th><th>Quantity</th><th>Value</th></tr></thead>`;
}

function renderCobPage(group, records, reportDate, settings, fund, { firstPage, finalGroup, finalPage }) {
  const total = group.records.reduce((sum, record) => sum + (Number(record.unitValue) || 0), 0);
  const title = group.code ? `${group.description} (${group.code})` : group.description;
  const accountability = `For which ${settings.accountable.name}, ${settings.accountable.title}, NIA NVIMO is accountable, having assumed such accountability on ${settings.accountable.date}`;
  const titleBlock = firstPage || fund.key !== "501-lfps" ? `<header class="cob-title">
    <div class="appendix">Appendix 73</div>
    <strong>REPORT ON THE PHYSICAL COUNT OF PROPERTY, PLANT AND EQUIPMENT</strong>
    <strong>${escapeHtml(title)}</strong>
    <span>As at ${escapeHtml(formatDate(reportDate))}</span>
  </header>` : "";
  const fundBlock = firstPage ? `<div class="fund-cluster"><span>Fund Cluster:</span><strong>${escapeHtml(fund.label)}</strong></div><p class="accountability">${escapeHtml(accountability)}</p>` : "";
  const pageSize = fund.key === "501-lfps" ? 15 : 10;
  const blankRows = Array.from({ length: Math.max(0, pageSize - records.length) }, () =>
    `<tr class="blank-row">${Array.from({ length: 10 }, () => "<td>&nbsp;</td>").join("")}</tr>`
  ).join("");
  const tableClass = fund.key === "501-lfps" ? "cob-table lfps-table" : "cob-table";
  const columnWidths = fund.key === "501-lfps"
    ? [9, 18, 16, 6, 13, 8, 7, 5, 5, 13]
    : [9, 15, 16, 6, 10, 10, 7, 6, 6, 15];
  const columns = columnWidths.map((width) => `<col style="width:${width}%">`).join("");
  const table = `<table class="${tableClass}"><colgroup>${columns}</colgroup>${firstPage ? renderCobTableHeader() : ""}<tbody>${renderCobTableRows(records)}${blankRows}
    ${finalPage ? `<tr class="total-row"><th>TOTAL</th>${Array.from({ length: 3 }, () => "<td></td>").join("")}<th class="number">${formatCurrency(total)}</th>${Array.from({ length: 5 }, () => "<td></td>").join("")}</tr>` : ""}
  </tbody></table>`;
  const signatures = finalGroup && finalPage ? renderSignatories(settings.cobSignatories, "cob-signatories") : "";
  return `<section class="print-page cob-page${firstPage ? " first-cob-page" : " continuation-page"}${fund.key === "501-lfps" ? " lfps-page" : ""}">
    ${titleBlock}${fundBlock}${table}${signatures}<footer>COA-EXT-Appendix73Rev00</footer>
  </section>`;
}

function paginateRecords(records, pageSize) {
  const pages = [];
  for (let index = 0; index < records.length; index += pageSize) pages.push(records.slice(index, index + pageSize));
  return pages.length ? pages : [[]];
}

function renderCobPages(records, reportDate, settings, fund, customCategoriesByFund) {
  const categoryChoices = getRpcppeCategoriesForFund(fund.key, customCategoriesByFund, records);
  const groups = groupRpcppeRecordsByAccount(records, true, categoryChoices);
  if (!groups.length) groups.push({ code: "", description: "Property, Plant and Equipment", records: [] });
  const pageSize = fund.key === "501-lfps" ? 15 : 10;
  let html = "";
  groups.forEach((group, groupIndex) => {
    const pages = paginateRecords(group.records, pageSize);
    pages.forEach((pageRecords, pageIndex) => {
      html += renderCobPage(group, pageRecords, reportDate, settings, fund, {
        firstPage: pageIndex === 0,
        finalGroup: groupIndex === groups.length - 1,
        finalPage: pageIndex === pages.length - 1
      });
    });
  });
  return html;
}

export function buildRpcppePrintHtml({
  summary,
  records,
  reportDate,
  settings,
  fundKey = "501-cob",
  includeSummary = true,
  includeFund = true,
  customCategoriesByFund = {}
}) {
  const fund = RPCPPE_FUNDS.find((item) => item.key === fundKey);
  if (!fund) throw new Error(`Unknown RPCPPE print fund: ${fundKey}`);
  const summaryPage = includeSummary ? renderSummaryPage(summary, reportDate, settings) : "";
  const fundPages = includeFund
    ? renderCobPages(records, reportDate, settings, fund, customCategoriesByFund)
    : "";
  return `<!doctype html><html><head><meta charset="utf-8"><title>RPCPPE Print Preview</title>
    <style>
      @page{size:A4 landscape;margin:10mm}
      *{box-sizing:border-box}
      body{margin:0;color:#000;font-family:"Times New Roman",serif;font-size:8pt}
      .print-page{position:relative;width:100%;min-height:190mm;padding-bottom:10mm;page-break-after:always;break-after:page}
      .print-page:last-child{page-break-after:auto;break-after:auto}
      .summary-title,.cob-title{text-align:center}
      .summary-title{display:grid;gap:4px;margin:0 0 8mm;font-size:10pt}
      table{width:100%;border-collapse:collapse;table-layout:fixed}
      th,td{border:0.5pt solid #000;padding:2px 3px;vertical-align:middle}
      th{font-weight:bold;text-align:center}
      .summary-table{font-size:7.3pt}
      .summary-table th{height:8mm}
      .summary-table td{height:6.2mm}
      .summary-table col.account-code{width:5.8%}
      .summary-table col.new-account{width:7%}
      .summary-table col.description{width:25%}
      .summary-table col.fund-value{width:12%}
      .summary-table col.grand-total{width:14.2%}
      .center{text-align:center}
      .number{text-align:right;white-space:nowrap}
      .total-row{font-weight:bold}
      .summary-signatories{margin-top:8mm}
      .signatories{display:grid;gap:12mm;text-align:center;break-inside:avoid}
      .summary-signatories{grid-template-columns:repeat(3,1fr)}
      .cob-signatories{grid-template-columns:repeat(4,1fr);margin-top:8mm}
      .signatory-label{margin-bottom:7mm;text-align:left}
      .signatory-name{font-weight:bold;text-decoration:underline}
      .signatory-title{margin-top:1mm}
      footer{position:absolute;bottom:0;left:0;font:8pt Arial,sans-serif}
      .cob-title{position:relative;display:grid;gap:2px;margin:4mm 0 8mm;font-size:10pt}
      .cob-title .appendix{position:absolute;right:0;top:-2mm;font-style:italic;font-weight:normal;font-size:8pt}
      .fund-cluster{display:flex;align-items:flex-end;gap:25mm;margin:0 0 2mm 3mm}
      .fund-cluster strong{min-width:42mm;border-bottom:0.5pt solid #000;text-align:center}
      .accountability{margin:0 0 3mm 3mm}
      .cob-table{font-size:7.5pt}
      .cob-table th,.cob-table td{padding:2px 3px}
      .cob-table th{height:8mm}
      .cob-table td{overflow-wrap:anywhere}
      .cob-table .blank-row td{height:5mm}
      .property-number{font-style:italic;text-align:center}
      .continuation-page .cob-title{margin:0 0 8mm}
      .continuation-page .cob-table{margin-top:18mm}
      .lfps-page.continuation-page .cob-table{margin-top:0}
      tr{break-inside:avoid;page-break-inside:avoid}
      @media screen{
        body{padding:12px;background:#e8edf3}
        .print-page{width:min(100%,297mm);min-height:210mm;margin:0 auto 12px;padding:12mm;background:#fff;box-shadow:0 2px 12px #17233b24}
        footer{bottom:8mm;left:12mm}
      }
      @media print{
        .print-page{height:190mm;min-height:190mm;padding-bottom:10mm}
      }
    </style></head><body>${summaryPage}${fundPages}</body></html>`;
}
