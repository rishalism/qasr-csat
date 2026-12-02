import { describe, expect, it } from "vitest";
import { analyze, detectTopics, scoreText } from "@/lib/sentiment/analyze";

describe("scoreText", () => {
  it("scores english", () => {
    expect(scoreText("The kunafa was delicious and fresh")).toBeGreaterThan(0);
    expect(scoreText("Kunafa was soggy and cold")).toBeLessThan(0);
  });
  it("handles negation", () => {
    expect(scoreText("not good at all")).toBeLessThan(0);
    expect(scoreText("never slow here")).toBeGreaterThan(0);
  });
  it("handles manglish, malayalam and arabic", () => {
    expect(scoreText("milk cake adipoli")).toBeGreaterThan(0);
    expect(scoreText("service mosham aayirunnu")).toBeLessThan(0);
    expect(scoreText("കുനാഫ അടിപൊളി")).toBeGreaterThan(0);
    expect(scoreText("الحلى لذيذ")).toBeGreaterThan(0);
  });
});

describe("analyze", () => {
  it("anchors on rating", () => {
    expect(analyze({ rating: 5, texts: [], tags: [] }).sentiment).toBe("positive");
    expect(analyze({ rating: 1, texts: [], tags: [] }).sentiment).toBe("negative");
    expect(analyze({ rating: 3, texts: [], tags: [] }).sentiment).toBe("neutral");
  });
  it("lets text pull a 3 star either way", () => {
    expect(analyze({ rating: 3, texts: ["rude staff, waited forever, stale cake"], tags: [] }).sentiment).toBe("negative");
    expect(analyze({ rating: 3, texts: ["delicious, fresh and friendly"], tags: [] }).sentiment).toBe("positive");
  });
  it("never labels 1-2 star positive", () => {
    expect(analyze({ rating: 2, texts: ["great amazing best delicious"], tags: [{ polarity: "pos" }] }).sentiment).not.toBe("positive");
  });
  it("collects topics from tags and text", () => {
    const r = analyze({ rating: 2, texts: ["Waited 25 minutes and the box leaked"], tags: [{ polarity: "neg", topic: "staff" }] });
    expect(r.topics).toEqual(expect.arrayContaining(["staff", "wait_time", "packaging"]));
  });
});

describe("detectTopics", () => {
  it("finds multiple topics", () => {
    expect(detectTopics("too sweet and overpriced")).toEqual(expect.arrayContaining(["sweetness", "price"]));
  });
});
