import { isBullet, parseResume } from "./resume";
import { findSkills, mentions } from "./skills";

export interface Check {
  label: string;
  ok: boolean;
  tip: string;
}

export interface Analysis {
  score: number;
  skillScore: number | null;
  keywordScore: number | null;
  atsScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  optionalMissing: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  checks: Check[];
}

const STOP = new Set(
  `about above across after all also an and any are as at be because been being best both but by can candidate
  company could day do does each etc experience experienced for from full good great has have help how if in
  including into is it its job join knowledge looking make may more most must need new nice not of on one or other
  our out over own plus preferred required requirements responsibilities role should skills so some strong such
  team teams than that the their them then there these they this those through to tools under up us use used using
  very was we well were what when where which while who will with within work working would years you your
  ability able apply benefits build building develop developing developer engineer ideal offer position senior junior
  least like love want seeking hiring salary remote hybrid office time environment`.split(/\s+/),
);

const OPTIONAL_HEADING = /(nice[- ]to[- ]have|preferred|bonus|a plus|desirable|good to have)/i;
const OTHER_HEADING = /^(requirements|required|must[- ]haves?|responsibilities|qualifications|about|what you|you (will|have)|skills)\b/i;

/** Skills listed under "nice to have" style headings (or on a line that says so) count for less. */
export function splitJobSkills(job: string): { required: string[]; optional: string[] } {
  const required: string[] = [];
  const optional: string[] = [];
  let inOptional = false;
  for (const line of job.split("\n")) {
    const text = line.trim();
    // A heading switches the section: "Nice-to-have:", "Preferred", "Requirements" and so on.
    // A bare skill on its own line is not a heading.
    const heading =
      !/^[-*•]\s/.test(text) && text.length > 0 && text.length <= 60 &&
      (/:$/.test(text) || OTHER_HEADING.test(text) || (OPTIONAL_HEADING.test(text) && !/[.,]/.test(text)));
    if (heading) inOptional = OPTIONAL_HEADING.test(text);
    // A full sentence that is not a bullet ends the optional list.
    else if (text.length > 80 && !/^[-*•]\s/.test(text)) inOptional = false;
    const bucket = inOptional || OPTIONAL_HEADING.test(line) ? optional : required;
    bucket.push(line);
  }
  const must = findSkills(required.join("\n"));
  const nice = findSkills(optional.join("\n")).filter((s) => !must.includes(s));
  return { required: must, optional: nice };
}

export function extractKeywords(job: string, exclude: string[], max = 12): string[] {
  const skip = new Set(exclude.flatMap((s) => s.toLowerCase().split(/[^a-z0-9]+/)));
  const counts = new Map<string, number>();
  for (const word of job.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? []) {
    const w = word.replace(/^-+|-+$/g, "");
    if (STOP.has(w) || skip.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([w]) => w);
}

/** A run of at least eight digits that is not just a span of years such as "2022 - 2023". */
export const hasPhone = (text: string) =>
  (text.replace(/\b(19|20)\d\d\s*[-\u2013]\s*(19|20)\d\d\b/g, " ").match(/\+?\(?\d[\d ()-]{6,}\d/g) ?? []).some(
    (m) => m.replace(/\D/g, "").length >= 8,
  );

export function atsChecks(resume: string): Check[] {
  const { sections } = parseResume(resume);
  const has = (kind: string) => sections.some((s) => s.kind === kind && s.lines.some((l) => l.trim()));
  const words = resume.split(/\s+/).filter(Boolean).length;
  const bullets = resume.split("\n").filter(isBullet);
  return [
    { label: "Email address", ok: /[\w.+-]+@[\w-]+\.[\w.]+/.test(resume), tip: "Add an email address near your name." },
    { label: "Phone number", ok: hasPhone(resume), tip: "Add a phone number." },
    { label: "Experience section", ok: has("experience"), tip: "Add a heading called Experience." },
    { label: "Skills section", ok: has("skills"), tip: "Add a heading called Skills." },
    { label: "Education section", ok: has("education"), tip: "Add a heading called Education." },
    {
      label: "Measurable results",
      ok: bullets.some((b) => /\d+\s*(%|x\b|\+|users|customers|ms\b|hours|k\b)|[$£€]\s?\d/i.test(b)),
      tip: "Put a real number in at least one bullet (%, users, time saved).",
    },
    { label: "Sensible length (120-900 words)", ok: words >= 120 && words <= 900, tip: `Your resume has ${words} words.` },
  ];
}

const ratio = (hit: number, total: number) => (total ? Math.round((hit / total) * 100) : null);

export function analyze(resume: string, job: string): Analysis {
  const { required, optional } = splitJobSkills(job);
  const matchedSkills = [...required, ...optional].filter((s) => mentions(resume, s));
  const missingSkills = required.filter((s) => !mentions(resume, s));
  const optionalMissing = optional.filter((s) => !mentions(resume, s));

  // Required skills weigh 1, nice-to-have skills weigh 0.5.
  const total = required.length + optional.length * 0.5;
  const hit = required.length - missingSkills.length + (optional.length - optionalMissing.length) * 0.5;
  const skillScore = ratio(hit, total);

  const keywords = extractKeywords(job, [...required, ...optional]);
  // Whole words only (plural allowed), so "form" is not found inside "platform".
  const words = new Set(resume.toLowerCase().match(/[a-z][a-z-]*/g) ?? []);
  const has = (k: string) => words.has(k) || words.has(`${k}s`) || words.has(k.replace(/s$/, ""));
  const matchedKeywords = keywords.filter(has);
  const missingKeywords = keywords.filter((k) => !has(k));
  const keywordScore = ratio(matchedKeywords.length, keywords.length);

  const checks = atsChecks(resume);
  const atsScore = ratio(checks.filter((c) => c.ok).length, checks.length) ?? 0;

  // Weights are redistributed when the job text gives nothing to measure.
  const parts: [number | null, number][] = [
    [skillScore, 0.65],
    [keywordScore, 0.2],
    [atsScore, 0.15],
  ];
  const used = parts.filter((p): p is [number, number] => p[0] !== null);
  const jobUnreadable = skillScore === null && keywordScore === null;
  const score =
    !resume.trim() || !job.trim() || jobUnreadable
      ? 0
      : Math.round(used.reduce((sum, [v, w]) => sum + v * w, 0) / used.reduce((sum, [, w]) => sum + w, 0));

  return {
    score,
    skillScore,
    keywordScore,
    atsScore,
    matchedSkills,
    missingSkills,
    optionalMissing,
    matchedKeywords,
    missingKeywords,
    checks,
  };
}
