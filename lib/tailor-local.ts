import { analyze } from "./analyze";
import { formatResume, isBullet, parseResume, type Section } from "./resume";
import { mentions } from "./skills";

export interface TailorResult {
  content: string;
  changes: string[];
  engine: "gemini" | "local";
  notice?: string;
}

export interface TailorInput {
  resume: string;
  jobDescription: string;
  role: string;
  company: string;
}

const relevance = (text: string, terms: string[]) =>
  terms.filter((t) => mentions(text, t)).length;

/** Stable sort, most relevant first. */
const byRelevance = <T>(items: T[], score: (item: T) => number) =>
  items
    .map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((x) => x.item);

/** Reorders bullets inside each run of consecutive bullets, so entries never swap bullets. */
function reorderBullets(lines: string[], terms: string[]): string[] {
  const out: string[] = [];
  let run: string[][] = [];
  const flush = () => {
    out.push(...byRelevance(run, (b) => relevance(b.join(" "), terms)).flat());
    run = [];
  };
  for (const line of lines) {
    if (isBullet(line)) run.push([line]);
    else if (run.length && /^\s{2,}\S/.test(line)) run[run.length - 1]!.push(line);
    else {
      flush();
      out.push(line);
    }
  }
  flush();
  return out;
}

function reorderSkillLine(line: string, terms: string[]): string {
  const match = line.match(/^(\s*(?:[-*•]\s+)?(?:[^:,|]{1,40}:\s*)?)(.*)$/);
  if (!match) return line;
  const [, prefix = "", list = ""] = match;
  const separator = list.includes("|") ? " | " : list.includes("•") ? " • " : ", ";
  // Split on separators that are not inside brackets.
  const items = list.split(/\s*[,|•;]\s*(?![^()]*\))/).filter(Boolean);
  if (items.length < 2) return line;
  return prefix + byRelevance(items, (i) => relevance(i, terms)).join(separator);
}

/** Rule-based tailoring. It only reorders and summarises what is already in the resume. */
export function tailorLocally({ resume, jobDescription, role, company }: TailorInput): TailorResult {
  const { matchedSkills } = analyze(resume, jobDescription);
  const parsed = parseResume(resume);
  const changes: string[] = [];

  if (!parsed.sections.length) {
    return {
      content: resume,
      changes: ["No section headings found. Add headings such as Summary, Experience and Skills, then try again."],
      engine: "local",
    };
  }

  const sections: Section[] = parsed.sections.map((s) => {
    const next =
      s.kind === "skills"
        ? s.lines.map((l) => reorderSkillLine(l, matchedSkills))
        : s.kind === "experience" || s.kind === "projects"
          ? reorderBullets(s.lines, matchedSkills)
          : s.lines;
    if (next.join("\n") !== s.lines.join("\n")) {
      changes.push(
        s.kind === "skills"
          ? `Moved the skills this job asks for to the front of "${s.heading}".`
          : `Moved the most relevant bullets to the top in "${s.heading}".`,
      );
    }
    return { ...s, lines: next };
  });

  // A resume tailored before already has the line: replace it rather than stacking a second one.
  for (const s of sections) {
    if (s.kind === "summary") s.lines = s.lines.filter((l) => !l.startsWith("Relevant strengths"));
  }

  if (matchedSkills.length) {
    const target = [role.trim() && `the ${role.trim()} role`, company.trim() && `at ${company.trim()}`]
      .filter(Boolean)
      .join(" ");
    const sentence = `Relevant strengths${target ? ` for ${target}` : ""}: ${matchedSkills.slice(0, 6).join(", ")}.`;
    const summary = sections.find((s) => s.kind === "summary");
    if (summary) {
      summary.lines = [...summary.lines.join("\n").trim().split("\n"), sentence].filter(Boolean);
    } else {
      sections.unshift({ heading: "Summary", kind: "summary", lines: [sentence] });
    }
    changes.push("Added one summary line naming skills that are already on your resume.");
  }

  if (!changes.length) changes.push("Nothing to reorder: no skills from this job were found on your resume.");

  return { content: formatResume({ header: parsed.header, sections }), changes, engine: "local" };
}
