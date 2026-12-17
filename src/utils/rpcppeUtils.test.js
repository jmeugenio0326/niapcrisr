import { describe, expect, it } from "vitest";
import {
  buildRpcppeSummaryRows,
  buildRpcppeWorkbookSheets,
  formatRpcppeReportDate,
  getRpcppeCategoriesForFund,
  getRpcppePeriodLabel,
  matchesRpcppeRecord,
  normalizeRpcppeRecord,
  RPCPPE_CATEGORIES_STORAGE_KEY,
  RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND,
  RPCPPE_PAGE_BREAK_PREVIEW_FEATURE,
  restoreRpcppeCustomCategories,
  validateRpcppeRecord
} from "./rpcppeUtils";
import {
  buildRpcppePrintHtml,
  DEFAULT_RPCPPE_PRINT_SETTINGS,
  restoreRpcppePrintSettings,
  RPCPPE_PRINT_SETTINGS_KEY
} from "./rpcppePrintUtils";

describe("RPCPPE utilities", () => {
  it("formats RPCPPE report periods with only the month and year", () => {
    expect(formatRpcppeReportDate("2026-12-17")).toBe("December, 2026");
    expect(formatRpcppeReportDate("2026-12-01")).toBe("December, 2026");
  });

  it("calculates fund totals by new account code and excludes process notes", () => {
    const recordsBySection = {
      "501-cob": [
        { accountCode: "221", newAccountCode: "1-06-05-020", accountDescription: "Office Equipment", unitValue: 1250 },
        { accountCode: "221", newAccountCode: "1-06-05-020", accountDescription: "Office Equipment", unitValue: 750 }
      ],
      "501-lfps": [
        { accountCode: "221", newAccountCode: "1-06-05-020", accountDescription: "Office Equipment", unitValue: 500 }
      ],
      process: [{ accountCode: "221", newAccountCode: "1-06-05-020", unitValue: 9000 }]
    };

    const summary = buildRpcppeSummaryRows(recordsBySection);
    const officeEquipment = summary.rows.find((row) => row.newAccountCode === "1-06-05-020");

    expect(officeEquipment["501-cob"]).toBe(2000);
    expect(officeEquipment["501-lfps"]).toBe(500);
    expect(officeEquipment["158-carp"]).toBe(0);
    expect(officeEquipment.grandTotal).toBe(2500);
    expect(summary.total.grandTotal).toBe(2500);
  });

  it("normalizes the shortage quantity and value for a fund entry", () => {
    const record = normalizeRpcppeRecord({
      article: "Office Equipment",
      accountCode: "221",
      newAccountCode: "1-06-05-020",
      accountDescription: "Office Equipment",
      description: "Laptop",
      propertyNumber: "PN-001",
      unitOfMeasure: "Unit",
      unitValue: "85000",
      propertyCardQuantity: "4",
      physicalCountQuantity: "3"
    }, "501-cob");

    expect(record.shortageOverageQuantity).toBe(1);
    expect(record.shortageOverageValue).toBe(85000);
  });

  it("searches records within the requested filter field", () => {
    const record = { article: "Computer Laptop", propertyNumber: "PN-108", remarks: "Room 12" };
    expect(matchesRpcppeRecord(record, "laptop", "article")).toBe(true);
    expect(matchesRpcppeRecord(record, "PN-108", "propertyNumber")).toBe(true);
    expect(matchesRpcppeRecord(record, "laptop", "remarks")).toBe(false);
    expect(matchesRpcppeRecord(record, "room", "all")).toBe(true);
  });

  it("requires summary codes for fund entries and validates values", () => {
    expect(validateRpcppeRecord({
      article: "Laptop",
      accountCode: "",
      newAccountCode: "",
      accountDescription: "",
      description: "Laptop",
      propertyNumber: "PN-001",
      unitOfMeasure: "Unit",
      unitValue: "85,000"
    }, "501-cob")).toMatch(/required/i);
    expect(validateRpcppeRecord({
      article: "Laptop",
      description: "Note",
      propertyNumber: "PN-001",
      unitOfMeasure: "Unit",
      unitValue: "invalid"
    }, "process")).toMatch(/unit value/i);
  });

  it("allows custom categories to omit an account code", () => {
    expect(validateRpcppeRecord({
      article: "Other",
      accountCode: "",
      newAccountCode: "",
      accountDescription: "Special Assets",
      description: "Custom asset",
      propertyNumber: "PN-001",
      unitOfMeasure: "Unit",
      unitValue: "100"
    }, "501-carp")).toBe("");
  });

  it("keeps the configured category choices separate for each fund", () => {
    const expectedCodes = {
      "501-cob": ["1-06-01-010", "1-06-04-010", "1-06-05-020", "1-06-07-010", "1-06-05-990", "1-06-05-030", "1-06-05-080", "1-06-05-130", "1-06-05-140", "1-06-06-010", "1-06-99-020", "1-06-03-040"],
      "501-lfps": ["1-06-05-020", "1-06-07-010", "1-06-05-990", "1-06-05-030", "1-06-05-070", "1-06-05-080", "1-06-05-140", "1-06-06-010", "1-06-99-020", "1-06-03-040"],
      "158-carp": ["1-06-03-040"],
      "501-carp": ["1-06-05-020", "1-06-05-030", "1-06-03-040"]
    };
    Object.entries(expectedCodes).forEach(([fundKey, codes]) => {
      expect(RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND[fundKey]).toEqual(codes);
      expect(getRpcppeCategoriesForFund(fundKey).map((category) => category.newAccountCode)).toEqual(codes);
    });
  });

  it("restores saved custom category choices by fund", () => {
    const categories = restoreRpcppeCustomCategories({
      getItem: (key) => key === RPCPPE_CATEGORIES_STORAGE_KEY
        ? JSON.stringify({ "501-carp": [{ description: "Special Assets" }] })
        : null
    });
    expect(categories["501-carp"]).toContainEqual(expect.objectContaining({
      description: "Special Assets",
      custom: true
    }));
    expect(categories["501-cob"]).toEqual([]);
  });

  it("builds a six-sheet workbook with a dated summary and typed total values", () => {
    const recordsBySection = {
      "501-cob": [
        { accountCode: "221", newAccountCode: "1-06-05-020", accountDescription: "Office Equipment", unitValue: 1250 }
      ],
      "501-lfps": [],
      "158-carp": [],
      "501-carp": [],
      process: [{ article: "Note", description: "In process", unitValue: 5000 }]
    };
    const sheets = buildRpcppeWorkbookSheets(recordsBySection, "2026-12-31", {
      printSettings: DEFAULT_RPCPPE_PRINT_SETTINGS
    });

    expect(sheets.map((sheet) => sheet.sheet)).toEqual([
      "Summary as of dec. 2026",
      "501 COB",
      "501 LFPS",
      "158 CARP",
      "501 CARP",
      "process"
    ]);
    expect(sheets[0].sheet).toBe(getRpcppePeriodLabel("2026-12-31"));
    expect(sheets[0].data[0]).toHaveLength(8);
    expect(sheets[1].data[0]).toHaveLength(10);
    expect(sheets[5].data[0]).toHaveLength(6);
    const summaryTotal = sheets[0].data.find((row) => row[1]?.value === "TOTAL");
    expect(summaryTotal[7]).toMatchObject({ type: Number, value: 1250 });
    expect(sheets[0].data.flat().map((cell) => cell?.value)).toContain("NOEL M. LIBAN");
    expect(sheets.every((sheet) => sheet.orientation === "landscape")).toBe(true);
  });

  it("keeps all printable categories and signatories inside the six summary and fund tabs", () => {
    const cobRecords = Array.from({ length: 11 }, (_, index) => ({
      article: "Computer",
      accountCode: "221",
      newAccountCode: "1-06-05-020",
      accountDescription: "Office Equipment",
      description: `Laptop ${index + 1}`,
      propertyNumber: `PN-${index + 1}`,
      unitOfMeasure: "Unit",
      unitValue: 200,
      propertyCardQuantity: 1,
      physicalCountQuantity: 1,
      shortageOverageQuantity: 0,
      shortageOverageValue: 0,
      remarks: ""
    }));
    const sheets = buildRpcppeWorkbookSheets({ "501-cob": cobRecords }, "2026-12-31", {
      printSettings: DEFAULT_RPCPPE_PRINT_SETTINGS,
      customCategoriesByFund: {
        "501-carp": [{ description: "Special Assets", custom: true }]
      }
    });
    const getValues = (sheet) => sheet.data.flat().map((cell) => cell?.value);
    const cob = sheets.find((sheet) => sheet.sheet === "501 COB");
    const carp = sheets.find((sheet) => sheet.sheet === "501 CARP");
    const officeEquipmentPages = cob.data.filter((row) =>
      row.some((cell) => cell?.value === "Office Equipment (1-06-05-020)")
    );

    expect(sheets.map((sheet) => sheet.sheet)).toEqual([
      "Summary as of dec. 2026",
      "501 COB",
      "501 LFPS",
      "158 CARP",
      "501 CARP",
      "process"
    ]);
    expect(getValues(cob)).toContain("Land (1-06-01-010)");
    expect(getValues(cob)).toContain("Water Supply System (1-06-03-040)");
    expect(officeEquipmentPages).toHaveLength(2);
    expect(cob.rpcppePageBreaks).toHaveLength(12);
    expect(carp.rpcppePageBreaks).toHaveLength(3);
    expect(getValues(carp)).toContain("Special Assets");
    expect(getValues(carp)).toContain("ADELO JOEL D. ORATA");
    expect(getValues(cob)).toContain("Laptop 11");
    expect(getValues(sheets[0])).toContain("FELIPA S. SUMER");
  });

  it("prints custom categories after the configured fund categories", () => {
    const customCategoriesByFund = {
      "501-carp": [{ description: "Special Assets", custom: true }]
    };
    const html = buildRpcppePrintHtml({
      summary: buildRpcppeSummaryRows({}),
      records: [{
        article: "Other",
        accountDescription: "Special Assets",
        description: "Custom asset",
        propertyNumber: "PN-002",
        unitOfMeasure: "Unit",
        unitValue: 200,
        printCategoryCustom: true
      }],
      reportDate: "2026-12-31",
      settings: DEFAULT_RPCPPE_PRINT_SETTINGS,
      fundKey: "501-carp",
      includeSummary: false,
      customCategoriesByFund
    });

    expect(html.match(/class="print-page cob-page/g)).toHaveLength(4);
    expect(html).toContain("<strong>Special Assets</strong>");
    expect(html).toContain("Custom asset");
  });

  it("configures sheets to open in page break preview and fit all columns on one page", () => {
    const sheetXml = '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:A1"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetData/><pageSetup paperSize="9" orientation="landscape"/></worksheet>';
    const feature = RPCPPE_PAGE_BREAK_PREVIEW_FEATURE.files.transform["xl/worksheets/sheet{id}.xml"];
    const transformedXml = feature.transform(sheetXml);
    const sheetViewAttributes = feature.transformElementAttributes("sheetView", { workbookViewId: 0 });
    const pageSetupAttributes = feature.transformElementAttributes("pageSetup", { orientation: "landscape" });
    const pageMarginAttributes = feature.transformElementAttributes("pageMargins", { left: 0.7 });

    expect(transformedXml).toContain('<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
    expect(transformedXml).toContain('view="pageBreakPreview"');
    expect(sheetViewAttributes.view).toBe("pageBreakPreview");
    expect(pageSetupAttributes).toMatchObject({ fitToWidth: 1, fitToHeight: 0, orientation: "landscape" });
    expect(pageMarginAttributes).toMatchObject({ left: 0.39, top: 0.39, right: 0.39, bottom: 0.39 });

    const sheetWithoutViews = feature.transform('<worksheet><dimension ref="A1:A1"/><sheetData/></worksheet>');
    expect(sheetWithoutViews).toContain('<dimension ref="A1:A1"/><sheetViews><sheetView view="pageBreakPreview" workbookViewId="0"/></sheetViews>');
    const sheetWithPageBreaks = feature.transform(sheetWithoutViews, { rpcppePageBreaks: [15, 30] });
    expect(sheetWithPageBreaks).toContain('<rowBreaks count="2" manualBreakCount="2"><brk id="15" max="16383" man="1"/><brk id="30" max="16383" man="1"/></rowBreaks>');
    const sheetWithDrawing = feature.transform(
      '<worksheet><sheetData/><drawing r:id="drawing"/></worksheet>',
      { rpcppePageBreaks: [15] }
    );
    expect(sheetWithDrawing.indexOf("<rowBreaks")).toBeLessThan(sheetWithDrawing.indexOf("<drawing"));
  });

  it("builds A4 summary and 501 COB print pages using the selected date and category title", () => {
    const summary = buildRpcppeSummaryRows({
      "501-cob": [{ accountCode: "201", newAccountCode: "1-06-01-010", accountDescription: "Land", unitValue: 1200 }],
      "501-lfps": [],
      "158-carp": [],
      "501-carp": []
    });
    const html = buildRpcppePrintHtml({
      summary,
      records: [{
        article: "Land",
        accountDescription: "Land",
        newAccountCode: "1-06-01-010",
        description: "Land (TCT No. 123)",
        propertyNumber: "PN-001",
        unitOfMeasure: "Unit",
        unitValue: 1200,
        propertyCardQuantity: 1,
        physicalCountQuantity: 1,
        shortageOverageQuantity: 0,
        shortageOverageValue: 0,
        remarks: "Main office"
      }],
      reportDate: "2026-12-31",
      settings: DEFAULT_RPCPPE_PRINT_SETTINGS
    });

    expect(html).toContain("@page{size:A4 landscape");
    expect(html).toContain("SUMMARY OF ANNUAL INVENTORY RPCPPE CY 2026");
    expect(html).toContain("as of December, 2026");
    expect(html).not.toContain("December 31, 2026");
    expect(html).toContain("501-PROJECT");
    expect(html).toContain("Land (1-06-01-010)");
    expect(html).toContain("ADELO JOEL D. ORATA");
    expect(html).toContain("Main office");
  });

  it("creates continuation pages for long 501 COB categories", () => {
    const records = Array.from({ length: 11 }, (_, index) => ({
      article: "Laptop",
      accountDescription: "Office Equipment",
      newAccountCode: "1-06-05-020",
      description: `Laptop ${index + 1}`,
      unitValue: 100
    }));
    const html = buildRpcppePrintHtml({
      summary: buildRpcppeSummaryRows({}),
      records,
      reportDate: "2026-12-31",
      settings: DEFAULT_RPCPPE_PRINT_SETTINGS
    });

    expect(html.match(/class="print-page cob-page/g)).toHaveLength(RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND["501-cob"].length + 1);
    expect(html).toContain("Laptop 11");
    expect(html).toContain("As at December, 2026");
  });

  it("prints one empty-or-populated COB report per account choice in form order", () => {
    const html = buildRpcppePrintHtml({
      summary: buildRpcppeSummaryRows({}),
      records: [],
      reportDate: "2026-12-31",
      settings: DEFAULT_RPCPPE_PRINT_SETTINGS,
      fundKey: "501-cob",
      includeSummary: false
    });

    expect(html.match(/class="print-page cob-page/g)).toHaveLength(RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND["501-cob"].length);
    expect(html.indexOf("Land (1-06-01-010)")).toBeLessThan(html.indexOf("Buildings (1-06-04-010)"));
    expect(html).not.toContain("Land Improvement");
    expect(html).toContain("Water Supply System (1-06-03-040)");
  });

  it("prints the selected non-process fund without including the summary", () => {
    const records = [{
      article: "Computer",
      accountDescription: "Office Equipment",
      newAccountCode: "1-06-05-020",
      description: "Fund-specific equipment",
      unitValue: 500
    }];
    const html = buildRpcppePrintHtml({
      summary: buildRpcppeSummaryRows({}),
      records,
      reportDate: "2026-12-31",
      settings: DEFAULT_RPCPPE_PRINT_SETTINGS,
      fundKey: "501-lfps",
      includeSummary: false
    });

    expect(html).toContain("<strong>501 LFPS</strong>");
    expect(html).toContain("Fund-specific equipment");
    expect(html).not.toContain("SUMMARY OF ANNUAL INVENTORY RPCPPE CY");
  });

  it("prints one empty-or-populated LFPS report per account choice in form order", () => {
    const html = buildRpcppePrintHtml({
      summary: buildRpcppeSummaryRows({}),
      records: [],
      reportDate: "2026-12-31",
      settings: DEFAULT_RPCPPE_PRINT_SETTINGS,
      fundKey: "501-lfps",
      includeSummary: false
    });

    expect(html.match(/class="print-page cob-page/g)).toHaveLength(RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND["501-lfps"].length);
    expect(html).not.toContain("Land (1-06-01-010)");
    expect(html).toContain("Furniture and Fixture (1-06-07-010)");
    expect(new Set(RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND["501-lfps"]).size).toBe(RPCPPE_DEFAULT_CATEGORY_CODES_BY_FUND["501-lfps"].length);
  });

  it.each([
    ["158-carp", 1, "Water Supply System (1-06-03-040)"],
    ["501-carp", 3, "Office Equipment (1-06-05-020)"]
  ])("prints only configured empty report categories for %s", (fundKey, pageCount, firstTitle) => {
    const html = buildRpcppePrintHtml({
      summary: buildRpcppeSummaryRows({}),
      records: [],
      reportDate: "2026-12-31",
      settings: DEFAULT_RPCPPE_PRINT_SETTINGS,
      fundKey,
      includeSummary: false
    });

    expect(html.match(/class="print-page cob-page/g)).toHaveLength(pageCount);
    expect(html).toContain(firstTitle);
    expect(html).not.toContain("Land (1-06-01-010)");
  });

  it("keeps older furniture entries under the corrected account choice in summary totals", () => {
    const summary = buildRpcppeSummaryRows({
      "501-cob": [{
        accountCode: "222",
        newAccountCode: "1-06-05-010",
        accountDescription: "Furniture and Fixtures",
        unitValue: 250
      }]
    });
    const furniture = summary.rows.find((row) => row.newAccountCode === "1-06-07-010");

    expect(furniture["501-cob"]).toBe(250);
  });

  it("restores editable print defaults from storage and falls back on invalid settings", () => {
    const storage = {
      getItem: (key) => key === RPCPPE_PRINT_SETTINGS_KEY
        ? JSON.stringify({ cobSignatories: [{ name: "CUSTOM NAME", title: "Custom Position" }] })
        : null
    };
    const restored = restoreRpcppePrintSettings(storage);
    expect(restored.cobSignatories[0]).toMatchObject({ name: "CUSTOM NAME", title: "Custom Position" });
    expect(restored.cobSignatories[1].name).toBe(DEFAULT_RPCPPE_PRINT_SETTINGS.cobSignatories[1].name);
    expect(restoreRpcppePrintSettings({ getItem: () => "invalid" })).toBe(DEFAULT_RPCPPE_PRINT_SETTINGS);
  });
});
