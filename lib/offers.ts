import type { Offer } from "./types";

/** Base plus bonus for a year, or null when neither has been entered. */
export function yearTotal(offer: Offer | null): number | null {
  if (!offer || (offer.base === null && offer.bonus === null)) return null;
  return (offer.base ?? 0) + (offer.bonus ?? 0);
}
