// Plain rules for judging one resume line. No model involved, so the advice is the same every time.
import { isBullet, parseResume, stripBullet } from "./resume";
import { findSkills, mentions } from "./skills";

const WEAK = /^(responsible for|worked on|helped( with| to)?|assisted( with| in)?|involved in|tasked with|duties (included|include)|participated in)\b/i;
const FIGURE = /\d|\b(half|double|doubled|tripled)\b/i;

export interface Advice {
  strength: "strong" | "fair" | "weak";
  tips: string[];
  skills: string[];
}

export function coach(line: string): Advice {
  const text = stripBullet(line).trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  const tips: string[] = [];
  if (WEAK.test(text)) tips.push("Open with what you did, for example Built, Cut or Led.");
  if (!FIGURE.test(text)) tips.push("Add a real number if you have one: how many, how much, how often.");
  if (words < 6) tips.push("Say a little more: what changed because of your work?");
  if (words > 32) tips.push("Cut it down. One line of thought reads best.");
  return { strength: !tips.length ? "strong" : tips.length === 1 && !WEAK.test(text) ? "fair" : "weak", tips, skills: findSkills(text) };
}

/** The bullet lines of the experience and project sections. */
export const resumeBullets = (resume: string) =>
  parseResume(resume)
    .sections.filter((s) => s.kind === "experience" || s.kind === "projects")
    .flatMap((s) => s.lines.filter(isBullet).map((l) => stripBullet(l).trim()))
    .filter(Boolean);

/** Saved achievements that mention a skill the advert asks for and are not already on the resume. */
export function suggestBullets<T extends { text: string }>(bank: T[], resume: string, job: string, max = 4) {
  const wanted = findSkills(job);
  const here = resume.toLowerCase();
  return bank
    .filter((b) => !here.includes(b.text.trim().toLowerCase()))
    .map((item) => ({ item, skills: wanted.filter((s) => mentions(item.text, s)) }))
    .filter((x) => x.skills.length)
    .sort((a, b) => b.skills.length - a.skills.length)
    .slice(0, max);
}

/** Puts a line at the top of the first experience (or projects) bullet list. */
export function addBullet(resume: string, text: string): string {
  const lines = resume.split("\n");
  let section = "";
  for (let i = 0; i < lines.length; i++) {
    const found = parseResume(lines[i]!).sections[0];
    if (found) section = found.kind;
    else if ((section === "experience" || section === "projects") && isBullet(lines[i]!)) {
      lines.splice(i, 0, `- ${text}`);
      return lines.join("\n");
    }
  }
  return `${resume.trimEnd()}\n\nPROJECTS\n- ${text}`;
}
