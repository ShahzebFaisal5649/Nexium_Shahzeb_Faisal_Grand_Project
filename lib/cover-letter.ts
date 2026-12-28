import { analyze } from "./analyze";
import { isBullet, parseResume, stripBullet } from "./resume";
import { mentions } from "./skills";

/** A starting draft built only from lines already on the resume. */
export function coverLetter(resume: string, job: string, role: string, company: string): string {
  const { header, sections } = parseResume(resume);
  const { matchedSkills } = analyze(resume, job);
  const bullets = sections
    .filter((s) => s.kind === "experience" || s.kind === "projects")
    .flatMap((s) => s.lines.filter(isBullet).map(stripBullet));
  const best = bullets
    .map((text, index) => ({ text, index, hits: matchedSkills.filter((s) => mentions(text, s)).length }))
    .sort((a, b) => b.hits - a.hits || a.index - b.index)
    .slice(0, 3);

  const position = role.trim() ? `the ${role.trim()} position` : "this position";
  const at = company.trim() ? ` at ${company.trim()}` : "";
  return [
    `Dear ${company.trim() ? `${company.trim()} hiring team` : "hiring team"},`,
    "",
    `I am applying for ${position}${at}.` +
      (matchedSkills.length ? ` Your advert asks for ${matchedSkills.slice(0, 5).join(", ")}, which I have on my resume.` : ""),
    ...(best.length ? ["", "Some work that relates to it:", ...best.map((b) => `- ${b.text}`)] : []),
    "",
    "[Say in your own words why this role and this company interest you.]",
    "",
    "Thank you for your time. I would be glad to talk it through.",
    "",
    "Kind regards,",
    header[0] ?? "[Your name]",
  ].join("\n");
}
