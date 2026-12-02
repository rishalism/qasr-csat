import { describe, expect, it } from "vitest";
import { questionsForOutlet, validateAnswers, visibleQuestions } from "@/lib/questions/engine";
import type { Question } from "@/lib/types";

const KOCHI = "kochi";
const q = (over: Partial<Question> & Pick<Question, "id">): Question => ({
  outlet_id: null, type: "single", prompt: { en: over.id }, options: [], is_required: false,
  is_enabled: true, sort_order: 0, rating_min: 1, rating_max: 5, show_if: null, ...over,
});

const taste = q({ id: "taste", type: "emoji", sort_order: 1, is_required: true,
  options: [{ id: "yum", label: { en: "Yum" } }, { id: "meh", label: { en: "Meh" } }] });
const wrong = q({ id: "wrong", type: "multi", sort_order: 3, rating_max: 3,
  options: [{ id: "slow", label: { en: "Slow" } }, { id: "price", label: { en: "Price" } }] });
const wait = q({ id: "wait", type: "single", sort_order: 4, rating_max: 3,
  options: [{ id: "lt5", label: { en: "<5" } }], show_if: { question_id: "wrong", op: "includes", value: "slow" } });
const loved = q({ id: "loved", type: "multi", sort_order: 3, rating_min: 4,
  options: [{ id: "taste", label: { en: "Taste" } }] });
const kochiOnly = q({ id: "kochi", outlet_id: KOCHI, sort_order: 2 });
const disabled = q({ id: "off", is_enabled: false });
const prods = q({ id: "prods", type: "products", sort_order: 2 });
const all = [wait, loved, taste, wrong, kochiOnly, disabled, prods];

describe("questionsForOutlet", () => {
  it("includes global + own outlet, excludes disabled and other outlets, sorted", () => {
    expect(questionsForOutlet(all, KOCHI).map((x) => x.id)).toEqual(["taste", "kochi", "prods", "loved", "wrong", "wait"]);
    expect(questionsForOutlet(all, "calicut").map((x) => x.id)).not.toContain("kochi");
    expect(questionsForOutlet(all, KOCHI).map((x) => x.id)).not.toContain("off");
  });
});

describe("visibleQuestions", () => {
  const outlet = questionsForOutlet(all, "calicut");
  it("filters by rating band", () => {
    expect(visibleQuestions(outlet, 5, {}).map((x) => x.id)).toEqual(["taste", "prods", "loved"]);
    expect(visibleQuestions(outlet, 2, {}).map((x) => x.id)).toEqual(["taste", "prods", "wrong"]);
  });
  it("shows follow-ups only when the condition matches", () => {
    expect(visibleQuestions(outlet, 2, { wrong: ["slow"] }).map((x) => x.id)).toContain("wait");
    expect(visibleQuestions(outlet, 2, { wrong: ["price"] }).map((x) => x.id)).not.toContain("wait");
  });
  it("hides a follow-up when its parent is out of band", () => {
    expect(visibleQuestions(outlet, 5, { wrong: ["slow"] }).map((x) => x.id)).not.toContain("wait");
  });
  it("supports equals / not_equals on yes_no", () => {
    const yn = q({ id: "yn", type: "yes_no" });
    const f1 = q({ id: "f1", show_if: { question_id: "yn", op: "equals", value: false } });
    const f2 = q({ id: "f2", show_if: { question_id: "yn", op: "not_equals", value: false } });
    expect(visibleQuestions([yn, f1, f2], 3, { yn: false }).map((x) => x.id)).toEqual(["yn", "f1"]);
    expect(visibleQuestions([yn, f1, f2], 3, { yn: true }).map((x) => x.id)).toEqual(["yn", "f2"]);
  });
  it("returns nothing before a rating is picked", () => {
    expect(visibleQuestions(outlet, null, {})).toEqual([]);
  });
});

describe("validateAnswers", () => {
  const outlet = questionsForOutlet(all, KOCHI);
  const products = new Set(["p1"]);
  it("requires mandatory questions", () => {
    expect(validateAnswers(outlet, 5, {}, products).ok).toBe(false);
  });
  it("rejects unknown options and products", () => {
    expect(validateAnswers(outlet, 5, { taste: "nope" }, products).ok).toBe(false);
    expect(validateAnswers(outlet, 5, { taste: "yum", prods: ["p9"] }, products).ok).toBe(false);
  });
  it("drops answers to hidden questions", () => {
    const res = validateAnswers(outlet, 5, { taste: "yum", wrong: ["slow"], prods: ["p1"] }, products);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.answers).toEqual({ taste: "yum", prods: ["p1"] });
  });
});
