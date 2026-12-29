import { describe, expect, it } from "vitest";
import { atsChecks, hasPhone } from "@/lib/analyze";
import { addBullet, coach, resumeBullets, suggestBullets } from "@/lib/coach";
import { EXAMPLE_JOB, EXAMPLE_RESUME } from "@/lib/example";
import { entries, toIcs } from "@/lib/ics";
import { funnel, sentThisWeek } from "@/lib/insights";
import { tailorLocally } from "@/lib/tailor-local";
import type { Application, HistoryEvent, Task } from "@/lib/types";

const app = (over: Partial<Application>): Application => ({
  id: "a", company: "Lumen", role: "Developer", status: "applied", matchScore: 60, resumeId: null, jobDescription: "", jobUrl: "",
  location: "", salary: "", contact: "", notes: "", appliedOn: "2026-03-02", followUpOn: null, interviewAt: null, prep: {}, offer: null,
  createdAt: "2026-03-01T00:00:00.000Z", updatedAt: "2026-03-01T00:00:00.000Z", ...over,
});

describe("screening checks", () => {
  it("does not mistake a span of years for a phone number", () => {
    expect(hasPhone("Developer, 2022 - 2023")).toBe(false);
    expect(hasPhone("+1 555 0142 678")).toBe(true);
    expect(hasPhone("(555) 0142-678")).toBe(true);
    expect(atsChecks("Sam\nEXPERIENCE\nDev (2019-2022)").find((c) => c.label === "Phone number")!.ok).toBe(false);
  });
  it("does not stack the added summary line when a tailored resume is tailored again", () => {
    const input = { resume: EXAMPLE_RESUME, jobDescription: EXAMPLE_JOB, role: "Developer", company: "Lumen" };
    const twice = tailorLocally({ ...input, resume: tailorLocally(input).content }).content;
    expect(twice.match(/Relevant strengths/g)).toHaveLength(1);
  });
});

describe("line coach and achievement bank", () => {
  it("rates a line", () => {
    expect(coach("- Cut API response times by 40% with PostgreSQL indexes").strength).toBe("strong");
    const weak = coach("Responsible for the website");
    expect(weak.strength).toBe("weak");
    expect(weak.tips.length).toBeGreaterThan(1);
  });
  it("suggests only saved lines that answer the advert and are not already used", () => {
    const bank = [{ text: "Deployed to AWS with Docker" }, { text: "Organised the party" }, { text: resumeBullets(EXAMPLE_RESUME)[1]! }];
    expect(suggestBullets(bank, EXAMPLE_RESUME, EXAMPLE_JOB).map((s) => s.item.text)).toEqual(["Deployed to AWS with Docker"]);
  });
  it("adds a line above the first experience bullet", () => {
    expect(resumeBullets(addBullet(EXAMPLE_RESUME, "New line"))[0]).toBe("New line");
    expect(addBullet("Sam", "New line")).toContain("PROJECTS\n- New line");
  });
});

describe("insights and calendar", () => {
  const history: HistoryEvent[] = [
    { applicationId: "a", kind: "status", text: "Moved from applied to interview", createdAt: "2026-03-09T10:00:00.000Z" },
  ];
  it("counts stages an application passed through", () => {
    const result = funnel(
      [app({ status: "rejected" }), app({ id: "b", status: "saved", appliedOn: null }), app({ id: "c", matchScore: 30 })],
      history,
    );
    expect(result).toMatchObject({ applied: 2, interview: 1, offer: 0, rejected: 1, daysToInterview: 7 });
    expect(result.averageScore).toEqual({ interviewed: 60, other: 30 });
  });
  it("counts this week from Monday", () => {
    // 2026-03-04 is a Wednesday.
    expect(sentThisWeek([app({}), app({ appliedOn: "2026-03-01" })], "2026-03-04")).toBe(1);
  });
  it("writes a calendar file and escapes its text", () => {
    const task: Task = { id: "t", applicationId: null, title: "Call; then, write\nnotes", dueOn: "2026-03-31", done: false, createdAt: "", updatedAt: "" };
    const ics = toIcs(entries([app({ interviewAt: "2026-03-05T15:00:00.000Z" })], [task, { ...task, id: "u", done: true }]));
    expect(ics).toContain("DTSTART:20260305T150000Z");
    expect(ics).toContain("DTSTART;VALUE=DATE:20260331");
    expect(ics).toContain("DTEND;VALUE=DATE:20260401");
    expect(ics).toContain("SUMMARY:Call\\; then\\, write\\nnotes");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
});
