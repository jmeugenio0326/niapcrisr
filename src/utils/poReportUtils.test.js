import { describe, expect, it } from "vitest";
import { formatPoReportDatabaseDate, formatPoReportDate, getLocalDateInputValue } from "./poReportUtils";

describe("PO report date formatting", () => {
  it("creates the database date key from the local calendar date", () => {
    expect(formatPoReportDatabaseDate(new Date(2026, 11, 14))).toBe("Dec-14-2026");
    expect(getLocalDateInputValue(new Date(2026, 11, 14))).toBe("2026-12-14");
  });

  it("formats the selected report date and preserves invalid input", () => {
    expect(formatPoReportDate("2026-12-14")).toBe("December 14, 2026");
    expect(formatPoReportDate("2026-02-30")).toBe("2026-02-30");
  });
});
