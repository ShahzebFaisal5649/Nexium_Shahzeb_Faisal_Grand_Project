import { describe, expect, it } from "vitest";
import { analyze, splitJobSkills } from "@/lib/analyze";
import { inventedClaims } from "@/lib/guard";
import { parseResume } from "@/lib/resume";
import { EXAMPLE_JOB as SAMPLE_JOB, EXAMPLE_RESUME as SAMPLE_RESUME } from "@/lib/example";
import { findSkills } from "@/lib/skills";
import { tailorLocally } from "@/lib/tailor-local";
import { safeUrl } from "@/lib/url";

const input = { resume: SAMPLE_RESUME, jobDescription: SAMPLE_JOB, role: "Full-Stack Developer", company: "Lumen" };

describe("skills", () => {
  it("handles names with symbols and aliases", () => {
    expect(findSkills("C++, C#, .NET, NodeJS and Postgres")).toEqual(
      expect.arrayContaining(["C++", "C#", ".NET", "Node.js", "PostgreSQL"]),
    );
  });
  it("does not match inside other words or everyday English", () => {
    expect(findSkills("We express interest in JavaScripting and excel at it")).toEqual([]);
  });
});

describe("match score", () => {
  it("lists matched and missing skills, weighting nice-to-have separately", () => {
    const a = analyze(SAMPLE_RESUME, SAMPLE_JOB);
    expect(a.matchedSkills).toEqual(expect.arrayContaining(["React", "TypeScript", "Docker"]));
    expect(a.missingSkills).toEqual(["AWS", "CI/CD"]);
    expect(a.optionalMissing).toEqual(["GraphQL", "Kubernetes"]);
    expect(a.score).toBeGreaterThan(50);
    expect(a.score).toBeLessThan(100);
  });
  it("separates optional skills written on one line", () => {
    expect(splitJobSkills("Must know Python.\nKubernetes is a plus.")).toEqual({
      required: ["Python"],
      optional: ["Kubernetes"],
    });
  });
  it("scores zero for empty or unreadable input", () => {
    expect(analyze("", SAMPLE_JOB).score).toBe(0);
    expect(analyze(SAMPLE_RESUME, "").score).toBe(0);
    expect(analyze(SAMPLE_RESUME, "zzz").score).toBe(0);
  });
});

describe("local tailoring", () => {
  const result = tailorLocally(input);

  it("invents nothing", () => {
    expect(inventedClaims(`${SAMPLE_RESUME}\n${input.role}`, result.content)).toEqual([]);
    expect(result.content).not.toMatch(/\bAWS\b|GraphQL|Kubernetes/);
  });
  it("keeps every original bullet and moves relevant ones up", () => {
    for (const line of SAMPLE_RESUME.split("\n").filter((l) => l.startsWith("- "))) {
      expect(result.content).toContain(line);
    }
    expect(result.content.indexOf("customer dashboard")).toBeLessThan(result.content.indexOf("onboarding sessions"));
  });
  it("keeps bullets inside their own job", () => {
    expect(result.content.indexOf("booking product")).toBeGreaterThan(result.content.indexOf("Bluepeak"));
  });
  it("leaves unstructured text alone", () => {
    expect(tailorLocally({ ...input, resume: "just a line" }).content).toBe("just a line");
  });
  it("reads the sample into sections", () => {
    expect(parseResume(SAMPLE_RESUME).sections.map((s) => s.kind)).toEqual([
      "summary", "experience", "skills", "education",
    ]);
  });
});

describe("safety helpers", () => {
  it("only allows web links", () => {
    expect(safeUrl("javascript:alert(1)")).toBe("");
    expect(safeUrl("https://example.com/job")).toBe("https://example.com/job");
  });
});
