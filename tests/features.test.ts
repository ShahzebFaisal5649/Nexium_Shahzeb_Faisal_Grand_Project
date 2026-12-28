import { describe, expect, it } from "vitest";
import { analyze, splitJobSkills } from "../lib/analyze";
import { restore, toCsv } from "../lib/backup";
import { coverLetter } from "../lib/cover-letter";
import { compareLines } from "../lib/diff";
import { SAMPLE_JOB, SAMPLE_RESUME } from "../lib/sample";
import { createLocalStore } from "../lib/store/local";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};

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

describe("backup", () => {
  it("restores an export and keeps the resume link", async () => {
    const store = createLocalStore(memory());
    const file = JSON.stringify({
      resumes: [{ id: "old", title: "CV", content: "text" }],
      applications: [{ company: "A", role: "B", status: "saved", matchScore: 50, resumeId: "old", jobDescription: "", jobUrl: "javascript:alert(1)", notes: "" }],
    });
    expect(await restore(file, store)).toEqual({ resumes: 1, applications: 1 });
    const [application] = await store.listApplications();
    expect(application!.resumeId).toBe((await store.listResumes())[0]!.id);
    expect(application!.jobUrl).toBe("");
    await expect(restore("{}", store)).rejects.toThrow("not a Resume Tailor export");
  });

  it("neutralises spreadsheet formulas in CSV", () => {
    const csv = toCsv([{ company: "=1+1", role: 'a "b"', status: "saved", matchScore: null, createdAt: "2026-01-02T00:00:00Z", jobUrl: "", notes: "" } as never]);
    expect(csv).toContain(`"'=1+1","a ""b""","saved",""`);
  });
});
