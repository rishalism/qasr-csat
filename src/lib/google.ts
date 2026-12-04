/** Google Place IDs are URL-safe base64-ish strings, e.g. "ChIJN1t_tDeuEmsRUsoyG83frY4". */
const PLACE_ID = /^[A-Za-z0-9_-]{10,255}$/;

/**
 * Accepts a bare Place ID or any Google link that carries one
 * (…/writereview?placeid=…, …?query_place_id=…, …place_id:…), so staff can paste either.
 * Returns null when no valid Place ID can be found.
 */
export function parsePlaceId(input: string): string | null {
  const s = input.trim();
  if (PLACE_ID.test(s)) return s;
  const m = s.match(/(?:placeid=|query_place_id=|place_id[:=])([A-Za-z0-9_-]+)/i);
  return m && PLACE_ID.test(m[1]) ? m[1] : null;
}

/** With "positive reviews only" on, the Google link is offered from this rating up. */
export const GOOGLE_POSITIVE_MIN_RATING = 4;

/** Opens Google's "write a review" form for the place, with the star picker already showing. */
export function googleReviewUrl(placeId: string): string {
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;
}
