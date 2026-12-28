export type SectionKind = "summary" | "experience" | "skills" | "education" | "projects" | "other";

export interface Section {
  heading: string;
  kind: SectionKind;
  lines: string[];
}

export interface ParsedResume {
  header: string[];
  sections: Section[];
}

const HEADINGS: [SectionKind, RegExp][] = [
  ["summary", /^(professional |career )?(summary|profile|objective|about( me)?)$/i],
  ["experience", /^((work|professional|relevant) )?(experience|employment|work history)$|^employment history$/i],
  ["skills", /^((technical|core|key) )?(skills|competencies)( & tools| and tools)?$|^technologies$/i],
  ["education", /^(education|academic background|qualifications)$/i],
  ["projects", /^((personal|selected|key|academic) )?projects$/i],
  ["other", /^(certifications?|awards?|languages|publications|volunteering|interests|achievements|activities)$/i],
];

export function headingKind(line: string): SectionKind | null {
  const clean = line.trim().replace(/^#+\s*/, "").replace(/\s*:$/, "");
  return HEADINGS.find(([, re]) => re.test(clean))?.[0] ?? null;
}

export function parseResume(text: string): ParsedResume {
  const header: string[] = [];
  const sections: Section[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const kind = headingKind(line);
    if (kind) {
      sections.push({ heading: line.trim().replace(/^#+\s*/, "").replace(/\s*:$/, ""), kind, lines: [] });
    } else if (sections.length) {
      sections[sections.length - 1]!.lines.push(line);
    } else if (line.trim()) {
      header.push(line.trim());
    }
  }
  return { header, sections };
}

export const isBullet = (line: string) => /^\s*([-*•‣▪◦–]|\d+[.)])\s+/.test(line);
export const stripBullet = (line: string) => line.replace(/^\s*([-*•‣▪◦–]|\d+[.)])\s+/, "");

export function formatResume({ header, sections }: ParsedResume): string {
  const blocks = [header.join("\n")];
  for (const s of sections) {
    const body = s.lines.join("\n").replace(/^\n+|\n+$/g, "");
    blocks.push(`${s.heading.toUpperCase()}\n${body}`);
  }
  return blocks.filter((b) => b.trim()).join("\n\n");
}
