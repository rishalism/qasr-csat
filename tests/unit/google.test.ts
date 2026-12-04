import { describe, expect, it } from "vitest";
import { googleReviewUrl, parsePlaceId } from "@/lib/google";

const ID = "ChIJN1t_tDeuEmsRUsoyG83frY4";

describe("parsePlaceId", () => {
  it("accepts a bare Place ID", () => {
    expect(parsePlaceId(`  ${ID} `)).toBe(ID);
  });

  it("extracts the ID from a write-review link", () => {
    expect(parsePlaceId(`https://search.google.com/local/writereview?placeid=${ID}`)).toBe(ID);
  });

  it("extracts the ID from a Maps search link", () => {
    expect(parsePlaceId(`https://www.google.com/maps/search/?api=1&query=Qasr&query_place_id=${ID}`)).toBe(ID);
  });

  it("rejects text without an ID", () => {
    expect(parsePlaceId("https://maps.app.goo.gl/abc123")).toBeNull();
    expect(parsePlaceId("not an id!")).toBeNull();
    expect(parsePlaceId("")).toBeNull();
  });
});

describe("googleReviewUrl", () => {
  it("builds the write-review link", () => {
    expect(googleReviewUrl(ID)).toBe(`https://search.google.com/local/writereview?placeid=${ID}`);
  });
});
