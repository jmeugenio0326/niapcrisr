import { describe, expect, it } from "vitest";
import {
  exportPurchaseOrdersCsv,
  formatPurchaseOrderAmount,
  makeSupplierDatabaseKey,
  normalizePurchaseOrderDate,
  parsePurchaseOrderSheetRows,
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

  it("creates Firebase-safe supplier keys and exports CSV safely", () => {
    expect(makeSupplierDatabaseKey("JE-ARVI. Supply")).not.toMatch(/[.#$/[\]]/);
    expect(exportPurchaseOrdersCsv([{ poNo: "=1+1", amount: "2960", supplier: "Test" }])).toContain("\"'=1+1\"");
    expect(formatPurchaseOrderAmount("2960")).toBe("2,960.00");
  });
});
