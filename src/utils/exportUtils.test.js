import { describe, expect, it } from "vitest";
import { buildIarExportHtml, buildRecordExportHtml, exportIdentifier } from "./exportUtils";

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
});
