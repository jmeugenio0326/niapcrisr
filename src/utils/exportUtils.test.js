import { describe, expect, it } from "vitest";
import { buildIarExportHtml, buildPoReportHtml, buildRecordExportHtml, exportIdentifier } from "./exportUtils";

describe("record export format", () => {
  it("exports a PC identifier without the display prefix", () => {
    expect(exportIdentifier("PC", { month: 10, day: 4, series: 1 })).toBe("PC-10-4-1");
  });

  it("exports a vertical person table with a type row", () => {
    const html = buildRecordExportHtml("Maria Santos", "PC", [
      { month: 10, day: 4, series: 1 },
      { month: 10, day: 4, series: 2 }
    ]);
    expect(html).toContain("<td>Maria Santos</td>");
    expect(html).toContain("<td>IAR</td>");
    expect(html).toContain("<td>PC-10-4-1</td>");
    expect(html).toContain("<td>PC-10-4-2</td>");
    expect(html.indexOf("PC-10-4-1")).toBeLessThan(html.indexOf("PC-10-4-2"));
  });

  it("exports IAR identifiers vertically under an IAR# heading", () => {
    const html = buildIarExportHtml([
      { series: 2, prNumber: "123" },
      { series: 3, prNumber: "456" }
    ]);

    expect(html).toContain("<th>IAR#</th>");
    expect(html).toContain("<tr><td>2-123</td></tr>");
    expect(html).toContain("<tr><td>3-456</td></tr>");
  });

  it("escapes IAR export values", () => {
    expect(buildIarExportHtml([{ series: 1, prNumber: "<123>" }])).toContain("&lt;123&gt;");
  });

  it("builds a printable PO letter with the selected date and a consecutively numbered PO list", () => {
    const html = buildPoReportHtml({
      reportDate: "2026-12-14",
      purchaseOrders: ["2026-10-383 POA-2026-063", "2026-10-404 POA-2026-061"]
    }, "https://example.test/header.png", "https://example.test/footer.png");

    expect(html).toContain("@page { size: A4; margin: 0; }");
    expect(html).toContain('src="https://example.test/header.png"');
    expect(html).toContain('src="https://example.test/footer.png"');
    expect(html).toContain("December 14, 2026");
    expect(html).toContain("CY 2026 PO");
    expect(html).toContain("<li>PO # 2026-10-383 POA-2026-063</li>");
    expect(html.indexOf("PO # 2026-10-383")).toBeLessThan(html.indexOf("PO # 2026-10-404"));
    expect(html).toContain("For your file &amp; ready reference.");
    expect(html).toContain("FELIPA S. SUMER");
  });

  it("uses the report date year in the subject", () => {
    const html = buildPoReportHtml({
      reportDate: "2027-01-05",
      purchaseOrders: ["2027-01-001"]
    }, "header.png", "footer.png");

    expect(html).toContain("Submission of Purchase Order for CY 2027 PO");
    expect(html).not.toContain("CY 2026 PO");
  });

  it("escapes PO text and preserves an existing PO prefix", () => {
    const html = buildPoReportHtml({
      reportDate: "2026-12-14",
      purchaseOrders: ["PO # <script>alert(1)</script>"]
    }, "header.png", "footer.png");

    expect(html).toContain("PO # &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<li>PO # PO #");
  });
});
