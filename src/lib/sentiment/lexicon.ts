/**
 * Rule-based sentiment lexicon. English + common Manglish (romanised Malayalam),
 * Malayalam script and a few Arabic words. Keep entries lowercase.
 */

export const POSITIVE: string[] = [
  // English
  "good", "great", "excellent", "amazing", "awesome", "delicious", "yummy", "tasty", "loved", "love",
  "perfect", "fresh", "friendly", "quick", "fast", "best", "nice", "fantastic", "superb", "heavenly",
  "wonderful", "creamy", "crispy", "worth", "recommend", "polite", "clean", "lovely", "must try",
  // Manglish
  "adipoli", "kidu", "polichu", "pwoli", "kollam", "nannayi", "super aanu", "rasam", "mass",
  // Malayalam script
  "അടിപൊളി", "കിടു", "കൊള്ളാം", "നല്ല", "സൂപ്പർ",
  // Arabic
  "ممتاز", "لذيذ", "رائع", "جميل", "حلو",
];

export const NEGATIVE: string[] = [
  // English
  "bad", "worst", "terrible", "awful", "stale", "soggy", "cold", "rude", "slow", "late", "dirty",
  "expensive", "overpriced", "pricey", "small", "bland", "disappointed", "disappointing", "never again",
  "waited", "waiting", "leaked", "spoiled", "sour", "hair", "too sweet", "not fresh", "poor", "horrible",
  "unhygienic", "melted", "broken", "wrong order", "missing",
  // Manglish
  "mosham", "kollilla", "pora", "chathi", "valiya vila", "thanuthu",
  // Malayalam script
  "മോശം", "കൊള്ളില്ല", "പോരാ",
  // Arabic
  "سيء", "بارد", "غالي", "متأخر",
];

/** Words that flip the polarity of the next 1-3 tokens. */
export const NEGATORS: string[] = ["not", "no", "never", "isn't", "wasn't", "didn't", "dont", "don't", "allathe", "illa", "ഇല്ല", "لا", "ما"];

/** Topic detection: topic -> keywords */
export const TOPICS: Record<string, string[]> = {
  taste: ["taste", "tasty", "flavour", "flavor", "delicious", "bland", "yummy", "rasam", "لذيذ", "രുചി"],
  sweetness: ["sweet", "sugar", "too sweet", "sugary"],
  freshness: ["fresh", "stale", "soggy", "spoiled", "old", "crispy", "not fresh"],
  service: ["service", "served", "order", "wrong order", "missing"],
  staff: ["staff", "rude", "polite", "friendly", "behaviour", "behavior", "waiter", "cashier"],
  wait_time: ["wait", "waited", "waiting", "slow", "late", "quick", "fast", "minutes", "delay"],
  price: ["price", "expensive", "overpriced", "pricey", "cheap", "worth", "value", "valiya vila", "غالي"],
  portion: ["portion", "small", "quantity", "size"],
  cleanliness: ["clean", "dirty", "hygiene", "unhygienic", "hair", "table was not clean"],
  packaging: ["packaging", "package", "box", "leaked", "leak", "spilled", "delivery"],
  temperature: ["cold", "warm", "melted", "hot"],
  ambience: ["ambience", "ambiance", "seating", "music", "place", "crowded", "parking"],
};

export const TOPIC_LABEL: Record<string, string> = {
  taste: "Taste",
  sweetness: "Sweetness",
  freshness: "Freshness",
  service: "Service",
  staff: "Staff",
  wait_time: "Wait time",
  price: "Price",
  portion: "Portion size",
  cleanliness: "Cleanliness",
  packaging: "Packaging",
  temperature: "Temperature",
  ambience: "Ambience",
};
