import { describe, expect, it } from "vitest";
import { isValidPassword, sanitizeEmail, validateFileType } from "./validation";

describe("workspace input validation", () => {
  it("normalizes email addresses and rejects malformed or oversized values", () => {
    expect(sanitizeEmail("  Person@Example.org ")).toBe("person@example.org");
    for (const bad of [null, 42, "a@@example.org", "no domain", "a".repeat(250) + "@example.org"]) {
      expect(sanitizeEmail(bad)).toBeNull();
    }
  });

  it("checks the minimum length and bcrypt's byte limit for both scripts", () => {
    for (const bad of [null, 12345678, "1".repeat(7), "a".repeat(73), "س".repeat(37)]) {
      expect(isValidPassword(bad)).toBe(false);
    }
    for (const valid of ["1".repeat(8), "a".repeat(72), "س".repeat(36)]) {
      expect(isValidPassword(valid)).toBe(true);
    }
  });

  it("checks the final extension and rejects mismatched declared types", () => {
    expect(validateFileType("report.PDF", "application/pdf")).toBe("pdf");
    expect(validateFileType("archive.zip", "")).toBe("zip");
    expect(validateFileType("photo.png", "image/jpeg")).toBeNull();
    expect(validateFileType("report.pdf.exe", "")).toBeNull();
    expect(validateFileType("report.constructor", "")).toBeNull();
    expect(validateFileType("png", "image/png")).toBeNull();
  });
});
