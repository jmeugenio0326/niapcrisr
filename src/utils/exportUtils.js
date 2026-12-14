import { formatPoReportDate } from "./poReportUtils";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function exportIdentifier(mode, record) {
  const prefix = mode === "PC" ? "PC-" : "";
  return `${prefix}${record.month}-${record.day}-${record.series}`;
}

export function buildRecordExportHtml(personName, mode, records) {
  const label = mode === "PC" ? "IAR" : "RIS";
  const rows = records
    .map((record) => `<tr><td>${escapeHtml(exportIdentifier(mode, record))}</td></tr>`)
    .join("");
  return `<table><tr><td>${escapeHtml(personName)}</td></tr><tr><td>${label}</td></tr>${rows}</table>`;
}

export function buildIarExportHtml(records) {
  const rows = records
    .map((record) => `<tr><td>${escapeHtml(`${record.series}-${record.prNumber}`)}</td></tr>`)
    .join("");
  return `<table><thead><tr><th>IAR#</th></tr></thead><tbody>${rows}</tbody></table>`;
}

export function buildPoReportHtml(report, headerUrl, footerUrl) {
  const [year] = String(report.reportDate).split("-");
  const purchaseOrders = (report.purchaseOrders || [])
    .map((purchaseOrder) => {
      const value = String(purchaseOrder).trim();
      const formatted = /^PO\s*#/i.test(value) ? value : `PO # ${value}`;
      return `<li>${escapeHtml(formatted)}</li>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PO Report - ${escapeHtml(formatPoReportDate(report.reportDate))}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    html, body { width: 100%; min-height: 100%; margin: 0; }
    body { color: #111; font: 10.5pt "Times New Roman", serif; background: #e8ebef; }
    .letter { position: relative; width: 210mm; min-height: 297mm; margin: 0 auto; padding: 7mm 18mm 48mm; overflow: hidden; background: #fff; }
    .letterhead { display: block; width: 100%; height: auto; }
    .report-date { margin: 2mm 0 11mm; }
    .address-block { display: grid; grid-template-columns: 20mm 7mm 1fr; row-gap: 3mm; margin-bottom: 5mm; line-height: 1.15; }
    .address-block .continuation { grid-column: 3; margin-top: -2mm; }
    .subject { display: grid; grid-template-columns: 20mm 7mm 1fr; font-weight: bold; line-height: 1.15; }
    .rule { height: 0; margin-top: 2mm; border-top: 1mm solid #111; }
    .intro { margin: 7mm 0 4mm; }
    ol { margin: 0 0 0 5mm; padding-left: 6mm; line-height: 1.2; }
    li { padding-left: .5mm; break-inside: avoid; }
    .closing { margin: 12mm 0 0; }
    .signature { margin-top: 16mm; }
    .signature strong { display: block; margin-bottom: 4mm; }
    .footer-art { position: absolute; right: 0; bottom: 0; left: 0; display: block; width: 100%; height: auto; }
    @media screen { .letter { box-shadow: 0 2px 18px #0002; } }
    @media print { body { background: #fff; } .letter { margin: 0; } }
  </style>
</head>
<body>
  <main class="letter">
    <img class="letterhead" src="${escapeHtml(headerUrl)}" alt="National Irrigation Administration letterhead">
    <p class="report-date">${escapeHtml(formatPoReportDate(report.reportDate))}</p>
    <section class="address-block">
      <strong>TO</strong><span>:</span><strong>THE RESIDENT AUDITOR</strong>
      <span class="continuation">THIS OFFICE</span>
      <strong>FROM</strong><span>:</span><strong>THE DIVISION MANAGER</strong>
      <span class="continuation">Same Office</span>
    </section>
    <div class="subject"><strong>SUBJECT</strong><span>:</span><strong>Submission of Purchase Order for CY ${escapeHtml(year)} PO</strong></div>
    <div class="rule"></div>
    <p class="intro">Submitting the Purchase Order of the following:</p>
    <ol>${purchaseOrders}</ol>
    <p class="closing">For your file &amp; ready reference.</p>
    <div class="signature"><strong>FELIPA S. SUMER</strong><span>CMFIV-</span></div>
    <img class="footer-art" src="${escapeHtml(footerUrl)}" alt="">
  </main>
</body>
</html>`;
}
