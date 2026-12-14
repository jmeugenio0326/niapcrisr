import { describe, expect, it } from "vitest";
import {
  buildPurchaseOrderSpreadsheetData,
  formatPurchaseOrderAmount,
  getPurchaseOrderColumnWidths,
  makeSupplierDatabaseKey,
  normalizePurchaseOrderDate,
  parsePurchaseOrderSheetRows,
  selectPurchaseOrderSheetRows,
  validatePurchaseOrder
} from "./purchaseOrderUtils";

describe("purchase order utilities", () => {
  it("maps spreadsheet headers and normalizes dates and amounts", () => {
    const records = parsePurchaseOrderSheetRows([
      ["PO NO.", "DATE", "DATE RECIEVED", "PR NO.", "DATE PR", "Amount", "SUPPLIER", "ADDRESS", "TIN"],
      ["2026-01-02", "1/29/2026", "1/29/2026", "2025-09-535", "9/10/2025", "123,300.00", "JM'S ELECTRONIC REPAIR SHOP", "BAYOMBONG, NUEVA VIZCAYA", "404-388-920-000"]
    ]);

    expect(records[0]).toEqual({
      poNo: "2026-01-02",
      date: "2026-01-29",
      dateReceived: "2026-01-29",
      prNo: "2025-09-535",
      datePr: "2025-09-10",
      amount: "123300",
      supplier: "JM'S ELECTRONIC REPAIR SHOP",
      address: "BAYOMBONG, NUEVA VIZCAYA",
      tin: "404-388-920-000"
    });
  });

  it("selects the worksheet containing the purchase order headers", () => {
    const workbook = [
      { sheet: "Cover", data: [["NIA Property Hub"]] },
      { sheet: "PO-2026", data: [
        ["PO NO.", "DATE", "DATE RECEIVED", "PR NO.", "DATE PR", "Amount", "SUPPLIER", "ADDRESS", "TIN"],
        ["2026-01-02", "1/29/2026", "1/29/2026", "2025-09-535", "9/10/2025", "123,300.00", "SUPPLIER", "ADDRESS", "TIN"]
      ] }
    ];

    expect(parsePurchaseOrderSheetRows(selectPurchaseOrderSheetRows(workbook))).toHaveLength(1);
  });

  it("validates required fields and amount values", () => {
    expect(validatePurchaseOrder({})).toContain("PO NO.");
    expect(validatePurchaseOrder({
      poNo: "2026-01-02",
      date: "2026-01-29",
      dateReceived: "2026-01-29",
      prNo: "2025-09-535",
      datePr: "2025-09-10",
      amount: "invalid",
      supplier: "MERZ KITCHENETTE"
    })).toBe("Amount must be a valid non-negative number.");
  });

  it("builds Excel export rows with typed amounts and content-sized columns", () => {
    const records = [{
      poNo: "=1+1",
      date: "2026-01-29",
      dateReceived: "2026-01-29",
      prNo: "2025-09-535",
      datePr: "2025-09-10",
      amount: "2960",
      supplier: "A supplier name that is longer than its heading",
      address: "BAYOMBONG, NUEVA VIZCAYA",
      tin: "404-388-920-000"
    }];
    const data = buildPurchaseOrderSpreadsheetData(records);

    expect(makeSupplierDatabaseKey("JE-ARVI. Supply")).not.toMatch(/[.#$/[\]]/);
    expect(data[1][0]).toMatchObject({ type: String, value: "=1+1" });
    expect(data[1][5]).toMatchObject({ type: Number, value: 2960, format: "#,##0.00" });
    expect(getPurchaseOrderColumnWidths(records)[6].width).toBeGreaterThan("SUPPLIER".length);
    expect(formatPurchaseOrderAmount("2960")).toBe("2,960.00");
  });
});
