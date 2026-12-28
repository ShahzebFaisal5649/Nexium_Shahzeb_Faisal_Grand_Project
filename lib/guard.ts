import { findSkills, mentions } from "./skills";

const numbers = (text: string) =>
  new Set((text.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]+$/, "").replace(/,/g, "")));

/**
 * Lists claims in an AI draft that the original resume does not support:
 * skills it never mentioned and numbers it never stated.
 */
export function inventedClaims(original: string, draft: string): string[] {
  const skills = findSkills(draft).filter((s) => !mentions(original, s));
  const known = numbers(original);
  const figures = [...numbers(draft)].filter((n) => !known.has(n));
  return [...skills, ...figures];
}
