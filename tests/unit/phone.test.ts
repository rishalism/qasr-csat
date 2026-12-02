import { describe, expect, it } from "vitest";
import { maskPhone, normalizePhone } from "@/lib/phone";

describe("phone", () => {
  it("defaults to India", () => {
    expect(normalizePhone("98470 12345")).toBe("+919847012345");
    expect(normalizePhone("+91 98470-12345")).toBe("+919847012345");
  });
  it("accepts gulf numbers with country code", () => {
    expect(normalizePhone("+971 50 123 4567")).toBe("+971501234567");
  });
  it("rejects junk", () => {
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });
  it("masks middle digits", () => {
    expect(maskPhone("+919847012345")).toBe("+91 98 •••••• 45");
  });
});
