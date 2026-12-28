import { describe, expect, it } from "vitest";
import { analyze, splitJobSkills } from "../lib/analyze";
import { toCsv } from "../lib/csv";
import { coverLetter } from "../lib/cover-letter";
import { compareLines } from "../lib/diff";
import { EXAMPLE_JOB as SAMPLE_JOB, EXAMPLE_RESUME as SAMPLE_RESUME } from "../lib/example";
import { localDay, notices } from "../lib/notices";
import { prepQuestions } from "../lib/prep";

describe("job parsing", () => {
  it("treats a hyphenated heading and bare skill lines as nice to have", () => {
    for (const job of ["Requirements:\n- React\n\nNice-to-have:\n- GraphQL", "Requirements\nReact\n\nNice to have\nGraphQL"]) {
      expect(splitJobSkills(job)).toEqual({ required: ["React"], optional: ["GraphQL"] });
    }
  });

  it("returns to required after the optional section", () => {
    expect(splitJobSkills("Preferred:\n- Redis\nRequirements:\n- Python").required).toEqual(["Python"]);
  });

  it("matches keywords as whole words", () => {
    const result = analyze("I run a platform.", "form form");
    expect(result.missingKeywords).toContain("form");
  });
});

describe("cover letter", () => {
  it("only quotes bullets that are on the resume", () => {
    const letter = coverLetter(SAMPLE_RESUME, SAMPLE_JOB, "Developer", "Lumen");
    expect(letter).toContain("Dear Lumen hiring team,");
    expect(letter).toContain("Alex Rivera");
    for (const line of letter.split("\n").filter((l) => l.startsWith("- "))) expect(SAMPLE_RESUME).toContain(line);
  });
});

describe("compareLines", () => {
  it("tells new lines from moved ones", () => {
    const result = compareLines("a\nb\nc", "c\na\nb\nd").map((r) => r.change);
    expect(result).toEqual(["moved", "same", "same", "new"]);
  });
});

describe("csv", () => {
  it("neutralises spreadsheet formulas", () => {
    const csv = toCsv([{ company: "=1+1", role: 'a "b"', status: "saved", matchScore: null, createdAt: "2026-01-02T00:00:00Z", jobUrl: "", notes: "" } as never]);
    expect(csv).toContain(`"'=1+1","a ""b""","saved",""`);
  });
});

describe("reminders", () => {
  const now = new Date("2026-03-10T12:00:00Z");
  const job = (extra: object) => ({ id: "1", company: "Lumen", status: "applied", followUpOn: null, interviewAt: null, ...extra }) as never;
  it("lists due follow-ups and interviews within a week", () => {
    expect(notices([job({ followUpOn: localDay(now) })], now)).toHaveLength(1);
    expect(notices([job({ followUpOn: "2026-04-01" })], now)).toHaveLength(0);
    expect(notices([job({ interviewAt: "2026-03-14T09:00:00Z" })], now)).toHaveLength(1);
    expect(notices([job({ interviewAt: "2026-03-30T09:00:00Z" })], now)).toHaveLength(0);
    expect(notices([job({ followUpOn: "2026-01-01", status: "rejected" })], now)).toHaveLength(0);
  });
});

describe("interview preparation", () => {
  it("separates skills the resume shows from those it does not", () => {
    const questions = prepQuestions("React and Kubernetes", "I use React", "Lumen");
    expect(questions.find((q) => q.question.includes("React"))!.basis).toContain("on your resume");
    expect(questions.find((q) => q.question.includes("Kubernetes"))!.basis).toContain("not on your resume");
  });
});
